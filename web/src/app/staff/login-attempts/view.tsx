"use client";

import { PagedTable } from "@/components/shared/data-table";
import { DateTime } from "@/components/shared/date-time";
import { DateOrderError, FilterBar, FilterInput, FilterSelect } from "@/components/shared/filters";
import { QueryView } from "@/components/shared/query-view";
import { SearchFilter } from "@/components/shared/search-filter";
import { StatusBadge } from "@/components/shared/status-badge";
import { useLoginAttempts, useUsers } from "@/hooks/use-staff";
import { useUrlParams } from "@/hooks/use-url-params";

export default function LoginAttemptsView() {
  const url = useUrlParams();
  const users = useUsers({ page_size: 100 }).data?.rows ?? [];
  const result = url.oneOf("result", ["success", "failed"] as const);
  const filter = { email_entered: url.get("email"), date_from: url.get("from"), date_to: url.get("to") };
  const badDates = !!filter.date_from && !!filter.date_to && filter.date_from > filter.date_to;
  const query = useLoginAttempts({ ...filter, success: result && result === "success", page: url.page, page_size: 20 });

  return (
    <>
      <FilterBar active={!!result || Object.values(filter).some(Boolean)} onClear={url.clear}>
        <FilterSelect label="Result" value={result} options={[{ value: "success", label: "Success" }, { value: "failed", label: "Failed" }]}
          onChange={(v) => url.set({ result: v })} />
        <SearchFilter label="Email" value={filter.email_entered} onChange={(v) => url.set({ email: v })} />
        <FilterInput label="From date" type="date" value={filter.date_from} onChange={(v) => url.set({ from: v })} />
        <FilterInput label="To date" type="date" value={filter.date_to} onChange={(v) => url.set({ to: v })} />
      </FilterBar>
      <DateOrderError from={filter.date_from} to={filter.date_to} />

      {!badDates && (
        <QueryView query={query} errorTitle="Couldn't load login attempts.">
          {(page) => (
            <PagedTable caption="Login attempts" page={page} emptyMessage="No login attempts match these filters"
              onPage={(p) => url.set({ page: String(p) })} rowKey={(a) => a.attempt_id}
              columns={[
                { header: "Time", cell: (a) => <DateTime value={a.attempted_at} /> },
                { header: "Email entered", cell: (a) => a.email_entered },
                { header: "User", cell: (a) => users.find((u) => u.user_id === a.user_id)?.full_name ?? "Unknown" },
                { header: "Result", cell: (a) => <StatusBadge status={a.success ? "success" : "failed"} /> },
                { header: "IP address", cell: (a) => a.ip_address },
              ]} />
          )}
        </QueryView>
      )}
    </>
  );
}
