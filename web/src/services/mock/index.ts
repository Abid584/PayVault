import type { DemoService } from "@/types/services";
import { createAuthService } from "./auth";
import { createCustomerService } from "./customer";
import { createRuntime, type RuntimeOptions } from "./runtime";
import { createStaffService } from "./staff";

export function createMockServices(options: RuntimeOptions) {
  const rt = createRuntime(options);
  const demo: DemoService = {
    reset: () =>
      rt.call(
        () => {
          rt.store.reset();
          const id = rt.sessionUserId();
          if (id && !rt.store.read().users.some((u) => u.user_id === id)) rt.signOut();
        },
        { canFail: false },
      ),
    failNextRequest: rt.failNextRequest,
  };
  return { auth: createAuthService(rt), customer: createCustomerService(rt), staff: createStaffService(rt), demo };
}
