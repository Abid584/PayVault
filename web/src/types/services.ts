// The service contract (plan 6.3). No method takes the acting user's id: it comes from the session.
import type {
  AuditAction, AuditedTable, AuditLogRow, DailyBalanceSnapshotRow, DateString, FundingSourceRow, Id,
  KycTierRow, LedgerEntryRow, LoginAttemptRow, MerchantCategory, MerchantRow, MerchantStatus,
  MoneyString, RoleName, TxnStatus, TxnType, UserRow, UserStatus, Uuid, WalletRow, WalletType,
} from "./database";
import type {
  CheckBalanceVsLedgerView, CheckMoneyConservationView, CheckUnbalancedTxnsView, Direction,
  MerchantDailySalesView, MonthlyStatementView, MyMerchantSalesView, MyMonthlyStatementView,
  MyTransactionView, MyWalletView, Profile, TopSpenderView, TransactionHistoryView,
} from "./views";

export type Page<T> = { rows: T[]; total: number; page: number; page_size: number };
export type Paging = { page?: number; page_size?: number };
export type DateRange = { date_from?: DateString; date_to?: DateString };

export type MyTransactionFilter = Paging & DateRange & {
  my_wallet_type?: WalletType;
  txn_type?: TxnType;
  status?: TxnStatus;
  direction?: Direction;
};
export type StaffTransactionFilter = Paging & DateRange & {
  /** Exact txn_ref or txn_id. */
  search?: string;
  txn_type?: TxnType;
  status?: TxnStatus;
};
export type UserFilter = Paging & { search?: string; status?: UserStatus; kyc_tier_id?: number };
export type MerchantFilter = Paging & { search?: string; category?: MerchantCategory; status?: MerchantStatus };
export type AuditLogFilter = Paging & DateRange & {
  table_name?: AuditedTable;
  action?: AuditAction;
  app_user_id?: Id;
  record_id?: Id;
};
export type LoginAttemptFilter = Paging & DateRange & { success?: boolean; email_entered?: string };

export type LoginInput = { email: string; password: string };
export type RegisterInput = { full_name: string; email: string; phone: string; password: string };

export type Recipient = { full_name: string; phone: string };
export type MerchantLookup = {
  business_name: string;
  merchant_code: string;
  category: MerchantCategory;
  is_mine: boolean;
};

export type StaffUser = Omit<UserRow, "password_hash"> & { tier_name: string; roles: RoleName[] };
export type StaffUserDetail = StaffUser & {
  wallets: WalletRow[];
  merchant: MerchantRow | null;
  funding_sources: FundingSourceRow[];
  /** The 10 newest. */
  login_attempts: LoginAttemptRow[];
};
export type StaffMerchant = MerchantRow & { owner_name: string };
export type LedgerEntryWithOwner = LedgerEntryRow & { wallet_owner: string };
export type StaffTransactionDetail = TransactionHistoryView & { ledger_entries: LedgerEntryWithOwner[] };
export type StaffOverview = {
  active_users: number;
  active_merchants: number;
  successful_today_count: number;
  successful_today_amount: MoneyString;
  pending_withdrawals: number;
  failed_today: number;
};
export type IntegrityResult = {
  balance_vs_ledger: CheckBalanceVsLedgerView[];
  unbalanced_txns: CheckUnbalancedTxnsView[];
  money_conservation: CheckMoneyConservationView[];
};
export type SnapshotWithOwner = DailyBalanceSnapshotRow & { wallet_owner: string; wallet_type: WalletType };

export interface AuthService {
  login(input: LoginInput): Promise<Profile>;
  register(input: RegisterInput): Promise<Profile>;
  getSession(): Promise<Profile | null>;
  logout(): Promise<void>;
}

export interface CustomerService {
  getWallets(): Promise<MyWalletView[]>;
  listTransactions(filter: MyTransactionFilter): Promise<Page<MyTransactionView>>;
  getTransaction(txn_ref: Uuid): Promise<MyTransactionView | null>;
  listFundingSources(): Promise<FundingSourceRow[]>;
  addFundingSource(input: { bank_name: string; account_last4: string }): Promise<FundingSourceRow>;
  deposit(input: {
    funding_source_id: Id;
    amount: MoneyString;
    idempotency_key: Uuid;
    simulate_bank_failure: boolean;
  }): Promise<MyTransactionView>;
  findRecipient(phone: string): Promise<Recipient | null>;
  transfer(input: {
    to_phone: string;
    amount: MoneyString;
    description?: string;
    idempotency_key: Uuid;
  }): Promise<MyTransactionView>;
  findMerchant(merchant_code: string): Promise<MerchantLookup | null>;
  payMerchant(input: {
    merchant_code: string;
    amount: MoneyString;
    description?: string;
    idempotency_key: Uuid;
  }): Promise<MyTransactionView>;
  requestWithdrawal(input: {
    funding_source_id: Id;
    amount: MoneyString;
    wallet_type: Exclude<WalletType, "system">;
    idempotency_key: Uuid;
  }): Promise<MyTransactionView>;
  settleWithdrawal(input: { txn_id: Id; bank_success: boolean }): Promise<MyTransactionView>;
  listStatements(): Promise<MyMonthlyStatementView[]>;
  listKycTiers(): Promise<KycTierRow[]>;
  createMerchant(input: {
    business_name: string;
    merchant_code: string;
    category: MerchantCategory;
  }): Promise<Profile>;
  listMySales(): Promise<MyMerchantSalesView[]>;
}

export interface StaffService {
  getOverview(): Promise<StaffOverview>;
  listUsers(filter: UserFilter): Promise<Page<StaffUser>>;
  getUser(user_id: Id): Promise<StaffUserDetail | null>;
  setUserStatus(input: { user_id: Id; status: "active" | "locked" }): Promise<StaffUser>;
  setUserTier(input: { user_id: Id; kyc_tier_id: number }): Promise<StaffUser>;
  setWalletStatus(input: { wallet_id: Id; status: "active" | "frozen" }): Promise<WalletRow>;
  setMerchantStatus(input: { merchant_id: Id; status: MerchantStatus }): Promise<MerchantRow>;
  listMerchants(filter: MerchantFilter): Promise<Page<StaffMerchant>>;
  listTransactions(filter: StaffTransactionFilter): Promise<Page<TransactionHistoryView>>;
  getTransaction(txn_id: Id): Promise<StaffTransactionDetail | null>;
  reverseTransaction(input: { txn_id: Id; reason: string }): Promise<TransactionHistoryView>;
  listAuditLog(filter: AuditLogFilter): Promise<Page<AuditLogRow>>;
  listLoginAttempts(filter: LoginAttemptFilter): Promise<Page<LoginAttemptRow>>;
  getTopSpenders(): Promise<TopSpenderView[]>;
  getMerchantSales(): Promise<MerchantDailySalesView[]>;
  getMonthlyStatements(): Promise<MonthlyStatementView[]>;
  runIntegrityChecks(): Promise<IntegrityResult>;
  listSnapshots(date: DateString): Promise<SnapshotWithOwner[]>;
  takeSnapshot(date: DateString): Promise<{ wallets: number }>;
}

/** Mock only. */
export interface DemoService {
  reset(): Promise<void>;
  failNextRequest(): void;
}
