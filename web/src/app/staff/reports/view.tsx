"use client";

import { MoneyBarChart } from "@/components/shared/bar-chart";
import { DataTable } from "@/components/shared/data-table";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { DateOrderError, FilterBar, FilterInput, FilterSelect } from "@/components/shared/filters";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMerchantSales, useMonthlyStatements, useTopSpenders } from "@/hooks/use-staff";
import { useUrlParams } from "@/hooks/use-url-params";
import { formatMonth } from "@/lib/dates";
import { WALLET_TYPE_LABELS } from "@/lib/labels";
import { addMoney } from "@/lib/money";

const TABS = ["spenders", "sales", "statements"] as const;

const unique = (values: string[]) => [...new Set(values)];
const none = (message: string) => <Card><EmptyState message={message} /></Card>;

export default function ReportsView() {
  const url = useUrlParams();
  const tab = url.oneOf("tab", TABS) ?? "spenders";

  return (
    <Tabs value={tab} onValueChange={(v) => url.set({ tab: v, month: undefined, from: undefined, to: undefined, merchant: undefined, type: undefined })}>
      <TabsList className="max-w-full overflow-x-auto">
        <TabsTrigger value="spenders">Top spenders</TabsTrigger>
        <TabsTrigger value="sales">Merchant sales</TabsTrigger>
        <TabsTrigger value="statements">Monthly statements</TabsTrigger>
      </TabsList>
      <TabsContent value="spenders" className="flex flex-col gap-4"><TopSpenders /></TabsContent>
      <TabsContent value="sales" className="flex flex-col gap-4"><MerchantSales /></TabsContent>
      <TabsContent value="statements" className="flex flex-col gap-4"><Statements /></TabsContent>
    </Tabs>
  );
}

function MonthFilter({ months, value }: { months: string[]; value: string }) {
  const url = useUrlParams();
  return (
    <FilterSelect label="Month" value={value} allLabel={null}
      options={months.map((m) => ({ value: m, label: formatMonth(m) }))} onChange={(v) => url.set({ month: v })} />
  );
}

function TopSpenders() {
  const url = useUrlParams();
  const query = useTopSpenders();
  return (
    <QueryView query={query} errorTitle="Couldn't load the report.">
      {(all) => {
        const months = unique(all.map((r) => r.month)).sort().reverse();
        if (!months.length) return none("No spending yet");
        const month = months.find((m) => m === url.get("month")) ?? months[0];
        const rows = all.filter((r) => r.month === month).sort((a, b) => Number(a.spend_rank) - Number(b.spend_rank));
        return (
          <>
            <div className="max-w-xs"><MonthFilter months={months} value={month} /></div>
            <DataTable caption={`Top spenders, ${formatMonth(month)}`} rows={rows} rowKey={(r) => r.full_name}
              columns={[
                { header: "Rank", cell: (r) => r.spend_rank },
                { header: "Name", cell: (r) => r.full_name },
                { header: "Total", right: true, cell: (r) => <Money amount={r.total_spent} /> },
                { header: "Payments", right: true, cell: (r) => r.payments },
                {
                  header: "Share of month",
                  cell: (r) => (
                    <span className="flex min-w-32 items-center gap-2">
                      <Progress value={Number(r.pct_of_month)} className="h-2" aria-hidden="true" />
                      <span className="tabular-nums">{r.pct_of_month}%</span>
                    </span>
                  ),
                },
              ]} />
          </>
        );
      }}
    </QueryView>
  );
}

