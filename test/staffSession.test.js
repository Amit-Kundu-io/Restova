import test from "node:test";
import assert from "node:assert/strict";
import { createStaffSession } from "../src/staffSession.js";

const first = { accessToken: "first", refreshToken: "r1" };
const second = { accessToken: "second", refreshToken: "r2" };
const unauthorized = () =>
  Object.assign(new Error("Authentication required"), { status: 401 });

test("persistent 401 stops after one refresh and closes the session", async () => {
  let refreshes = 0,
    calls = 0,
    ended = 0,
    revoked;
  const s = createStaffSession(
    first,
    async (path, method, body) => {
      if (path === "/auth/refresh-token") {
        refreshes++;
        return second;
      }
      if (path === "/auth/logout") {
        revoked = body.refreshToken;
        return;
      }
      calls++;
      throw unauthorized();
    },
    () => {},
    () => ended++,
  );
  await assert.rejects(s.call("/staff/dashboard"), { status: 401 });
  await assert.rejects(s.call("/staff/dashboard"), /Sign in again/);
  assert.deepEqual([refreshes, calls, ended, revoked], [1, 2, 1, "r2"]);
});

test("concurrent expired-token responses share one refresh", async () => {
  let refreshes = 0,
    changes = 0,
    ended = 0;
  const s = createStaffSession(
    first,
    async (path, method, body, token) => {
      if (path === "/auth/refresh-token") {
        refreshes++;
        return second;
      }
      if (token === "first") throw unauthorized();
      return token;
    },
    () => changes++,
    () => ended++,
  );
  assert.deepEqual(
    await Promise.all([s.call("/a"), s.call("/b"), s.call("/c")]),
    ["second", "second", "second"],
  );
  assert.deepEqual([refreshes, changes, ended], [1, 1, 0]);
});

test("a reconnect request cannot rotate a newly issued but rejected token", async () => {
  let refreshes = 0,
    ended = 0;
  const s = createStaffSession(
    first,
    async (path) => {
      if (path === "/auth/refresh-token") {
        refreshes++;
        return second;
      }
      if (path === "/auth/logout") return;
      throw unauthorized();
    },
    () => {},
    () => ended++,
  );
  await s.refresh();
  await assert.rejects(s.call("/staff/dashboard"), { status: 401 });
  assert.deepEqual([refreshes, ended], [1, 1]);
});

test("logout during refresh revokes the rotated credential without replacing local state", async () => {
  let resolve,
    changes = 0,
    ended = 0,
    revoked;
  const response = new Promise((r) => (resolve = r));
  const s = createStaffSession(
    first,
    async (path, method, body) => {
      if (path === "/auth/refresh-token") return response;
      if (path === "/auth/logout") {
        revoked = body.refreshToken;
        return;
      }
    },
    () => changes++,
    () => ended++,
  );
  const rotation = s.refresh();
  s.end();
  resolve(second);
  await assert.rejects(rotation, /Sign in again/);
  assert.deepEqual([changes, ended, revoked], [0, 1, "r2"]);
});

test("403 does not refresh credentials", async () => {
  let refreshes = 0;
  const s = createStaffSession(
    first,
    async (path) => {
      if (path === "/auth/refresh-token") {
        refreshes++;
        return second;
      }
      throw Object.assign(new Error("Access denied"), { status: 403 });
    },
    () => {},
    () => {},
  );
  await assert.rejects(s.call("/staff/dashboard"), { status: 403 });
  assert.equal(refreshes, 0);
});

test("remembered session survives a temporary connection failure but not rejected refresh", async () => {
  let ended = 0,
    requests = 0;
  const s = createStaffSession(
    first,
    async (path) => {
      if (path === "/auth/logout") return;
      requests++;
      if (requests === 1) throw new Error("network offline");
      if (requests === 2) return second;
      throw unauthorized();
    },
    () => {},
    () => ended++,
    Date.now,
    null,
    true,
  );
  await assert.rejects(s.refresh(), /network offline/);
  assert.equal(ended, 0);
  assert.deepEqual(await s.refresh(), second);
  await assert.rejects(s.refresh(), { status: 401 });
  assert.equal(ended, 1);
});
