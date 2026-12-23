"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormError } from "@/components/shared/form-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { useLogin } from "@/hooks/use-session";
import { toServiceError } from "@/lib/errors";
import { emailSchema } from "@/lib/validation";

const schema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password") });

const DEMO_ACCOUNTS = [
  { label: "Customer", email: "ayesha@example.com" },
  { label: "Merchant", email: "hamza@example.com" },
  { label: "Auditor", email: "auditor@payvault.test" },
  { label: "Admin", email: "admin@payvault.test" },
];

export default function LoginView() {
  const login = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const fill = (email: string) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", "Password@123", { shouldValidate: true });
    login.reset();
  };

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <form noValidate className="flex flex-col gap-4" onSubmit={handleSubmit((values) => login.mutate(values))}>
        <FormError message={login.error && toServiceError(login.error).message} />
        <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <TextField
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          error={errors.password?.message}
          suffix={
            <Button type="button" variant="ghost" size="icon" onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          }
          {...register("password")}
        />
        <SubmitButton pending={login.isPending}>Log in</SubmitButton>
      </form>
      <p className="text-center text-muted-foreground">
        New here? <Link href="/register" className="font-medium text-primary underline underline-offset-4">Create an account</Link>
      </p>
      <div className="rounded-md border border-dashed p-3">
        <p className="mb-2 text-[13px] font-medium">Demo accounts</p>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <Button key={account.email} type="button" variant="outline" onClick={() => fill(account.email)}>
              {account.label}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Fills the form. Then press Log in.</p>
      </div>
    </div>
  );
}
