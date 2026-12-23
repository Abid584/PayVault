// Auditors and admins read everything (never password hashes). Only admins change anything.
import { karachiDate } from "@/lib/dates";
import { ServiceError } from "@/lib/errors";
import { addMoney } from "@/lib/money";
import type { Id, UserRow } from "@/types/database";
import type { StaffService, StaffUser } from "@/types/services";
import * as sp from "./procedures";
import { newestFirst, paginate, type Runtime } from "./runtime";
import type { MockDb } from "./store";
import * as views from "./views";

const isStaff = (db: MockDb, userId: Id) => sp.rolesOf(db, userId).some((r) => r === "admin" || r === "auditor");

function toStaffUser(db: MockDb, user: UserRow): StaffUser {
  const copy: Partial<UserRow> = { ...user };
  delete copy.password_hash;
  return {
    ...(copy as Omit<UserRow, "password_hash">),
    tier_name: db.kyc_tiers.find((k) => k.tier_id === user.kyc_tier_id)?.tier_name ?? "",
    roles: sp.rolesOf(db, user.user_id),
  };
}

function walletOwner(db: MockDb, walletId: Id): string {
  const wallet = db.wallets.find((w) => w.wallet_id === walletId);
  if (!wallet?.user_id) return wallet?.system_code ?? "";
  if (wallet.wallet_type === "merchant") {
    const merchant = db.merchants.find((m) => m.user_id === wallet.user_id);
    if (merchant) return merchant.business_name;
  }
  return db.users.find((u) => u.user_id === wallet.user_id)?.full_name ?? "";
}

