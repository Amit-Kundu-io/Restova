
import {
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";

import { Client } from "@stomp/stompjs";
import { QueryClient, useQuery } from "@tanstack/react-query";

// ==========================================
// Backend Configuration
// ==========================================

const BASE_URL = (
    import.meta.env.VITE_API_BASE_URL ||
    "http://localhost:8080"
).replace(/\/+$/, "");

const API_URL = `${BASE_URL}/api/v1`;

const WS_URL = `${BASE_URL.replace(/^http/, "ws")}/ws`;

// ==========================================
// React Query Configuration
// ==========================================

export const cache = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 15000,
      refetchOnWindowFocus: "always",
    },
  },
});

// ==========================================
// Common API Client
// ==========================================

export async function api(
    path,
    method = "GET",
    body,
    token,
    scope,
) {
  const headers = {
    Accept: "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (scope) {
    headers["X-Restaurant-Id"] = scope;
  }

  if (body != null) {
    headers["Content-Type"] = "application/json";
  }

  const endpoint = path.startsWith("/")
      ? path
      : `/${path}`;

  let response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      body:
          body == null
              ? undefined
              : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
    });
  } catch (error) {
    throw new Error(
        "Unable to connect to the server. Please check your connection.",
        { cause: error },
    );
  }

  // QR code image response
  if (response.ok && path.endsWith(".png")) {
    return response.blob();
  }

  // Empty response
  if (response.status === 204) {
    return null;
  }

  const contentType =
      response.headers.get("content-type") || "";

  const raw = await response.text();

  let data = raw || null;

  if (raw && contentType.includes("json")) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }

  // Centralized API error handling
  if (!response.ok) {
    const message =
        data?.error ||
        data?.message ||
        (typeof data === "string" && data) ||
        `Request failed (${response.status})`;

    throw Object.assign(new Error(message), {
      status: response.status,
      data,
    });
  }

  return data;
}

// ==========================================
// Action Hook
// ==========================================

export function useAction() {
  const lock = useRef(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(async (fn) => {
    if (lock.current) return;

    lock.current = true;

    setBusy(true);
    setError("");

    try {
      await fn();
    } catch (error) {
      setError(error.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  return {
    run,
    busy,
    error,
  };
}

// ==========================================
// Live Data and WebSocket Hook
// ==========================================

export function useFeed(
    key,
    load,
    token,
    topic,
    scope,
    page = 0,
    enabled = true,
) {
  const [live, setLive] = useState(false);

  const query = useQuery({
    queryKey: ["feed", key, scope || null, page],

    queryFn: load,

    enabled,

    refetchInterval: (query) => {
      const status = query.state.error?.status;

      // Stop polling unauthorized requests
      if (status === 401 || status === 403) {
        return false;
      }

      // Reduce API calls when WebSocket is active
      return live ? 60000 : 10000;
    },
  });

  useEffect(() => {
    setLive(false);

    if (!enabled || !token || !topic) {
      return;
    }

    let timer;
    let closed = false;

    function sync() {
      clearTimeout(timer);

      timer = setTimeout(() => {
        if (!closed) {
          cache.invalidateQueries({
            queryKey: ["feed", key, scope || null],
          });
        }
      }, 150);
    }

    const client = new Client({
      brokerURL: WS_URL,

      connectHeaders: {
        Authorization: `Bearer ${token}`,

        ...(scope
            ? { "X-Restaurant-Id": scope }
            : {}),
      },

      reconnectDelay: 5000,

      connectionTimeout: 15000,

      heartbeatIncoming: 0,
      heartbeatOutgoing: 0,

      onConnect: () => {
        if (closed) return;

        client.subscribe(topic, sync);

        setLive(true);

        sync();
      },

      onStompError: () => {
        clearTimeout(timer);

        if (!closed) {
          setLive(false);
        }

        // Stop reconnecting with rejected credentials
        void client.deactivate({ force: true });
      },

      onWebSocketClose: () => {
        if (!closed) {
          setLive(false);
        }
      },

      onWebSocketError: () => {
        if (!closed) {
          setLive(false);
        }
      },
    });

    client.activate();

    return () => {
      closed = true;

      clearTimeout(timer);

      void client.deactivate({ force: true });
    };
  }, [key, token, topic, scope, enabled]);

  return {
    ...query,
    live,
  };
}

// ==========================================
// UUID Generator
// ==========================================

export const id = () => {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const bytes = crypto.getRandomValues(
      new Uint8Array(16),
  );

  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;

  const hex = [...bytes]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
};

// ==========================================
// Currency Formatter
// ==========================================

export const money = (amount, currency = "INR") =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
    }).format(amount);

// ==========================================
// Human Readable Text
// ==========================================

export const human = (value) =>
    String(value ?? "")
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/^./, (char) => char.toUpperCase());
