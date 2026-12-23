"use client";

import type { ComponentProps, ReactNode } from "react";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatMoney } from "@/lib/money";
import type { FundingSourceRow } from "@/types/database";

type AmountFieldProps = Omit<ComponentProps<"input">, "value" | "onChange"> & {
  error?: string;
  warning?: string;
  helper?: ReactNode;
  quickAmounts?: string[];
  onQuickAmount?: (amount: string) => void;
};

export function AmountField({ error, warning, helper, quickAmounts, onQuickAmount, ...props }: AmountFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <TextField label="Amount (Rs)" inputMode="decimal" autoComplete="off" placeholder="0.00"
        error={error} warning={warning} helper={helper} className="text-lg tabular-nums" {...props} />
      {quickAmounts && (
        <div className="flex flex-wrap gap-2">
          {quickAmounts.map((amount) => (
            <Button key={amount} type="button" variant="outline" size="sm" onClick={() => onQuickAmount?.(amount)}>
              {formatMoney(amount).replace(".00", "")}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

export const bankLabel = (bank: FundingSourceRow) => `${bank.bank_name} •••• ${bank.account_last4}`;

export function BankAccountPicker({ accounts, value, onChange, error }: {
  accounts: FundingSourceRow[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-[13px] font-medium">Bank account</legend>
      <RadioGroup value={value} onValueChange={onChange} aria-label="Bank account">
        {accounts.map((account) => (
          <Label key={account.funding_source_id} htmlFor={`bank-${account.funding_source_id}`}
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border p-3 has-data-checked:border-primary has-data-checked:bg-accent">
            <RadioGroupItem id={`bank-${account.funding_source_id}`} value={account.funding_source_id} />
            <span className="flex flex-col">
              <span className="font-medium">{account.bank_name}</span>
              <span className="text-xs text-muted-foreground tabular-nums">•••• {account.account_last4}</span>
            </span>
          </Label>
        ))}
      </RadioGroup>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}
