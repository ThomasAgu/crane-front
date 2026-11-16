"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { NotificationService } from "@/lib/api/notificationService";
import { NotificationDto } from "@/lib/dto/NotificationDto";
import { useSseStream } from "@/hooks/useSseStream";
import type { SseMessage } from "@/lib/sseClient.mjs";

interface NotificationContextType {
  notifications: NotificationDto[];
  unreadCount: number;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  removeNotification: (id: string) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

function compareIds(left: string, right: string): number {
  const leftNumber = Number(left);
  const rightNumber = Number(right);
  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) return leftNumber - rightNumber;
  return left.localeCompare(right);
}

function getHighestNotificationId(notifications: NotificationDto[]): string | undefined {
  return notifications.reduce<string | undefined>((highest, notification) => {
    const id = String(notification.id);
    return highest === undefined || compareIds(id, highest) > 0 ? id : highest;
  }, undefined);
}

export const NotificationProvider = ({ children }: { children: React.ReactNode }) => {
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  const [streamCursor, setStreamCursor] = useState<string>();
  const requestVersion = useRef(0);

  const fetchNotifications = useCallback(async () => {
    const version = requestVersion.current;
    try {
      const data = await NotificationService.getNotifications();
      if (version !== requestVersion.current) return;
      const list = Array.isArray(data) ? data : [];
      setNotifications(list);
      setStreamCursor(getHighestNotificationId(list));
      setInitialLoadComplete(true);
    } catch (error) {
      if (version === requestVersion.current) {
        console.error("Error fetching notifications:", error);
        setInitialLoadComplete(true);
      }
    }
  }, []);

  const markAsRead = async (id: string) => {
    try {
      await NotificationService.readNotification(id);
      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === id ? { ...notification, read_by_user: true } : notification
        )
      );
    } catch (error) {
      console.error(error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await NotificationService.readAllNotifications();
      setNotifications((previous) => previous.map((notification) => ({ ...notification, read_by_user: true })));
    } catch (error) {
      console.error(error);
    }
  };

  const removeNotification = async (id: string) => {
    try {
      await NotificationService.deleteNotification(id);
      setNotifications((previous) => previous.filter((notification) => notification.id !== id));
    } catch (error) {
      console.error(error);
    }
  };

  const handleNotificationEvent = useCallback((message: SseMessage) => {
    try {
      const notification = JSON.parse(message.data) as NotificationDto;
      if (!notification || notification.id === undefined || notification.name === undefined) {
        throw new Error("El stream devolvió una notificación con formato inválido.");
      }

      const id = String(notification.id);
      setNotifications((previous) =>
        previous.some((item) => String(item.id) === id) ? previous : [notification, ...previous]
      );
      setStreamCursor((current) => {
        const candidate = message.id ?? id;
        return current === undefined || compareIds(candidate, current) > 0 ? candidate : current;
      });
    } catch (error) {
      console.error("Error processing notification stream event:", error);
    }
  }, []);

  useSseStream({
    url: "/notifications/stream",
    event: "notification",
    enabled: initialLoadComplete,
    afterId: streamCursor,
    onEvent: handleNotificationEvent,
    onServerError: (error) => console.error("Notification stream error:", error),
    onConnectionError: (error) => console.error("Notification stream connection failed:", error),
  });

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const handleAuthChange = () => {
      requestVersion.current += 1;
      setNotifications([]);
      setStreamCursor(undefined);
      setInitialLoadComplete(false);
      void fetchNotifications();
    };
    const handleStorageChange = (event: StorageEvent) => {
      if (!event.key || ["access_token", "expiration_time"].includes(event.key)) handleAuthChange();
    };

    window.addEventListener("crane-auth-change", handleAuthChange);
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("crane-auth-change", handleAuthChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [fetchNotifications]);

  const unreadCount = notifications.filter((notification) => !notification.read_by_user).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        fetchNotifications,
        markAsRead,
        markAllAsRead,
        removeNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error("useNotifications debe usarse dentro de NotificationProvider");
  return context;
};
