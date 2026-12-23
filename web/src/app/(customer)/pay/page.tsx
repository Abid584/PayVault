import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shared/query-view";
import View from "./view";

export const metadata: Metadata = { title: "Pay merchant" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <View />
    </Suspense>
  );
}
