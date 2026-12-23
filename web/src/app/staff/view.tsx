"use client";

import Link from "next/link";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import { Money } from "@/components/shared/money";
import { Loading, QueryView } from "@/components/shared/query-view";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuditLog, useIntegrity, useIsAdmin, useOverview } from "@/hooks/use-staff";
import { auditSummary } from "@/lib/audit";

export default function OverviewView() {
  const isAdmin = useIsAdmin();
  const overview = useOverview();
  const integrity = useIntegrity();
  const audit = useAuditLog({ page_size: 5 });

  return (
    <>
      {!isAdmin && <p className="rounded-md bg-reversed-bg px-3 py-2 text-reversed">Read-only access</p>}

      <QueryView query={overview} errorTitle="Couldn't load the figures." skeleton={<Loading rows={2} className="h-28" />}>
        {(o) => (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Active users" value={o.active_users} />
            <StatCard label="Active merchants" value={o.active_merchants} />
            <StatCard label="Successful today" value={o.successful_today_count} note={<><Money amount={o.successful_today_amount} /> moved</>} />
            <StatCard label="Pending withdrawals" value={o.pending_withdrawals} />
            <StatCard label="Failed today" value={o.failed_today} />
            <QueryView query={integrity} errorTitle="Couldn't run the checks." skeleton={<Loading rows={1} className="h-28" />}>
              {(r) => {
                const problems = r.balance_vs_ledger.length + r.unbalanced_txns.length + r.money_conservation.length;
                return (
                  <Card>
                    <CardContent className="flex flex-col gap-1">
                      <p className="text-[13px] font-medium text-muted-foreground">Integrity</p>
                      <p className={`flex items-center gap-2 text-lg font-semibold ${problems ? "text-failed" : "text-success"}`}>
                        {problems ? <TriangleAlert aria-hidden="true" className="size-5" /> : <CircleCheck aria-hidden="true" className="size-5" />}
                        {problems ? `${problems} problems found` : "All 3 checks passed"}
                      </p>
                      <Link href="/staff/integrity" className="text-primary underline underline-offset-4">View checks</Link>
                    </CardContent>
                  </Card>
                );
              }}
            </QueryView>
          </div>
        )}
      </QueryView>

      <Card>
        <CardHeader><CardTitle>Recent audit entries</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <QueryView query={audit} errorTitle="Couldn't load the audit log.">
            {(page) => (
              <ul className="divide-y">
                {page.rows.map((row) => (
                  <li key={row.audit_id} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between sm:gap-4">
                    <span className="min-w-0 break-words">
                      <span className="font-mono text-xs">{row.table_name} #{row.record_id}</span> {auditSummary(row)}
                    </span>
                    <span className="shrink-0 text-muted-foreground"><DateTime value={row.changed_at} /></span>
                  </li>
                ))}
              </ul>
            )}
          </QueryView>
          <Button variant="outline" className="self-start" asChild><Link href="/staff/audit-log">Open audit log</Link></Button>
        </CardContent>
      </Card>
    </>
  );
}
