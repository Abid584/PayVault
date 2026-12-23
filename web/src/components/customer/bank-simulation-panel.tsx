"use client";

import { FormError } from "@/components/shared/form-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { useSettleWithdrawal } from "@/hooks/use-customer";
import { toServiceError } from "@/lib/errors";
import type { Id } from "@/types/database";
import type { MyTransactionView } from "@/types/views";

/** Stands in for the bank answering a pending withdrawal. */
export function BankSimulationPanel({ txnId, onSettled }: { txnId: Id; onSettled?: (result: MyTransactionView) => void }) {
  const settle = useSettleWithdrawal();
  const answer = (bank_success: boolean) => settle.mutate({ txn_id: txnId, bank_success }, { onSuccess: onSettled });
  const pendingFor = (value: boolean) => settle.isPending && settle.variables.bank_success === value;

  return (
    <section aria-label="Simulation: bank response" className="flex flex-col gap-3 rounded-lg border border-dashed bg-card p-4">
      <p className="text-[13px] font-medium">Simulation: bank response</p>
      <FormError message={settle.error && toServiceError(settle.error).message} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <SubmitButton type="button" pending={pendingFor(true)} disabled={settle.isPending} onClick={() => answer(true)}>
          Bank approves
        </SubmitButton>
        <SubmitButton type="button" variant="outline" pending={pendingFor(false)} disabled={settle.isPending} onClick={() => answer(false)}>
          Bank rejects
        </SubmitButton>
      </div>
    </section>
  );
}
