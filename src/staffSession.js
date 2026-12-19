// Each login owns its credentials and one in-flight rotation. Persistence is managed by the caller after successful issuance.
const REJECTION_MESSAGE =
  "The server rejected your new access token. Automatic refresh stopped. Sign in again. If the problem continues, check the backend console for the failing API.";
const REFRESH_FAILED =
  "Your session could not be renewed. Please sign in again.";

export function createStaffSession(
  initial,
  request,
  onPair,
  onEnd,
  now = Date.now,
  sync = null,
  keepOnTransient = false,
) {
  let pair = initial;
  let pending = null;
  let closed = false;
  let rotatedAt = null;

  const revoke = (value) =>
    request("/auth/logout", "POST", { refreshToken: value.refreshToken }).catch(
      () => {},
    );

  function end(message = "") {
    if (closed) return;
    closed = true;
    onEnd(message);
    // If rotation is in progress, its result is revoked by refresh instead.
    if (!pending) void revoke(pair);
  }

  function adopt(next) {
    if (closed || !next || next.refreshToken === pair.refreshToken)
      return false;
    pair = next;
    rotatedAt = null;
    onPair(next);
    return true;
  }
  function detach(message = "") {
    if (closed) return;
    closed = true;
    onEnd(message);
  }
  async function refresh(old = pair) {
    if (closed) throw new Error("Sign in again");
    if (sync) adopt(sync());
    if (old !== pair) return pair;
    if (pending) return pending;
    pending = request("/auth/refresh-token", "POST", {
      refreshToken: old.refreshToken,
    })
      .then((next) => {
        if (closed) {
          void revoke(next);
          throw new Error("Sign in again");
        }
        pair = next;
        rotatedAt = now();
        onPair(next);
        return next;
      })
      .catch((error) => {
        // A remembered device should not lose credentials because the server
        // is temporarily offline. Authentication failures still end the session.
        const transient =
          error.status == null || error.status >= 500 || error.status === 429;
        if (!keepOnTransient || !transient) end(REFRESH_FAILED);
        throw error;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  }

  async function call(path, method, body, scope) {
    if (closed) throw new Error("Sign in again");
    // Avoid sending an access token that is being invalidated by another request.
    if (pending) await pending;
    if (closed) throw new Error("Sign in again");
    if (sync) adopt(sync());
    const used = pair;
    const send = (value) =>
      request(path, method, body, value.accessToken, scope);
    try {
      return await send(used);
    } catch (error) {
      if (error.status !== 401 || closed) throw error;
      if (sync) adopt(sync());
      // A request launched by the socket reconnect must not start another
      // rotation when the server just issued the credential.
      if (used === pair && rotatedAt !== null && now() - rotatedAt < 30000) {
        end(REJECTION_MESSAGE);
        throw error;
      }
      const next = await refresh(used);
      if (closed) throw new Error("Sign in again");
      try {
        return await send(next);
      } catch (retryError) {
        if (retryError.status === 401) end(REJECTION_MESSAGE);
        throw retryError;
      }
    }
  }

  return { call, refresh, end, adopt, detach };
}
