"use client";

import Link from "next/link";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <ErrorState title="This page couldn't be shown." message="Your data has not been changed by this error." onRetry={retry} />
      <Button variant="link" asChild><Link href="/">Go to the home page</Link></Button>
    </main>
  );
}
