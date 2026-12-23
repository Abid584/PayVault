"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { AmountField } from "@/components/customer/fields";
import { ResultPanel, ReviewStep, StepFlow, useMoneyFlow } from "@/components/customer/money-flow";
import { NoteField, useSendLimits } from "@/components/customer/payment-flow";
import { Money } from "@/components/shared/money";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { useRecipient, useTransfer } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { formatMoney, subtractMoney, compareMoney } from "@/lib/money";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { amountSchema, noteSchema, phoneSchema } from "@/lib/validation";

const schema = z.object({ phone: phoneSchema, amount: amountSchema, note: noteSchema });

export default function SendView() {
  const profile = useProfile();
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { phone: "", amount: "", note: "" } });
  const { errors } = form.formState;
  const [typedPhone, typedAmount, note] = useWatch({ control: form.control, name: ["phone", "amount", "note"] });

  const phone = normalizePhone(typedPhone);
  const isMe = phone === profile.phone;
  const lookup = useRecipient(isMe ? null : phone);
  const recipient = phone && !isMe ? lookup.data : undefined;
  const limits = useSendLimits(typedAmount);

  const flow = useMoneyFlow(useTransfer(), (values: z.output<typeof schema> & { name: string }, idempotency_key) => ({
    to_phone: values.phone,
    amount: values.amount,
    description: values.note.trim() || undefined,
    idempotency_key,
  }));

  const recipientError = isMe
    ? "You can't send money to yourself."
    : phone && lookup.data === null
      ? "No active PayVault user has this number."
      : phone && lookup.isError
        ? "Couldn't check this number. Edit it to try again."
        : undefined;

  const again = () => {
    form.reset();
    flow.restart();
  };

  return (
    <StepFlow step={flow.step}>
      {flow.step === "details" && (
        <form noValidate className="flex flex-col gap-5"
          onSubmit={form.handleSubmit((values) => recipient && flow.toReview({ ...values, name: recipient.full_name }))}>
          <TextField label="Recipient's mobile number" type="tel" inputMode="tel" autoComplete="off" placeholder="0300 1234567"
            error={errors.phone?.message ?? recipientError}
            helper={
              <span aria-live="polite">
                {recipient ? <>Sending to <strong className="text-foreground">{recipient.full_name}</strong></>
                  : phone && !isMe && lookup.isFetching ? "Checking…" : null}
              </span>
            }
            {...form.register("phone")} />
          <AmountField error={errors.amount?.message} warning={limits.warning} helper={limits.helper} {...form.register("amount")} />
          <NoteField length={note.length} error={errors.note?.message} {...form.register("note")} />
          <Button type="submit" disabled={!recipient}>Continue</Button>
        </form>
      )}

      {flow.step === "review" && flow.values && (
        <ReviewStep
          items={[
            ["To", flow.values.name],
            ["Mobile number", formatPhone(flow.values.phone)],
            ["Amount", <Money key="a" amount={flow.values.amount} />],
            ["Note", flow.values.note.trim()],
            limits.available && compareMoney(limits.available, flow.values.amount) >= 0
              ? ["Available after", <Money key="b" amount={subtractMoney(limits.available, flow.values.amount)} />]
              : null,
          ]}
          confirmLabel={`Send ${formatMoney(flow.values.amount)}`}
          pending={flow.pending} error={flow.error} onBack={flow.back} onConfirm={flow.confirm}
        />
      )}

      {flow.step === "result" && flow.result && (
        <ResultPanel result={flow.result} againLabel="Send again" onAgain={again} items={[["To", flow.result.receiver]]} />
      )}
    </StepFlow>
  );
}
