// Every read returns only the session user's rows, like Row-Level Security.
import { karachiDate } from "@/lib/dates";
import { ServiceError } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";
import type { Id, UserRow } from "@/types/database";
import type { CustomerService } from "@/types/services";
import * as sp from "./procedures";
import { newestFirst, paginate, type Runtime } from "./runtime";
import type { MockDb } from "./store";
import * as views from "./views";

export function createCustomerService(rt: Runtime): CustomerService {
  const read = <T>(work: (db: MockDb, user: UserRow) => T) =>
    rt.call(() => {
      const db = rt.store.read();
      return work(db, rt.requireUser(db));
    });

  const write = <T>(work: (ctx: sp.Context, userId: Id) => T) =>
    rt.call(() =>
      rt.store.transact((db) => {
        const user = rt.requireUser(db);
        return work(rt.context(db, user.user_id), user.user_id);
      }),
    );

  const myTransaction = (db: MockDb, userId: Id, txnId: Id) => {
    const row = views.vMyTransactions(db, userId).find((t) => t.txn_id === txnId);
    if (!row) throw new Error(`Transaction ${txnId} is not visible to user ${userId}`);
    return row;
  };

  /** Run a money procedure and read its row back. */
  const move = (procedure: (ctx: sp.Context, userId: Id) => Id) =>
    write((ctx, userId) => myTransaction(ctx.db, userId, procedure(ctx, userId)));

  return {
    getWallets: () => read((db, user) => views.vMyWallets(db, user.user_id)),

    listTransactions: (filter) =>
      read((db, user) => {
        const rows = views.vMyTransactions(db, user.user_id).filter((t) => {
          const day = karachiDate(t.created_at);
          return (
            (!filter.my_wallet_type || t.my_wallet_type === filter.my_wallet_type) &&
            (!filter.txn_type || t.txn_type === filter.txn_type) &&
            (!filter.status || t.status === filter.status) &&
            (!filter.direction || t.direction === filter.direction) &&
            (!filter.date_from || day >= filter.date_from) &&
            (!filter.date_to || day <= filter.date_to)
          );
        });
        return paginate(newestFirst(rows, (t) => t.created_at, (t) => t.txn_id), filter, 10);
      }),

    getTransaction: (txnRef) =>
      read((db, user) => views.vMyTransactions(db, user.user_id).find((t) => t.txn_ref === txnRef) ?? null),

    listFundingSources: () => read((db, user) => db.funding_sources.filter((f) => f.user_id === user.user_id)),

    addFundingSource: ({ bank_name, account_last4 }) =>
      write((ctx, userId) => {
        const id = sp.addFundingSource(ctx, userId, bank_name, account_last4);
        return ctx.db.funding_sources.find((f) => f.funding_source_id === id)!;
      }),

    deposit: (input) =>
      move((ctx, userId) =>
        sp.deposit(ctx, userId, input.funding_source_id, input.amount, input.idempotency_key, input.simulate_bank_failure),
      ),

    findRecipient: (phone) =>
      read((db, me) => {
        const number = normalizePhone(phone);
        if (!number) throw new ServiceError("INVALID_PHONE");
        const found = db.users.find((u) => u.phone === number && u.status === "active" && u.user_id !== me.user_id);
        return found ? { full_name: found.full_name, phone: found.phone } : null;
      }),

    transfer: (input) =>
      move((ctx, userId) =>
        sp.transfer(ctx, userId, input.to_phone, input.amount, input.idempotency_key, input.description || null),
      ),

    findMerchant: (code) =>
      read((db, me) => {
        const found = db.merchants.find((m) => m.merchant_code === code.trim().toUpperCase() && m.status === "active");
        return found
          ? {
              business_name: found.business_name,
              merchant_code: found.merchant_code,
              category: found.category,
              is_mine: found.user_id === me.user_id,
            }
          : null;
      }),

    payMerchant: (input) =>
      move((ctx, userId) =>
        sp.payMerchant(ctx, userId, input.merchant_code, input.amount, input.idempotency_key, input.description || null),
      ),

    requestWithdrawal: (input) =>
      move((ctx, userId) =>
        sp.requestWithdrawal(ctx, userId, input.funding_source_id, input.amount, input.idempotency_key, input.wallet_type),
      ),

    settleWithdrawal: ({ txn_id, bank_success }) =>
      move((ctx) => {
        sp.settleWithdrawal(ctx, txn_id, bank_success);
        return txn_id;
      }),

    listStatements: () => read((db, user) => views.vMyMonthlyStatement(db, user.user_id)),

    listKycTiers: () => read((db) => db.kyc_tiers),

    createMerchant: ({ business_name, merchant_code, category }) =>
      write((ctx, userId) => {
        sp.createMerchant(ctx, userId, business_name, merchant_code, category);
        return sp.getProfile(ctx.db, userId, ctx.now);
      }),

    listMySales: () => read((db, user) => views.vMyMerchantSales(db, user.user_id)),
  };
}
