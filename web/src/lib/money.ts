// Money is a decimal string ("1250.00"). It is never converted to a number.
const MONEY_PATTERN = /^(-?)(\d+)(?:\.(\d{1,2}))?$/;

/** "1250" -> "Rs 1,250.00" (with a non-breaking space). The sign is dropped if `absolute` is set. */
export function formatMoney(amount: string, { absolute = false } = {}): string {
  const match = MONEY_PATTERN.exec(amount);
  if (!match) throw new Error(`Not a money string: "${amount}"`);
  const [, sign, rupees, paisa = ""] = match;
  const grouped = rupees.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const prefix = sign && !absolute ? "−" : "";
  return `${prefix}Rs\u00a0${grouped}.${paisa.padEnd(2, "0")}`;
}

// Arithmetic is done in whole paisa with BigInt, so it is exact.
const HUNDRED = BigInt(100);
const ZERO = BigInt(0);

export function toPaisa(amount: string): bigint {
  const match = MONEY_PATTERN.exec(amount);
  if (!match) throw new Error(`Not a money string: "${amount}"`);
  const [, sign, rupees, paisa = ""] = match;
  const value = BigInt(rupees) * HUNDRED + BigInt(paisa.padEnd(2, "0"));
  return sign ? -value : value;
}

/** 125000n -> "1250.00" */
export function fromPaisa(value: bigint): string {
  const absolute = value < ZERO ? -value : value;
  const paisa = (absolute % HUNDRED).toString().padStart(2, "0");
  return `${value < ZERO ? "-" : ""}${absolute / HUNDRED}.${paisa}`;
}

export function addMoney(...amounts: string[]): string {
  return fromPaisa(amounts.reduce((sum, amount) => sum + toPaisa(amount), ZERO));
}

export function subtractMoney(from: string, amount: string): string {
  return fromPaisa(toPaisa(from) - toPaisa(amount));
}

export function compareMoney(a: string, b: string): -1 | 0 | 1 {
  const difference = toPaisa(a) - toPaisa(b);
  return difference < ZERO ? -1 : difference > ZERO ? 1 : 0;
}

/**
 * Reads what a user typed: "1,250" -> "1250.00".
 * Returns null unless it is above 0 with at most 2 decimals (plan 4.0).
 */
export function parseAmount(input: string): string | null {
  const cleaned = input.replace(/[,\s]/g, "");
  if (!/^\d{1,16}(\.\d{1,2})?$/.test(cleaned)) return null;
  const paisa = toPaisa(cleaned);
  return paisa > ZERO ? fromPaisa(paisa) : null;
}
