"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "@/lib/money";

export type BarPoint = { label: string; amount: string };

/**
 * One series of money per category. The numbers here only set bar heights;
 * every figure shown to the user is formatted from the original string.
 * Screen readers get `caption` and the table that each page renders beside it.
 */
export function MoneyBarChart({ data, caption }: { data: BarPoint[]; caption: string }) {
  const points = data.map((d) => ({ ...d, value: Number(d.amount) }));
  return (
    <figure>
      <figcaption className="sr-only">{caption}</figcaption>
      <div aria-hidden="true" className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tickLine={false} stroke="var(--border)" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} minTickGap={16} />
            <YAxis width={44} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))} />
            <Tooltip cursor={{ fill: "var(--muted)" }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as (BarPoint & { value: number }) | undefined;
                return active && point ? (
                  <div className="rounded-md border bg-card px-3 py-2 text-[13px] shadow-sm">
                    <p className="text-muted-foreground">{point.label}</p>
                    <p className="font-semibold tabular-nums">{formatMoney(point.amount)}</p>
                  </div>
                ) : null;
              }} />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
