"use client";

import { useEffect, useRef, useState } from "react";
import { API_URL, handleLogout } from "@/lib/api/apiClient";
import { getToken, isTokenExpired } from "@/app/services/JWTService";
import { connectSse, type SseMessage } from "@/lib/sseClient.mjs";

interface UseSseStreamOptions {
  url: string;
  event: string;
  enabled: boolean;
  afterId?: string | number | null;
  onEvent: (message: SseMessage) => void;
  onServerError?: (error: Error) => void;
  onConnectionError?: (error: Error) => void;
}

export function useSseStream({
  url,
  event,
  enabled,
  afterId,
  onEvent,
  onServerError,
  onConnectionError,
}: UseSseStreamOptions): void {
  const onEventRef = useRef(onEvent);
  const onServerErrorRef = useRef(onServerError);
  const onConnectionErrorRef = useRef(onConnectionError);
  const afterIdRef = useRef(afterId);
  const [authVersion, setAuthVersion] = useState(0);

  useEffect(() => {
    onEventRef.current = onEvent;
    onServerErrorRef.current = onServerError;
    onConnectionErrorRef.current = onConnectionError;
  }, [onEvent, onServerError, onConnectionError]);

  useEffect(() => {
    if (!enabled) afterIdRef.current = afterId;
  }, [afterId, enabled]);

  useEffect(() => {
    const handleAuthChange = () => setAuthVersion((version) => version + 1);
    const handleStorageChange = (storageEvent: StorageEvent) => {
      if (!storageEvent.key || ["access_token", "expiration_time"].includes(storageEvent.key)) {
        handleAuthChange();
      }
    };

    window.addEventListener("crane-auth-change", handleAuthChange);
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("crane-auth-change", handleAuthChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    const streamUrl = `${API_URL.replace(/\/$/, "")}${url}`;

    void connectSse({
      getUrl: (cursor) => {
        if (!cursor) return streamUrl;
        const separator = streamUrl.includes("?") ? "&" : "?";
        return `${streamUrl}${separator}after_id=${encodeURIComponent(cursor)}`;
      },
      getToken: () => {
        if (isTokenExpired()) {
          handleLogout();
          throw new Error("La sesión ha expirado.");
        }
        return getToken();
      },
      events: [event],
      onEvent: (message) => onEventRef.current(message),
      onServerError: (error) => onServerErrorRef.current?.(error),
      onConnectionError: (error) => onConnectionErrorRef.current?.(error),
      onUnauthorized: handleLogout,
      signal: controller.signal,
      afterId: afterIdRef.current,
    });

    return () => controller.abort();
  }, [url, event, enabled, authVersion]);
}
