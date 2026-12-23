"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeItem, type NavGroup } from "./nav-items";
import { cn } from "@/lib/utils";

/** Brand and menu on the navy background. Used by the fixed sidebar and the mobile sheet. */
export function AppSidebar({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const current = activeItem(groups, usePathname())?.href;
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-sidebar px-3 py-4 text-sidebar-foreground [--ring:var(--sidebar-ring)]">
      <p className="px-3 pb-4 text-lg font-semibold text-sidebar-accent-foreground">PayVault</p>
      <nav aria-label="Main menu" className="flex flex-col gap-4">
        {groups.map((group, index) => (
          <div key={group.label ?? index}>
            {group.label && <p className="px-3 pb-1 text-xs font-medium">{group.label}</p>}
            <ul className="flex flex-col gap-0.5">
              {group.items.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={href === current ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-md px-3 pointer-coarse:min-h-11 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      href === current && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}
