"use client";

import { usePathname } from "next/navigation";
import { useDatabaseInfo } from "@/app/providers";
import { DatabaseInfo } from "@/components/shared/database-info";
import { databaseInfoFor } from "@/lib/db-info";

export function PageDatabaseInfo() {
  const info = databaseInfoFor(usePathname());
  const { show } = useDatabaseInfo();
  return show && info ? <DatabaseInfo {...info} /> : null;
}
