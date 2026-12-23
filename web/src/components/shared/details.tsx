import type { ReactNode } from "react";

export type Detail = [label: string, value: ReactNode];

/** A definition list. Rows with no value are left out. */
export function Details({ items }: { items: (Detail | false | null | undefined)[] }) {
  return (
    <dl className="divide-y">
      {items.map(
        (item) =>
          item && item[1] != null && item[1] !== "" && (
            <div key={item[0]} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:justify-between sm:gap-4">
              <dt className="text-muted-foreground">{item[0]}</dt>
              <dd className="min-w-0 break-words sm:text-right">{item[1]}</dd>
            </div>
          ),
      )}
    </dl>
  );
}
