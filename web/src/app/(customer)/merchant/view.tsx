"use client";

import { useState } from "react";
import Link from "next/link";
import { Store, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { MoneyBarChart } from "@/components/shared/bar-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { StatCard } from "@/components/shared/stat-card";
import { TransactionList } from "@/components/shared/transaction-list";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMySales, useTransactions, useWallets } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { formatDate, lastDays } from "@/lib/dates";
import { addMoney, compareMoney } from "@/lib/money";
import type { MyMerchantSalesView } from "@/types/views";

export default function MerchantView() {
  const profile = useProfile();
  if (!profile.merchant_id) {
    return (
      <Card>
        <EmptyState icon={Store} message="You don't have a shop yet." action={<Button asChild><Link href="/merchant/register">Become a merchant</Link></Button>} />
      </Card>
    );
  }
  return <Dashboard />;
}

async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("Copied");
  } catch {
    toast.error("Couldn't copy. Select the text and copy it yourself.");
  }
}

function Dashboard() {
  const profile = useProfile();
  const wallets = useWallets();
  const sales = useMySales(true);
  const recent = useTransactions({ my_wallet_type: "merchant", page_size: 5 });
  const code = profile.merchant_code ?? "";
  const wallet = wallets.data?.find((w) => w.wallet_type === "merchant");

  return (
    <>
      <h2 className="text-base font-semibold">{profile.business_name}</h2>
      {profile.merchant_status === "suspended" && (
        <Alert variant="destructive" role="alert">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>Your business is suspended. Customers can&apos;t pay you, but you can still withdraw.</AlertTitle>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <QueryView query={wallets} errorTitle="Couldn't load your balance.">
          {() => wallet && (
            <Card>
              <CardContent className="flex h-full flex-col gap-1">
                <p className="text-[13px] font-medium text-muted-foreground">Merchant wallet, available</p>
                <p className="text-3xl font-semibold break-words"><Money amount={wallet.available_balance} /></p>
                {compareMoney(wallet.locked_balance, "0") > 0 && (
                  <p className="text-xs text-muted-foreground"><Money amount={wallet.locked_balance} /> on hold for withdrawals</p>
                )}
                <Button variant="outline" className="mt-2 self-start" asChild><Link href="/withdraw?wallet=merchant">Withdraw</Link></Button>
              </CardContent>
            </Card>
          )}
        </QueryView>
        <Card>
          <CardContent className="flex h-full flex-col gap-1">
            <p className="text-[13px] font-medium text-muted-foreground">Merchant code</p>
            <p className="font-mono text-3xl font-semibold break-all">{code}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => copy(code)}>Copy code</Button>
              <Button variant="outline" onClick={() => copy(`${window.location.origin}/pay?code=${code}`)}>Copy payment link</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <QueryView query={sales} errorTitle="Couldn't load your sales.">
        {(rows) => <Sales rows={rows} />}
      </QueryView>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent payments</h2>
          <Button variant="link" asChild><Link href="/transactions?wallet=merchant">View all</Link></Button>
        </div>
        <QueryView query={recent} errorTitle="Couldn't load payments.">
          {(page) => page.rows.length
            ? <TransactionList rows={page.rows} />
            : <Card><EmptyState message="No sales yet. Share your code to receive the first payment." /></Card>}
        </QueryView>
      </section>
    </>
  );
}

function Sales({ rows }: { rows: MyMerchantSalesView[] }) {
  const [showTable, setShowTable] = useState(false);
  const byDay = new Map(rows.map((r) => [r.sale_date, r]));
  const days = lastDays(30);
  const data = days.map((day) => ({ day, total: byDay.get(day)?.total_sales ?? "0.00", payments: Number(byDay.get(day)?.payments ?? 0) }));
  const today = data[data.length - 1];
  const count = data.reduce((sum, d) => sum + d.payments, 0);
  const payments = (n: number) => `${n} ${n === 1 ? "payment" : "payments"}`;
  const short = (day: string) => formatDate(`${day}T12:00:00+05:00`).replace(/ \d{4}$/, "");

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard label="Sales today" value={<Money amount={today.total} />} note={payments(today.payments)} />
        <StatCard label="Last 30 days" value={<Money amount={addMoney("0", ...data.map((d) => d.total))} />} note={payments(count)} />
      </div>
      <Card>
        <CardHeader><CardTitle>Sales per day, last 30 days</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <MoneyBarChart caption="Bar chart of sales per day. The same figures are in the table below."
            data={data.map((d) => ({ label: short(d.day), amount: d.total }))} />
          <Button variant="ghost" className="self-start" aria-expanded={showTable} onClick={() => setShowTable((v) => !v)}>
            {showTable ? "Hide table" : "Show as table"}
          </Button>
          {/* Always in the page for screen readers; visible on request. */}
          <div className={showTable ? "max-h-72 overflow-y-auto" : "sr-only"}>
            <Table>
              <caption className="sr-only">Sales per day</caption>
              <TableHeader>
                <TableRow><TableHead>Date</TableHead><TableHead className="text-right">Payments</TableHead><TableHead className="text-right">Total</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {[...data].reverse().map((d) => (
                  <TableRow key={d.day}>
                    <TableCell>{short(d.day)}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.payments}</TableCell>
                    <TableCell className="text-right"><Money amount={d.total} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
