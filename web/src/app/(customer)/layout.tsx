import { Guard } from "@/components/layout/guard";

export default function CustomerLayout({ children }: LayoutProps<"/">) {
  return <Guard area="customer">{children}</Guard>;
}
