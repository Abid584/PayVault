import { formatDate, formatDateTime, formatMonth } from "@/lib/dates";

const FORMATS = { datetime: formatDateTime, date: formatDate, month: formatMonth };

export function DateTime({
  value,
  variant = "datetime",
  className,
}: {
  value: string;
  variant?: keyof typeof FORMATS;
  className?: string;
}) {
  return (
    <time dateTime={value} className={className}>
      {FORMATS[variant](value)}
    </time>
  );
}
