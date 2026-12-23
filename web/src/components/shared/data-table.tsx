"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Page } from "@/types/services";
import { cn } from "@/lib/utils";
import { EmptyState } from "./empty-state";
import { Pagination } from "./pagination";

export type Column<T> = { header: string; cell: (row: T) => ReactNode; right?: boolean; className?: string };

type DataTableProps<T> = {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** The first cell becomes a link and the whole row opens it. */
  rowHref?: (row: T) => string;
  /** The first cell becomes a button and the whole row calls it. */
  onOpen?: (row: T) => void;
};

/** A staff table. It scrolls sideways inside its own card, never the page. */
export function DataTable<T>({ caption, columns, rows, rowKey, rowHref, onOpen }: DataTableProps<T>) {
  const router = useRouter();
  const clickable = !!(rowHref || onOpen);

  return (
    <Card className="py-0">
      <Table>
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow>
            {columns.map((c) => <TableHead key={c.header} className={cn(c.right && "text-right")}>{c.header}</TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={rowKey(row)} className={cn(clickable && "cursor-pointer")}
              onClick={clickable ? () => (rowHref ? router.push(rowHref(row)) : onOpen?.(row)) : undefined}>
              {columns.map((column, i) => (
                <TableCell key={column.header} className={cn(column.right && "text-right", column.className)}>
                  {i === 0 && rowHref ? (
                    <Link href={rowHref(row)} onClick={(e) => e.stopPropagation()} className="inline-flex min-h-8 items-center font-medium text-primary underline-offset-4 hover:underline">
                      {column.cell(row)}
                    </Link>
                  ) : i === 0 && onOpen ? (
                    <button type="button" className="min-h-8 font-medium text-primary underline-offset-4 hover:underline"
                      onClick={(e) => { e.stopPropagation(); onOpen(row); }}>
                      {column.cell(row)}
                    </button>
                  ) : column.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

/** A table of one server page, with its empty state and pagination. */
export function PagedTable<T>({ page, emptyMessage, onPage, ...table }: Omit<DataTableProps<T>, "rows"> & {
  page: Page<T>;
  emptyMessage: string;
  onPage: (page: number) => void;
}) {
  if (!page.total) return <Card><EmptyState message={emptyMessage} /></Card>;
  return (
    <>
      <DataTable {...table} rows={page.rows} />
      <Pagination total={page.total} page={page.page} pageSize={page.page_size} onPage={onPage} />
    </>
  );
}
