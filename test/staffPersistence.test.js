import test from "node:test";
import assert from "node:assert/strict";
import {
  readStaffCredential,
  saveStaffCredential,
  clearStaffCredential,
} from "../src/staffPersistence.js";
import {
  readDismissed,
  rememberDismissed,
  readHistory,
  saveHistory,
} from "../src/staff/notifications/dismissed.js";
const fakeStorage = () => {
  const map = new Map();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
};
test("refresh credential survives reload, is replaced on rotation and removed on logout", () => {
  const storage = fakeStorage();
  assert.equal(readStaffCredential(storage), null);
  saveStaffCredential(
    {
      refreshToken: "token-1",
      accessToken: "not-saved",
      password: "not-saved",
    },
    storage,
  );
  assert.deepEqual(readStaffCredential(storage), { refreshToken: "token-1" });
  assert.deepEqual([...storage.map.values()], ["token-1"]);
  saveStaffCredential({ refreshToken: "token-2" }, storage);
  assert.deepEqual(readStaffCredential(storage), { refreshToken: "token-2" });
  clearStaffCredential(storage);
  assert.equal(readStaffCredential(storage), null);
});
test("viewed notifications stay deleted after refresh and are scoped to staff account", () => {
  const storage = fakeStorage();
  const next = rememberDismissed(
    "tenant-a:user",
    new Set(),
    ["order:123"],
    storage,
  );
  assert.deepEqual([...next], ["order:123"]);
  assert.deepEqual(readDismissed("tenant-a:user", storage), ["order:123"]);
  assert.deepEqual(readDismissed("tenant-b:user", storage), []);
});
test("blocked storage does not break the in-memory session", () => {
  const storage = {
    getItem() {
      throw Error("blocked");
    },
    setItem() {
      throw Error("blocked");
    },
    removeItem() {
      throw Error("blocked");
    },
  };
  assert.equal(readStaffCredential(storage), null);
  assert.doesNotThrow(() =>
    saveStaffCredential({ refreshToken: "x" }, storage),
  );
  assert.doesNotThrow(() => clearStaffCredential(storage));
});

test("unread history survives closing and reopening and dismissed entries cannot be restored", () => {
  const storage = fakeStorage();
  const task = {
    key: "first:x",
    title: "New order",
    tab: "Tables",
    receivedAt: 100,
  };
  saveHistory("tenant:user", [task], storage);
  assert.deepEqual(readHistory("tenant:user", storage), [task]);
  rememberDismissed("tenant:user", new Set(), [task.key], storage);
  saveHistory("tenant:user", [task], storage);
  assert.deepEqual(readHistory("tenant:user", storage), []);
});
