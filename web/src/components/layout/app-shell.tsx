"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PageDatabaseInfo } from "@/components/shared/page-database-info";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { AppHeader, type HeaderUser } from "./app-header";
import { AppSidebar } from "./app-sidebar";
import { BottomNav } from "./bottom-nav";
import { activeItem, navGroups, type Area } from "./nav-items";
import { cn } from "@/lib/utils";

type AppShellProps = {
  area: Area;
  user: HeaderUser;
  hasMerchant?: boolean;
  /** Overrides the title taken from the menu item. */
  title?: string;
  children: ReactNode;
};

export function AppShell({ area, user, hasMerchant = false, title, children }: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const groups = navGroups(area, hasMerchant);
  const openMenu = () => setMenuOpen(true);

  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-60 lg:block">
        <AppSidebar groups={groups} />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" showCloseButton={false} className="gap-0 border-0 data-[side=left]:w-60">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages in PayVault</SheetDescription>
          <AppSidebar groups={groups} onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-dvh min-w-0 flex-col lg:pl-60">
        <AppHeader title={title ?? activeItem(groups, pathname)?.label ?? "PayVault"} user={user} onMenu={openMenu} />
        <main
          id="content"
          tabIndex={-1}
          className={cn(
            "mx-auto w-full flex-1 p-4 md:p-6 lg:p-8",
            area === "staff" ? "max-w-[1344px]" : "max-w-[1184px]",
            area === "customer" && "pb-24 md:pb-24 lg:pb-8",
          )}
        >
          <div className="flex flex-col gap-4 md:gap-6">
            {children}
            <PageDatabaseInfo />
          </div>
        </main>
      </div>

      {area === "customer" && <BottomNav groups={groups} onMenu={openMenu} />}
    </>
  );
}
