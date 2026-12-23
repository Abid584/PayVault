import { describe, expect, it, vi } from "vitest";
import { createStore, DB_KEY, emptyDb, nextId, type StorageLike } from "./store";

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const role = { role_id: 1, role_name: "customer" as const, description: "x" };

describe("mock store", () => {
  it("creates the initial data once", () => {
    const createInitial = vi.fn(emptyDb);
    const store = createStore(memoryStorage(), createInitial);
    store.read();
    store.read();
    expect(createInitial).toHaveBeenCalledTimes(1);
  });

  it("saves a transaction that returns", () => {
    const store = createStore(memoryStorage(), emptyDb);
    const id = store.transact((db) => {
      db.roles.push(role);
      return nextId(db, "users");
    });
    expect(id).toBe("1");
    expect(store.read().roles).toHaveLength(1);
    expect(store.read().sequences.users).toBe(1);
  });

  it("rolls back everything when the work throws", () => {
    const storage = memoryStorage();
    const store = createStore(storage, emptyDb);
    store.read();
    const before = storage.data.get(DB_KEY);
    expect(() =>
      store.transact((db) => {
        db.roles.push(role);
        nextId(db, "users");
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(storage.data.get(DB_KEY)).toBe(before);
  });

  it("refuses asynchronous work", () => {
    const store = createStore(memoryStorage(), emptyDb);
    expect(() => store.transact(async (db) => void db.roles.push(role))).toThrow("synchronous");
    expect(store.read().roles).toHaveLength(0);
  });

  it("does not save changes made to a read copy", () => {
    const store = createStore(memoryStorage(), emptyDb);
    store.read().roles.push(role);
    expect(store.read().roles).toHaveLength(0);
  });

  it.each(["not json", "{}", "null", '{"users":[]}'])("starts again when the saved data is %j", (saved) => {
    const storage = memoryStorage();
    storage.setItem(DB_KEY, saved);
    expect(createStore(storage, emptyDb).read().users).toEqual([]);
    expect(storage.data.get(DB_KEY)).toBe(JSON.stringify(emptyDb()));
  });

  it("reset brings back the initial data", () => {
    const store = createStore(memoryStorage(), emptyDb);
    store.transact((db) => void db.roles.push(role));
    store.reset();
    expect(store.read().roles).toHaveLength(0);
  });
});
