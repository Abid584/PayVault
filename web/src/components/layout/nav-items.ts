import {
  ArrowDownToLine, ArrowLeftRight, BarChart3, Briefcase, FileText, History, KeyRound, Landmark,
  LayoutDashboard, PlusCircle, ScrollText, Send, ShieldCheck, Store, User, Users, type LucideIcon,
} from "lucide-react";

export type Area = "customer" | "staff";
export type NavItem = { href: string; label: string; icon: LucideIcon; shortLabel?: string };
export type NavGroup = { label?: string; items: NavItem[] };

export function navGroups(area: Area, hasMerchant: boolean): NavGroup[] {
  if (area === "staff") {
    return [{
      items: [
        { href: "/staff", label: "Overview", icon: LayoutDashboard },
        { href: "/staff/users", label: "Users", icon: Users },
        { href: "/staff/merchants", label: "Merchants", icon: Store },
        { href: "/staff/transactions", label: "Transactions", icon: ArrowLeftRight },
        { href: "/staff/audit-log", label: "Audit log", icon: ScrollText },
        { href: "/staff/login-attempts", label: "Login attempts", icon: KeyRound },
        { href: "/staff/reports", label: "Reports", icon: BarChart3 },
        { href: "/staff/integrity", label: "Integrity", icon: ShieldCheck },
      ],
    }];
  }
  return [
    {
      label: "Main",
      items: [
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/send", label: "Send money", shortLabel: "Send", icon: Send },
        { href: "/pay", label: "Pay merchant", shortLabel: "Pay", icon: Store },
        { href: "/add-money", label: "Add money", icon: PlusCircle },
        { href: "/withdraw", label: "Withdraw", icon: ArrowDownToLine },
      ],
    },
    {
      label: "Records",
      items: [
        { href: "/transactions", label: "Transactions", shortLabel: "History", icon: History },
        { href: "/statements", label: "Statements", icon: FileText },
      ],
    },
    {
      label: "Business",
      items: [
        hasMerchant
          ? { href: "/merchant", label: "Merchant dashboard", icon: Briefcase }
          : { href: "/merchant/register", label: "Become a merchant", icon: Briefcase },
      ],
    },
    {
      label: "Account",
      items: [
        { href: "/bank-accounts", label: "Bank accounts", icon: Landmark },
        { href: "/profile", label: "Profile", icon: User },
      ],
    },
  ];
}

export const BOTTOM_NAV_HREFS = ["/dashboard", "/send", "/pay", "/transactions"];

/** The menu item for a path: the longest href that the path starts with. */
export function activeItem(groups: NavGroup[], pathname: string): NavItem | undefined {
  return groups
    .flatMap((g) => g.items)
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
