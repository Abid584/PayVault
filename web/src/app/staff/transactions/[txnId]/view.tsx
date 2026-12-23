"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import { Details } from "@/components/shared/details";
import { EmptyState } from "@/components/shared/empty-state";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { StatusBadge } from "@/components/shared/status-badge";
import { ReverseDialog } from "@/components/staff/reverse-dialog";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsAdmin, useStaffTransaction } from "@/hooks/use-staff";
import { TXN_TYPE_LABELS } from "@/lib/labels";
import { addMoney, compareMoney } from "@/lib/money";
import type { StaffTransactionDetail } from "@/types/services";
import type { TransactionHistoryView } from "@/types/views";

export default function TransactionView() {
  const { txnId } = useParams<{ txnId: string }>();
  const query = useStaffTransaction(txnId);
  const [outcome, setOutcome] = useState<TransactionHistoryView | null>(null);

  return (
    <>
      <Button variant="link" className="self-start px-0" asChild><Link href="/staff/transactions">← All transactions</Link></Button>
      {outcome && (
        <Alert variant={outcome.status === "failed" ? "destructive" : "default"} role="status">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>
            {outcome.status === "failed" ? `The reversal failed: ${outcome.failure_reason}. You can try again later. ` : "Reversal posted. "}
            <Link className="underline" href={`/staff/transactions/${outcome.txn_id}`} onClick={() => setOutcome(null)}>
              View transaction #{outcome.txn_id}
            </Link>
          </AlertTitle>
        </Alert>
      )}
      <QueryView query={query} errorTitle="Couldn't load this transaction.">
        {(txn) =>
          txn ? <Transaction txn={txn} onReversed={setOutcome} /> : (
            <Card><EmptyState message="This transaction doesn't exist." action={<Button asChild><Link href="/staff/transactions">Back to transactions</Link></Button>} /></Card>
          )
        }
      </QueryView>
    </>
  );
}

function Transaction({ txn, onReversed }: { txn: StaffTransactionDetail; onReversed: (result: TransactionHistoryView) => void }) {
  const isAdmin = useIsAdmin();
  const canReverse =
    isAdmin && txn.status === "success" && (txn.txn_type === "transfer" || txn.txn_type === "merchant_payment") && !txn.reversed_by_txn_ref;
  const debits = addMoney("0", ...txn.ledger_entries.filter((e) => e.direction === "D").map((e) => e.amount));
  const credits = addMoney("0", ...txn.ledger_entries.filter((e) => e.direction === "C").map((e) => e.amount));
  const equal = compareMoney(debits, credits) === 0;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            Transaction #{txn.txn_id}
            <StatusBadge status={txn.status} />
            {txn.reversed_by_txn_ref && <StatusBadge status="reversed" />}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-4">
          <div className="w-full">
            <Details
              items={[
                ["Type", TXN_TYPE_LABELS[txn.txn_type]],
                ["Amount", <Money key="a" amount={txn.amount} failed={txn.status === "failed"} />],
                ["From", `${txn.sender} (wallet #${txn.from_wallet_id})`],
                ["To", `${txn.receiver} (wallet #${txn.to_wallet_id})`],
                ["Started by user", txn.initiated_by ? `#${txn.initiated_by}` : null],
                txn.bank_name ? ["Bank", `${txn.bank_name} •••• ${txn.account_last4}`] : null,
                ["Bank reference", txn.external_ref],
                ["Note", txn.description],
                ["Failure reason", txn.failure_reason],
                ["Created", <DateTime key="c" value={txn.created_at} />],
                txn.completed_at ? ["Completed", <DateTime key="d" value={txn.completed_at} />] : null,
                ["Reference", <span key="r" className="font-mono text-xs break-all">{txn.txn_ref}</span>],
                ["Reverses", txn.reverses_txn_ref && <RefLink key="x" txnRef={txn.reverses_txn_ref} />],
                ["Reversed by", txn.reversed_by_txn_ref && <RefLink key="y" txnRef={txn.reversed_by_txn_ref} />],
              ]}
            />
          </div>
          {canReverse && <ReverseDialog txnId={txn.txn_id} onDone={onReversed} />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Ledger entries</CardTitle></CardHeader>
        <CardContent>
          {txn.ledger_entries.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Entry</TableHead>
                  <TableHead>Wallet owner</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                  <TableHead className="text-right">Balance after</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {txn.ledger_entries.map((e) => (
                  <TableRow key={e.entry_id}>
                    <TableCell>#{e.entry_id}</TableCell>
                    <TableCell>{e.wallet_owner}</TableCell>
                    <TableCell className="text-right">{e.direction === "D" && <Money amount={e.amount} />}</TableCell>
                    <TableCell className="text-right">{e.direction === "C" && <Money amount={e.amount} />}</TableCell>
                    <TableCell className="text-right"><Money amount={e.balance_after} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2}>{equal ? "Debits = credits" : "Debits do not equal credits"}</TableCell>
                  <TableCell className="text-right"><Money amount={debits} /></TableCell>
                  <TableCell className="text-right"><Money amount={credits} /></TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          ) : (
            <p className="text-muted-foreground">No ledger entries, because no money moved.</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}

/** Staff pages are addressed by id, so a reference link goes through the search. */
function RefLink({ txnRef }: { txnRef: string }) {
  return <Link className="font-mono text-xs break-all text-primary underline" href={`/staff/transactions?q=${txnRef}`}>{txnRef}</Link>;
}
