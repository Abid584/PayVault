"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useProfile } from "@/hooks/use-session";
import { toServiceError } from "@/lib/errors";
import { staff } from "@/services";
import type { DateString, Id } from "@/types/database";
import type {
  AuditLogFilter, LoginAttemptFilter, MerchantFilter, StaffService, StaffTransactionFilter, UserFilter,
} from "@/types/services";

type Input<K extends keyof StaffService> = Parameters<StaffService[K]>[0];

/** Auditors read everything; only admins see the action buttons. */
export const useIsAdmin = () => useProfile().roles.includes("admin");

function useStaffQuery<T>(key: unknown[], queryFn: () => Promise<T>) {
  return useQuery({ queryKey: ["staff", ...key], queryFn, placeholderData: keepPreviousData });
}

export const useOverview = () => useStaffQuery(["overview"], () => staff.getOverview());
export const useUsers = (filter: UserFilter) => useStaffQuery(["users", filter], () => staff.listUsers(filter));
export const useStaffUser = (id: Id) => useQuery({ queryKey: ["staff", "user", id], queryFn: () => staff.getUser(id) });
export const useMerchants = (filter: MerchantFilter) => useStaffQuery(["merchants", filter], () => staff.listMerchants(filter));
export const useStaffTransactions = (filter: StaffTransactionFilter) =>
  useStaffQuery(["transactions", filter], () => staff.listTransactions(filter));
export const useStaffTransaction = (id: Id) =>
  useQuery({ queryKey: ["staff", "transaction", id], queryFn: () => staff.getTransaction(id) });
export const useAuditLog = (filter: AuditLogFilter) => useStaffQuery(["audit", filter], () => staff.listAuditLog(filter));
export const useLoginAttempts = (filter: LoginAttemptFilter) =>
  useStaffQuery(["logins", filter], () => staff.listLoginAttempts(filter));
export const useTopSpenders = () => useStaffQuery(["top-spenders"], () => staff.getTopSpenders());
export const useMerchantSales = () => useStaffQuery(["merchant-sales"], () => staff.getMerchantSales());
export const useMonthlyStatements = () => useStaffQuery(["monthly-statements"], () => staff.getMonthlyStatements());
export const useIntegrity = () => useStaffQuery(["integrity"], () => staff.runIntegrityChecks());
export const useSnapshots = (date: DateString) => useStaffQuery(["snapshots", date], () => staff.listSnapshots(date));

/** Every action reloads the staff data; a refusal is shown as a toast. */
function useStaffMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>, success?: (input: TInput, result: TResult) => string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (result: TResult, input: TInput) => {
      if (success) toast.success(success(input, result));
      await client.invalidateQueries({ queryKey: ["staff"] });
    },
    onError: (error) => toast.error(toServiceError(error).message),
  });
}

const LOGGED = "Recorded in the audit log.";

export const useSetUserStatus = () =>
  useStaffMutation((i: Input<"setUserStatus">) => staff.setUserStatus(i), (i) => `User ${i.status === "locked" ? "locked" : "unlocked"}. ${LOGGED}`);
export const useSetUserTier = () =>
  useStaffMutation((i: Input<"setUserTier">) => staff.setUserTier(i), () => `KYC tier changed. ${LOGGED}`);
export const useSetWalletStatus = () =>
  useStaffMutation((i: Input<"setWalletStatus">) => staff.setWalletStatus(i), (i) => `Wallet ${i.status === "frozen" ? "frozen" : "unfrozen"}. ${LOGGED}`);
export const useSetMerchantStatus = () =>
  useStaffMutation((i: Input<"setMerchantStatus">) => staff.setMerchantStatus(i), (i) => `Business ${i.status === "suspended" ? "suspended" : "activated"}. ${LOGGED}`);
export const useReverseTransaction = () => useStaffMutation((i: Input<"reverseTransaction">) => staff.reverseTransaction(i));
export const useTakeSnapshot = () =>
  useStaffMutation((date: DateString) => staff.takeSnapshot(date), (_, r) => `Saved ${r.wallets} wallets`);
