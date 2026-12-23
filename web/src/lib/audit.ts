import { STATUS_LABELS } from "@/lib/labels";
import type { AuditLogRow, Json } from "@/types/database";

export const show = (value: unknown): string =>
  value === null || value === undefined ? "–" : typeof value === "object" ? JSON.stringify(value) : String(value);

export type FieldChange = { field: string; before: unknown; after: unknown; changed: boolean };

export function auditFields(row: Pick<AuditLogRow, "old_data" | "new_data">): FieldChange[] {
  const before: Json = row.old_data ?? {};
  const after: Json = row.new_data ?? {};
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].map((field) => ({
    field,
    before: before[field],
    after: after[field],
    changed: !!row.old_data && !!row.new_data && show(before[field]) !== show(after[field]),
  }));
}

/** "status: active → frozen" */
export function auditSummary(row: Pick<AuditLogRow, "action" | "old_data" | "new_data">): string {
  if (row.action !== "UPDATE") {
    const data: Json = row.new_data ?? row.old_data ?? {};
    const name = data.full_name ?? data.business_name ?? data.system_code ?? data.wallet_type ?? data.role_id;
    const what = row.action === "INSERT" ? "New row" : "Removed row";
    return name === undefined || name === null ? what : `${what}: ${show(name)}`;
  }
  const changes = auditFields(row).filter((f) => f.changed && f.field !== "updated_at");
  const word = (value: unknown) => {
    const text = show(value);
    return text in STATUS_LABELS ? text : text.length > 24 ? `${text.slice(0, 24)}…` : text;
  };
  return changes.map((c) => `${c.field}: ${word(c.before)} → ${word(c.after)}`).join(", ") || "No visible change";
}
