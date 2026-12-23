import { Guard } from "@/components/layout/guard";

export default function StaffLayout({ children }: LayoutProps<"/staff">) {
  return <Guard area="staff">{children}</Guard>;
}
