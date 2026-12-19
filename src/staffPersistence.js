// Per-tab storage survives a page reload without sharing rotating tokens across tabs.
// Only the refresh credential is saved, never the password or access token.
const CREDENTIAL_KEY = "restova.staff.refresh.v1";

function tabStorage() {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

export function readStaffCredential(storage = tabStorage()) {
  try {
    const value = storage?.getItem(CREDENTIAL_KEY);
    return typeof value === "string" && value.length > 0 && value.length <= 2048
      ? { refreshToken: value }
      : null;
  } catch {
    return null;
  }
}

export function saveStaffCredential(pair, storage = tabStorage()) {
  try {
    if (typeof pair?.refreshToken !== "string" || !pair.refreshToken) return;
    storage?.setItem(CREDENTIAL_KEY, pair.refreshToken);
  } catch {
    // Private browsing/storage disabled: the current in-memory session still works.
  }
}

export function clearStaffCredential(storage = tabStorage()) {
  try {
    storage?.removeItem(CREDENTIAL_KEY);
  } catch {}
}
