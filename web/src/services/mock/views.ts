// Every view of plan 2.4, calculated from the tables like the SQL in files 03 and 08. Never stored.
// The v_my_* functions take the session user's id, which stands for app.user_id.
import { karachiDate, karachiMonth } from "@/lib/dates";
import { addMoney, compareMoney, fromPaisa, subtractMoney, toPaisa } from "@/lib/money";
import type { Id, LedgerEntryRow, TransactionRow, WalletRow } from "@/types/database";
import type {
  CheckBalanceVsLedgerView, CheckMoneyConservationView, CheckUnbalancedTxnsView,
  MerchantDailySalesView, MonthlyStatementView, MyMerchantSalesView, MyMonthlyStatementView,
  MyTransactionView, MyWalletView, TopSpenderView, TransactionHistoryView,
} from "@/types/views";
import type { MockDb } from "./store";

const ZERO = BigInt(0);
const byId = (a: string, b: string) => Number(a) - Number(b);

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

/** A copy of a row without the columns a view leaves out. */
function omit<T extends object, K extends keyof T>(row: T, ...keys: K[]): Omit<T, K> {
  const copy = { ...row };
  for (const key of keys) delete copy[key];
  return copy;
}

function walletMap(db: MockDb): Map<Id, WalletRow> {
  return new Map(db.wallets.map((w) => [w.wallet_id, w]));
}

const sumOf = (entries: LedgerEntryRow[], direction: "D" | "C") =>
  addMoney("0", ...entries.filter((e) => e.direction === direction).map((e) => e.amount));

/** Transactions that have a successful reversal. */
function reversedIds(db: MockDb): Set<Id> {
  return new Set(
    db.transactions.flatMap((t) => (t.status === "success" && t.reverses_txn_id ? [t.reverses_txn_id] : [])),
  );
}

export function vMyWallets(db: MockDb, userId: Id): MyWalletView[] {
  return db.wallets
    .filter((w) => w.user_id === userId)
    .sort((a, b) => byId(a.wallet_id, b.wallet_id))
    .map((w) => ({
      wallet_id: w.wallet_id,
      wallet_type: w.wallet_type,
      currency: w.currency,
      balance: w.balance,
      locked_balance: w.locked_balance,
      available_balance: subtractMoney(w.balance, w.locked_balance),
      status: w.status,
    }));
}

export function vTransactionHistory(db: MockDb): TransactionHistoryView[] {
  const wallets = walletMap(db);
  const users = new Map(db.users.map((u) => [u.user_id, u]));
  const merchants = new Map(db.merchants.map((m) => [m.user_id, m]));
  const banks = new Map(db.funding_sources.map((f) => [f.funding_source_id, f]));
  const transactions = new Map(db.transactions.map((t) => [t.txn_id, t]));
  const reversals = new Map(
    db.transactions.flatMap((t) =>
      t.status === "success" && t.reverses_txn_id ? [[t.reverses_txn_id, t.txn_ref] as const] : [],
    ),
  );

  const partyName = (walletId: Id): string => {
    const wallet = wallets.get(walletId);
    if (!wallet) throw new Error(`Unknown wallet ${walletId}`);
    if (!wallet.user_id) return wallet.system_code ?? "";
    const business = wallet.wallet_type === "merchant" ? merchants.get(wallet.user_id)?.business_name : undefined;
    return business ?? users.get(wallet.user_id)?.full_name ?? "";
  };

  return db.transactions.map((t) => {
    const bank = t.funding_source_id ? banks.get(t.funding_source_id) : undefined;
    return {
      txn_id: t.txn_id,
      txn_ref: t.txn_ref,
      txn_type: t.txn_type,
      status: t.status,
      amount: t.amount,
      sender: partyName(t.from_wallet_id),
      receiver: partyName(t.to_wallet_id),
      from_wallet_id: t.from_wallet_id,
      to_wallet_id: t.to_wallet_id,
      initiated_by: t.initiated_by,
      description: t.description,
      failure_reason: t.failure_reason,
      created_at: t.created_at,
      completed_at: t.completed_at,
      external_ref: t.external_ref,
      bank_name: bank?.bank_name ?? null,
      account_last4: bank?.account_last4 ?? null,
      reverses_txn_ref: (t.reverses_txn_id && transactions.get(t.reverses_txn_id)?.txn_ref) || null,
      reversed_by_txn_ref: reversals.get(t.txn_id) ?? null,
    };
  });
}

