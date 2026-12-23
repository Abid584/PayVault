import { useId, type ComponentProps, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type TextFieldProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
  helper?: ReactNode;
  /** An amber note that does not block the form. */
  warning?: string;
  /** A control placed inside the right end of the input. */
  suffix?: ReactNode;
};

/** A labelled input whose helper, warning and error are read out with it. */
export function TextField({ label, error, helper, warning, suffix, className, id, ...props }: TextFieldProps) {
  const generated = useId();
  const inputId = id ?? generated;
  const described = [helper && `${inputId}-helper`, warning && `${inputId}-warning`, error && `${inputId}-error`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={inputId} className="text-[13px]">{label}</Label>
      <div className="relative">
        <Input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={described || undefined}
          className={cn(suffix && "pr-12", className)}
          {...props}
        />
        {suffix && <div className="absolute inset-y-0 right-0 flex items-center">{suffix}</div>}
      </div>
      {helper && <div id={`${inputId}-helper`} className="text-xs text-muted-foreground">{helper}</div>}
      {warning && <p id={`${inputId}-warning`} className="rounded-md bg-processing-bg px-3 py-2 text-xs text-processing">{warning}</p>}
      {error && <p id={`${inputId}-error`} role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
