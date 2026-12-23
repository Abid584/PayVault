"use client";

import { useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { AmountField } from "@/components/customer/fields";
import { ResultPanel, ReviewStep, StepFlow, useMoneyFlow } from "@/components/customer/money-flow";
import { NoteField, useSendLimits } from "@/components/customer/payment-flow";
import { Money } from "@/components/shared/money";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { useMerchantLookup, usePayMerchant } from "@/hooks/use-customer";
import { CATEGORY_LABELS } from "@/lib/labels";
import { compareMoney, formatMoney, subtractMoney } from "@/lib/money";
import { amountSchema, merchantCodeSchema, noteSchema } from "@/lib/validation";

const schema = z.object({ code: merchantCodeSchema, amount: amountSchema, note: noteSchema });

export default function PayView() {
  const initialCode = (useSearchParams().get("code") ?? "").toUpperCase().slice(0, 12);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { code: initialCode, amount: "", note: "" } });
  const { errors } = form.formState;
  const [typedCode, typedAmount, note] = useWatch({ control: form.control, name: ["code", "amount", "note"] });

  const parsed = merchantCodeSchema.safeParse(typedCode);
  const code = parsed.success ? parsed.data : null;
  const lookup = useMerchantLookup(code);
  const found = code ? lookup.data : undefined;
  const merchant = found && !found.is_mine ? found : null;
  const limits = useSendLimits(typedAmount);

  const flow = useMoneyFlow(usePayMerchant(), (values: z.output<typeof schema> & { business: string }, idempotency_key) => ({
    merchant_code: values.code,
    amount: values.amount,
    description: values.note.trim() || undefined,
    idempotency_key,
  }));

  const merchantError = found?.is_mine
    ? "You can't pay your own business."
    : code && found === null
      ? "No active merchant has this code."
      : code && lookup.isError
        ? "Couldn't check this code. Edit it to try again."
        : undefined;

  const again = () => {
    form.reset({ code: "", amount: "", note: "" });
    flow.restart();
  };

  return (
    <StepFlow step={flow.step}>
      {flow.step === "details" && (
        <form noValidate className="flex flex-col gap-5"
          onSubmit={form.handleSubmit((values) => merchant && flow.toReview({ ...values, business: merchant.business_name }))}>
          <TextField label="Merchant code" autoComplete="off" autoCapitalize="characters" maxLength={12} placeholder="CHAIJ001"
            className="uppercase" error={errors.code?.message ?? merchantError}
            helper={
              <span aria-live="polite">
                {merchant ? <>Paying <strong className="text-foreground">{merchant.business_name}</strong> · {CATEGORY_LABELS[merchant.category]}</>
                  : code && lookup.isFetching ? "Checking…" : null}
              </span>
            }
            {...form.register("code", { onChange: (e) => (e.target.value = e.target.value.toUpperCase()) })} />
          <AmountField error={errors.amount?.message} warning={limits.warning} helper={limits.helper} {...form.register("amount")} />
          <NoteField length={note.length} error={errors.note?.message} {...form.register("note")} />
          <Button type="submit" disabled={!merchant}>Continue</Button>
        </form>
      )}

      {flow.step === "review" && flow.values && (
        <ReviewStep
          items={[
            ["To", flow.values.business],
            ["Merchant code", flow.values.code],
            ["Amount", <Money key="a" amount={flow.values.amount} />],
            ["Note", flow.values.note.trim()],
            limits.available && compareMoney(limits.available, flow.values.amount) >= 0
              ? ["Available after", <Money key="b" amount={subtractMoney(limits.available, flow.values.amount)} />]
              : null,
          ]}
          confirmLabel={`Pay ${formatMoney(flow.values.amount)}`}
          pending={flow.pending} error={flow.error} onBack={flow.back} onConfirm={flow.confirm}
        />
      )}

      {flow.step === "result" && flow.result && (
        <ResultPanel result={flow.result} againLabel="Pay again" onAgain={again} items={[["To", flow.result.receiver]]} />
      )}
    </StepFlow>
  );
}
