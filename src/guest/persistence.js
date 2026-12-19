// Persist customer state only for the specific QR code in this browser profile.
// Server-side visit authorization and expiry are still authoritative.
function browserStorage(name) {
  try {
    return globalThis[name];
  } catch {
    return undefined;
  }
}
const keyFor = (kind, qr) => "restova.guest.v1:" + kind + ":" + qr;
export function readGuestData(
  kind,
  qr,
  storage = browserStorage("localStorage"),
  legacy = browserStorage("sessionStorage"),
) {
  const key = keyFor(kind, qr);
  try {
    const value = storage?.getItem(key);
    if (value !== null && value !== undefined) return JSON.parse(value);
  } catch {}
  // Recover data from the previous releases when the current tab still has it.
  try {
    const previous = legacy?.getItem(kind + ":" + qr);
    if (previous !== null && previous !== undefined) {
      const parsed = JSON.parse(previous);
      if (storage) {
        storage.setItem(key, JSON.stringify(parsed));
        legacy.removeItem(kind + ":" + qr);
      }
      return parsed;
    }
    const fallback = legacy?.getItem(key);
    return fallback ? JSON.parse(fallback) : null;
  } catch {
    return null;
  }
}
export function writeGuestData(
  kind,
  qr,
  value,
  storage = browserStorage("localStorage"),
  legacy = browserStorage("sessionStorage"),
) {
  const key = keyFor(kind, qr);
  function put(store) {
    if (!store) return false;
    try {
      if (value === null) store.removeItem(key);
      else store.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
  const ok = put(storage);
  if (!ok) put(legacy);
  else {
    try {
      legacy?.removeItem(key);
    } catch {}
  }
  try {
    legacy?.removeItem(kind + ":" + qr);
  } catch {}
}
export function readGuestCart(qr, storage, legacy) {
  const saved = readGuestData("cart", qr, storage, legacy);
  return saved && typeof saved === "object" && !Array.isArray(saved)
    ? Object.fromEntries(
        Object.entries(saved).filter(
          ([key, n]) =>
            key.length <= 100 && Number.isInteger(n) && n > 0 && n <= 20,
        ),
      )
    : {};
}
export function readGuestVisit(qr, storage, legacy) {
  const saved = readGuestData("visit", qr, storage, legacy);
  return saved &&
    typeof saved.token === "string" &&
    /^g_[A-Za-z0-9_-]{43}$/.test(saved.token) &&
    (["PENDING", "REJECTED", "EXPIRED"].includes(saved.state) ||
      typeof saved.sessionId === "string")
    ? saved
    : null;
}
export function clearGuestVisit(qr, storage, legacy) {
  for (const kind of ["visit", "cart", "order-retry"])
    writeGuestData(kind, qr, null, storage, legacy);
}
export function isFirstOrderRetry(retry) {
  try {
    return (
      /^g_[A-Za-z0-9_-]{43}$/.test(retry?.token || "") &&
      typeof retry.idempotencyKey === "string" &&
      JSON.parse(retry.signature)[0] === null
    );
  } catch {
    return false;
  }
}
