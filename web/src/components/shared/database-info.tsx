import { ChevronDown, Database } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export type DatabaseObject = { name: string; note: string };

type DatabaseInfoProps = {
  tables?: DatabaseObject[];
  views?: DatabaseObject[];
  procedures?: DatabaseObject[];
  triggers?: DatabaseObject[];
};

const GROUPS = [
  ["tables", "Tables"],
  ["views", "Views"],
  ["procedures", "Procedures"],
  ["triggers", "Triggers"],
] as const;

export function DatabaseInfo(props: DatabaseInfoProps) {
  return (
    <Card>
      <CardContent>
        <details className="group">
          <summary className="flex min-h-10 pointer-coarse:min-h-11 cursor-pointer list-none items-center gap-2 rounded-md font-semibold [&::-webkit-details-marker]:hidden">
            <Database aria-hidden="true" className="size-4" />
            Behind this page
            <ChevronDown aria-hidden="true" className="ml-auto size-4 group-open:rotate-180" />
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {GROUPS.map(([key, heading]) => {
              const items = props[key];
              if (!items?.length) return null;
              return (
                <div key={key}>
                  <h3 className="mb-1 text-[13px] font-medium text-muted-foreground">{heading}</h3>
                  <ul className="flex flex-col gap-1">
                    {items.map((item) => (
                      <li key={item.name} className="break-words">
                        <code className="font-mono text-xs font-medium">{item.name}</code>
                        <span className="text-muted-foreground"> — {item.note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
