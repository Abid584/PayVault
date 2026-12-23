"use client";

import { Landmark } from "lucide-react";
import { AddBankDialog } from "@/components/customer/add-bank-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { QueryView } from "@/components/shared/query-view";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { useFundingSources } from "@/hooks/use-customer";

export default function BankAccountsView() {
  const accounts = useFundingSources();
  return (
    <>
      <PageHeader description="Accounts you can add money from and withdraw to."
        actions={accounts.data?.length ? <AddBankDialog /> : undefined} />
      <QueryView query={accounts} errorTitle="Couldn't load your bank accounts.">
        {(rows) =>
          rows.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((a) => (
                <li key={a.funding_source_id}>
                  <Card>
                    <CardContent className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold">{a.bank_name}</p>
                        {a.is_verified && <StatusBadge status="verified" />}
                      </div>
                      <p className="text-lg tabular-nums">•••• {a.account_last4}</p>
                      <p className="text-xs text-muted-foreground">Added <DateTime value={a.created_at} variant="date" /></p>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <Card><EmptyState icon={Landmark} message="No bank accounts yet" action={<AddBankDialog />} /></Card>
          )
        }
      </QueryView>
    </>
  );
}
