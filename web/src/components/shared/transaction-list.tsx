"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TXN_TYPE_LABELS } from "@/lib/labels";
import type { MyTransactionView } from "@/types/views";
import { DateTime } from "./date-time";
import { Money } from "./money";
import { StatusBadge } from "./status-badge";

export const counterparty = (t: MyTransactionView) => (t.direction === "out" ? t.receiver : t.sender);

/** "Type · note", without repeating the type when the note already starts with it. */
const detail = (t: MyTransactionView) => {
  const type = TXN_TYPE_LABELS[t.txn_type];
  return t.description?.startsWith(`${type}:`) ? t.description : [type, t.description].filter(Boolean).join(" · ");
};

/** A table from 768px, cards below it. The whole row or card opens the detail page. */
export function TransactionList({ rows }: { rows: MyTransactionView[] }) {
  const router = useRouter();
  const href = (t: MyTransactionView) => `/transactions/${t.txn_ref}`;

  return (
    <>
      <div className="hidden rounded-lg border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((t) => (
              <TableRow key={`${t.txn_ref}-${t.my_wallet_id}`} className="cursor-pointer" onClick={() => router.push(href(t))}>
                <TableCell className="whitespace-nowrap text-muted-foreground"><DateTime value={t.created_at} variant="date" /></TableCell>
                <TableCell className="w-full whitespace-normal">
                  <Link href={href(t)} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline">{counterparty(t)}</Link>
                  <p className="text-xs break-words text-muted-foreground">{detail(t)}</p>
                </TableCell>
                <TableCell><StatusBadge status={t.status} /></TableCell>
                <TableCell className="text-right"><Money amount={t.amount} direction={t.direction} failed={t.status === "failed"} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((t) => (
          <li key={`${t.txn_ref}-${t.my_wallet_id}`}>
            <Link href={href(t)} className="flex flex-col gap-2 rounded-lg border bg-card p-3">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{counterparty(t)}</span>
                  <span className="block truncate text-xs text-muted-foreground">{detail(t)}</span>
                </span>
                <Money amount={t.amount} direction={t.direction} failed={t.status === "failed"} />
              </span>
              <span className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <DateTime value={t.created_at} variant="date" />
                <StatusBadge status={t.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
