"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Landmark } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { AddBankDialog } from "@/components/customer/add-bank-dialog";
import { AmountField, BankAccountPicker, bankLabel } from "@/components/customer/fields";
import { ResultPanel, ReviewStep, StepFlow, useMoneyFlow } from "@/components/customer/money-flow";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect } from "@/components/shared/filters";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFundingSources, useRequestWithdrawal, useTransactions, useWallets } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { WALLET_TYPE_LABELS } from "@/lib/labels";
import { compareMoney, formatMoney, parseAmount } from "@/lib/money";
import { amountSchema } from "@/lib/validation";
import type { FundingSourceRow } from "@/types/database";

const schema = z.object({
  wallet_type: z.enum(["user", "merchant"]),
  funding_source_id: z.string().min(1, "Choose a bank account"),
  amount: amountSchema,
});

export default function WithdrawView() {
  const accounts = useFundingSources();
  return (
    <>
      <QueryView query={accounts} errorTitle="Couldn't load your bank accounts.">
        {(rows) =>
          rows.length ? (
            <WithdrawFlow accounts={rows} />
          ) : (
            <Card><EmptyState icon={Landmark} message="Link a bank account first" action={<AddBankDialog />} /></Card>
          )
        }
      </QueryView>
      <PendingList />
    </>
  );
}

function WithdrawFlow({ accounts }: { accounts: FundingSourceRow[] }) {
  const isMerchant = !!useProfile().merchant_id;
  const wallets = useWallets().data;
  const preselected = useSearchParams().get("wallet") === "merchant" && isMerchant ? "merchant" : "user";
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { wallet_type: preselected as "user" | "merchant", funding_source_id: accounts[0].funding_source_id, amount: "" },
  });
  const flow = useMoneyFlow(useRequestWithdrawal(), (values: z.output<typeof schema>, idempotency_key) => ({ ...values, idempotency_key }));
  const { errors } = form.formState;

  const walletType = useWatch({ control: form.control, name: "wallet_type" });
  const available = wallets?.find((w) => w.wallet_type === walletType)?.available_balance;
  const amount = parseAmount(useWatch({ control: form.control, name: "amount" }));
  const warning = amount && available && compareMoney(amount, available) > 0
    ? "This is more than your available balance, so it will fail."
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
          {isMerchant && (
            <Controller control={form.control} name="wallet_type" render={({ field }) => (
              <FilterSelect label="From wallet" value={field.value} allLabel={null}
                options={[{ value: "user", label: WALLET_TYPE_LABELS.user }, { value: "merchant", label: WALLET_TYPE_LABELS.merchant }]}
                onChange={(v) => field.onChange(v)} />
            )} />
          )}
          <Controller control={form.control} name="funding_source_id" render={({ field }) => (
            <BankAccountPicker accounts={accounts} value={field.value} onChange={field.onChange} error={errors.funding_source_id?.message} />
          )} />
          <AmountField error={errors.amount?.message} warning={warning}
            helper={available && <>Available: <Money amount={available} /></>} {...form.register("amount")} />
          <Button type="submit">Continue</Button>
        </form>
      )}

      {flow.step === "review" && flow.values && bank && (
        <ReviewStep
          items={[
            isMerchant ? ["From wallet", WALLET_TYPE_LABELS[flow.values.wallet_type]] : null,
            ["To bank", bankLabel(bank)],
            ["Amount", <Money key="a" amount={flow.values.amount} />],
          ]}
          note="The money is held until the bank confirms."
          confirmLabel={`Withdraw ${formatMoney(flow.values.amount)}`}
          pending={flow.pending} error={flow.error} onBack={flow.back} onConfirm={flow.confirm}
        />
      )}

      {flow.step === "result" && flow.result && (
        <ResultPanel result={flow.result} againLabel="Done" onAgain={again} onSettled={flow.setResult}
          items={flow.result.external_ref ? [["Bank reference", flow.result.external_ref]] : []} />
      )}
    </StepFlow>
  );
}

function PendingList() {
  const pending = useTransactions({ txn_type: "withdrawal", status: "processing", page_size: 50 });
  if (!pending.data?.rows.length) return null;
  return (
    <Card className="mx-auto w-full max-w-[560px]">
      <CardHeader><CardTitle>Waiting for the bank</CardTitle></CardHeader>
      <CardContent>
        <ul className="divide-y">
          {pending.data.rows.map((t) => (
            <li key={t.txn_ref}>
              <Link href={`/transactions/${t.txn_ref}`} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:underline">
                <span><DateTime value={t.created_at} /> · {WALLET_TYPE_LABELS[t.my_wallet_type]}</span>
                <Money amount={t.amount} />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
