import type { ReactNode } from "react";

// The page title (h1) is in the shell header. This adds a description, actions
// and, for a sub-section, its own h2.
export function PageHeader({ title, description, actions }: { title?: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        {title && <h2 className="text-base font-semibold">{title}</h2>}
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-col gap-2 sm:flex-row">{actions}</div>}
    </div>
  );
}
