"use client";

import { useState } from "react";
import { PagedTable } from "@/components/shared/data-table";
import { DateTime } from "@/components/shared/date-time";
import { DateOrderError, FilterBar, FilterInput, FilterSelect, optionsOf } from "@/components/shared/filters";
import { QueryView } from "@/components/shared/query-view";
import { SearchFilter } from "@/components/shared/search-filter";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuditLog, useUsers } from "@/hooks/use-staff";
import { useUrlParams } from "@/hooks/use-url-params";
import { auditFields, auditSummary, show } from "@/lib/audit";
import { AUDIT_ACTION_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { AuditLogRow } from "@/types/database";

const TABLES = ["users", "wallets", "user_roles", "merchants"] as const;
const ACTIONS = ["INSERT", "UPDATE", "DELETE"] as const;

export default function AuditLogView() {
  const url = useUrlParams();
  const users = useUsers({ page_size: 100 }).data?.rows ?? [];
  const [open, setOpen] = useState<AuditLogRow | null>(null);
  const filter = {
    table_name: url.oneOf("table", TABLES),
    action: url.oneOf("action", ACTIONS),
    app_user_id: url.get("user"),
    record_id: url.get("record"),
    date_from: url.get("from"),
    date_to: url.get("to"),
  };
  const badDates = !!filter.date_from && !!filter.date_to && filter.date_from > filter.date_to;
  const query = useAuditLog({ ...filter, page: url.page, page_size: 20 });
  const actor = (id: string | null) => (id ? (users.find((u) => u.user_id === id)?.full_name ?? `User #${id}`) : "Database");

  return (
    <>
      <p className="text-muted-foreground">This log is append-only. Nobody can edit or delete entries.</p>
      <FilterBar active={Object.values(filter).some(Boolean)} onClear={url.clear}>
        <FilterSelect label="Table" value={filter.table_name} options={TABLES.map((t) => ({ value: t, label: t }))} onChange={(v) => url.set({ table: v })} />
        <FilterSelect label="Action" value={filter.action} options={optionsOf(AUDIT_ACTION_LABELS)} onChange={(v) => url.set({ action: v })} />
        <FilterSelect label="Acting user" value={filter.app_user_id} options={users.map((u) => ({ value: u.user_id, label: u.full_name }))} onChange={(v) => url.set({ user: v })} />
        <SearchFilter label="Record ID" value={filter.record_id} onChange={(v) => url.set({ record: v })} />
        <FilterInput label="From date" type="date" value={filter.date_from} onChange={(v) => url.set({ from: v })} />
        <FilterInput label="To date" type="date" value={filter.date_to} onChange={(v) => url.set({ to: v })} />
      </FilterBar>
      <DateOrderError from={filter.date_from} to={filter.date_to} />

      {!badDates && (
        <QueryView query={query} errorTitle="Couldn't load the audit log.">
          {(page) => (
            <PagedTable caption="Audit log" page={page} emptyMessage="No entries match these filters"
              onPage={(p) => url.set({ page: String(p) })} rowKey={(a) => a.audit_id} onOpen={setOpen}
              columns={[
                { header: "Time", cell: (a) => <DateTime value={a.changed_at} /> },
                { header: "Table", cell: (a) => <span className="font-mono text-xs">{a.table_name}</span> },
                { header: "Record", cell: (a) => `#${a.record_id}` },
                { header: "Action", cell: (a) => AUDIT_ACTION_LABELS[a.action] },
                { header: "Acting user", cell: (a) => actor(a.app_user_id) },
                { header: "Database login", cell: (a) => <span className="font-mono text-xs">{a.db_user}</span> },
                { header: "Summary", cell: (a) => auditSummary(a), className: "max-w-80 truncate" },
              ]} />
          )}
        </QueryView>
      )}

      <Sheet open={!!open} onOpenChange={(next) => !next && setOpen(null)}>
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{AUDIT_ACTION_LABELS[open.action]}: {open.table_name} #{open.record_id}</SheetTitle>
                <SheetDescription>By {actor(open.app_user_id)} ({open.db_user}) on <DateTime value={open.changed_at} /></SheetDescription>
              </SheetHeader>
              <div className="px-4 pb-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Field</TableHead>
                      {open.old_data && <TableHead>Before</TableHead>}
                      {open.new_data && <TableHead>After</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditFields(open).map((f) => (
                      <TableRow key={f.field} className={cn(f.changed && "bg-processing-bg font-medium")}>
                        <TableCell className="font-mono text-xs">{f.field}{f.changed && <span className="sr-only"> (changed)</span>}</TableCell>
                        {open.old_data && <TableCell className="break-all whitespace-normal">{show(f.before)}</TableCell>}
                        {open.new_data && <TableCell className="break-all whitespace-normal">{show(f.after)}</TableCell>}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
