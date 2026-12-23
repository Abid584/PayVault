// The stored procedures and triggers of files 02 and 08, in the same rule order.
// Each function changes ctx.db; the store commits only if nothing is thrown.
import { karachiDate, startOfToday } from "@/lib/dates";
import { ServiceError } from "@/lib/errors";
import { addMoney, compareMoney, parseAmount, subtractMoney, toPaisa } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";
import { uuid } from "@/lib/uuid";
import type {
  AuditAction, AuditedTable, Id, Json, MerchantCategory, MerchantRow, RoleName, TransactionRow,
  TxnType, UserRow, WalletRow, WalletType,
} from "@/types/database";
import type { Profile } from "@/types/views";
import { nextId, type MockDb } from "./store";

export type Context = {
  db: MockDb;
  now: Date;
  /** app.user_id */
  appUser: Id | null;
  /** The database login, written to audit_log.db_user. */
  dbUser: "pv_app" | "pv_admin";
};

const ZERO = "0.00";
const isMoreThan = (a: string, b: string) => compareMoney(a, b) > 0;
const timestamp = (ctx: Context) => ctx.now.toISOString();

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Missing ${what}`);
  return value;
}

// ---------------------------------------------------------------- audit trigger
function audit(ctx: Context, table: AuditedTable, recordId: Id, action: AuditAction, before: object | null, after: object | null) {
  const clean = (row: object | null): Json | null => {
    if (!row) return null;
    const copy: Json = { ...row };
    delete copy.password_hash;
    return copy;
  };
  const old_data = clean(before);
  const new_data = clean(after);
  // Skip updates that change nothing except updated_at.
  if (action === "UPDATE" && old_data && new_data) {
    const strip = (row: Json) => JSON.stringify({ ...row, updated_at: null });
    if (strip(old_data) === strip(new_data)) return;
  }
  ctx.db.audit_log.push({
    audit_id: nextId(ctx.db, "audit_log"),
    table_name: table,
    record_id: recordId,
    action,
    old_data,
    new_data,
    app_user_id: ctx.appUser,
    db_user: ctx.dbUser,
    changed_at: timestamp(ctx),
  });
}

export function updateWallet(ctx: Context, wallet: WalletRow, patch: Partial<WalletRow>) {
  const before = { ...wallet };
  Object.assign(wallet, patch, { updated_at: timestamp(ctx) });
  audit(ctx, "wallets", wallet.wallet_id, "UPDATE", before, wallet);
}

export function updateUser(ctx: Context, user: UserRow, patch: Partial<UserRow>) {
  const before = { ...user };
  Object.assign(user, patch, { updated_at: timestamp(ctx) });
  audit(ctx, "users", user.user_id, "UPDATE", before, user);
}

export function updateMerchant(ctx: Context, merchant: MerchantRow, patch: Partial<MerchantRow>) {
  const before = { ...merchant };
  Object.assign(merchant, patch);
  audit(ctx, "merchants", merchant.merchant_id, "UPDATE", before, merchant);
}

export function insertWallet(ctx: Context, userId: Id | null, type: WalletType, systemCode: string | null = null): WalletRow {
  const wallet: WalletRow = {
    wallet_id: nextId(ctx.db, "wallets"),
    user_id: userId,
    wallet_type: type,
    system_code: systemCode,
    currency: "PKR",
    balance: ZERO,
    locked_balance: ZERO,
    status: "active",
    created_at: timestamp(ctx),
    updated_at: timestamp(ctx),
  };
  ctx.db.wallets.push(wallet);
  audit(ctx, "wallets", wallet.wallet_id, "INSERT", null, wallet);
  return wallet;
}

export function grantRole(ctx: Context, userId: Id, roleName: RoleName) {
  const role = must(ctx.db.roles.find((r) => r.role_name === roleName), `role ${roleName}`);
  if (ctx.db.user_roles.some((ur) => ur.user_id === userId && ur.role_id === role.role_id)) return;
  const row = { user_id: userId, role_id: role.role_id, granted_at: timestamp(ctx), granted_by: null };
  ctx.db.user_roles.push(row);
  audit(ctx, "user_roles", userId, "INSERT", null, row);
}

export function rolesOf(db: MockDb, userId: Id): RoleName[] {
  const ids = new Set(db.user_roles.filter((ur) => ur.user_id === userId).map((ur) => ur.role_id));
  return db.roles.filter((r) => ids.has(r.role_id)).sort((a, b) => a.role_id - b.role_id).map((r) => r.role_name);
}

// ---------------------------------------------------------------- helpers
const walletOf = (db: MockDb, userId: Id, type: WalletType) =>
  db.wallets.find((w) => w.user_id === userId && w.wallet_type === type);

const walletById = (db: MockDb, walletId: Id) => must(db.wallets.find((w) => w.wallet_id === walletId), "wallet");
const userById = (db: MockDb, userId: Id) => must(db.users.find((u) => u.user_id === userId), "user");
const settlementWallet = (db: MockDb) => must(db.wallets.find((w) => w.system_code === "BANK_SETTLEMENT"), "settlement wallet");
const tierOf = (db: MockDb, userId: Id) =>
  must(db.kyc_tiers.find((k) => k.tier_id === userById(db, userId).kyc_tier_id), "tier");

const existingTxn = (db: MockDb, userId: Id, key: string) =>
  db.transactions.find((t) => t.initiated_by === userId && t.idempotency_key === key);

function checkAmount(amount: string): string {
  const parsed = parseAmount(amount);
  if (parsed === null) throw new ServiceError("INVALID_AMOUNT");
  return parsed;
}

function normalized(phone: string): string {
  const value = normalizePhone(phone);
  if (value === null) throw new ServiceError("INVALID_PHONE");
  return value;
}

function insertTxn(
  ctx: Context,
  fields: Pick<TransactionRow, "txn_type" | "amount" | "from_wallet_id" | "to_wallet_id" | "initiated_by" | "idempotency_key"> &
    Partial<TransactionRow>,
): TransactionRow {
  const row: TransactionRow = {
    txn_id: nextId(ctx.db, "transactions"),
    txn_ref: uuid(),
    status: "processing",
    funding_source_id: null,
    external_ref: null,
    description: null,
    failure_reason: null,
    reverses_txn_id: null,
    created_at: timestamp(ctx),
    completed_at: null,
    ...fields,
  };
  ctx.db.transactions.push(row);
  return row;
}

function fail(ctx: Context, txn: TransactionRow, reason: string): Id {
  Object.assign(txn, { status: "failed", failure_reason: reason.slice(0, 200), completed_at: timestamp(ctx) });
  return txn.txn_id;
}

function succeed(ctx: Context, txn: TransactionRow, externalRef: string | null = null): Id {
  Object.assign(txn, { status: "success", completed_at: timestamp(ctx), external_ref: externalRef });
  return txn.txn_id;
}

const bankReference = () => `BANKSIM-${uuid().replace(/-/g, "").slice(0, 12).toUpperCase()}`;

/** Change both balances and write the debit and credit rows. */
function postEntries(ctx: Context, txn: TransactionRow) {
  const from = walletById(ctx.db, txn.from_wallet_id);
  const to = walletById(ctx.db, txn.to_wallet_id);
  updateWallet(ctx, from, { balance: subtractMoney(from.balance, txn.amount) });
  updateWallet(ctx, to, { balance: addMoney(to.balance, txn.amount) });
  for (const [wallet, direction] of [[from, "D"], [to, "C"]] as const) {
    ctx.db.ledger_entries.push({
      entry_id: nextId(ctx.db, "ledger_entries"),
      txn_id: txn.txn_id,
      wallet_id: wallet.wallet_id,
      direction,
      amount: txn.amount,
      balance_after: wallet.balance,
      created_at: timestamp(ctx),
    });
  }
}

function blockedReason(db: MockDb, userId: Id, wallet: WalletRow): string | null {
  const user = userById(db, userId);
  if (user.status !== "active") return `Your account is ${user.status}`;
  if (wallet.status !== "active") return `Your wallet is ${wallet.status}`;
  return null;
}

/** Money sent today: only transfers and merchant payments count. */
export function sentToday(db: MockDb, walletId: Id, now: Date, exceptTxn?: Id): string {
  const start = startOfToday(now).getTime();
  return addMoney(
    ZERO,
    ...db.transactions
      .filter(
        (t) =>
          t.from_wallet_id === walletId &&
          (t.status === "success" || t.status === "processing") &&
          (t.txn_type === "transfer" || t.txn_type === "merchant_payment") &&
          new Date(t.created_at).getTime() >= start &&
          t.txn_id !== exceptTxn,
      )
      .map((t) => t.amount),
  );
}

// ---------------------------------------------------------------- accounts
export function registerUser(ctx: Context, fullName: string, email: string, phone: string, passwordHash: string): Id {
  const name = fullName.trim();
  const address = email.trim().toLowerCase();
  const number = normalized(phone);
  if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) throw new Error("Invalid registration data");
  if (ctx.db.users.some((u) => u.email.toLowerCase() === address)) throw new ServiceError("EMAIL_TAKEN");
  if (ctx.db.users.some((u) => u.phone === number)) throw new ServiceError("PHONE_TAKEN");

  const user: UserRow = {
    user_id: nextId(ctx.db, "users"),
    full_name: name,
    email: address,
    phone: number,
    password_hash: passwordHash,
    kyc_tier_id: 1,
    status: "active",
    failed_login_count: 0,
    locked_until: null,
    last_login_at: null,
    created_at: timestamp(ctx),
    updated_at: timestamp(ctx),
  };
  ctx.db.users.push(user);
  audit(ctx, "users", user.user_id, "INSERT", null, user);
  ctx.appUser = user.user_id;
  grantRole(ctx, user.user_id, "customer");
  insertWallet(ctx, user.user_id, "user");
  return user.user_id;
}

export function findLogin(db: MockDb, email: string): UserRow | undefined {
  const address = email.trim().toLowerCase();
  return db.users.find((u) => u.email.toLowerCase() === address);
}

export type LoginResult = "ok" | "wrong_password" | "locked" | "unknown_email" | "account_locked" | "account_closed";

export function recordLogin(ctx: Context, email: string, success: boolean, ip = "127.0.0.1"): LoginResult {
  const user = findLogin(ctx.db, email);
  ctx.db.login_attempts.push({
    attempt_id: nextId(ctx.db, "login_attempts"),
    user_id: user?.user_id ?? null,
    email_entered: email,
    success,
    ip_address: ip,
    attempted_at: timestamp(ctx),
  });
  if (!user) return "unknown_email";
  ctx.appUser = user.user_id;

  if (user.locked_until && new Date(user.locked_until) > ctx.now) return "locked";

  if (success) {
    if (user.status !== "active") return `account_${user.status}`;
    updateUser(ctx, user, { failed_login_count: 0, locked_until: null, last_login_at: timestamp(ctx) });
    return "ok";
  }

  // An expired lock starts a new count.
  const fails = user.locked_until ? 1 : user.failed_login_count + 1;
  const lockedUntil = fails >= 5 ? new Date(ctx.now.getTime() + 15 * 60_000).toISOString() : null;
  updateUser(ctx, user, { failed_login_count: fails, locked_until: lockedUntil });
  return fails >= 5 ? "locked" : "wrong_password";
}

export function getProfile(db: MockDb, userId: Id, now: Date): Profile {
  const user = userById(db, userId);
  const tier = tierOf(db, userId);
  const merchant = db.merchants.find((m) => m.user_id === userId);
  const wallet = walletOf(db, userId, "user");
  return {
    user_id: user.user_id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    status: user.status,
    roles: rolesOf(db, userId),
    tier_id: tier.tier_id,
    tier_name: tier.tier_name,
    daily_send_limit: tier.daily_send_limit,
    max_wallet_balance: tier.max_wallet_balance,
    sent_today: wallet ? sentToday(db, wallet.wallet_id, now) : ZERO,
    last_login_at: user.last_login_at,
    created_at: user.created_at,
    merchant_id: merchant?.merchant_id ?? null,
    business_name: merchant?.business_name ?? null,
    merchant_code: merchant?.merchant_code ?? null,
    category: merchant?.category ?? null,
    merchant_status: merchant?.status ?? null,
  };
}

export function addFundingSource(ctx: Context, userId: Id, bank: string, last4: string): Id {
  if (!/^\d{4}$/.test(last4)) throw new Error("account_last4 must be 4 digits");
  if (ctx.db.funding_sources.some((f) => f.user_id === userId && f.bank_name === bank && f.account_last4 === last4)) {
    throw new ServiceError("BANK_ACCOUNT_EXISTS");
  }
  const id = nextId(ctx.db, "funding_sources");
  ctx.db.funding_sources.push({
    funding_source_id: id,
    user_id: userId,
    bank_name: bank,
    account_last4: last4,
    is_verified: true, // the bank simulator verifies instantly
    created_at: timestamp(ctx),
  });
  return id;
}

export function createMerchant(ctx: Context, userId: Id, business: string, code: string, category: MerchantCategory): Id {
  ctx.appUser = userId;
  const merchantCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,12}$/.test(merchantCode)) throw new Error("Invalid merchant code");
  if (ctx.db.merchants.some((m) => m.user_id === userId)) throw new ServiceError("ALREADY_MERCHANT");
  if (ctx.db.merchants.some((m) => m.merchant_code === merchantCode)) throw new ServiceError("CODE_TAKEN");
  const merchant: MerchantRow = {
    merchant_id: nextId(ctx.db, "merchants"),
    user_id: userId,
    business_name: business.trim(),
    merchant_code: merchantCode,
    category,
    status: "active",
    created_at: timestamp(ctx),
  };
  ctx.db.merchants.push(merchant);
  audit(ctx, "merchants", merchant.merchant_id, "INSERT", null, merchant);
  grantRole(ctx, userId, "merchant");
  insertWallet(ctx, userId, "merchant");
  return merchant.merchant_id;
}

// ---------------------------------------------------------------- money
function ownBankAccount(db: MockDb, userId: Id, fundingSourceId: Id) {
  const found = db.funding_sources.some(
    (f) => f.funding_source_id === fundingSourceId && f.user_id === userId && f.is_verified,
  );
  if (!found) throw new ServiceError("BANK_ACCOUNT_INVALID");
}

export function deposit(ctx: Context, userId: Id, fundingSourceId: Id, amount: string, key: string, bankFails = false): Id {
  ctx.appUser = userId;
  const existing = existingTxn(ctx.db, userId, key);
  if (existing) return existing.txn_id;
  const value = checkAmount(amount);
  ownBankAccount(ctx.db, userId, fundingSourceId);

  const wallet = must(walletOf(ctx.db, userId, "user"), "wallet");
  const txn = insertTxn(ctx, {
    txn_type: "deposit",
    amount: value,
    from_wallet_id: settlementWallet(ctx.db).wallet_id,
    to_wallet_id: wallet.wallet_id,
    initiated_by: userId,
    idempotency_key: key,
    funding_source_id: fundingSourceId,
    description: "Add money from bank",
  });
  if (bankFails) return fail(ctx, txn, "Bank declined the request");

  const reason = blockedReason(ctx.db, userId, wallet);
  if (reason) return fail(ctx, txn, reason);
  const max = tierOf(ctx.db, userId).max_wallet_balance;
  if (isMoreThan(addMoney(wallet.balance, value), max)) {
    return fail(ctx, txn, `Wallet limit of ${max} for your KYC tier would be exceeded`);
  }
  postEntries(ctx, txn);
  return succeed(ctx, txn, bankReference());
}

/** Core of transfer and merchant payment. */
function moveMoney(
  ctx: Context, userId: Id, from: WalletRow, to: WalletRow, type: TxnType,
  amount: string, key: string, description: string | null,
): Id {
  ctx.appUser = userId;
  const existing = existingTxn(ctx.db, userId, key);
  if (existing) return existing.txn_id;
  const value = checkAmount(amount);
  if (description && description.length > 140) throw new Error("Note is too long");

  const txn = insertTxn(ctx, {
    txn_type: type,
    amount: value,
    from_wallet_id: from.wallet_id,
    to_wallet_id: to.wallet_id,
    initiated_by: userId,
    idempotency_key: key,
    description,
  });

  const reason = blockedReason(ctx.db, userId, from);
  if (reason) return fail(ctx, txn, reason);
  if (to.status !== "active") return fail(ctx, txn, "Receiver wallet is not active");
  const available = subtractMoney(from.balance, from.locked_balance);
  if (isMoreThan(value, available)) {
    return fail(ctx, txn, `Insufficient balance: available ${available}, required ${value}`);
  }
  const limit = tierOf(ctx.db, userId).daily_send_limit;
  const sent = sentToday(ctx.db, from.wallet_id, ctx.now, txn.txn_id);
  if (isMoreThan(addMoney(sent, value), limit)) {
    const shown = toPaisa(sent) === BigInt(0) ? "0" : sent;
    return fail(ctx, txn, `Daily send limit ${limit} exceeded (already sent ${shown} today)`);
  }
  if (to.wallet_type === "user" && to.user_id) {
    if (isMoreThan(addMoney(to.balance, value), tierOf(ctx.db, to.user_id).max_wallet_balance)) {
      return fail(ctx, txn, "Receiver wallet limit would be exceeded");
    }
  }
  postEntries(ctx, txn);
  return succeed(ctx, txn);
}

export function transfer(ctx: Context, userId: Id, toPhone: string, amount: string, key: string, description: string | null = null): Id {
  const phone = normalized(toPhone);
  const from = must(walletOf(ctx.db, userId, "user"), "sender wallet");
  const receiver = ctx.db.users.find((u) => u.phone === phone && u.status === "active");
  const to = receiver && walletOf(ctx.db, receiver.user_id, "user");
  if (!to) throw new ServiceError("RECIPIENT_NOT_FOUND");
  if (to.wallet_id === from.wallet_id) throw new ServiceError("SELF_PAYMENT");
  return moveMoney(ctx, userId, from, to, "transfer", amount, key, description);
}

export function payMerchant(ctx: Context, userId: Id, code: string, amount: string, key: string, description: string | null = null): Id {
  const merchant = ctx.db.merchants.find((m) => m.merchant_code === code.trim().toUpperCase() && m.status === "active");
  const to = merchant && walletOf(ctx.db, merchant.user_id, "merchant");
  if (!merchant || !to) throw new ServiceError("MERCHANT_NOT_FOUND");
  if (merchant.user_id === userId) throw new ServiceError("SELF_PAYMENT", { message: "You can't pay your own business." });
  const from = must(walletOf(ctx.db, userId, "user"), "wallet");
  return moveMoney(ctx, userId, from, to, "merchant_payment", amount, key, description);
}

export function requestWithdrawal(
  ctx: Context, userId: Id, fundingSourceId: Id, amount: string, key: string,
  walletType: Exclude<WalletType, "system"> = "user",
): Id {
  ctx.appUser = userId;
  const existing = existingTxn(ctx.db, userId, key);
  if (existing) return existing.txn_id;
  const value = checkAmount(amount);
  ownBankAccount(ctx.db, userId, fundingSourceId);

  const wallet = must(walletOf(ctx.db, userId, walletType), "wallet");
  const txn = insertTxn(ctx, {
    txn_type: "withdrawal",
    amount: value,
    from_wallet_id: wallet.wallet_id,
    to_wallet_id: settlementWallet(ctx.db).wallet_id,
    initiated_by: userId,
    idempotency_key: key,
    funding_source_id: fundingSourceId,
    description: "Withdraw to bank",
  });
  const reason = blockedReason(ctx.db, userId, wallet);
  if (reason) return fail(ctx, txn, reason);
  if (isMoreThan(value, subtractMoney(wallet.balance, wallet.locked_balance))) {
    return fail(ctx, txn, "Insufficient available balance");
  }
  updateWallet(ctx, wallet, { locked_balance: addMoney(wallet.locked_balance, value) });
  return txn.txn_id; // stays processing
}

export function settleWithdrawal(ctx: Context, txnId: Id, bankSuccess: boolean): "success" | "failed" {
  const txn = ctx.db.transactions.find((t) => t.txn_id === txnId);
  if (!txn || ctx.appUser !== txn.initiated_by) throw new ServiceError("NOT_YOURS");
  if (txn.txn_type !== "withdrawal" || txn.status !== "processing") throw new ServiceError("NOT_PENDING");

  const wallet = walletById(ctx.db, txn.from_wallet_id);
  updateWallet(ctx, wallet, { locked_balance: subtractMoney(wallet.locked_balance, txn.amount) });
  if (bankSuccess) {
    postEntries(ctx, txn);
    succeed(ctx, txn, bankReference());
    return "success";
  }
  fail(ctx, txn, "Bank rejected the withdrawal; held amount released");
  return "failed";
}

export function reverseTransaction(ctx: Context, adminId: Id, txnId: Id, reason: string): Id {
  if (!rolesOf(ctx.db, adminId).includes("admin")) throw new ServiceError("FORBIDDEN");
  ctx.appUser = adminId;
  const original = ctx.db.transactions.find((t) => t.txn_id === txnId);
  if (!original || original.status !== "success" || !["transfer", "merchant_payment"].includes(original.txn_type)) {
    throw new ServiceError("NOT_REVERSIBLE");
  }
  // One reversal that is not failed per transaction.
  if (ctx.db.transactions.some((t) => t.reverses_txn_id === txnId && t.status !== "failed")) {
    throw new ServiceError("ALREADY_REVERSED");
  }
  const txn = insertTxn(ctx, {
    txn_type: "reversal",
    amount: original.amount,
    from_wallet_id: original.to_wallet_id,
    to_wallet_id: original.from_wallet_id,
    initiated_by: adminId,
    idempotency_key: uuid(),
    reverses_txn_id: original.txn_id,
    description: `Reversal: ${reason}`.slice(0, 140),
  });
  const payer = walletById(ctx.db, original.to_wallet_id);
  if (isMoreThan(original.amount, subtractMoney(payer.balance, payer.locked_balance))) {
    return fail(ctx, txn, "Receiver no longer has enough balance to reverse");
  }
  postEntries(ctx, txn);
  return succeed(ctx, txn);
}

export function takeDailySnapshot(ctx: Context, date: string): number {
  for (const wallet of ctx.db.wallets) {
    const upTo = ctx.db.ledger_entries.filter((e) => e.wallet_id === wallet.wallet_id && karachiDate(e.created_at) <= date);
    const total = (direction: "D" | "C", onDay: boolean) =>
      addMoney(
        ZERO,
        ...upTo
          .filter((e) => e.direction === direction && (!onDay || karachiDate(e.created_at) === date))
          .map((e) => e.amount),
      );
    const row = {
      wallet_id: wallet.wallet_id,
      snapshot_date: date,
      closing_balance: subtractMoney(total("C", false), total("D", false)),
      total_in: total("C", true),
      total_out: total("D", true),
    };
    const index = ctx.db.daily_balance_snapshots.findIndex(
      (s) => s.wallet_id === wallet.wallet_id && s.snapshot_date === date,
    );
    if (index >= 0) ctx.db.daily_balance_snapshots[index] = row;
    else ctx.db.daily_balance_snapshots.push(row);
  }
  return ctx.db.wallets.length;
}
