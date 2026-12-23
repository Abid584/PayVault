"use client";

import Link from "next/link";
import { DateTime } from "@/components/shared/date-time";
import { Details } from "@/components/shared/details";
import { Money } from "@/components/shared/money";
import { QueryView } from "@/components/shared/query-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useKycTiers } from "@/hooks/use-customer";
import { useProfile } from "@/hooks/use-session";
import { formatPhone } from "@/lib/phone";

export default function ProfileView() {
  const profile = useProfile();
  const tiers = useKycTiers();

  return (
    <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Your details</CardTitle></CardHeader>
        <CardContent>
          <Details
            items={[
              ["Name", profile.full_name],
              ["Email", profile.email],
              ["Mobile number", formatPhone(profile.phone)],
              ["Member since", <DateTime key="c" value={profile.created_at} variant="date" />],
              profile.last_login_at ? ["Last login", <DateTime key="l" value={profile.last_login_at} />] : null,
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Verification</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Details
            items={[
              ["Current level", profile.tier_name],
              ["Daily send limit", <Money key="d" amount={profile.daily_send_limit} />],
              ["Used today", <Money key="u" amount={profile.sent_today} />],
              ["Maximum balance", <Money key="m" amount={profile.max_wallet_balance} />],
            ]}
          />
          <QueryView query={tiers} errorTitle="Couldn't load the levels.">
            {(rows) => (
              <Table>
                <caption className="sr-only">Verification levels</caption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Level</TableHead>
                    <TableHead className="text-right">Daily limit</TableHead>
                    <TableHead className="text-right">Max balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((tier) => (
                    <TableRow key={tier.tier_id} className={tier.tier_id === profile.tier_id ? "bg-accent" : undefined}>
                      <TableCell className="whitespace-normal">
                        {tier.tier_name} {tier.tier_id === profile.tier_id && <Badge>Current</Badge>}
                      </TableCell>
                      <TableCell className="text-right"><Money amount={tier.daily_send_limit} /></TableCell>
                      <TableCell className="text-right"><Money amount={tier.max_wallet_balance} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </QueryView>
          <p className="text-muted-foreground">An administrator changes your level after checking your documents.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Merchant</CardTitle></CardHeader>
        <CardContent className="flex flex-col items-start gap-3">
          {profile.merchant_id ? (
            <>
              <p>{profile.business_name}</p>
              <Button variant="outline" asChild><Link href="/merchant">Open merchant dashboard</Link></Button>
            </>
          ) : (
            <>
              <p className="text-muted-foreground">Receive payments from other PayVault users.</p>
              <Button asChild><Link href="/merchant/register">Become a merchant</Link></Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
