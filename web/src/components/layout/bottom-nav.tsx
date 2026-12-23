"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { BOTTOM_NAV_HREFS, activeItem, type NavGroup } from "./nav-items";
import { cn } from "@/lib/utils";

const ITEM = "flex min-h-14 w-full flex-col items-center justify-center gap-1 text-xs";

export function BottomNav({ groups, onMenu }: { groups: NavGroup[]; onMenu: () => void }) {
  const current = activeItem(groups, usePathname())?.href;
  const items = groups.flatMap((g) => g.items).filter((i) => BOTTOM_NAV_HREFS.includes(i.href));
  return (
    <nav aria-label="Quick menu" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-5">
        {items.map(({ href, label, shortLabel, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === current ? "page" : undefined}
              className={cn(ITEM, href === current ? "font-semibold text-primary" : "text-muted-foreground")}
            >
              <Icon aria-hidden="true" className="size-5" />
              {shortLabel ?? label}
            </Link>
          </li>
        ))}
        <li>
          <button type="button" onClick={onMenu} className={cn(ITEM, "text-muted-foreground")}>
            <Menu aria-hidden="true" className="size-5" />
            Menu
          </button>
        </li>
      </ul>
    </nav>
  );
}