export function vMyTransactions(db: MockDb, userId: Id): MyTransactionView[] {
  const wallets = walletMap(db);
  const entries = new Map(db.ledger_entries.map((e) => [`${e.txn_id}:${e.wallet_id}`, e]));

  return vTransactionHistory(db).flatMap((h) => {
    const from = wallets.get(h.from_wallet_id);
    const to = wallets.get(h.to_wallet_id);
    const outgoing = from?.user_id === userId;
    const mine = outgoing ? from : to?.user_id === userId ? to : undefined;
    if (!mine) return [];
    return [{
      ...omit(h, "from_wallet_id", "to_wallet_id", "initiated_by"),
      direction: outgoing ? ("out" as const) : ("in" as const),
      my_wallet_id: mine.wallet_id,
      my_wallet_type: mine.wallet_type,
      balance_after: entries.get(`${h.txn_id}:${mine.wallet_id}`)?.balance_after ?? null,
    }];
  });
}

export function vMonthlyStatement(db: MockDb): MonthlyStatementView[] {
  const wallets = walletMap(db);
  const users = new Map(db.users.map((u) => [u.user_id, u]));
  const byWallet = groupBy(db.ledger_entries, (e) => e.wallet_id);

  return [...byWallet.keys()].sort(byId).flatMap((walletId) => {
    const wallet = wallets.get(walletId)!;
    const months = groupBy(byWallet.get(walletId)!, (e) => karachiMonth(e.created_at));
    let balance = "0.00";
    return [...months.keys()].sort().map((month) => {
      const entries = months.get(month)!;
      const money_in = sumOf(entries, "C");
      const money_out = sumOf(entries, "D");
      const opening_balance = balance;
      balance = subtractMoney(addMoney(opening_balance, money_in), money_out);
      return {
        wallet_id: walletId,
        user_id: wallet.user_id,
        full_name: (wallet.user_id && users.get(wallet.user_id)?.full_name) || null,
        wallet_type: wallet.wallet_type,
        month,
        opening_balance,
        money_in,
        money_out,
        closing_balance: balance,
        entries: String(entries.length),
      };
    });
  });
}

export function vMyMonthlyStatement(db: MockDb, userId: Id): MyMonthlyStatementView[] {
  return vMonthlyStatement(db)
    .filter((row) => row.user_id === userId)
    .map((row) => omit(row, "user_id", "full_name"));
}

export function vTopSpenders(db: MockDb): TopSpenderView[] {
  const users = new Map(db.users.map((u) => [u.user_id, u]));
  const reversed = reversedIds(db);
  const spending = db.transactions.filter(
    (t): t is TransactionRow & { initiated_by: Id } =>
      t.status === "success" &&
      (t.txn_type === "transfer" || t.txn_type === "merchant_payment") &&
      t.initiated_by !== null &&
      !reversed.has(t.txn_id),
  );

  return [...groupBy(spending, (t) => karachiMonth(t.created_at))].flatMap(([month, inMonth]) => {
    const monthTotal = toPaisa(addMoney(...inMonth.map((t) => t.amount)));
    const totals = [...groupBy(inMonth, (t) => t.initiated_by)].map(([userId, list]) => ({
      userId,
      total: addMoney(...list.map((t) => t.amount)),
      payments: list.length,
    }));
    totals.sort((a, b) => compareMoney(b.total, a.total));
    return totals.map((row) => ({
      month,
      // RANK(): equal totals share a rank.
      spend_rank: String(1 + totals.filter((other) => compareMoney(other.total, row.total) > 0).length),
      full_name: users.get(row.userId)?.full_name ?? "",
      total_spent: row.total,
      payments: String(row.payments),
      // Percent with 2 decimals, rounded half up.
      pct_of_month: fromPaisa((toPaisa(row.total) * BigInt(20000) + monthTotal) / (BigInt(2) * monthTotal)),
    }));
  });
}

