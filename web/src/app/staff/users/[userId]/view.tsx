"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DateTime } from "@/components/shared/date-time";
import { Details } from "@/components/shared/details";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect } from "@/components/shared/filters";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useKycTiers } from "@/hooks/use-customer";
import { useIsAdmin, useSetUserStatus, useSetUserTier, useSetWalletStatus, useStaffUser } from "@/hooks/use-staff";
import { CATEGORY_LABELS, ROLE_LABELS, WALLET_TYPE_LABELS } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import type { StaffUserDetail } from "@/types/services";

export default function UserView() {
  const { userId } = useParams<{ userId: string }>();
  const query = useStaffUser(userId);

  return (
    <>
      <Button variant="link" className="self-start px-0" asChild><Link href="/staff/users">← All users</Link></Button>
      <QueryView query={query} errorTitle="Couldn't load this user.">
        {(user) =>
          user ? <UserDetail user={user} /> : (
            <Card><EmptyState message="This user doesn't exist." action={<Button asChild><Link href="/staff/users">Back to users</Link></Button>} /></Card>
          )
        }
      </QueryView>
    </>
  );
}

function UserDetail({ user }: { user: StaffUserDetail }) {
  const isAdmin = useIsAdmin();
  // Staff accounts, including your own, cannot be changed.
  const canChange = isAdmin && !user.roles.some((r) => r === "admin" || r === "auditor");
  const setStatus = useSetUserStatus();
  const setWallet = useSetWalletStatus();
  const locked = user.status === "locked";

  return (
    <>
      <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{user.full_name}</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Details
              items={[
                ["Status", <StatusBadge key="s" status={user.status} />],
                ["Email", user.email],
                ["Mobile number", formatPhone(user.phone)],
                ["Roles", user.roles.map((r) => ROLE_LABELS[r]).join(", ")],
                ["KYC tier", user.tier_name],
                ["Member since", <DateTime key="c" value={user.created_at} variant="date" />],
                ["Last login", user.last_login_at ? <DateTime key="l" value={user.last_login_at} /> : "Never"],
                ["Failed logins in a row", String(user.failed_login_count)],
                ["Login locked until", user.locked_until ? <DateTime key="u" value={user.locked_until} /> : "Not locked"],
              ]}
            />
            <Link className="text-primary underline underline-offset-4" href={`/staff/audit-log?table=users&record=${user.user_id}`}>
              Audit entries for this user
            </Link>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4 md:gap-6">
          {canChange && (
            <Card>
              <CardHeader><CardTitle>Admin actions</CardTitle></CardHeader>
              <CardContent className="flex flex-col items-start gap-4">
                {user.status !== "closed" && (
                  <ConfirmDialog
                    trigger={<Button variant={locked ? "outline" : "destructive"} disabled={setStatus.isPending}>{locked ? "Unlock user" : "Lock user"}</Button>}
                    title={locked ? `Unlock ${user.full_name}?` : `Lock ${user.full_name}?`}
                    description={locked ? "They will be able to log in and move money again." : "They won't be able to log in or move money."}
                    confirmLabel={locked ? "Unlock user" : "Lock user"}
                    destructive={!locked}
                    onConfirm={() => setStatus.mutate({ user_id: user.user_id, status: locked ? "active" : "locked" })}
                  />
                )}
                <TierChange user={user} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Wallets</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-3">
              {user.wallets.map((w) => {
                const frozen = w.status === "frozen";
                const name = WALLET_TYPE_LABELS[w.wallet_type];
                return (
                  <div key={w.wallet_id} className="flex flex-col gap-2 rounded-md border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{name} wallet #{w.wallet_id}</p>
                      <StatusBadge status={w.status} />
                    </div>
                    <p>Balance <Money amount={w.balance} /> · On hold <Money amount={w.locked_balance} /></p>
                    {canChange && w.status !== "closed" && (
                      <ConfirmDialog
                        trigger={<Button variant="outline" className="self-start" disabled={setWallet.isPending}>{frozen ? "Unfreeze wallet" : "Freeze wallet"}</Button>}
                        title={frozen ? `Unfreeze the ${name.toLowerCase()} wallet?` : `Freeze the ${name.toLowerCase()} wallet?`}
                        description={frozen ? "Money can move in and out of it again." : "No money can move in or out of it until it is unfrozen."}
                        confirmLabel={frozen ? "Unfreeze wallet" : "Freeze wallet"}
                        destructive={!frozen}
                        onConfirm={() => setWallet.mutate({ wallet_id: w.wallet_id, status: frozen ? "active" : "frozen" })}
                      />
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {user.merchant && (
            <Card>
              <CardHeader><CardTitle>Merchant profile</CardTitle></CardHeader>
              <CardContent>
                <Details items={[
                  ["Business", user.merchant.business_name],
                  ["Code", <span key="c" className="font-mono">{user.merchant.merchant_code}</span>],
                  ["Category", CATEGORY_LABELS[user.merchant.category]],
                  ["Status", <StatusBadge key="s" status={user.merchant.status} />],
                ]} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Bank accounts</CardTitle></CardHeader>
            <CardContent>
              {user.funding_sources.length ? (
                <ul className="divide-y">
                  {user.funding_sources.map((f) => <li key={f.funding_source_id} className="py-2">{f.bank_name} •••• {f.account_last4}</li>)}
                </ul>
              ) : <p className="text-muted-foreground">No bank accounts.</p>}
            </CardContent>
          </Card>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Latest login attempts</h2>
        {user.login_attempts.length ? (
          <DataTable caption="Latest login attempts" rows={user.login_attempts} rowKey={(a) => a.attempt_id}
            columns={[
              { header: "Time", cell: (a) => <DateTime value={a.attempted_at} /> },
              { header: "Email entered", cell: (a) => a.email_entered },
              { header: "Result", cell: (a) => <StatusBadge status={a.success ? "success" : "failed"} /> },
              { header: "IP address", cell: (a) => a.ip_address },
            ]} />
        ) : <Card><EmptyState message="This user has not tried to log in." /></Card>}
      </section>
    </>
  );
}

function TierChange({ user }: { user: StaffUserDetail }) {
  const tiers = useKycTiers().data ?? [];
  const setTier = useSetUserTier();
  const [chosen, setChosen] = useState(String(user.kyc_tier_id));
  const current = tiers.find((t) => t.tier_id === user.kyc_tier_id);
  const next = tiers.find((t) => String(t.tier_id) === chosen);
  const changed = !!current && !!next && current.tier_id !== next.tier_id;

  return (
    <div className="flex w-full flex-col items-start gap-2">
      <div className="w-full">
        <FilterSelect label="KYC tier" value={chosen} allLabel={null}
          options={tiers.map((t) => ({ value: String(t.tier_id), label: t.tier_name }))}
          onChange={(v) => v && setChosen(v)} />
      </div>
      <ConfirmDialog
        trigger={<Button variant="outline" disabled={!changed || setTier.isPending}>Change KYC tier</Button>}
        title={`Change tier to ${next?.tier_name ?? ""}?`}
        description={
          current && next
            ? `Daily send limit: ${formatMoney(current.daily_send_limit)} → ${formatMoney(next.daily_send_limit)}. Maximum balance: ${formatMoney(current.max_wallet_balance)} → ${formatMoney(next.max_wallet_balance)}.`
            : ""
        }
        confirmLabel="Change tier"
        onConfirm={() => next && setTier.mutate({ user_id: user.user_id, kyc_tier_id: next.tier_id })}
      />
    </div>
  );
}
