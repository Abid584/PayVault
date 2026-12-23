// The only place that turns database values into text shown to users.
import type { AuditAction, MerchantCategory, RoleName, TxnStatus, TxnType, WalletType } from "@/types/database";
export const TXN_TYPE_LABELS = {
  deposit: "Deposit",
  transfer: "Transfer",
  merchant_payment: "Merchant payment",
  withdrawal: "Withdrawal",
  reversal: "Reversal",
} as const satisfies Record<TxnType, string>;

export const TXN_STATUS_LABELS = {
  processing: "Processing",
  success: "Success",
  failed: "Failed",
} as const satisfies Record<TxnStatus, string>;

export const STATUS_LABELS = {
  ...TXN_STATUS_LABELS,
  reversed: "Reversed",
  reversal: "Reversal",
  active: "Active",
  verified: "Verified",
  locked: "Locked",
  frozen: "Frozen",
  suspended: "Suspended",
  closed: "Closed",
} as const;

export const ROLE_LABELS = {
  customer: "Customer",
  merchant: "Merchant",
  auditor: "Auditor",
  admin: "Admin",
} as const satisfies Record<RoleName, string>;

export const WALLET_TYPE_LABELS = {
  user: "Personal",
  merchant: "Merchant",
  system: "System",
} as const satisfies Record<WalletType, string>;

export const CATEGORY_LABELS = {
  food: "Food",
  retail: "Retail",
  education: "Education",
  utilities: "Utilities",
  transport: "Transport",
  services: "Services",
  other: "Other",
} as const satisfies Record<MerchantCategory, string>;

export const DIRECTION_LABELS = { in: "Money in", out: "Money out" } as const;

export const AUDIT_ACTION_LABELS = {
  INSERT: "Created",
  UPDATE: "Updated",
  DELETE: "Deleted",
} as const satisfies Record<AuditAction, string>;

export type Status = keyof typeof STATUS_LABELS;
export type Role = keyof typeof ROLE_LABELS;
export type Direction = keyof typeof DIRECTION_LABELS;
