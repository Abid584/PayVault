"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { homeFor, isStaff, mainRole, useSession } from "@/hooks/use-session";
import { AppShell } from "./app-shell";
import type { Area } from "./nav-items";

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true" aria-label="Loading">
      <div className="hidden w-60 bg-sidebar lg:block" />
      <div className="flex-1 space-y-6 p-4 md:p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

/** Lets in only the users of one area; everyone else is sent to their own home page. */
export function Guard({ area, children }: { area: Area; children: ReactNode }) {
  const router = useRouter();
  const { data: profile, isPending, isError, refetch } = useSession();
  const allowed = !!profile && isStaff(profile) === (area === "staff");

  useEffect(() => {
    if (isPending || isError || allowed) return;
    router.replace(profile ? homeFor(profile) : "/login");
  }, [allowed, isError, isPending, profile, router]);

  if (isError) {
    return (
      <div className="mx-auto max-w-md p-6">
        <ErrorState title="Couldn't load your account." onRetry={() => refetch()} />
      </div>
    );
  }
  if (!profile || !allowed) return <ShellSkeleton />;

  return (
    <AppShell
      area={area}
      hasMerchant={!!profile.merchant_id}
      user={{ name: profile.full_name, role: mainRole(profile) }}
    >
      {children}
    </AppShell>
  );
}
