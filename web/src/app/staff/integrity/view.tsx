"use client";

import { useState } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { DataTable } from "@/components/shared/data-table";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterInput } from "@/components/shared/filters";
import { Money } from "@/components/shared/money";
import { Loading, QueryView } from "@/components/shared/query-view";
import { SubmitButton } from "@/components/shared/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useIntegrity, useIsAdmin, useSnapshots, useTakeSnapshot } from "@/hooks/use-staff";
import { karachiDate, lastDays } from "@/lib/dates";
import { WALLET_TYPE_LABELS } from "@/lib/labels";

const CHECKS = [
  { key: "balance_vs_ledger", title: "Stored balances match the ledger", view: "v_check_balance_vs_ledger" },
  { key: "unbalanced_txns", title: "Every transaction has equal debit and credit", view: "v_check_unbalanced_txns" },
  { key: "money_conservation", title: "No money was created or lost", view: "v_check_money_conservation" },
] as const;

export default function IntegrityView() {
  const checks = useIntegrity();

  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground" aria-live="polite">
          {checks.dataUpdatedAt ? <>Last run <DateTime value={new Date(checks.dataUpdatedAt).toISOString()} /></> : "Running the checks…"}
        </p>
        <SubmitButton type="button" variant="outline" pending={checks.isFetching} onClick={() => checks.refetch()}>Run checks again</SubmitButton>
      </div>

      <QueryView query={checks} errorTitle="Couldn't run the checks." skeleton={<Loading rows={3} />}>
        {(result) => (
          <div className="grid gap-3 lg:grid-cols-3">
            {CHECKS.map((check) => {
              const rows: object[] = result[check.key];
              const passed = rows.length === 0;
              const Icon = passed ? CircleCheck : TriangleAlert;
              return (
                <Card key={check.key}>
                  <CardHeader>
                    <CardTitle>{check.title}</CardTitle>
                    <p className="font-mono text-xs break-all text-muted-foreground">{check.view}</p>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    <p className={`flex items-center gap-2 text-lg font-semibold ${passed ? "text-success" : "text-failed"}`}>
                      <Icon aria-hidden="true" className="size-5" />
                      {rows.length === 1 ? "1 problem" : `${rows.length} problems`}
                    </p>
                    {!passed && (
                      <ul className="max-h-48 overflow-auto font-mono text-xs">
                        {rows.map((row, i) => <li key={i} className="break-all">{JSON.stringify(row)}</li>)}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </QueryView>

      <Snapshots />
    </>
  );
}

function Snapshots() {
  const isAdmin = useIsAdmin();
  const [yesterday] = useState(() => lastDays(2)[0]);
  const [date, setDate] = useState(yesterday);
  const today = karachiDate(new Date());
  const valid = date !== "" && date <= today;
  const query = useSnapshots(date);
  const take = useTakeSnapshot();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">Daily balance snapshots</h2>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="sm:w-56">
          <FilterInput label="Snapshot date" type="date" value={date} max={today} onChange={(v) => setDate(v ?? "")} />
        </div>
        {isAdmin && (
          <SubmitButton type="button" pending={take.isPending} disabled={!valid} onClick={() => take.mutate(date)}>Take snapshot</SubmitButton>
        )}
      </div>
      {!valid ? (
        <p role="alert" className="text-xs text-destructive">Choose a date that is not in the future.</p>
      ) : (
        <QueryView query={query} errorTitle="Couldn't load the snapshot.">
          {(rows) =>
            rows.length ? (
              <DataTable caption="Balances at the end of the chosen day" rows={rows} rowKey={(s) => s.wallet_id}
                columns={[
                  { header: "Wallet", cell: (s) => `#${s.wallet_id} ${s.wallet_owner}` },
                  { header: "Type", cell: (s) => WALLET_TYPE_LABELS[s.wallet_type] },
                  { header: "Closing balance", right: true, cell: (s) => <Money amount={s.closing_balance} /> },
                  { header: "In", right: true, cell: (s) => <Money amount={s.total_in} /> },
                  { header: "Out", right: true, cell: (s) => <Money amount={s.total_out} /> },
                ]} />
            ) : <Card><EmptyState message="No snapshot for this date." /></Card>
          }
        </QueryView>
      )}
    </section>
  );
}
