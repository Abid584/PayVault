"use client";

import { useEffect, useId } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { FormError } from "@/components/shared/form-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCreateMerchant } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { toServiceError } from "@/lib/errors";
import { CATEGORY_LABELS } from "@/lib/labels";
import { businessNameSchema, merchantCodeSchema } from "@/lib/validation";
import type { MerchantCategory } from "@/types/database";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as [MerchantCategory, ...MerchantCategory[]];

const schema = z.object({
  business_name: businessNameSchema,
  merchant_code: merchantCodeSchema,
  category: z.enum(CATEGORIES, { error: "Choose a category" }),
});

function suggestCode(name: string): string {
  const letters = name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6) || "SHOP";
  return `${letters}${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function RegisterMerchantView() {
  const router = useRouter();
  const hasShop = !!useProfile().merchant_id;
  const categoryId = useId();
  const create = useCreateMerchant();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { business_name: "", merchant_code: "", category: "" as MerchantCategory },
  });
  const { errors } = form.formState;
  const error = create.error ? toServiceError(create.error) : null;
  const codeTaken = error?.code === "CODE_TAKEN";

  // One merchant profile per user.
  useEffect(() => {
    if (hasShop) router.replace("/merchant");
  }, [hasShop, router]);

  return (
    <Card className="mx-auto w-full max-w-[560px]">
      <CardContent>
        <form noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit((values) => create.mutate(values))}>
          <p className="text-muted-foreground">You get a second wallet for your sales and a code customers pay to.</p>
          <FormError message={error && !codeTaken ? error.message : null} />
          <TextField label="Business name" autoComplete="organization" error={errors.business_name?.message} {...form.register("business_name")} />
          <div className="flex flex-col gap-2">
            <TextField label="Merchant code" autoComplete="off" autoCapitalize="characters" maxLength={12} className="uppercase"
              helper="6 to 12 letters and digits"
              error={errors.merchant_code?.message ?? (codeTaken ? "This code is taken. Try another one." : undefined)}
              {...form.register("merchant_code", {
                onChange: (e) => {
                  e.target.value = e.target.value.toUpperCase();
                  create.reset();
                },
              })} />
            <Button type="button" variant="outline" className="self-start" onClick={() => {
              create.reset();
              form.setValue("merchant_code", suggestCode(form.getValues("business_name")), { shouldValidate: true });
            }}>
              Suggest a code
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={categoryId} className="text-[13px]">Category</Label>
            <Controller control={form.control} name="category" render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={categoryId} className="w-full" aria-invalid={!!errors.category} ref={field.ref}>
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}
                </SelectContent>
              </Select>
            )} />
            {errors.category && <p role="alert" className="text-xs text-destructive">{errors.category.message}</p>}
          </div>
          <SubmitButton pending={create.isPending}>Open my shop</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
