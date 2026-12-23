"use client";

// Shared by Send money and Pay merchant: the warnings and the note field.
import type { ComponentProps } from "react";
import { useWallets } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { compareMoney, formatMoney, parseAmount, subtractMoney } from "@/lib/money";
import { TextField } from "@/components/shared/text-field";

/** What the sender can still send, and the amber warning for a typed amount. */
export function useSendLimits(typed: string) {
  const profile = useProfile();
  const available = useWallets().data?.find((w) => w.wallet_type === "user")?.available_balance;
  const left = compareMoney(profile.daily_send_limit, profile.sent_today) > 0
    ? subtractMoney(profile.daily_send_limit, profile.sent_today)
    : "0.00";
  const amount = parseAmount(typed);

  let warning: string | undefined;
  if (amount && available && compareMoney(amount, available) > 0) {
    warning = "This is more than your available balance, so it will fail.";
  } else if (amount && compareMoney(amount, left) > 0) {
    warning = `This is more than the ${formatMoney(left)} left of today's limit, so it will fail.`;
  }
  const helper = available && <>Available {formatMoney(available)} · Left to send today {formatMoney(left)}</>;
  return { available, warning, helper };
}

export function NoteField({ length, ...props }: ComponentProps<"input"> & { length: number; error?: string }) {
  return (
    <TextField label="Note (optional)" autoComplete="off" helper={<span aria-live="polite">{length}/140</span>} {...props} />
  );
}