export function createStaffService(rt: Runtime): StaffService {
  const read = <T>(work: (db: MockDb) => T) =>
    rt.call(() => {
      const db = rt.store.read();
      rt.requireUser(db, ["auditor", "admin"]);
      return work(db);
    });

  const admin = <T>(work: (ctx: sp.Context, adminId: Id) => T) =>
    rt.call(() =>
      rt.store.transact((db) => {
        const user = rt.requireUser(db, ["admin"]);
        return work(rt.context(db, user.user_id, "pv_admin"), user.user_id);
      }),
    );

  /** An admin may not change their own account or another staff account. */
  function changeableUser(db: MockDb, userId: Id): UserRow {
    const user = db.users.find((u) => u.user_id === userId);
    if (!user || isStaff(db, userId)) throw new ServiceError("FORBIDDEN");
    return user;
  }

  return {
    getOverview: () =>
      read((db) => {
        const today = karachiDate(rt.now());
        const todays = db.transactions.filter((t) => karachiDate(t.created_at) === today);
        const successful = todays.filter((t) => t.status === "success");
        return {
          active_users: db.users.filter((u) => u.status === "active").length,
          active_merchants: db.merchants.filter((m) => m.status === "active").length,
          successful_today_count: successful.length,
          successful_today_amount: addMoney("0", ...successful.map((t) => t.amount)),
          pending_withdrawals: db.transactions.filter((t) => t.txn_type === "withdrawal" && t.status === "processing").length,
          failed_today: todays.filter((t) => t.status === "failed").length,
        };
      }),

    listUsers: (filter) =>
      read((db) => {
        const search = filter.search?.trim().toLowerCase();
        const rows = db.users
          .filter(
            (u) =>
              (!search || [u.full_name, u.email, u.phone].some((v) => v.toLowerCase().includes(search))) &&
              (!filter.status || u.status === filter.status) &&
              (!filter.kyc_tier_id || u.kyc_tier_id === filter.kyc_tier_id),
          )
          .map((u) => toStaffUser(db, u));
        return paginate(rows, filter, 10);
      }),

    getUser: (userId) =>
      read((db) => {
        const user = db.users.find((u) => u.user_id === userId);
        if (!user) return null;
        return {
          ...toStaffUser(db, user),
          wallets: db.wallets.filter((w) => w.user_id === userId),
          merchant: db.merchants.find((m) => m.user_id === userId) ?? null,
          funding_sources: db.funding_sources.filter((f) => f.user_id === userId),
          login_attempts: newestFirst(
            db.login_attempts.filter((a) => a.user_id === userId),
            (a) => a.attempted_at,
            (a) => a.attempt_id,
          ).slice(0, 10),
        };
      }),

    setUserStatus: ({ user_id, status }) =>
      admin((ctx) => {
        const user = changeableUser(ctx.db, user_id);
        sp.updateUser(ctx, user, { status });
        return toStaffUser(ctx.db, user);
      }),

    setUserTier: ({ user_id, kyc_tier_id }) =>
      admin((ctx) => {
        const user = changeableUser(ctx.db, user_id);
        if (!ctx.db.kyc_tiers.some((k) => k.tier_id === kyc_tier_id)) throw new ServiceError("FORBIDDEN");
        sp.updateUser(ctx, user, { kyc_tier_id });
        return toStaffUser(ctx.db, user);
      }),

    setWalletStatus: ({ wallet_id, status }) =>
      admin((ctx) => {
        const wallet = ctx.db.wallets.find((w) => w.wallet_id === wallet_id);
        // Never the settlement wallet.
        if (!wallet?.user_id) throw new ServiceError("FORBIDDEN");
        changeableUser(ctx.db, wallet.user_id);
        sp.updateWallet(ctx, wallet, { status });
        return wallet;
      }),

    setMerchantStatus: ({ merchant_id, status }) =>
      admin((ctx) => {
        const merchant = ctx.db.merchants.find((m) => m.merchant_id === merchant_id);
        if (!merchant) throw new ServiceError("FORBIDDEN");
        sp.updateMerchant(ctx, merchant, { status });
        return merchant;
      }),

    listMerchants: (filter) =>
      read((db) => {
        const search = filter.search?.trim().toLowerCase();
        const rows = db.merchants
          .map((m) => ({ ...m, owner_name: db.users.find((u) => u.user_id === m.user_id)?.full_name ?? "" }))
          .filter(
            (m) =>
              (!search || [m.business_name, m.merchant_code, m.owner_name].some((v) => v.toLowerCase().includes(search))) &&
              (!filter.category || m.category === filter.category) &&
              (!filter.status || m.status === filter.status),
          );
        return paginate(rows, filter, 10);
      }),

    listTransactions: (filter) =>
      read((db) => {
        const search = filter.search?.trim().toLowerCase();
        const rows = views.vTransactionHistory(db).filter((t) => {
          const day = karachiDate(t.created_at);
          return (
            (!search || t.txn_ref === search || t.txn_id === search) &&
            (!filter.txn_type || t.txn_type === filter.txn_type) &&
            (!filter.status || t.status === filter.status) &&
            (!filter.date_from || day >= filter.date_from) &&
            (!filter.date_to || day <= filter.date_to)
          );
        });
        return paginate(newestFirst(rows, (t) => t.created_at, (t) => t.txn_id), filter, 20);
      }),

    getTransaction: (txnId) =>
      read((db) => {
        const row = views.vTransactionHistory(db).find((t) => t.txn_id === txnId);
        if (!row) return null;
        return {
          ...row,
          ledger_entries: db.ledger_entries
            .filter((e) => e.txn_id === txnId)
            .map((e) => ({ ...e, wallet_owner: walletOwner(db, e.wallet_id) })),
        };
      }),

    reverseTransaction: ({ txn_id, reason }) =>
      admin((ctx, adminId) => {
        const id = sp.reverseTransaction(ctx, adminId, txn_id, reason);
        return views.vTransactionHistory(ctx.db).find((t) => t.txn_id === id)!;
      }),

    listAuditLog: (filter) =>
      read((db) => {
        const rows = db.audit_log.filter((a) => {
          const day = karachiDate(a.changed_at);
          return (
            (!filter.table_name || a.table_name === filter.table_name) &&
            (!filter.action || a.action === filter.action) &&
            (!filter.app_user_id || a.app_user_id === filter.app_user_id) &&
            (!filter.record_id || a.record_id === filter.record_id) &&
            (!filter.date_from || day >= filter.date_from) &&
            (!filter.date_to || day <= filter.date_to)
          );
        });
        return paginate(newestFirst(rows, (a) => a.changed_at, (a) => a.audit_id), filter, 20);
      }),

    listLoginAttempts: (filter) =>
      read((db) => {
        const email = filter.email_entered?.trim().toLowerCase();
        const rows = db.login_attempts.filter((a) => {
          const day = karachiDate(a.attempted_at);
          return (
            (filter.success === undefined || a.success === filter.success) &&
            (!email || a.email_entered.toLowerCase().includes(email)) &&
            (!filter.date_from || day >= filter.date_from) &&
            (!filter.date_to || day <= filter.date_to)
          );
        });
        return paginate(newestFirst(rows, (a) => a.attempted_at, (a) => a.attempt_id), filter, 20);
      }),

    getTopSpenders: () => read(views.vTopSpenders),
    getMerchantSales: () => read(views.vMerchantDailySales),
    getMonthlyStatements: () => read(views.vMonthlyStatement),

    runIntegrityChecks: () =>
      read((db) => ({
        balance_vs_ledger: views.vCheckBalanceVsLedger(db),
        unbalanced_txns: views.vCheckUnbalancedTxns(db),
        money_conservation: views.vCheckMoneyConservation(db),
      })),

    listSnapshots: (date) =>
      read((db) =>
        db.daily_balance_snapshots
          .filter((s) => s.snapshot_date === date)
          .sort((a, b) => Number(a.wallet_id) - Number(b.wallet_id))
          .map((s) => ({
            ...s,
            wallet_owner: walletOwner(db, s.wallet_id),
            wallet_type: db.wallets.find((w) => w.wallet_id === s.wallet_id)!.wallet_type,
          })),
      ),

    takeSnapshot: (date) => admin((ctx) => ({ wallets: sp.takeDailySnapshot(ctx, date) })),
  };
}
