"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormError } from "@/components/shared/form-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { TextField } from "@/components/shared/text-field";
import { useRegister } from "@/hooks/use-session";
import { toServiceError } from "@/lib/errors";
import { emailSchema, fullNameSchema, newPasswordSchema, phoneSchema } from "@/lib/validation";

const schema = z
  .object({
    full_name: fullNameSchema,
    email: emailSchema,
    phone: phoneSchema,
    password: newPasswordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don't match" });

export default function RegisterView() {
  const signUp = useRegister();
  const { register, handleSubmit, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { full_name: "", email: "", phone: "", password: "", confirm: "" },
  });
  const error = signUp.error ? toServiceError(signUp.error) : null;

  const submit = handleSubmit(({ full_name, email, phone, password }) =>
    signUp.mutate(
      { full_name, email, phone, password },
      {
        onError: (failure) => {
          const { field, message } = toServiceError(failure);
          if (field === "email" || field === "phone") setError(field, { message }, { shouldFocus: true });
        },
      },
    ),
  );

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Create account</h1>
      <p className="rounded-md bg-processing-bg px-3 py-2 text-xs text-processing">
        Demo app: don&apos;t use a password you use elsewhere.
      </p>
      <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
        <FormError message={error && !error.field ? error.message : null} />
        <TextField label="Full name" autoComplete="name" error={errors.full_name?.message} {...register("full_name")} />
        <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <TextField label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567"
          error={errors.phone?.message} {...register("phone")} />
        <TextField label="Password" type="password" autoComplete="new-password"
          helper="At least 8 characters with a letter and a number" error={errors.password?.message} {...register("password")} />
        <TextField label="Confirm password" type="password" autoComplete="new-password"
          error={errors.confirm?.message} {...register("confirm")} />
        <SubmitButton pending={signUp.isPending}>Create account</SubmitButton>
      </form>
      <p className="text-center text-muted-foreground">
        Already registered? <Link href="/login" className="font-medium text-primary underline underline-offset-4">Log in</Link>
      </p>
    </div>
  );
}
