"use client";

import { useState } from "react";
import { LogOut, Menu, RotateCcw, User, Zap } from "lucide-react";
import { useDatabaseInfo } from "@/app/providers";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useDemoTools, useLogout } from "@/hooks/use-session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ROLE_LABELS, type Role } from "@/lib/labels";

export type HeaderUser = { name: string; role: Role };

export function AppHeader({ title, user, onMenu }: { title: string; user: HeaderUser; onMenu: () => void }) {
  const { show, setShow } = useDatabaseInfo();
  const demo = useDemoTools();
  const logout = useLogout();
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b bg-card px-4 md:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu aria-hidden="true" />
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-lg font-semibold sm:text-2xl">{title}</h1>

      <Label className="flex min-h-10 items-center gap-2 text-[13px]">
        <Switch checked={show} onCheckedChange={setShow} aria-label="Database info" />
        <span className="hidden sm:inline">Database info</span>
      </Label>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label={`Account menu for ${user.name}`}>
            <User aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="flex items-center justify-between gap-2">
            {user.name}
            <Badge variant="secondary">{ROLE_LABELS[user.role]}</Badge>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Demo tools</DropdownMenuLabel>
            <DropdownMenuItem className="min-h-10" onSelect={() => setConfirmReset(true)}>
              <RotateCcw aria-hidden="true" /> Reset demo data
            </DropdownMenuItem>
            <DropdownMenuItem className="min-h-10" onSelect={demo.failNextRequest}>
              <Zap aria-hidden="true" /> Make the next request fail
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="min-h-10" onSelect={logout}>
            <LogOut aria-hidden="true" /> Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset demo data?"
        description="Every change made in this browser is removed and the starting data comes back."
        confirmLabel="Reset demo data"
        destructive
        onConfirm={demo.reset}
      />
    </header>
  );
}
