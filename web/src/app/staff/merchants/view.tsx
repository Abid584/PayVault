"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PagedTable, type Column } from "@/components/shared/data-table";
import { DateTime } from "@/components/shared/date-time";
import { FilterBar, FilterSelect, optionsOf } from "@/components/shared/filters";
import { QueryView } from "@/components/shared/query-view";
import { SearchFilter } from "@/components/shared/search-filter";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { useIsAdmin, useMerchants, useSetMerchantStatus } from "@/hooks/use-staff";
import { useUrlParams } from "@/hooks/use-url-params";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/labels";
import type { StaffMerchant } from "@/types/services";

const STATUSES = ["active", "suspended"] as const;
const CATEGORIES = Object.keys(CATEGORY_LABELS) as (keyof typeof CATEGORY_LABELS)[];

export default function MerchantsView() {
  const url = useUrlParams();
  const isAdmin = useIsAdmin();
  const setStatus = useSetMerchantStatus();
  const filter = { search: url.get("q"), category: url.oneOf("category", CATEGORIES), status: url.oneOf("status", STATUSES) };
  const query = useMerchants({ ...filter, page: url.page, page_size: 10 });

  const columns: Column<StaffMerchant>[] = [
    { header: "Business", cell: (m) => m.business_name, className: "font-medium" },
    { header: "Code", cell: (m) => <span className="font-mono">{m.merchant_code}</span> },
    { header: "Category", cell: (m) => CATEGORY_LABELS[m.category] },
    { header: "Owner", cell: (m) => m.owner_name },
    { header: "Status", cell: (m) => <StatusBadge status={m.status} /> },
    { header: "Created", cell: (m) => <DateTime value={m.created_at} variant="date" /> },
  ];
  if (isAdmin) {
    columns.push({
      header: "Action",
      cell: (m) => {
        const active = m.status === "active";
        return (
          <ConfirmDialog
            trigger={<Button variant="outline" disabled={setStatus.isPending}>{active ? "Suspend" : "Activate"}</Button>}
            title={`${active ? "Suspend" : "Activate"} ${m.business_name}?`}
            description={active ? "Customers can't pay this business until it is activated again. It can still withdraw." : "Customers can pay this business again."}
            confirmLabel={active ? "Suspend" : "Activate"}
            destructive={active}
            onConfirm={() => setStatus.mutate({ merchant_id: m.merchant_id, status: active ? "suspended" : "active" })}
          />
        );
      },
    });
  }

  return (
    <>
      <FilterBar active={Object.values(filter).some(Boolean)} onClear={url.clear}>
        <SearchFilter label="Search" placeholder="Business, code or owner" value={filter.search} onChange={(v) => url.set({ q: v })} />
        <FilterSelect label="Category" value={filter.category} options={optionsOf(CATEGORY_LABELS)} onChange={(v) => url.set({ category: v })} />
        <FilterSelect label="Status" value={filter.status} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))} onChange={(v) => url.set({ status: v })} />
      </FilterBar>
      <QueryView query={query} errorTitle="Couldn't load merchants.">
        {(page) => (
          <PagedTable caption="Merchants" page={page} emptyMessage="No merchants match these filters"
            onPage={(p) => url.set({ page: String(p) })} rowKey={(m) => m.merchant_id} columns={columns} />
        )}
      </QueryView>
    </>
  );
}
