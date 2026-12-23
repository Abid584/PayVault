"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { auth, demo } from "@/services";
import type { RoleName } from "@/types/database";
import type { LoginInput, RegisterInput } from "@/types/services";
import type { Profile } from "@/types/views";

export const isStaff = (profile: Profile) => profile.roles.includes("admin") || profile.roles.includes("auditor");

export const homeFor = (profile: Profile) => (isStaff(profile) ? "/staff" : "/dashboard");

/** The role shown on the badge: the most powerful one. */
export function mainRole(profile: Profile): RoleName {
  return (["admin", "auditor", "merchant"] as const).find((r) => profile.roles.includes(r)) ?? "customer";
}

export function useSession() {
  return useQuery({ queryKey: ["session"], queryFn: () => auth.getSession(), staleTime: Infinity });
}

/** The profile inside a guarded layout, where a session always exists. */
export function useProfile(): Profile {
  const { data } = useSession();
  if (!data) throw new Error("useProfile is only for pages behind a guard");
  return data;
}

function useStartSession() {
  const client = useQueryClient();
  return (profile: Profile) => {
    // Never show the previous user's data.
    client.removeQueries({ queryKey: ["customer"] });
    client.removeQueries({ queryKey: ["staff"] });
    client.setQueryData(["session"], profile);
  };
}

export function useLogin() {
  const start = useStartSession();
  return useMutation({ mutationFn: (input: LoginInput) => auth.login(input), onSuccess: start });
}

export function useRegister() {
  const start = useStartSession();
  return useMutation({
    mutationFn: (input: RegisterInput) => auth.register(input),
    onSuccess: (profile) => {
      start(profile);
      toast.success("Welcome to PayVault");
    },
  });
}

export function useLogout() {
  const client = useQueryClient();
  const router = useRouter();
  return async () => {
    await auth.logout();
    client.setQueryData(["session"], null);
    client.removeQueries({ queryKey: ["customer"] });
    client.removeQueries({ queryKey: ["staff"] });
    router.replace("/login");
  };
}

export function useDemoTools() {
  const client = useQueryClient();
  return {
    reset: async () => {
      await demo.reset();
      await client.invalidateQueries();
      toast.success("Demo data reset");
    },
    failNextRequest: () => {
      demo.failNextRequest();
      toast.info("The next request will fail");
    },
  };
}
