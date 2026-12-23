// Rejected requests (plan 6.4 B). Nothing is recorded in the database when one of these is thrown.
// A failed transaction is NOT an error: it is a normal result with status "failed".
const ERRORS = {
  INVALID_AMOUNT: "Enter an amount above 0 with at most 2 decimals.",
  RECIPIENT_NOT_FOUND: "No active PayVault user has this number.",
  SELF_PAYMENT: "You can't send money to yourself or pay your own business.",
  MERCHANT_NOT_FOUND: "No active merchant has this code.",
  BANK_ACCOUNT_INVALID: "This bank account is not linked to your profile.",
  NOT_PENDING: "This withdrawal has already been settled.",
  NOT_YOURS: "This withdrawal does not belong to you.",
  NOT_REVERSIBLE: "Only successful transfers or merchant payments can be reversed.",
  ALREADY_REVERSED: "This transaction has already been reversed.",
  INVALID_PHONE: "Enter a mobile number like 0300 1234567.",
  EMAIL_TAKEN: "This email is already registered.",
  PHONE_TAKEN: "This phone number is already registered.",
  CODE_TAKEN: "This code is taken. Try another one.",
  ALREADY_MERCHANT: "You already have a merchant profile.",
  BANK_ACCOUNT_EXISTS: "This account is already linked.",
  INVALID_CREDENTIALS: "Email or password is incorrect.",
  LOGIN_LOCKED: "Too many failed attempts. Try again later.",
  ACCOUNT_LOCKED: "This account has been locked by an administrator.",
  ACCOUNT_CLOSED: "This account is closed.",
  FORBIDDEN: "You don't have permission to do this.",
  UNAUTHENTICATED: "Please log in again.",
  NETWORK: "Something went wrong. Check your connection and try again.",
} as const;

export type ErrorCode = keyof typeof ERRORS;

/** The form field an error belongs to. */
const FIELDS: Partial<Record<ErrorCode, string>> = {
  INVALID_AMOUNT: "amount",
  INVALID_PHONE: "phone",
  EMAIL_TAKEN: "email",
  PHONE_TAKEN: "phone",
  CODE_TAKEN: "merchant_code",
  BANK_ACCOUNT_EXISTS: "account_last4",
};

export class ServiceError extends Error {
  readonly code: ErrorCode;
  readonly field?: string;

  constructor(code: ErrorCode, options: { message?: string; field?: string } = {}) {
    super(options.message ?? ERRORS[code]);
    this.name = "ServiceError";
    this.code = code;
    this.field = options.field ?? FIELDS[code];
  }
}

export function toServiceError(error: unknown): ServiceError {
  return error instanceof ServiceError ? error : new ServiceError("NETWORK");
}
