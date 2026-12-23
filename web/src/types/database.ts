// One type per table of schema pv (plan 2.1, including file 08). Names match the database.
export type Id = string; // BIGINT
export type MoneyString = string; // NUMERIC(18,2), e.g. "1250.00"
export type Timestamp = string; // TIMESTAMPTZ, ISO
export type DateString = string; // DATE, "YYYY-MM-DD"
export type Uuid = string;
export type Json = Record<string, unknown>;

export type RoleName = "customer" | "merchant" | "auditor" | "admin";
export type UserStatus = "active" | "locked" | "closed";
export type MerchantCategory =
  | "food" | "retail" | "education" | "utilities" | "transport" | "services" | "other";
export type MerchantStatus = "active" | "suspended";
export type WalletType = "user" | "merchant" | "system";
export type WalletStatus = "active" | "frozen" | "closed";
export type TxnType = "deposit" | "transfer" | "merchant_payment" | "withdrawal" | "reversal";
export type TxnStatus = "processing" | "success" | "failed";
export type LedgerDirection = "D" | "C";
export type AuditAction = "INSERT" | "UPDATE" | "DELETE";
export type AuditedTable = "wallets" | "users" | "user_roles" | "merchants";

export type RoleRow = { role_id: number; role_name: RoleName; description: string };

export type KycTierRow = {
  tier_id: number;
  tier_name: string;
  daily_send_limit: MoneyString;
  max_wallet_balance: MoneyString;
};

export type UserRow = {
  user_id: Id;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  kyc_tier_id: number;
  status: UserStatus;
  failed_login_count: number;
  locked_until: Timestamp | null;
  last_login_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
};

export type UserRoleRow = { user_id: Id; role_id: number; granted_at: Timestamp; granted_by: Id | null };

export type MerchantRow = {
  merchant_id: Id;
  user_id: Id;
  business_name: string;
  merchant_code: string;
  category: MerchantCategory;
  status: MerchantStatus;
  created_at: Timestamp;
};

export type FundingSourceRow = {
  funding_source_id: Id;
  user_id: Id;
  bank_name: string;
  account_last4: string;
  is_verified: boolean;
  created_at: Timestamp;
};

export type WalletRow = {
  wallet_id: Id;
  user_id: Id | null;
  wallet_type: WalletType;
  system_code: string | null;
  currency: "PKR";
  balance: MoneyString;
  locked_balance: MoneyString;
  status: WalletStatus;
  created_at: Timestamp;
  updated_at: Timestamp;
};

export type TransactionRow = {
  txn_id: Id;
  txn_ref: Uuid;
  txn_type: TxnType;
  status: TxnStatus;
  amount: MoneyString;
  from_wallet_id: Id;
  to_wallet_id: Id;
  initiated_by: Id | null;
  idempotency_key: Uuid;
  funding_source_id: Id | null;
  external_ref: string | null;
  description: string | null;
  failure_reason: string | null;
  reverses_txn_id: Id | null;
  created_at: Timestamp;
  completed_at: Timestamp | null;
};

export type LedgerEntryRow = {
  entry_id: Id;
  txn_id: Id;
  wallet_id: Id;
  direction: LedgerDirection;
  amount: MoneyString;
  balance_after: MoneyString;
  created_at: Timestamp;
};

export type AuditLogRow = {
  audit_id: Id;
  table_name: AuditedTable;
  record_id: Id;
  action: AuditAction;
  old_data: Json | null;
  new_data: Json | null;
  app_user_id: Id | null;
  db_user: string;
  changed_at: Timestamp;
};

export type LoginAttemptRow = {
  attempt_id: Id;
  user_id: Id | null;
  email_entered: string;
  success: boolean;
  ip_address: string | null;
  attempted_at: Timestamp;
};

export type DailyBalanceSnapshotRow = {
  wallet_id: Id;
  snapshot_date: DateString;
  closing_balance: MoneyString;
  total_in: MoneyString;
  total_out: MoneyString;
};
