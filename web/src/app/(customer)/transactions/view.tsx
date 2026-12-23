"use client";

import Link from "next/link";
import { DateOrderError, FilterBar, FilterInput, FilterSelect, optionsOf } from "@/components/shared/filters";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { QueryView } from "@/components/shared/query-view";
import { TransactionList } from "@/components/shared/transaction-list";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTransactions } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { useUrlParams } from "@/hooks/use-url-params";
import { DIRECTION_LABELS, TXN_STATUS_LABELS, TXN_TYPE_LABELS } from "@/lib/labels";

const TYPES = Object.keys(TXN_TYPE_LABELS) as (keyof typeof TXN_TYPE_LABELS)[];
const STATUSES = Object.keys(TXN_STATUS_LABELS) as (keyof typeof TXN_STATUS_LABELS)[];

export default function TransactionsView() {
  const isMerchant = !!useProfile().merchant_id;
  const url = useUrlParams();

  const filter = {
    my_wallet_type: isMerchant ? url.oneOf("wallet", ["user", "merchant"] as const) : undefined,
    txn_type: url.oneOf("type", TYPES),
    status: url.oneOf("status", STATUSES),
    direction: url.oneOf("direction", ["in", "out"] as const),
    date_from: url.get("from"),
    date_to: url.get("to"),
  };
  const filtered = Object.values(filter).some(Boolean);
  const badDates = !!filter.date_from && !!filter.date_to && filter.date_from > filter.date_to;
  const query = useTransactions({ ...filter, page: url.page, page_size: 10 });

  return (
    <>
      {isMerchant && (
        <Tabs value={filter.my_wallet_type ?? "all"} onValueChange={(v) => url.set({ wallet: v === "all" ? undefined : v })}>
          <TabsList>
            <TabsTrigger value="all">All wallets</TabsTrigger>
            <TabsTrigger value="user">Personal</TabsTrigger>
            <TabsTrigger value="merchant">Merchant</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      <FilterBar active={filtered} onClear={url.clear}>
        <FilterSelect label="Type" value={filter.txn_type} options={optionsOf(TXN_TYPE_LABELS)} onChange={(v) => url.set({ type: v })} />
        <FilterSelect label="Status" value={filter.status} options={optionsOf(TXN_STATUS_LABELS)} onChange={(v) => url.set({ status: v })} />
        <FilterSelect label="Direction" value={filter.direction} options={optionsOf(DIRECTION_LABELS)} onChange={(v) => url.set({ direction: v })} />
        <FilterInput label="From date" type="date" value={filter.date_from} onChange={(v) => url.set({ from: v })} />
        <FilterInput label="To date" type="date" value={filter.date_to} onChange={(v) => url.set({ to: v })} />
      </FilterBar>
      <DateOrderError from={filter.date_from} to={filter.date_to} />

      {!badDates && (
        <QueryView query={query} errorTitle="Couldn't load transactions.">
          {(page) =>
            page.total ? (
              <>
                <TransactionList rows={page.rows} />
                <Pagination total={page.total} page={page.page} pageSize={page.page_size} onPage={(p) => url.set({ page: String(p) })} />
              </>
            ) : (
              <Card>
                {filtered ? (
                  <EmptyState message="No transactions match these filters" action={<Button variant="outline" onClick={url.clear}>Clear filters</Button>} />
                ) : (
                  <EmptyState message="No transactions yet" action={<Button asChild><Link href="/add-money">Add money</Link></Button>} />
                )}
              </Card>
            )
          }
        </QueryView>
      )}
    </>
  );
}