function MerchantSales() {
  const url = useUrlParams();
  const query = useMerchantSales();
  const from = url.get("from");
  const to = url.get("to");
  const merchant = url.get("merchant");

  return (
    <QueryView query={query} errorTitle="Couldn't load the report.">
      {(all) => {
        const businesses = [...new Map(all.map((r) => [r.merchant_id, r.business_name]))];
        const rows = all
          .filter((r) => (!merchant || r.merchant_id === merchant) && (!from || r.sale_date >= from) && (!to || r.sale_date <= to))
          .sort((a, b) => b.sale_date.localeCompare(a.sale_date) || a.business_name.localeCompare(b.business_name));
        const totals = unique(rows.map((r) => r.business_name)).map((name) => ({
          label: name,
          amount: addMoney("0", ...rows.filter((r) => r.business_name === name).map((r) => r.total_sales)),
        }));
        return (
          <>
            <FilterBar active={!!(from || to || merchant)} onClear={() => url.set({ from: undefined, to: undefined, merchant: undefined })}>
              <FilterInput label="From date" type="date" value={from} onChange={(v) => url.set({ from: v })} />
              <FilterInput label="To date" type="date" value={to} onChange={(v) => url.set({ to: v })} />
              <FilterSelect label="Merchant" value={merchant} options={businesses.map(([value, label]) => ({ value, label }))}
                onChange={(v) => url.set({ merchant: v })} />
            </FilterBar>
            <DateOrderError from={from} to={to} />
            {!rows.length ? none("No sales match these filters") : (
              <>
                <Card>
                  <CardHeader><CardTitle>Total per business</CardTitle></CardHeader>
                  <CardContent>
                    <MoneyBarChart caption="Bar chart of total sales per business" data={totals} />
                    <ul className="mt-2 text-[13px]">
                      {totals.map((t) => <li key={t.label}>{t.label}: <Money amount={t.amount} /></li>)}
                    </ul>
                  </CardContent>
                </Card>
                <DataTable caption="Merchant sales per day" rows={rows} rowKey={(r) => `${r.merchant_id}-${r.sale_date}`}
                  columns={[
                    { header: "Date", cell: (r) => <DateTime value={`${r.sale_date}T12:00:00+05:00`} variant="date" /> },
                    { header: "Business", cell: (r) => r.business_name },
                    { header: "Payments", right: true, cell: (r) => r.payments },
                    { header: "Total", right: true, cell: (r) => <Money amount={r.total_sales} /> },
                    { header: "Average", right: true, cell: (r) => <Money amount={r.avg_payment} /> },
                  ]} />
              </>
            )}
          </>
        );
      }}
    </QueryView>
  );
}

function Statements() {
  const url = useUrlParams();
  const query = useMonthlyStatements();
  const type = url.oneOf("type", ["user", "merchant", "system"] as const);

  return (
    <QueryView query={query} errorTitle="Couldn't load the report.">
      {(all) => {
        const months = unique(all.map((r) => r.month)).sort().reverse();
        if (!months.length) return none("No statements yet");
        const month = months.find((m) => m === url.get("month")) ?? months[0];
        const rows = all
          .filter((r) => r.month === month && (!type || r.wallet_type === type))
          .sort((a, b) => Number(a.wallet_id) - Number(b.wallet_id));
        return (
          <>
            <div className="grid max-w-md grid-cols-2 gap-3">
              <MonthFilter months={months} value={month} />
              <FilterSelect label="Wallet type" value={type}
                options={(["user", "merchant", "system"] as const).map((t) => ({ value: t, label: WALLET_TYPE_LABELS[t] }))}
                onChange={(v) => url.set({ type: v })} />
            </div>
            {!rows.length ? none("No wallets match these filters") : (
              <DataTable caption={`Monthly statements, ${formatMonth(month)}`} rows={rows} rowKey={(r) => r.wallet_id}
                columns={[
                  { header: "Name", cell: (r) => r.full_name ?? "BANK_SETTLEMENT" },
                  { header: "Wallet", cell: (r) => WALLET_TYPE_LABELS[r.wallet_type] },
                  { header: "Opening", right: true, cell: (r) => <Money amount={r.opening_balance} /> },
                  { header: "In", right: true, cell: (r) => <Money amount={r.money_in} /> },
                  { header: "Out", right: true, cell: (r) => <Money amount={r.money_out} /> },
                  { header: "Closing", right: true, cell: (r) => <Money amount={r.closing_balance} /> },
                ]} />
            )}
          </>
        );
      }}
    </QueryView>
  );
}
