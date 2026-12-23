import { Button } from "@/components/ui/button";

export function Pagination({ total, page, pageSize, onPage }: {
  total: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
}) {
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] text-muted-foreground" aria-live="polite">Showing {first}–{last} of {total}</p>
      <div className="flex gap-2">
        <Button variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button variant="outline" disabled={last >= total} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </nav>
  );
}
