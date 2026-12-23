import { formatMoney } from "@/lib/money";
import { DIRECTION_LABELS, type Direction } from "@/lib/labels";
import { cn } from "@/lib/utils";

type MoneyProps = {
  amount: string;
  /** Adds + or − and, for money in, the success colour. */
  direction?: Direction;
  /** A failed transaction moved no money: muted and struck through. */
  failed?: boolean;
  className?: string;
};

export function Money({ amount, direction, failed, className }: MoneyProps) {
  const sign = direction === "in" ? "+" : direction === "out" ? "−" : "";
  return (
    <span
      className={cn(
        "whitespace-nowrap tabular-nums",
        direction === "in" && !failed && "text-success",
        failed && "text-muted-foreground line-through",
        className,
      )}
    >
      {direction && <span className="sr-only">{DIRECTION_LABELS[direction]}: </span>}
      {failed && <span className="sr-only">Failed, </span>}
      {sign && <span aria-hidden="true">{sign}</span>}
      {formatMoney(amount, { absolute: Boolean(direction) })}
    </span>
  );
}
