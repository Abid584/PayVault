import { formatTime } from "@/lib/dates";
import { ServiceError } from "@/lib/errors";
import type { AuthService } from "@/types/services";
import * as sp from "./procedures";
import type { Runtime } from "./runtime";

export function createAuthService(rt: Runtime): AuthService {
  const lockedError = (until: string | null) =>
    new ServiceError("LOGIN_LOCKED", {
      message: until ? `Too many failed attempts. Try again after ${formatTime(until)}.` : undefined,
    });

  return {
    login: ({ email, password }) =>
      rt.call(() => {
        // The attempt is recorded and committed before any error is thrown.
        const { result, userId, lockedUntil } = rt.store.transact((db) => {
          const user = sp.findLogin(db, email);
          const ctx = rt.context(db, null);
          const stillLocked = !!user?.locked_until && new Date(user.locked_until) > ctx.now;
          const matches = !stillLocked && user?.password_hash === `mock:${password}`;
          const outcome = sp.recordLogin(ctx, email, matches);
          return { result: outcome, userId: user?.user_id, lockedUntil: user?.locked_until ?? null };
        });

        if (result === "locked") throw lockedError(lockedUntil);
        if (result === "account_locked") throw new ServiceError("ACCOUNT_LOCKED");
        if (result === "account_closed") throw new ServiceError("ACCOUNT_CLOSED");
        if (result !== "ok" || !userId) throw new ServiceError("INVALID_CREDENTIALS");
        rt.signIn(userId);
        return sp.getProfile(rt.store.read(), userId, rt.now());
      }),

    register: ({ full_name, email, phone, password }) =>
      rt.call(() => {
        const userId = rt.store.transact((db) =>
          sp.registerUser(rt.context(db, null), full_name, email, phone, `mock:${password}`),
        );
        rt.signIn(userId);
        return sp.getProfile(rt.store.read(), userId, rt.now());
      }),

    // Never made to fail on purpose: that would look like being logged out.
    getSession: () =>
      rt.call(
        () => {
          const db = rt.store.read();
          const id = rt.sessionUserId();
          if (!id || !db.users.some((u) => u.user_id === id)) return null;
          return sp.getProfile(db, id, rt.now());
        },
        { canFail: false },
      ),

    logout: () => rt.call(() => rt.signOut(), { canFail: false }),
  };
}
