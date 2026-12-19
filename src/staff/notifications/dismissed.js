const LIMIT = 4096;
export const dismissedStorageKey = (scope) =>
  "restova.staff.notifications.dismissed.v1:" + scope;
const historyKey = (scope) => "restova.staff.notifications.history.v1:" + scope;
function persistentStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
function readArray(storage, key) {
  try {
    const value = JSON.parse(storage?.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
export function readDismissed(scope, storage = persistentStorage()) {
  const key = dismissedStorageKey(scope);
  const saved = readArray(storage, key);
  // Merge the previous tab-scoped version once, when still available.
  if (storage === persistentStorage()) {
    try {
      const old = readArray(globalThis.sessionStorage, key);
      if (old.length) {
        const combined = [...new Set([...saved, ...old])]
          .filter((x) => typeof x === "string")
          .slice(-LIMIT);
        storage?.setItem(key, JSON.stringify(combined));
        globalThis.sessionStorage.removeItem(key);
        return combined;
      }
    } catch {}
  }
  return saved.filter((x) => typeof x === "string").slice(-LIMIT);
}
export function rememberDismissed(
  scope,
  previous,
  keys,
  storage = persistentStorage(),
) {
  const copy = new Set([...readDismissed(scope, storage), ...previous]);
  for (const key of keys) {
    copy.delete(key);
    copy.add(key);
  }
  const bounded = new Set([...copy].slice(-LIMIT));
  try {
    storage?.setItem(dismissedStorageKey(scope), JSON.stringify([...bounded]));
  } catch {}
  return bounded;
}
function validTask(t) {
  return (
    t &&
    typeof t.key === "string" &&
    typeof t.title === "string" &&
    Number.isFinite(t.receivedAt) &&
    ["Home", "Tables", "Requests"].includes(t.tab)
  );
}
export function readHistory(scope, storage = persistentStorage()) {
  const deleted = new Set(readDismissed(scope, storage));
  return readArray(storage, historyKey(scope))
    .filter((t) => validTask(t) && !deleted.has(t.key))
    .slice(0, 100);
}
export function saveHistory(scope, history, storage = persistentStorage()) {
  // Combine recent alerts from other tabs, never resurrect dismissed keys.
  const entries = new Map(
    [...readHistory(scope, storage), ...history]
      .filter(validTask)
      .map((t) => [t.key, t]),
  );
  const deleted = new Set(readDismissed(scope, storage));
  const kept = [...entries.values()]
    .filter((t) => !deleted.has(t.key))
    .sort((a, b) => b.receivedAt - a.receivedAt)
    .slice(0, 100);
  try {
    storage?.setItem(historyKey(scope), JSON.stringify(kept));
  } catch {}
}
