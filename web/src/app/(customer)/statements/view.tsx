"use client";

import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect } from "@/components/shared/filters";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useStatements } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { useUrlParams } from "@/hooks/use-url-params";
import { formatMonth, monthRange } from "@/lib/dates";
import { WALLET_TYPE_LABELS } from "@/lib/labels";

export default function StatementsView() {
  const isMerchant = !!useProfile().merchant_id;
  const url = useUrlParams();
  const query = useStatements();
  const wallet = (isMerchant && url.oneOf("wallet", ["user", "merchant"] as const)) || "user";

  return (
    <QueryView query={query} errorTitle="Couldn't load your statements.">
      {(all) => {
        const months = all.filter((s) => s.wallet_type === wallet).sort((a, b) => b.month.localeCompare(a.month));
        const chosen = months.find((s) => s.month === url.get("month")) ?? months[0];
        const range = chosen && monthRange(chosen.month);

        return (
          <>
            <div className="grid max-w-md grid-cols-2 gap-3">
              {isMerchant && (
                <FilterSelect label="Wallet" value={wallet} allLabel={null}
                  options={[{ value: "user", label: WALLET_TYPE_LABELS.user }, { value: "merchant", label: WALLET_TYPE_LABELS.merchant }]}
                  onChange={(v) => url.set({ wallet: v, month: undefined })} />
              )}
              {chosen && (
                <FilterSelect label="Month" value={chosen.month} allLabel={null}
                  options={months.map((s) => ({ value: s.month, label: formatMonth(s.month) }))}
                  onChange={(v) => url.set({ month: v, wallet: isMerchant ? wallet : undefined })} />
              )}
            </div>

            {!chosen ? (
              <Card><EmptyState icon={CalendarRange} message="Your first statement appears after your first completed transaction." /></Card>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard label="Opening balance" value={<Money amount={chosen.opening_balance} />} />
                  <StatCard label="Money in" value={<Money amount={chosen.money_in} />} />
                  <StatCard label="Money out" value={<Money amount={chosen.money_out} />} />
                  <StatCard label="Closing balance" value={<Money amount={chosen.closing_balance} />} />
                </div>
                <Button variant="outline" className="self-start bg-card" asChild>
                  <Link href={`/transactions?from=${range.from}&to=${range.to}${isMerchant ? `&wallet=${wallet}` : ""}`}>
                    View transactions for this month
                  </Link>
                </Button>
                <Card className="py-0">
                  <Table>
                    <caption className="sr-only">All monthly statements</caption>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Opening</TableHead>
                        <TableHead className="text-right">In</TableHead>
                        <TableHead className="text-right">Out</TableHead>
                        <TableHead className="text-right">Closing</TableHead>
                        <TableHead className="text-right">Entries</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {months.map((s) => (
                        <TableRow key={s.month}>
                          <TableCell>{formatMonth(s.month)}</TableCell>
                          <TableCell className="text-right"><Money amount={s.opening_balance} /></TableCell>
                          <TableCell className="text-right"><Money amount={s.money_in} /></TableCell>
                          <TableCell className="text-right"><Money amount={s.money_out} /></TableCell>
                          <TableCell className="text-right"><Money amount={s.closing_balance} /></TableCell>
                          <TableCell className="text-right tabular-nums">{s.entries}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              </>
            )}
          </>
        );
      }}
    </QueryView>
  );
}
