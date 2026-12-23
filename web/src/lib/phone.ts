/** Same rule as _normalize_phone() in file 08. Returns 03XXXXXXXXX, or null if it is not a mobile number. */
export function normalizePhone(input: string): string | null {
  const value = input.replace(/[\s\-()]/g, "").replace(/^(\+92|0092|92)/, "0");
  return /^03\d{9}$/.test(value) ? value : null;
}

/** "03001234567" -> "0300 1234567" */
export function formatPhone(phone: string): string {
  return `${phone.slice(0, 4)} ${phone.slice(4)}`;
}
