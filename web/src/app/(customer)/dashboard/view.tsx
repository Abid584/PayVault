"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, Eye, EyeOff, Send, Store, TriangleAlert } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { TransactionList } from "@/components/shared/transaction-list";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTransactions, useWallets } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { compareMoney, formatMoney, toPaisa } from "@/lib/money";

const ACTIONS = [
  { href: "/add-money", label: "Add money", icon: ArrowDownToLine },
  { href: "/send", label: "Send", icon: Send },
  { href: "/pay", label: "Pay", icon: Store },
  { href: "/withdraw", label: "Withdraw", icon: ArrowUpFromLine },
];

export default function DashboardView() {
  const profile = useProfile();
  const wallets = useWallets();
  const recent = useTransactions({ my_wallet_type: "user", page_size: 5 });
  const [hidden, setHidden] = useState(false);

  const personal = wallets.data?.find((w) => w.wallet_type === "user");
  const blocked = !!personal && personal.status !== "active";
  const limit = toPaisa(profile.daily_send_limit);
  const used = limit > BigInt(0) ? Number((toPaisa(profile.sent_today) * BigInt(100)) / limit) : 0;

  return (
    <>
      {blocked && (
        <Alert variant="destructive" role="alert">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>Your wallet is {personal.status}. You can view it but not move money.</AlertTitle>
        </Alert>
      )}

      <QueryView query={wallets} errorTitle="Couldn't load your balance.">
        {() =>
          personal && (
            <Card>
              <CardContent className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-muted-foreground">Available balance</p>
                  <p className="text-3xl font-semibold break-words tabular-nums sm:text-4xl">
                    {hidden ? "Rs ••••••" : formatMoney(personal.available_balance)}
                  </p>
                  {compareMoney(personal.locked_balance, "0") > 0 && !hidden && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Total <Money amount={personal.balance} /> · <Money amount={personal.locked_balance} /> on hold for withdrawals
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="icon" onClick={() => setHidden((v) => !v)}
                  aria-label={hidden ? "Show balance" : "Hide balance"}>
                  {hidden ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
                </Button>
              </CardContent>
            </Card>
          )
        }
      </QueryView>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ACTIONS.map(({ href, label, icon: Icon }) =>
          blocked ? (
            <Button key={href} variant="outline" className="h-14 bg-card" disabled><Icon aria-hidden="true" />{label}</Button>
          ) : (
            <Button key={href} variant="outline" className="h-14 bg-card" asChild>
              <Link href={href}><Icon aria-hidden="true" />{label}</Link>
            </Button>
          ),
        )}
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-3">
        <section className="flex min-w-0 flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Recent activity</h2>
            <Button variant="link" asChild><Link href="/transactions">View all</Link></Button>
          </div>
          <QueryView query={recent} errorTitle="Couldn't load transactions.">
            {(page) =>
              page.rows.length ? (
                <TransactionList rows={page.rows} />
              ) : (
                <Card>
                  <EmptyState message="No transactions yet" action={<Button asChild><Link href="/add-money">Add money</Link></Button>} />
                </Card>
              )
            }
          </QueryView>
        </section>

        <Card className="self-start">
          <CardHeader><CardTitle>Daily send limit</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Progress value={Math.min(100, used)} className="h-2" aria-label="Daily limit used" />
            <p><Money amount={profile.sent_today} /> of <Money amount={profile.daily_send_limit} /> sent today</p>
            <p className="text-xs text-muted-foreground">{profile.tier_name} · Resets at midnight</p>
            {profile.last_login_at && (
              <p className="text-xs text-muted-foreground">Last login <DateTime value={profile.last_login_at} /></p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
