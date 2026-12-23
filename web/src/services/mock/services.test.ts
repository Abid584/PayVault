import { describe, expect, it } from "vitest";
import { uuid } from "@/lib/uuid";
import { createMockServices } from ".";
import { buildSeed, DEMO_PASSWORD } from "./seed";
import { createStore, type StorageLike } from "./store";

function memory(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const EMAIL = {
  ayesha: "ayesha@example.com", bilal: "bilal@example.com", sara: "sara@example.com",
  usman: "usman@example.com", hamza: "hamza@example.com", nida: "nida@example.com",
  admin: "admin@payvault.test", auditor: "auditor@payvault.test",
};

function setup() {
  let now = new Date("2026-12-24T10:00:00Z");
  const store = createStore(memory(), () => buildSeed(now));
  const services = createMockServices({ store, session: memory(), delay: () => 0, now: () => now });
  return {
    ...services,
    store,
    advance: (minutes: number) => { now = new Date(now.getTime() + minutes * 60_000); },
    as: async (who: keyof typeof EMAIL) => services.auth.login({ email: EMAIL[who], password: DEMO_PASSWORD }),
  };
}

const balances = (db: ReturnType<ReturnType<typeof setup>["store"]["read"]>) =>
  db.wallets.map((w) => [w.wallet_id, w.balance, w.locked_balance]);

async function expectClean(s: ReturnType<typeof setup>) {
  await s.as("auditor");
  expect(await s.staff.runIntegrityChecks()).toEqual({ balance_vs_ledger: [], unbalanced_txns: [], money_conservation: [] });
}

const code = (value: string) => expect.objectContaining({ code: value });

describe("seed", () => {
  it("gives exactly the balances of the plan", () => {
    const db = buildSeed(new Date("2026-12-24T10:00:00Z"));
    // Order: settlement, the 8 personal wallets, then the two merchant wallets.
    expect(balances(db)).toEqual([
      ["1", "-133800.00", "0.00"], ["2", "54980.00", "0.00"], ["3", "40670.00", "5000.00"],
      ["4", "17185.00", "0.00"], ["5", "9310.00", "0.00"], ["6", "0.00", "0.00"], ["7", "0.00", "0.00"],
      ["8", "0.00", "0.00"], ["9", "0.00", "0.00"], ["10", "2155.00", "0.00"], ["11", "9500.00", "0.00"],
    ]);
    const count = (status: string) => db.transactions.filter((t) => t.status === status).length;
    expect([db.transactions.length, count("success"), count("failed"), count("processing")]).toEqual([34, 30, 3, 1]);
    expect(db.ledger_entries).toHaveLength(60);
    expect(JSON.stringify(db.audit_log)).not.toContain("password_hash");
  });

  it("has the planned sales and clean integrity checks", async () => {
    const s = setup();
    await s.as("auditor");
    const sales = await s.staff.getMerchantSales();
    const total = (name: string) => sales.filter((r) => r.business_name === name)
      .reduce((sum, r) => [sum[0] + Number(r.payments), sum[1] + Number(r.total_sales)], [0, 0]);
    expect(total("Chai Junction")).toEqual([9, 3355]);
    expect(total("UMT Book Store")).toEqual([5, 9500]);
    await expectClean(s);
  });
});

describe("money rules", () => {
  it("moves money once for the same idempotency key", async () => {
    const s = setup();
    await s.as("ayesha");
    const input = { to_phone: "0300-1234562", amount: "100", idempotency_key: uuid() };
    const first = await s.customer.transfer(input);
    const second = await s.customer.transfer(input);
    expect(second.txn_id).toBe(first.txn_id);
    expect((await s.customer.getWallets())[0].balance).toBe("54880.00");
  });

  it("records a failed result for insufficient balance", async () => {
    const s = setup();
    await s.as("usman");
    const t = await s.customer.transfer({ to_phone: "03001234561", amount: "20000", idempotency_key: uuid() });
    expect(t).toMatchObject({ status: "failed", failure_reason: "Insufficient balance: available 9310.00, required 20000.00", balance_after: null });
    await expectClean(s);
  });

  it("enforces the daily limit, which withdrawals do not use", async () => {
    const s = setup();
    await s.as("usman");
    const bank = (await s.customer.listFundingSources())[0].funding_source_id;
    await s.customer.deposit({ funding_source_id: bank, amount: "60000", idempotency_key: uuid(), simulate_bank_failure: false });
    await s.customer.requestWithdrawal({ funding_source_id: bank, amount: "24000", wallet_type: "user", idempotency_key: uuid() });
    const ok = await s.customer.transfer({ to_phone: "03001234561", amount: "25000", idempotency_key: uuid() });
    expect(ok.status).toBe("success");
    const over = await s.customer.transfer({ to_phone: "03001234561", amount: "0.01", idempotency_key: uuid() });
    expect(over.failure_reason).toBe("Daily send limit 25000.00 exceeded (already sent 25000.00 today)");
  });

  it("stops a frozen wallet from depositing, sending and withdrawing", async () => {
    const s = setup();
    await s.as("admin");
    await s.staff.setWalletStatus({ wallet_id: "2", status: "frozen" });
    await s.as("ayesha");
    const bank = (await s.customer.listFundingSources())[0].funding_source_id;
    const results = [
      await s.customer.deposit({ funding_source_id: bank, amount: "5", idempotency_key: uuid(), simulate_bank_failure: false }),
      await s.customer.transfer({ to_phone: "03001234562", amount: "5", idempotency_key: uuid() }),
      await s.customer.requestWithdrawal({ funding_source_id: bank, amount: "5", wallet_type: "user", idempotency_key: uuid() }),
    ];
    for (const r of results) expect(r).toMatchObject({ status: "failed", failure_reason: "Your wallet is frozen" });
    await s.as("bilal");
    const to = await s.customer.transfer({ to_phone: "03001234561", amount: "5", idempotency_key: uuid() });
    expect(to.failure_reason).toBe("Receiver wallet is not active");
    await expectClean(s);
  });

  it("approves and rejects a withdrawal", async () => {
    const s = setup();
    await s.as("bilal");
    const bank = (await s.customer.listFundingSources())[0].funding_source_id;
    const pending = (await s.customer.listTransactions({ status: "processing" })).rows[0];
    const done = await s.customer.settleWithdrawal({ txn_id: pending.txn_id, bank_success: true });
    expect(done.status).toBe("success");
    expect((await s.customer.getWallets())[0]).toMatchObject({ balance: "35670.00", locked_balance: "0.00" });
    const next = await s.customer.requestWithdrawal({ funding_source_id: bank, amount: "1000", wallet_type: "user", idempotency_key: uuid() });
    expect((await s.customer.getWallets())[0].available_balance).toBe("34670.00");
    const rejected = await s.customer.settleWithdrawal({ txn_id: next.txn_id, bank_success: false });
    expect(rejected.status).toBe("failed");
    expect((await s.customer.getWallets())[0].available_balance).toBe("35670.00");
    await expect(s.customer.settleWithdrawal({ txn_id: next.txn_id, bank_success: true })).rejects.toEqual(code("NOT_PENDING"));
    await s.as("sara");
    await expect(s.customer.settleWithdrawal({ txn_id: pending.txn_id, bank_success: true })).rejects.toEqual(code("NOT_YOURS"));
    await expectClean(s);
  });

  it("lets a failed reversal be tried again, but not a successful one", async () => {
    const s = setup();
    await s.as("usman");
    const sent = await s.customer.transfer({ to_phone: "03001234563", amount: "9000", idempotency_key: uuid() });
    await s.as("sara");
    const all = (await s.customer.getWallets())[0].balance;
    await s.customer.transfer({ to_phone: "03001234561", amount: all, idempotency_key: uuid() });
    await s.as("admin");
    const first = await s.staff.reverseTransaction({ txn_id: sent.txn_id, reason: "Mistake" });
    expect(first).toMatchObject({ status: "failed", failure_reason: "Receiver no longer has enough balance to reverse" });
    await s.as("ayesha");
    await s.customer.transfer({ to_phone: "03001234563", amount: "9000", idempotency_key: uuid() });
    await s.as("admin");
    expect((await s.staff.reverseTransaction({ txn_id: sent.txn_id, reason: "Mistake" })).status).toBe("success");
    await expect(s.staff.reverseTransaction({ txn_id: sent.txn_id, reason: "Again" })).rejects.toEqual(code("ALREADY_REVERSED"));
    await expectClean(s);
  });

  it("rejects bad requests without recording anything", async () => {
    const s = setup();
    await s.as("hamza");
    const before = s.store.read().transactions.length;
    const key = () => ({ idempotency_key: uuid() });
    await expect(s.customer.transfer({ to_phone: "03001234561", amount: "10.005", ...key() })).rejects.toEqual(code("INVALID_AMOUNT"));
    await expect(s.customer.transfer({ to_phone: "03009999999", amount: "1", ...key() })).rejects.toEqual(code("RECIPIENT_NOT_FOUND"));
    await expect(s.customer.transfer({ to_phone: "03001234565", amount: "1", ...key() })).rejects.toEqual(code("SELF_PAYMENT"));
    await expect(s.customer.payMerchant({ merchant_code: "CHAIJ001", amount: "1", ...key() })).rejects.toEqual(code("SELF_PAYMENT"));
    await expect(s.customer.payMerchant({ merchant_code: "NOPE0000", amount: "1", ...key() })).rejects.toEqual(code("MERCHANT_NOT_FOUND"));
    expect(s.store.read().transactions).toHaveLength(before);
  });
});

describe("accounts and access", () => {
  it("locks after 5 wrong passwords and counts from 1 when the lock ends", async () => {
    const s = setup();
    const wrong = () => s.auth.login({ email: EMAIL.usman, password: "nope" });
    for (let i = 0; i < 4; i++) await expect(wrong()).rejects.toEqual(code("INVALID_CREDENTIALS"));
    await expect(wrong()).rejects.toEqual(code("LOGIN_LOCKED"));
    await expect(s.as("usman")).rejects.toEqual(code("LOGIN_LOCKED"));
    s.advance(16);
    await expect(wrong()).rejects.toEqual(code("INVALID_CREDENTIALS"));
    expect(s.store.read().users[3].failed_login_count).toBe(1);
    await expect(s.as("usman")).resolves.toMatchObject({ full_name: "Usman Tariq" });
    expect(s.store.read().login_attempts).toHaveLength(8);
  });

  it("gives the same error for an unknown email", async () => {
    const s = setup();
    await expect(s.auth.login({ email: "no@x.com", password: "x" })).rejects.toEqual(code("INVALID_CREDENTIALS"));
  });

  it("registers once per email and phone", async () => {
    const s = setup();
    const input = { full_name: "New One", email: "new@x.com", phone: "+92 311 1234567", password: "abcdef12" };
    await expect(s.auth.register(input)).resolves.toMatchObject({ phone: "03111234567", roles: ["customer"] });
    await expect(s.auth.register({ ...input, phone: "03111111111" })).rejects.toEqual(code("EMAIL_TAKEN"));
    await expect(s.auth.register({ ...input, email: "b@x.com" })).rejects.toEqual(code("PHONE_TAKEN"));
  });

  it("opens a merchant profile with a unique code", async () => {
    const s = setup();
    await s.as("sara");
    await expect(s.customer.createMerchant({ business_name: "Shop", merchant_code: "chaij001", category: "food" })).rejects.toEqual(code("CODE_TAKEN"));
    await expect(s.customer.createMerchant({ business_name: "Shop", merchant_code: "sarashop1", category: "food" }))
      .resolves.toMatchObject({ merchant_code: "SARASHOP1", roles: ["customer", "merchant"] });
    expect(await s.customer.getWallets()).toHaveLength(2);
  });

  it("shows customers only their own rows", async () => {
    const s = setup();
    await s.as("ayesha");
    const mine = (await s.customer.listTransactions({ page_size: 100 })).rows;
    await s.as("nida");
    expect(await s.customer.getTransaction(mine[0].txn_ref)).toBeNull();
    await expect(s.staff.getOverview()).rejects.toEqual(code("FORBIDDEN"));
    await s.auth.logout();
    await expect(s.customer.getWallets()).rejects.toEqual(code("UNAUTHENTICATED"));
  });

  it("lets auditors read but not act, and admins not touch staff or the bank wallet", async () => {
    const s = setup();
    await s.as("auditor");
    expect(JSON.stringify((await s.staff.listUsers({})).rows)).not.toContain("password_hash");
    await expect(s.staff.setWalletStatus({ wallet_id: "2", status: "frozen" })).rejects.toEqual(code("FORBIDDEN"));
    await s.as("admin");
    await expect(s.staff.setWalletStatus({ wallet_id: "1", status: "frozen" })).rejects.toEqual(code("FORBIDDEN"));
    await expect(s.staff.setUserStatus({ user_id: "7", status: "locked" })).rejects.toEqual(code("FORBIDDEN"));
    await s.staff.setUserStatus({ user_id: "4", status: "locked" });
    const log = (await s.staff.listAuditLog({})).rows[0];
    expect(log).toMatchObject({ table_name: "users", db_user: "pv_admin", app_user_id: "7" });
    await expect(s.as("usman")).rejects.toEqual(code("ACCOUNT_LOCKED"));
  });

  it("takes a snapshot of every wallet", async () => {
    const s = setup();
    await s.as("admin");
    await expect(s.staff.takeSnapshot("2026-12-23")).resolves.toEqual({ wallets: 11 });
    await s.staff.takeSnapshot("2026-12-23");
    expect(await s.staff.listSnapshots("2026-12-23")).toHaveLength(11);
  });

  it("can make the next request fail once", async () => {
    const s = setup();
    await s.as("ayesha");
    s.demo.failNextRequest();
    await expect(s.customer.getWallets()).rejects.toEqual(code("NETWORK"));
    await expect(s.customer.getWallets()).resolves.toHaveLength(1);
  });
});
