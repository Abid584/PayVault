"use client";

import { PagedTable } from "@/components/shared/data-table";
import { DateTime } from "@/components/shared/date-time";
import { FilterBar, FilterSelect } from "@/components/shared/filters";
import { QueryView } from "@/components/shared/query-view";
import { SearchFilter } from "@/components/shared/search-filter";
import { StatusBadge } from "@/components/shared/status-badge";
import { useKycTiers } from "@/hooks/use-customer";
import { useUsers } from "@/hooks/use-staff";
import { useUrlParams } from "@/hooks/use-url-params";
import { ROLE_LABELS, STATUS_LABELS } from "@/lib/labels";
import { formatPhone } from "@/lib/phone";

const STATUSES = ["active", "locked", "closed"] as const;

export default function UsersView() {
  const url = useUrlParams();
  const tiers = useKycTiers().data ?? [];
  const tier = url.get("tier");
  const filter = { search: url.get("q"), status: url.oneOf("status", STATUSES), kyc_tier_id: tier ? Number(tier) : undefined };
  const query = useUsers({ ...filter, page: url.page, page_size: 10 });

  return (
    <>
      <FilterBar active={Object.values(filter).some(Boolean)} onClear={url.clear}>
        <SearchFilter label="Search" placeholder="Name, email or phone" value={filter.search} onChange={(v) => url.set({ q: v })} />
        <FilterSelect label="Status" value={filter.status} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
          onChange={(v) => url.set({ status: v })} />
        <FilterSelect label="Tier" value={tier} options={tiers.map((t) => ({ value: String(t.tier_id), label: t.tier_name }))}
          onChange={(v) => url.set({ tier: v })} />
      </FilterBar>

      <QueryView query={query} errorTitle="Couldn't load users.">
        {(page) => (
          <PagedTable caption="Users" page={page} emptyMessage="No users match these filters" onPage={(p) => url.set({ page: String(p) })}
            rowKey={(u) => u.user_id} rowHref={(u) => `/staff/users/${u.user_id}`}
            columns={[
              { header: "Name", cell: (u) => u.full_name },
              { header: "Email", cell: (u) => u.email },
              { header: "Phone", cell: (u) => formatPhone(u.phone) },
              { header: "Tier", cell: (u) => u.tier_name },
              { header: "Roles", cell: (u) => u.roles.map((r) => ROLE_LABELS[r]).join(", ") },
              { header: "Status", cell: (u) => <StatusBadge status={u.status} /> },
              { header: "Last login", cell: (u) => (u.last_login_at ? <DateTime value={u.last_login_at} /> : "Never") },
            ]} />
        )}
      </QueryView>
    </>
  );
}
