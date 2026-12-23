"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageDatabaseInfo } from "@/components/shared/page-database-info";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { homeFor, useSession } from "@/hooks/use-session";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  const router = useRouter();
  const { data: profile, isPending } = useSession();

  useEffect(() => {
    if (profile) router.replace(homeFor(profile));
  }, [profile, router]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col justify-center gap-4 p-4">
      <p className="text-center text-2xl font-semibold text-primary">PayVault</p>
      <Card>
        <CardContent>
          {isPending || profile ? <Skeleton className="h-64 w-full" aria-label="Loading" /> : children}
        </CardContent>
      </Card>
      <PageDatabaseInfo />
    </main>
  );
}
