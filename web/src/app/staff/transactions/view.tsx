"use client";

import { PagedTable } from "@/components/shared/data-table";
import { DateTime } from "@/components/shared/date-time";
import { DateOrderError, FilterBar, FilterInput, FilterSelect, optionsOf } from "@/components/shared/filters";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { SearchFilter } from "@/components/shared/search-filter";
import { StatusBadge } from "@/components/shared/status-badge";
import { useStaffTransactions } from "@/hooks/use-staff";
import { useUrlParams } from "@/hooks/use-url-params";
import { TXN_STATUS_LABELS, TXN_TYPE_LABELS } from "@/lib/labels";

const TYPES = Object.keys(TXN_TYPE_LABELS) as (keyof typeof TXN_TYPE_LABELS)[];
const STATUSES = Object.keys(TXN_STATUS_LABELS) as (keyof typeof TXN_STATUS_LABELS)[];

export default function TransactionsView() {
  const url = useUrlParams();
  const filter = {
    search: url.get("q"),
    txn_type: url.oneOf("type", TYPES),
    status: url.oneOf("status", STATUSES),
    date_from: url.get("from"),
    date_to: url.get("to"),
  };
  const badDates = !!filter.date_from && !!filter.date_to && filter.date_from > filter.date_to;
  const query = useStaffTransactions({ ...filter, page: url.page, page_size: 20 });

  return (
    <>
      <FilterBar active={Object.values(filter).some(Boolean)} onClear={url.clear}>
        <SearchFilter label="ID or reference" placeholder="Exact txn_id or txn_ref" value={filter.search} onChange={(v) => url.set({ q: v })} />
        <FilterSelect label="Type" value={filter.txn_type} options={optionsOf(TXN_TYPE_LABELS)} onChange={(v) => url.set({ type: v })} />
        <FilterSelect label="Status" value={filter.status} options={optionsOf(TXN_STATUS_LABELS)} onChange={(v) => url.set({ status: v })} />
        <FilterInput label="From date" type="date" value={filter.date_from} onChange={(v) => url.set({ from: v })} />
        <FilterInput label="To date" type="date" value={filter.date_to} onChange={(v) => url.set({ to: v })} />
      </FilterBar>
      <DateOrderError from={filter.date_from} to={filter.date_to} />

      {!badDates && (
        <QueryView query={query} errorTitle="Couldn't load transactions.">
          {(page) => (
            <PagedTable caption="All transactions" page={page} emptyMessage="No transactions match these filters"
              onPage={(p) => url.set({ page: String(p) })} rowKey={(t) => t.txn_id} rowHref={(t) => `/staff/transactions/${t.txn_id}`}
              columns={[
                { header: "ID", cell: (t) => `#${t.txn_id}` },
                { header: "Date", cell: (t) => <DateTime value={t.created_at} /> },
                { header: "Type", cell: (t) => TXN_TYPE_LABELS[t.txn_type] },
                { header: "From", cell: (t) => t.sender },
                { header: "To", cell: (t) => t.receiver },
                { header: "Amount", right: true, cell: (t) => <Money amount={t.amount} failed={t.status === "failed"} /> },
                {
                  header: "Status",
                  cell: (t) => (
                    <span className="flex gap-1">
                      <StatusBadge status={t.status} />
                      {t.reversed_by_txn_ref && <StatusBadge status="reversed" />}
                    </span>
                  ),
                },
              ]} />
          )}
        </QueryView>
      )}
    </>
  );
}
