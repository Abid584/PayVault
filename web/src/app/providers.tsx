"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ServiceError } from "@/lib/errors";
import { DATA_KEY } from "@/services";

const DatabaseInfoContext = createContext<{ show: boolean; setShow: (show: boolean) => void }>({
  show: true,
  setShow: () => {},
});

/** The header switch that shows or hides every "Behind this page" panel. */
export const useDatabaseInfo = () => useContext(DatabaseInfoContext);

function createQueryClient() {
  // A call that finds no session means the user was signed out: ask again, so the guard redirects.
  const onError = (error: unknown) => {
    if (error instanceof ServiceError && error.code === "UNAUTHENTICATED") {
      client.invalidateQueries({ queryKey: ["session"] });
    }
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      // Errors are shown at once, with "Try again". Mutations are never retried automatically.
      queries: { retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
  return client;
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  const [show, setShow] = useState(true);

  // Another tab changed the data: load it again.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === DATA_KEY || event.key === null) client.invalidateQueries();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [client]);

  return (
    <QueryClientProvider client={client}>
      <DatabaseInfoContext.Provider value={{ show, setShow }}>{children}</DatabaseInfoContext.Provider>
      <Toaster theme="light" position="top-center" />
    </QueryClientProvider>
  );
}
