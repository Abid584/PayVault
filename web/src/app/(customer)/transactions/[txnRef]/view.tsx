"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { BankSimulationPanel } from "@/components/customer/bank-simulation-panel";
import { CopyButton } from "@/components/shared/copy-button";
import { DateTime } from "@/components/shared/date-time";
import { Details } from "@/components/shared/details";
import { EmptyState } from "@/components/shared/empty-state";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useTransaction } from "@/hooks/use-customer";
import { TXN_TYPE_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { MyTransactionView } from "@/types/views";

export default function TransactionView() {
  const { txnRef } = useParams<{ txnRef: string }>();
  const query = useTransaction(txnRef);

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      <Button variant="link" className="self-start px-0" asChild><Link href="/transactions">← All transactions</Link></Button>
      <QueryView query={query} errorTitle="Couldn't load this transaction.">
        {(txn) =>
          txn ? <Transaction txn={txn} /> : (
            <Card>
              <EmptyState message="This transaction doesn't exist or isn't yours." action={<Button asChild><Link href="/transactions">Back to transactions</Link></Button>} />
            </Card>
          )
        }
      </QueryView>
    </div>
  );
}

function Timeline({ txn }: { txn: MyTransactionView }) {
  const done = txn.status !== "processing";
  const steps = [
    { label: "Requested", reached: true, tone: "bg-primary" },
    { label: "Processing", reached: true, tone: done ? "bg-primary" : "bg-processing" },
    { label: txn.status === "failed" ? "Failed" : "Completed", reached: done, tone: txn.status === "failed" ? "bg-failed" : "bg-success" },
  ];
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Status timeline">
      {steps.map((step) => (
        <li key={step.label} className="flex flex-col gap-1.5" aria-current={step.reached ? undefined : "false"}>
          <span aria-hidden="true" className={cn("h-1.5 rounded-full", step.reached ? step.tone : "bg-muted")} />
          <span className={cn("text-xs", !step.reached && "text-muted-foreground")}>
            {step.label}<span className="sr-only">{step.reached ? ", done" : ", not yet"}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Transaction({ txn }: { txn: MyTransactionView }) {
  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col items-center gap-2 text-center">
            <Money amount={txn.amount} direction={txn.direction} failed={txn.status === "failed"} className="text-3xl font-semibold" />
            <StatusBadge status={txn.status} />
          </div>
          <Timeline txn={txn} />

          {txn.status === "failed" && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertTitle>{txn.failure_reason}</AlertTitle>
              <AlertDescription>No money was moved.</AlertDescription>
            </Alert>
          )}
          {txn.reversed_by_txn_ref && (
            <p className="rounded-md bg-reversed-bg px-3 py-2 text-reversed">
              This transaction was reversed. <Link className="underline" href={`/transactions/${txn.reversed_by_txn_ref}`}>View the reversal</Link>
            </p>
          )}
          {txn.reverses_txn_ref && (
            <p className="rounded-md bg-reversed-bg px-3 py-2 text-reversed">
              This reverses an earlier transaction. <Link className="underline" href={`/transactions/${txn.reverses_txn_ref}`}>View the original</Link>
            </p>
          )}

          <Details
            items={[
              ["Type", TXN_TYPE_LABELS[txn.txn_type]],
              ["From", txn.sender],
              ["To", txn.receiver],
              txn.bank_name ? ["Bank", `${txn.bank_name} •••• ${txn.account_last4}`] : null,
              ["Bank reference", txn.external_ref],
              ["Note", txn.description],
              ["Created", <DateTime key="c" value={txn.created_at} />],
              txn.completed_at ? ["Completed", <DateTime key="d" value={txn.completed_at} />] : null,
              txn.balance_after ? ["Balance after", <Money key="b" amount={txn.balance_after} />] : null,
              ["Reference", (
                <span key="r" className="inline-flex items-center gap-1">
                  <span className="font-mono text-xs break-all">{txn.txn_ref}</span>
                  <CopyButton value={txn.txn_ref} label="Copy transaction reference" />
                </span>
              )],
            ]}
          />
        </CardContent>
      </Card>
      {txn.txn_type === "withdrawal" && txn.status === "processing" && <BankSimulationPanel txnId={txn.txn_id} />}
    </>
  );
}
