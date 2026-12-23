"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { customer } from "@/services";
import type { Id } from "@/types/database";
import type { CustomerService, MyTransactionFilter } from "@/types/services";

type Input<K extends keyof CustomerService> = Parameters<CustomerService[K]>[0];

export const useWallets = () => useQuery({ queryKey: ["customer", "wallets"], queryFn: () => customer.getWallets() });

export const useTransactions = (filter: MyTransactionFilter) =>
  useQuery({
    queryKey: ["customer", "transactions", filter],
    queryFn: () => customer.listTransactions(filter),
    placeholderData: keepPreviousData,
  });

export const useTransaction = (txnRef: string) =>
  useQuery({ queryKey: ["customer", "transaction", txnRef], queryFn: () => customer.getTransaction(txnRef) });

export const useFundingSources = () =>
  useQuery({ queryKey: ["customer", "funding-sources"], queryFn: () => customer.listFundingSources() });

export const useStatements = () =>
  useQuery({ queryKey: ["customer", "statements"], queryFn: () => customer.listStatements() });

export const useKycTiers = () =>
  useQuery({ queryKey: ["customer", "kyc-tiers"], queryFn: () => customer.listKycTiers() });

export const useMySales = (enabled: boolean) =>
  useQuery({ queryKey: ["customer", "sales"], queryFn: () => customer.listMySales(), enabled });

/** Looks a user up once a whole phone number has been typed. */
export const useRecipient = (phone: string | null) =>
  useQuery({
    queryKey: ["customer", "recipient", phone],
    queryFn: () => customer.findRecipient(phone!),
    enabled: phone !== null,
  });

export const useMerchantLookup = (code: string | null) =>
  useQuery({
    queryKey: ["customer", "merchant-lookup", code],
    queryFn: () => customer.findMerchant(code!),
    enabled: code !== null,
  });

/** Every change can move money, limits or roles, so both caches are loaded again. */
function useCustomerMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>, onDone?: (result: TResult) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (result: TResult) => {
      onDone?.(result);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["customer"] }),
        client.invalidateQueries({ queryKey: ["session"] }),
      ]);
    },
  });
}

export const useDeposit = () => useCustomerMutation((input: Input<"deposit">) => customer.deposit(input));
export const useTransfer = () => useCustomerMutation((input: Input<"transfer">) => customer.transfer(input));
export const usePayMerchant = () => useCustomerMutation((input: Input<"payMerchant">) => customer.payMerchant(input));
export const useRequestWithdrawal = () =>
  useCustomerMutation((input: Input<"requestWithdrawal">) => customer.requestWithdrawal(input));
export const useSettleWithdrawal = () =>
  useCustomerMutation((input: { txn_id: Id; bank_success: boolean }) => customer.settleWithdrawal(input));
export const useAddFundingSource = () =>
  useCustomerMutation(
    (input: Input<"addFundingSource">) => customer.addFundingSource(input),
    () => toast.success("Bank account added"),
  );
export const useCreateMerchant = () =>
  useCustomerMutation(
    (input: Input<"createMerchant">) => customer.createMerchant(input),
    () => toast.success("Your merchant profile is ready"),
  );
