import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "./error-state";

export function Loading({ rows = 3, className = "h-24" }: { rows?: number; className?: string }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className={`w-full ${className}`} />)}
    </div>
  );
}

/** The loading and error states every data section shares. */
export function QueryView<T>({ query, errorTitle, skeleton, children }: {
  query: UseQueryResult<T>;
  errorTitle: string;
  skeleton?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.isError) return <ErrorState title={errorTitle} onRetry={() => query.refetch()} />;
  if (query.data === undefined) return skeleton ?? <Loading />;
  return children(query.data);
}
