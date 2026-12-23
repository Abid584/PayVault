"use client";

// The three steps every money page shares: details, review, result (plan 4.0).
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { UseMutationResult } from "@tanstack/react-query";
import { CircleCheck, CircleX, Clock } from "lucide-react";
import { Details, type Detail } from "@/components/shared/details";
import { FormError } from "@/components/shared/form-error";
import { Money } from "@/components/shared/money";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toServiceError } from "@/lib/errors";
import { uuid } from "@/lib/uuid";
import { cn } from "@/lib/utils";
import type { MyTransactionView } from "@/types/views";
import { BankSimulationPanel } from "./bank-simulation-panel";

export type Step = "details" | "review" | "result";

export function useMoneyFlow<TValues, TInput>(
  mutation: UseMutationResult<MyTransactionView, Error, TInput>,
  toInput: (values: TValues, idempotencyKey: string) => TInput,
) {
  const [review, setReview] = useState<{ values: TValues; key: string } | null>(null);
  const [result, setResult] = useState<MyTransactionView | null>(null);
  const step: Step = result ? "result" : review ? "review" : "details";

  return {
    step,
    values: review?.values ?? null,
    result,
    setResult,
    pending: mutation.isPending,
    error: mutation.error ? toServiceError(mutation.error).message : null,
    /** A new key every time the user moves from Details to Review. */
    toReview: (values: TValues) => {
      mutation.reset();
      setReview({ values, key: uuid() });
    },
    back: () => {
      mutation.reset();
      setReview(null);
    },
    /** Trying again after an error sends the same key, so money can't move twice. */
    confirm: () => {
      if (review) mutation.mutate(toInput(review.values, review.key), { onSuccess: setResult });
    },
    restart: () => {
      mutation.reset();
      setResult(null);
      setReview(null);
    },
  };
}

const STEPS: { id: Step; label: string }[] = [
  { id: "details", label: "Details" },
  { id: "review", label: "Review" },
  { id: "result", label: "Result" },
];

/** The step indicator and card. Focus moves to the new step's content when the step changes. */
export function StepFlow({ step, children }: { step: Step; children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef(step);
  const current = STEPS.findIndex((s) => s.id === step);

  useEffect(() => {
    if (previous.current !== step) content.current?.focus();
    previous.current = step;
  }, [step]);

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-4">
      <ol className="grid grid-cols-3 gap-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s.id} aria-current={i === current ? "step" : undefined} className="flex flex-col gap-1.5">
            <span aria-hidden="true" className={cn("h-1.5 rounded-full", i <= current ? "bg-primary" : "bg-muted")} />
            <span className={cn("text-xs", i === current ? "font-semibold" : "text-muted-foreground")}>
              {i + 1}. {s.label}
            </span>
          </li>
        ))}
      </ol>
      <Card>
        <CardContent>
          <div ref={content} tabIndex={-1} aria-label={`Step ${current + 1} of 3: ${STEPS[current].label}`} role="group">
            {children}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ReviewStep({ items, note, confirmLabel, pending, error, onBack, onConfirm }: {
  items: (Detail | false | null | undefined)[];
  note?: string;
  confirmLabel: string;
  pending: boolean;
  error: string | null;
  onBack: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">Check the details</h2>
      <FormError message={error} />
      <Details items={items} />
      {note && <p className="text-muted-foreground">{note}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onBack} disabled={pending}>Back</Button>
        <SubmitButton type="button" pending={pending} onClick={onConfirm}>{confirmLabel}</SubmitButton>
      </div>
    </div>
  );
}

const OUTCOMES = {
  success: { icon: CircleCheck, tone: "text-success", title: "Done" },
  failed: { icon: CircleX, tone: "text-failed", title: "It didn't go through" },
  processing: { icon: Clock, tone: "text-processing", title: "Waiting for the bank" },
};

export function ResultPanel({ result, againLabel, items = [], onAgain, onSettled }: {
  result: MyTransactionView;
  againLabel: string;
  items?: (Detail | false | null | undefined)[];
  onAgain: () => void;
  onSettled?: (result: MyTransactionView) => void;
}) {
  const { icon: Icon, tone, title } = OUTCOMES[result.status];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2 text-center" role="status">
        <Icon aria-hidden="true" className={cn("size-12", tone)} />
        <h2 className="text-lg font-semibold">{title}</h2>
        <Money amount={result.amount} failed={result.status === "failed"} className="text-3xl font-semibold" />
        {result.status === "failed" && (
          <p className="text-failed">{result.failure_reason}. No money was moved.</p>
        )}
        {result.status === "processing" && (
          <p className="text-muted-foreground"><Money amount={result.amount} /> is on hold until the bank answers.</p>
        )}
      </div>
      {items.length > 0 && <Details items={items} />}
      {result.status === "processing" && <BankSimulationPanel txnId={result.txn_id} onSettled={onSettled} />}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" asChild><Link href={`/transactions/${result.txn_ref}`}>View details</Link></Button>
        <Button onClick={onAgain}>{againLabel}</Button>
      </div>
    </div>
  );
}
