import { CircleCheck, CircleX, Clock, Minus, Undo2, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, type Status } from "@/lib/labels";
import { cn } from "@/lib/utils";

type Tone = { icon: LucideIcon; className: string };

const SUCCESS: Tone = { icon: CircleCheck, className: "bg-success-bg text-success" };
const FAILED: Tone = { icon: CircleX, className: "bg-failed-bg text-failed" };
const PROCESSING: Tone = { icon: Clock, className: "bg-processing-bg text-processing" };
const REVERSED: Tone = { icon: Undo2, className: "bg-reversed-bg text-reversed" };
const NEUTRAL: Tone = { icon: Minus, className: "bg-neutral-status-bg text-neutral-status" };

const TONES: Record<Status, Tone> = {
  success: SUCCESS,
  active: SUCCESS,
  verified: SUCCESS,
  failed: FAILED,
  locked: FAILED,
  frozen: FAILED,
  suspended: FAILED,
  processing: PROCESSING,
  reversed: REVERSED,
  reversal: REVERSED,
  closed: NEUTRAL,
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const { icon: Icon, className: tone } = TONES[status];
  return (
    <Badge variant="secondary" className={cn(tone, className)}>
      <Icon aria-hidden="true" />
      {STATUS_LABELS[status]}
    </Badge>
  );
}
