"use client";

import { useId } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Landmark } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { AddBankDialog } from "@/components/customer/add-bank-dialog";
import { AmountField, BankAccountPicker, bankLabel } from "@/components/customer/fields";
import { ResultPanel, ReviewStep, StepFlow, useMoneyFlow } from "@/components/customer/money-flow";
import { EmptyState } from "@/components/shared/empty-state";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useDeposit, useFundingSources, useWallets } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { addMoney, compareMoney, formatMoney, parseAmount } from "@/lib/money";
import { amountSchema } from "@/lib/validation";
import type { FundingSourceRow } from "@/types/database";

const schema = z.object({
  funding_source_id: z.string().min(1, "Choose a bank account"),
  amount: amountSchema,
  simulate_bank_failure: z.boolean(),
});

export default function AddMoneyView() {
  const accounts = useFundingSources();
  return (
    <QueryView query={accounts} errorTitle="Couldn't load your bank accounts.">
      {(rows) =>
        rows.length ? (
          <AddMoneyFlow accounts={rows} />
        ) : (
          <Card><EmptyState icon={Landmark} message="Link a bank account first" action={<AddBankDialog />} /></Card>
        )
      }
    </QueryView>
  );
}

function AddMoneyFlow({ accounts }: { accounts: FundingSourceRow[] }) {
  const profile = useProfile();
  const balance = useWallets().data?.find((w) => w.wallet_type === "user")?.balance;
  const switchId = useId();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { funding_source_id: accounts[0].funding_source_id, amount: "", simulate_bank_failure: false },
  });
  const flow = useMoneyFlow(useDeposit(), (values: z.output<typeof schema>, idempotency_key) => ({ ...values, idempotency_key }));
  const { errors } = form.formState;

  const amount = parseAmount(useWatch({ control: form.control, name: "amount" }));
  const after = amount && balance ? addMoney(balance, amount) : null;
  const warning = after && compareMoney(after, profile.max_wallet_balance) > 0
    ? `This takes your wallet above its maximum of ${formatMoney(profile.max_wallet_balance)}, so it will fail.`
    : undefined;

  const bank = accounts.find((a) => a.funding_source_id === flow.values?.funding_source_id);
  const again = () => {
    form.reset();
    flow.restart();
  };

  return (
    <StepFlow step={flow.step}>
      {flow.step === "details" && (
        <form noValidate className="flex flex-col gap-5" onSubmit={form.handleSubmit(flow.toReview)}>
          <Controller control={form.control} name="funding_source_id" render={({ field }) => (
            <BankAccountPicker accounts={accounts} value={field.value} onChange={field.onChange} error={errors.funding_source_id?.message} />
          )} />
          <AmountField error={errors.amount?.message} warning={warning} quickAmounts={["1000", "5000", "10000"]}
            onQuickAmount={(v) => form.setValue("amount", v, { shouldValidate: true })} {...form.register("amount")} />
          <div className="flex items-center justify-between gap-3 rounded-md border border-dashed p-3">
            <Label htmlFor={switchId}>Simulation: bank declines this request</Label>
            <Controller control={form.control} name="simulate_bank_failure" render={({ field }) => (
              <Switch id={switchId} checked={field.value} onCheckedChange={field.onChange} />
            )} />
          </div>
          <Button type="submit">Continue</Button>
        </form>
      )}

      {flow.step === "review" && flow.values && bank && (
        <ReviewStep
          items={[
            ["Bank", bankLabel(bank)],
            ["Amount", <Money key="a" amount={flow.values.amount} />],
            balance ? ["Balance after", <Money key="b" amount={addMoney(balance, flow.values.amount)} />] : null,
          ]}
          confirmLabel={`Add ${formatMoney(flow.values.amount)}`}
          pending={flow.pending} error={flow.error} onBack={flow.back} onConfirm={flow.confirm}
        />
      )}

      {flow.step === "result" && flow.result && (
        <ResultPanel result={flow.result} againLabel="Done" onAgain={again}
          items={
            flow.result.status === "success"
              ? [
                  flow.result.balance_after ? ["New balance", <Money key="b" amount={flow.result.balance_after} />] : null,
                  ["Bank reference", flow.result.external_ref],
                ]
              : []
          } />
      )}
    </StepFlow>
  );
}
