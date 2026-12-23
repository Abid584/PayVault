import type { ComponentProps } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Disabled with a spinner while pending; the label stays, so the width does not change. */
export function SubmitButton({ pending, children, className, disabled, type = "submit", ...props }: ComponentProps<typeof Button> & { pending?: boolean }) {
  return (
    <Button type={type} disabled={pending || disabled} aria-busy={pending} className={cn("relative", className)} {...props}>
      <span className={cn(pending && "invisible")}>{children}</span>
      {pending && <LoaderCircle aria-hidden="true" className="absolute animate-spin" />}
    </Button>
  );
}
