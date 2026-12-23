// Text of the "Behind this page" panels (plan 3.1 and 2.5).
import type { DatabaseObject } from "@/components/shared/database-info";

export type PageDatabaseInfo = {
  tables?: DatabaseObject[];
  views?: DatabaseObject[];
  procedures?: DatabaseObject[];
  triggers?: DatabaseObject[];
};

const obj = (name: string, note: string): DatabaseObject => ({ name, note });

const users = obj("users", "people, password hashes and lock status");
const wallets = obj("wallets", "balance and held amount of each wallet");
const transactions = obj("transactions", "one row per money request");
const ledger = obj("ledger_entries", "one debit and one credit per successful transaction");
const merchants = obj("merchants", "business profiles");
const banks = obj("funding_sources", "linked bank accounts, last 4 digits only");

const myTxns = obj("v_my_transactions", "only the logged-in user's transactions");
const myWallets = obj("v_my_wallets", "only the logged-in user's wallets");

const balanced = obj("ledger_must_balance", "debits equal credits when the transaction commits");
const appendOnly = obj("ledger_append_only", "ledger rows can never be edited or deleted");
const stateMachine = obj("txn_state_machine", "status moves only from processing to success or failed");
const auditWallets = obj("audit_wallets", "every wallet change is recorded");
const auditUsers = obj("audit_users", "every user change is recorded");
const auditMerchants = obj("audit_merchants", "every merchant change is recorded");

const moneyTriggers = [balanced, appendOnly, stateMachine, auditWallets];

const PAGES: Record<string, PageDatabaseInfo> = {
  "/login": {
    tables: [users, obj("login_attempts", "every attempt, successful or not")],
    procedures: [
      obj("get_login_info", "password hash and lock status for an email"),
      obj("record_login", "records the attempt and locks after 5 failures"),
      obj("get_my_profile", "roles and limits after login"),
    ],
  },
  "/register": {
    tables: [users, obj("user_roles", "which roles a user has"), wallets],
    procedures: [obj("register_user", "user, customer role and wallet in one transaction")],
    triggers: [auditUsers, auditWallets],
  },
  "/dashboard": { views: [myWallets, myTxns], procedures: [obj("get_my_profile", "tier, daily limit and money sent today")] },
  "/add-money": {
    tables: [banks, transactions, ledger],
    procedures: [obj("deposit", "locks both wallets and moves money from the bank")],
    triggers: moneyTriggers,
  },
  "/send": {
    tables: [transactions, ledger],
    procedures: [
      obj("find_recipient", "name of the user with this phone number"),
      obj("transfer", "locks both wallets in id order, then checks every rule"),
    ],
    triggers: moneyTriggers,
  },
  "/pay": {
    tables: [merchants, transactions, ledger],
    procedures: [obj("pay_merchant", "pays a merchant wallet by merchant code")],
    triggers: moneyTriggers,
  },
  "/withdraw": {
    tables: [obj("wallets", "locked_balance holds money until the bank answers"), transactions],
    procedures: [
      obj("request_withdrawal", "holds the money, status processing"),
      obj("settle_withdrawal", "posts the ledger rows or releases the hold"),
    ],
    triggers: moneyTriggers,
  },
  "/transactions": { views: [myTxns] },
  "/transactions/*": {
    views: [myTxns],
    procedures: [obj("settle_withdrawal", "bank answer for a pending withdrawal")],
    triggers: [stateMachine],
  },
  "/statements": { views: [obj("v_my_monthly_statement", "opening and closing balance with window functions")] },
  "/bank-accounts": { tables: [banks], procedures: [obj("add_funding_source", "links a simulated bank account")] },
  "/profile": {
    tables: [obj("kyc_tiers", "daily send limit and maximum balance per level")],
    procedures: [obj("get_my_profile", "own details, roles and limits")],
  },
  "/merchant/register": {
    tables: [merchants, obj("user_roles", "gets the merchant role"), wallets],
    procedures: [obj("create_merchant", "profile, role and merchant wallet together")],
    triggers: [auditMerchants, auditWallets],
  },
  "/merchant": {
    views: [myWallets, obj("v_my_merchant_sales", "daily sales, without reversed payments"), myTxns],
  },
  "/staff": {
    tables: [users, wallets, transactions],
    views: [
      obj("v_check_balance_vs_ledger", "zero rows when correct"),
      obj("v_check_unbalanced_txns", "zero rows when correct"),
      obj("v_check_money_conservation", "zero rows when correct"),
    ],
  },
  "/staff/users": { tables: [users, obj("kyc_tiers", "verification levels"), obj("user_roles", "roles per user")] },
  "/staff/users/*": {
    tables: [users, wallets, merchants, obj("login_attempts", "recent attempts")],
    procedures: [obj("UPDATE (status, kyc_tier_id)", "the only columns an admin may change")],
    triggers: [auditUsers, auditWallets],
  },
  "/staff/merchants": {
    tables: [merchants],
    procedures: [obj("UPDATE (status)", "admin suspends or activates")],
    triggers: [auditMerchants],
  },
  "/staff/transactions": { views: [obj("v_transaction_history", "every transaction with names")] },
  "/staff/transactions/*": {
    tables: [ledger],
    views: [obj("v_transaction_history", "every transaction with names")],
    procedures: [obj("reverse_transaction", "admin only; posts an opposite transaction")],
    triggers: [balanced, appendOnly, obj("txn_no_delete", "transactions cannot be deleted")],
  },
  "/staff/audit-log": {
    tables: [obj("audit_log", "old and new values, partitioned by month")],
    triggers: [obj("audit_append_only", "nobody can edit or delete entries"), auditWallets, auditUsers, auditMerchants],
  },
  "/staff/login-attempts": { tables: [obj("login_attempts", "every login attempt")] },
  "/staff/reports": {
    views: [
      obj("v_top_spenders", "RANK() window function per month"),
      obj("v_merchant_daily_sales", "grouped sales per day"),
      obj("v_monthly_statement", "running balances per wallet"),
    ],
  },
  "/staff/integrity": {
    tables: [obj("daily_balance_snapshots", "closing balance per wallet per day")],
    views: [
      obj("v_check_balance_vs_ledger", "stored balance = sum of ledger"),
      obj("v_check_unbalanced_txns", "one debit and one credit of equal amount"),
      obj("v_check_money_conservation", "all wallets sum to zero"),
    ],
    procedures: [obj("take_daily_snapshot", "admin only")],
  },
};

export function databaseInfoFor(pathname: string): PageDatabaseInfo | undefined {
  // A detail page ("/transactions/<id>") uses the "/*" entry of its list.
  return PAGES[pathname] ?? PAGES[`${pathname.slice(0, pathname.lastIndexOf("/"))}/*`];
}