export function vMerchantDailySales(db: MockDb): MerchantDailySalesView[] {
  const wallets = walletMap(db);
  const merchants = new Map(db.merchants.map((m) => [m.user_id, m]));
  const reversed = reversedIds(db);

  const sales = db.transactions.flatMap((t) => {
    if (t.txn_type !== "merchant_payment" || t.status !== "success" || reversed.has(t.txn_id)) return [];
    const wallet = wallets.get(t.to_wallet_id);
    const merchant = wallet?.wallet_type === "merchant" && wallet.user_id ? merchants.get(wallet.user_id) : undefined;
    return merchant ? [{ merchant, sale_date: karachiDate(t.created_at), amount: t.amount }] : [];
  });

  return [...groupBy(sales, (s) => `${s.merchant.merchant_id}:${s.sale_date}`).values()].map((day) => {
    const { merchant, sale_date } = day[0];
    const total_sales = addMoney(...day.map((s) => s.amount));
    const count = BigInt(day.length);
    return {
      merchant_id: merchant.merchant_id,
      business_name: merchant.business_name,
      merchant_code: merchant.merchant_code,
      sale_date,
      payments: String(day.length),
      total_sales,
      avg_payment: fromPaisa((toPaisa(total_sales) * BigInt(2) + count) / (BigInt(2) * count)),
    };
  });
}

export function vMyMerchantSales(db: MockDb, userId: Id): MyMerchantSalesView[] {
  const mine = db.merchants.find((m) => m.user_id === userId)?.merchant_id;
  return vMerchantDailySales(db)
    .filter((row) => row.merchant_id === mine)
    .map(({ sale_date, payments, total_sales, avg_payment }) => ({ sale_date, payments, total_sales, avg_payment }));
}

// The three integrity checks return no rows when everything is correct.
export function vCheckBalanceVsLedger(db: MockDb): CheckBalanceVsLedgerView[] {
  const byWallet = groupBy(db.ledger_entries, (e) => e.wallet_id);
  return db.wallets.flatMap((w) => {
    const entries = byWallet.get(w.wallet_id) ?? [];
    const ledger_balance = subtractMoney(sumOf(entries, "C"), sumOf(entries, "D"));
    return compareMoney(w.balance, ledger_balance) === 0
      ? []
      : [{ wallet_id: w.wallet_id, stored_balance: w.balance, ledger_balance }];
  });
}

export function vCheckUnbalancedTxns(db: MockDb): CheckUnbalancedTxnsView[] {
  const byTxn = groupBy(db.ledger_entries, (e) => e.txn_id);
  return db.transactions.flatMap((t) => {
    const entries = byTxn.get(t.txn_id) ?? [];
    const debits = entries.some((e) => e.direction === "D") ? sumOf(entries, "D") : null;
    const credits = entries.some((e) => e.direction === "C") ? sumOf(entries, "C") : null;
    const wrong =
      t.status === "success"
        ? entries.length !== 2 || debits !== addMoney(t.amount) || credits !== addMoney(t.amount)
        : entries.length > 0;
    return wrong ? [{ txn_id: t.txn_id, status: t.status, entries: String(entries.length), debits, credits }] : [];
  });
}

export function vCheckMoneyConservation(db: MockDb): CheckMoneyConservationView[] {
  const total = addMoney("0", ...db.wallets.map((w) => w.balance));
  return toPaisa(total) === ZERO ? [] : [{ total_of_all_wallets: total }];
}
