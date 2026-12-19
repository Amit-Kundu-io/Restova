import test from "node:test";
import assert from "node:assert/strict";
import { deviceStore, deviceTransport } from "../src/deviceSession.js";

function storage() {
  const values = new Map();
  return {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
}
function locks() {
  let tail = Promise.resolve();
  return {
    request(_name, fn) {
      const next = tail.then(fn);
      tail = next.catch(() => {});
      return next;
    },
  };
}
const first = {
  accessToken: "a1",
  refreshToken: "r1",
  accessTokenExpiresInSeconds: 900,
  email: "staff@example.test",
};
const next = { ...first, accessToken: "a2", refreshToken: "r2" };
test("persistent browser store preserves server-issued tokens only, with isolated session identity", () => {
  const s = storage(),
    l = locks();
  const a = deviceStore(s, l);
  a.write({ id: "id-one", pair: { ...first, password: "must-not-save" } });
  assert.deepEqual(deviceStore(s, l).read(), { id: "id-one", pair: first });
  a.clear("wrong-id");
  assert.equal(a.read().id, "id-one");
  a.clear("id-one");
  assert.equal(a.read(), null);
  assert.equal(deviceStore(s, {}), null);
});
test("parallel tabs serialize rotation and never send the same spent refresh token twice", async () => {
  const store = deviceStore(storage(), locks());
  store.write({ id: "one", pair: first });
  let count = 0;
  const api = async (path, method, body) => {
    assert.equal(path, "/auth/refresh-token");
    assert.equal(body.refreshToken, "r1");
    ++count;
    return next;
  };
  const a = deviceTransport(store, "one", api),
    b = deviceTransport(store, "one", api);
  assert.deepEqual(
    await Promise.all([
      a.request("/auth/refresh-token", "POST", { refreshToken: "r1" }),
      b.request("/auth/refresh-token", "POST", { refreshToken: "r1" }),
    ]),
    [next, next],
  );
  assert.equal(count, 1);
  assert.deepEqual(store.read().pair, next);
});
test("sign out clears the saved device session and revokes latest token", async () => {
  const store = deviceStore(storage(), locks());
  store.write({ id: "one", pair: first });
  let revoked;
  const a = deviceTransport(store, "one", async (path, method, body) => {
    revoked = body.refreshToken;
  });
  store.write({ id: "one", pair: next });
  a.clear();
  await a.request("/auth/logout", "POST", { refreshToken: "r1" });
  assert.equal(store.read(), null);
  assert.equal(revoked, "r2");
});
test("a rotation finishing after sign out cannot resurrect saved credentials", async () => {
  const store = deviceStore(storage(), locks());
  store.write({ id: "one", pair: first });
  let resolve, started;
  const entered = new Promise((r) => (started = r));
  const response = new Promise((r) => (resolve = r));
  let revoked;
  const a = deviceTransport(store, "one", async (path, method, body) => {
    if (path === "/auth/refresh-token") {
      started();
      return response;
    }
    revoked = body.refreshToken;
  });
  const pending = a.request("/auth/refresh-token", "POST", {
    refreshToken: "r1",
  });
  await entered;
  a.clear();
  resolve(next);
  await assert.rejects(pending, { status: 401 });
  assert.equal(store.read(), null);
  assert.equal(revoked, "r2");
});
