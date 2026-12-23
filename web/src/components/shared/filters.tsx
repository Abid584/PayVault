import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type Option = { value: string; label: string };

export const optionsOf = (labels: Record<string, string>): Option[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

function Labelled({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-[13px]">{label}</Label>
      {children(id)}
    </div>
  );
}

/** A drop-down filter. "All" is shown when nothing is chosen, unless allLabel is null. */
export function FilterSelect({ label, value, options, onChange, allLabel = "All" }: {
  label: string;
  value: string | undefined;
  options: Option[];
  onChange: (value: string | undefined) => void;
  allLabel?: string | null;
}) {
  return (
    <Labelled label={label}>
      {(id) => (
        <Select value={value ?? "all"} onValueChange={(next) => onChange(next === "all" ? undefined : next)}>
          <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {allLabel !== null && <SelectItem value="all">{allLabel}</SelectItem>}
            {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </Labelled>
  );
}

export function FilterInput({ label, value, onChange, type = "text", placeholder, max }: {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  type?: "text" | "search" | "date";
  placeholder?: string;
  max?: string;
}) {
  return (
    <Labelled label={label}>
      {(id) => (
        <Input id={id} type={type} value={value ?? ""} placeholder={placeholder} max={max}
          onChange={(e) => onChange(e.target.value || undefined)} />
      )}
    </Labelled>
  );
}

export function FilterBar({ active, onClear, children }: { active: boolean; onClear: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">{children}</div>
      {active && <Button variant="ghost" className="self-start" onClick={onClear}>Clear filters</Button>}
    </div>
  );
}

export function DateOrderError({ from, to }: { from?: string; to?: string }) {
  return from && to && from > to
    ? <p role="alert" className="text-xs text-destructive">The start date must be before the end date.</p>
    : null;
}
