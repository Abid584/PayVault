"use client";

import { useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { FormError } from "@/components/shared/form-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAddFundingSource } from "@/hooks/use-customer";
import { toServiceError } from "@/lib/errors";
import { accountLast4Schema } from "@/lib/validation";

const BANKS = [
  "HBL", "UBL", "MCB", "Meezan Bank", "Bank Alfalah", "Allied Bank", "Faysal Bank",
  "Askari Bank", "Bank Al Habib", "Standard Chartered",
];

const schema = z.object({ bank_name: z.string().min(1, "Choose a bank"), account_last4: accountLast4Schema });

export function AddBankDialog({ label = "Add bank account" }: { label?: string }) {
  const [open, setOpen] = useState(false);
  const bankId = useId();
  const add = useAddFundingSource();
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { bank_name: "", account_last4: "" } });
  const { errors } = form.formState;

  const change = (next: boolean) => {
    setOpen(next);
    if (!next) {
      form.reset();
      add.reset();
    }
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild><Button>{label}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add bank account</DialogTitle>
          <DialogDescription>A simulated bank link, verified at once.</DialogDescription>
        </DialogHeader>
        <form noValidate className="flex flex-col gap-4"
          onSubmit={form.handleSubmit((values) => add.mutate(values, { onSuccess: () => change(false) }))}>
          <FormError message={add.error && toServiceError(add.error).message} />
          <div className="flex flex-col gap-2">
            <Label htmlFor={bankId} className="text-[13px]">Bank</Label>
            <Controller control={form.control} name="bank_name" render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={bankId} className="w-full" aria-invalid={!!errors.bank_name} ref={field.ref}>
                  <SelectValue placeholder="Choose a bank" />
                </SelectTrigger>
                <SelectContent>
                  {BANKS.map((bank) => <SelectItem key={bank} value={bank}>{bank}</SelectItem>)}
                </SelectContent>
              </Select>
            )} />
            {errors.bank_name && <p role="alert" className="text-xs text-destructive">{errors.bank_name.message}</p>}
          </div>
          <TextField label="Last 4 digits of the account" inputMode="numeric" maxLength={4} autoComplete="off"
            helper="We never store the full account number." error={errors.account_last4?.message}
            {...form.register("account_last4")} />
          <SubmitButton pending={add.isPending}>Link account</SubmitButton>
        </form>
      </DialogContent>
    </Dialog>
  );
}
