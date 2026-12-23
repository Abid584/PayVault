// The mock database (plan 6.5): the 12 tables as arrays, saved as one JSON document.
import type {
  AuditLogRow, DailyBalanceSnapshotRow, FundingSourceRow, Id, KycTierRow, LedgerEntryRow,
  LoginAttemptRow, MerchantRow, RoleRow, TransactionRow, UserRoleRow, UserRow, WalletRow,
} from "@/types/database";

export const DB_KEY = "payvault:db:v1";

export type MockTables = {
  roles: RoleRow[];
  kyc_tiers: KycTierRow[];
  users: UserRow[];
  user_roles: UserRoleRow[];
  merchants: MerchantRow[];
  funding_sources: FundingSourceRow[];
  wallets: WalletRow[];
  transactions: TransactionRow[];
  ledger_entries: LedgerEntryRow[];
  audit_log: AuditLogRow[];
  login_attempts: LoginAttemptRow[];
  daily_balance_snapshots: DailyBalanceSnapshotRow[];
};

/** Tables with an identity column. */
export type SequenceName =
  | "users" | "merchants" | "funding_sources" | "wallets"
  | "transactions" | "ledger_entries" | "audit_log" | "login_attempts";

export type MockDb = MockTables & { sequences: Record<SequenceName, number> };

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const TABLE_NAMES: (keyof MockTables)[] = [
  "roles", "kyc_tiers", "users", "user_roles", "merchants", "funding_sources", "wallets",
  "transactions", "ledger_entries", "audit_log", "login_attempts", "daily_balance_snapshots",
];

export function emptyDb(): MockDb {
  return {
    roles: [], kyc_tiers: [], users: [], user_roles: [], merchants: [], funding_sources: [],
    wallets: [], transactions: [], ledger_entries: [], audit_log: [], login_attempts: [],
    daily_balance_snapshots: [],
    sequences: {
      users: 0, merchants: 0, funding_sources: 0, wallets: 0,
      transactions: 0, ledger_entries: 0, audit_log: 0, login_attempts: 0,
    },
  };
}

/** The next identity value, as a string like the real BIGINT. */
export function nextId(db: MockDb, table: SequenceName): Id {
  db.sequences[table] += 1;
  return String(db.sequences[table]);
}

function parseDb(text: string | null): MockDb | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null) return null;
    const db = value as Partial<MockDb>;
    const complete = TABLE_NAMES.every((name) => Array.isArray(db[name])) && typeof db.sequences === "object";
    return complete ? (db as MockDb) : null;
  } catch {
    return null;
  }
}

export type Store = {
  /** A private copy of the data. Changing it saves nothing. */
  read(): MockDb;
  /** Commit if `work` returns, roll back if it throws. `work` must be synchronous. */
  transact<T>(work: (db: MockDb) => T): T;
  reset(): void;
};

export function createStore(storage: StorageLike, createInitial: () => MockDb): Store {
  const save = (db: MockDb) => storage.setItem(DB_KEY, JSON.stringify(db));

  // Parsing gives a new object every time, so it is always a safe working copy.
  const read = (): MockDb => {
    const saved = parseDb(storage.getItem(DB_KEY));
    if (saved) return saved;
    const initial = createInitial();
    save(initial);
    return initial;
  };

  return {
    read,
    transact<T>(work: (db: MockDb) => T): T {
      const draft = read();
      const result = work(draft);
      if (result instanceof Promise) throw new Error("A mock transaction must be synchronous");
      save(draft);
      return result;
    },
    reset() {
      storage.removeItem(DB_KEY);
      read();
    },
  };
}

/** localStorage, touched only when a method is called, so importing this is safe on the server. */
export const browserStorage: StorageLike = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
};
