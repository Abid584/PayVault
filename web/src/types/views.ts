// The rows of each view (plan 2.4). count() and rank() are BIGINT, so they are strings.
import type {
  DateString, Id, MerchantCategory, MerchantStatus, MoneyString, RoleName, Timestamp,
  TxnStatus, TxnType, UserStatus, Uuid, WalletStatus, WalletType,
} from "./database";

export type Direction = "in" | "out";

export type MyWalletView = {
  wallet_id: Id;
  wallet_type: WalletType;
  currency: "PKR";
  balance: MoneyString;
  locked_balance: MoneyString;
  available_balance: MoneyString;
  status: WalletStatus;
};

export type MyTransactionView = {
  txn_ref: Uuid;
  txn_type: TxnType;
  status: TxnStatus;
  amount: MoneyString;
  sender: string;
  receiver: string;
  direction: Direction;
  description: string | null;
  failure_reason: string | null;
  created_at: Timestamp;
  completed_at: Timestamp | null;
  txn_id: Id;
  my_wallet_id: Id;
  my_wallet_type: WalletType;
  balance_after: MoneyString | null;
  external_ref: string | null;
  bank_name: string | null;
  account_last4: string | null;
  reverses_txn_ref: Uuid | null;
  reversed_by_txn_ref: Uuid | null;
};

export type TransactionHistoryView = {
  txn_id: Id;
  txn_ref: Uuid;
  txn_type: TxnType;
  status: TxnStatus;
  amount: MoneyString;
  sender: string;
  receiver: string;
  from_wallet_id: Id;
  to_wallet_id: Id;
  initiated_by: Id | null;
  description: string | null;
  failure_reason: string | null;
  created_at: Timestamp;
  completed_at: Timestamp | null;
  external_ref: string | null;
  bank_name: string | null;
  account_last4: string | null;
  reverses_txn_ref: Uuid | null;
  reversed_by_txn_ref: Uuid | null;
};

export type MyMonthlyStatementView = {
  wallet_id: Id;
  wallet_type: WalletType;
  month: DateString;
  opening_balance: MoneyString;
  money_in: MoneyString;
  money_out: MoneyString;
  closing_balance: MoneyString;
  entries: string;
};

export type MonthlyStatementView = MyMonthlyStatementView & {
  user_id: Id | null;
  full_name: string | null;
};

export type MyMerchantSalesView = {
  sale_date: DateString;
  payments: string;
  total_sales: MoneyString;
  avg_payment: MoneyString;
};

export type MerchantDailySalesView = MyMerchantSalesView & {
  merchant_id: Id;
  business_name: string;
  merchant_code: string;
};

export type TopSpenderView = {
  month: DateString;
  spend_rank: string;
  full_name: string;
  total_spent: MoneyString;
  payments: string;
  pct_of_month: string;
};

export type CheckBalanceVsLedgerView = { wallet_id: Id; stored_balance: MoneyString; ledger_balance: MoneyString };
export type CheckUnbalancedTxnsView = {
  txn_id: Id;
  status: TxnStatus;
  entries: string;
  debits: MoneyString | null;
  credits: MoneyString | null;
};
export type CheckMoneyConservationView = { total_of_all_wallets: MoneyString };

/** The row returned by get_my_profile(). */
export type Profile = {
  user_id: Id;
  full_name: string;
  email: string;
  phone: string;
  status: UserStatus;
  roles: RoleName[];
  tier_id: number;
  tier_name: string;
  daily_send_limit: MoneyString;
  max_wallet_balance: MoneyString;
  sent_today: MoneyString;
  last_login_at: Timestamp | null;
  created_at: Timestamp;
  merchant_id: Id | null;
  business_name: string | null;
  merchant_code: string | null;
  category: MerchantCategory | null;
  merchant_status: MerchantStatus | null;
};
