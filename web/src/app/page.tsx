"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { homeFor, useSession } from "@/hooks/use-session";

/** The session lives in the browser, so the redirect happens here. */
export default function Home() {
  const router = useRouter();
  const { data: profile, isPending } = useSession();

  useEffect(() => {
    if (!isPending) router.replace(profile ? homeFor(profile) : "/login");
  }, [isPending, profile, router]);

  return <Skeleton className="m-6 h-40" aria-label="Loading" />;
}
