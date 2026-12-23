"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Filters kept in the URL, so they survive reload and the back button. */
export function useUrlParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  /** Empty values are removed. Changing any filter goes back to page 1. */
  const set = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    if (!("page" in changes)) next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const get = (key: string) => params.get(key) ?? undefined;

  /** The value only when it is one of the allowed ones. */
  const oneOf = <T extends string>(key: string, allowed: readonly T[]): T | undefined =>
    allowed.find((value) => value === params.get(key));

  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const clear = () => router.replace(pathname, { scroll: false });

  return { get, oneOf, set, clear, page };
}
