// What every mock service shares: the store, the session, the delay and the guards.
import { ServiceError } from "@/lib/errors";
import type { RoleName, UserRow } from "@/types/database";
import type { Page, Paging } from "@/types/services";
import { rolesOf, type Context } from "./procedures";
import type { MockDb, StorageLike, Store } from "./store";

export const SESSION_KEY = "payvault:session";

export type RuntimeOptions = {
  store: Store;
  session: StorageLike;
  now?: () => Date;
  /** Milliseconds before a call answers. */
  delay?: () => number;
};

export function createRuntime({ store, session, now = () => new Date(), delay = () => 300 + Math.random() * 300 }: RuntimeOptions) {
  let failNext = false;

  /**
   * Wait, then do the whole job without any further await, so that loading,
   * changing and saving the data cannot be interrupted.
   */
  async function call<T>(work: () => T, { canFail = true } = {}): Promise<T> {
    await new Promise((resolve) => setTimeout(resolve, delay()));
    if (canFail && failNext) {
      failNext = false;
      throw new ServiceError("NETWORK");
    }
    return work();
  }

  const sessionUserId = () => session.getItem(SESSION_KEY);

  /** The logged-in user, who must have one of `roles` if any are given. */
  function requireUser(db: MockDb, roles?: RoleName[]): UserRow {
    const id = sessionUserId();
    const user = id ? db.users.find((u) => u.user_id === id) : undefined;
    if (!user) throw new ServiceError("UNAUTHENTICATED");
    if (roles && !rolesOf(db, user.user_id).some((role) => roles.includes(role))) {
      throw new ServiceError("FORBIDDEN");
    }
    return user;
  }

  const context = (db: MockDb, appUser: string | null, dbUser: Context["dbUser"] = "pv_app"): Context => ({
    db, appUser, dbUser, now: now(),
  });

  return {
    store,
    now,
    call,
    context,
    requireUser,
    sessionUserId,
    signIn: (userId: string) => session.setItem(SESSION_KEY, userId),
    signOut: () => session.removeItem(SESSION_KEY),
    failNextRequest: () => {
      failNext = true;
    },
  };
}

export type Runtime = ReturnType<typeof createRuntime>;

export function paginate<T>(rows: T[], { page = 1, page_size }: Paging, defaultSize: number): Page<T> {
  const size = page_size ?? defaultSize;
  const last = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, page), last);
  return { rows: rows.slice((current - 1) * size, current * size), total: rows.length, page: current, page_size: size };
}

/** Newest first; rows made at the same moment go by id. */
export function newestFirst<T>(rows: T[], time: (row: T) => string, id: (row: T) => string): T[] {
  return [...rows].sort((a, b) => time(b).localeCompare(time(a)) || Number(id(b)) - Number(id(a)));
}
