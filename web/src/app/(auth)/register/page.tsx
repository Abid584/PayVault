import type { Metadata } from "next";
import RegisterView from "./view";

export const metadata: Metadata = { title: "Create account" };

export default function Page() {
  return <RegisterView />;
}
