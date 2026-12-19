// Browser-profile persistence. A Web Lock serializes refresh rotation across tabs.
// On origins without Web Locks, fall back to isolated tab credentials, rather
// than risk replaying a rotated refresh token and revoking the whole session.
const KEY = "restova.staff.device.v2";
const LOCK = "restova.staff.refresh.v2";
const fields = [
  "accessToken",
  "refreshToken",
  "accessTokenExpiresInSeconds",
  "expiresAt",
  "refreshTokenExpiresAt",
  "userId",
  "email",
  "role",
  "restaurantId",
];
const cleanPair = (pair) =>
  Object.fromEntries(
    fields.filter((k) => pair[k] !== undefined).map((k) => [k, pair[k]]),
  );

export function deviceStore(
  storage = globalThis.localStorage,
  locks = globalThis.navigator?.locks,
) {
  if (!storage || !locks?.request) return null;
  try {
    storage.getItem(KEY);
  } catch {
    return null;
  }
  const read = () => {
    try {
      const value = JSON.parse(storage.getItem(KEY) || "null");
      return value &&
        typeof value.id === "string" &&
        typeof value.pair?.refreshToken === "string"
        ? value
        : null;
    } catch {
      return null;
    }
  };
  const write = (record) =>
    storage.setItem(
      KEY,
      JSON.stringify({ id: record.id, pair: cleanPair(record.pair) }),
    );
  const clear = (id) => {
    if (read()?.id === id) storage.removeItem(KEY);
  };
  return {
    read,
    write,
    clear,
    lock: (fn) => locks.request(LOCK, fn),
    key: KEY,
  };
}

export function browserDeviceStore() {
  try {
    return deviceStore();
  } catch {
    return null;
  }
}

export function deviceTransport(store, sessionId, api) {
  let last = store.read()?.pair;
  let detached = false;
  const current = () => {
    const record = store.read();
    return record?.id === sessionId ? record.pair : null;
  };
  const sync = () => current();
  const clear = () => {
    const latest = current();
    if (latest) last = latest;
    store.clear(sessionId);
    detached = true;
  };
  const request = async (path, method, body, token, scope) => {
    if (path === "/auth/refresh-token") {
      return store.lock(async () => {
        const latest = current();
        if (!latest || detached)
          throw Object.assign(new Error("Session closed"), { status: 401 });
        // Another tab already rotated this credential. Adopt its valid pair
        // instead of submitting a spent refresh token to the backend.
        if (latest.refreshToken !== body.refreshToken) return latest;
        const next = await api(path, method, body, token, scope);
        if (!current() || detached) {
          // Sign-out or a different login occurred while the HTTP request ran.
          await api("/auth/logout", "POST", {
            refreshToken: next.refreshToken,
          }).catch(() => {});
          throw Object.assign(new Error("Session closed"), { status: 401 });
        }
        try {
          store.write({ id: sessionId, pair: next });
        } catch (error) {
          store.clear(sessionId);
          await api("/auth/logout", "POST", {
            refreshToken: next.refreshToken,
          }).catch(() => {});
          throw error;
        }
        last = next;
        return next;
      });
    }
    if (path === "/auth/logout") {
      // Revocation uses the latest known credential, including an update by another tab.
      const credential = last?.refreshToken || body?.refreshToken;
      if (credential)
        return api(path, method, { refreshToken: credential }, token, scope);
      return;
    }
    return api(path, method, body, token, scope);
  };
  return { request, sync, clear };
}
