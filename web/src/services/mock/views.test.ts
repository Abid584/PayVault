import { describe, expect, it } from "vitest";
import type { TransactionRow, WalletRow } from "@/types/database";
import { emptyDb, type MockDb } from "./store";
import {
  vCheckBalanceVsLedger, vCheckMoneyConservation, vCheckUnbalancedTxns,
  vMyMonthlyStatement, vMyTransactions, vMyWallets, vTopSpenders,
} from "./views";

const at = "2026-11-30T20:00:00Z"; // 1 December in Pakistan
const times = { created_at: at, updated_at: at };

function wallet(wallet_id: string, user_id: string | null, balance: string): WalletRow {
  return {
    wallet_id, user_id, balance, locked_balance: "0.00", currency: "PKR", status: "active",
    wallet_type: user_id ? "user" : "system", system_code: user_id ? null : "BANK_SETTLEMENT", ...times,
  };
}

function txn(txn_id: string, fields: Partial<TransactionRow>): TransactionRow {
  return {
    txn_id, txn_ref: `ref-${txn_id}`, txn_type: "transfer", status: "success", amount: "40.00",
    from_wallet_id: "2", to_wallet_id: "3", initiated_by: "1", idempotency_key: `key-${txn_id}`,
    funding_source_id: null, external_ref: null, description: null, failure_reason: null,
    reverses_txn_id: null, created_at: at, completed_at: at, ...fields,
  };
}

// Ali (user 1) received 100 from the bank and sent 40 to Bina (user 2). One transfer failed.
function fixture(): MockDb {
  const db = emptyDb();
  db.users = ["Ali", "Bina"].map((full_name, i) => ({
    user_id: String(i + 1), full_name, email: `${full_name}@x.com`, phone: `0300000000${i}`,
    password_hash: "x", kyc_tier_id: 1, status: "active", failed_login_count: 0,
    locked_until: null, last_login_at: null, ...times,
  }));
  db.wallets = [wallet("1", null, "-100.00"), wallet("2", "1", "60.00"), wallet("3", "2", "40.00")];
  db.transactions = [
    txn("1", { txn_type: "deposit", amount: "100.00", from_wallet_id: "1", to_wallet_id: "2" }),
    txn("2", {}),
    txn("3", { status: "failed", failure_reason: "no", amount: "999.00" }),
  ];
  const entry = (id: string, txn_id: string, wallet_id: string, direction: "D" | "C", amount: string, after: string) =>
    ({ entry_id: id, txn_id, wallet_id, direction, amount, balance_after: after, created_at: at });
  db.ledger_entries = [
    entry("1", "1", "1", "D", "100.00", "-100.00"), entry("2", "1", "2", "C", "100.00", "100.00"),
    entry("3", "2", "2", "D", "40.00", "60.00"), entry("4", "2", "3", "C", "40.00", "40.00"),
  ];
  return db;
}

describe("mock views", () => {
  it("shows only the user's wallet and transactions", () => {
    expect(vMyWallets(fixture(), "2")).toMatchObject([{ wallet_id: "3", available_balance: "40.00" }]);
    expect(vMyTransactions(fixture(), "2")).toMatchObject([
      { txn_id: "2", direction: "in", sender: "Ali", receiver: "Bina", balance_after: "40.00" },
      { txn_id: "3", direction: "in", balance_after: null },
    ]);
    expect(vMyTransactions(fixture(), "1").map((t) => t.direction)).toEqual(["in", "out", "out"]);
  });

  it("builds the statement in Pakistani months", () => {
    expect(vMyMonthlyStatement(fixture(), "1")).toMatchObject([
      { month: "2026-12-01", opening_balance: "0.00", money_in: "100.00", money_out: "40.00",
        closing_balance: "60.00", entries: "2" },
    ]);
  });

  it("counts successful transfers only, and not reversed ones", () => {
    const db = fixture();
    expect(vTopSpenders(db)).toMatchObject([{ full_name: "Ali", total_spent: "40.00", pct_of_month: "100.00" }]);
    db.transactions.push(txn("4", { txn_type: "reversal", reverses_txn_id: "2" }));
    expect(vTopSpenders(db)).toEqual([]);
  });

  it("returns no integrity rows for correct data", () => {
    const db = fixture();
    expect(vCheckBalanceVsLedger(db)).toEqual([]);
    expect(vCheckUnbalancedTxns(db)).toEqual([]);
    expect(vCheckMoneyConservation(db)).toEqual([]);
  });

  it("reports broken data", () => {
    const db = fixture();
    db.wallets[1].balance = "61.00";
    db.ledger_entries.pop();
    expect(vCheckBalanceVsLedger(db).map((r) => r.wallet_id)).toEqual(["2", "3"]);
    expect(vCheckUnbalancedTxns(db)).toMatchObject([{ txn_id: "2", entries: "1", credits: null }]);
    expect(vCheckMoneyConservation(db)).toEqual([{ total_of_all_wallets: "1.00" }]);
  });
});
