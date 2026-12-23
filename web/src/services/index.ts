// The only place that chooses where data comes from. Pages and hooks import from here.
// To connect the real database, add services/http and pick it here (plan 6.6).
import { createMockServices } from "./mock";
import { buildSeed } from "./mock/seed";
import { browserStorage, createStore, DB_KEY, type StorageLike } from "./mock/store";

const source = process.env.NEXT_PUBLIC_DATA_SOURCE ?? "mock";
if (source !== "mock") throw new Error(`Data source "${source}" is not implemented yet`);

const browserSession: StorageLike = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
};

export const { auth, customer, staff, demo } = createMockServices({
  store: createStore(browserStorage, () => buildSeed()),
  session: browserSession,
});

/** The localStorage key that changes when any tab changes the data. */
export const DATA_KEY = DB_KEY;
