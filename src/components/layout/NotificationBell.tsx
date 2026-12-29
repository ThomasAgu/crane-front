'use client';

import { useState, useRef, useEffect } from 'react';
import { Bell, Check, CheckCheck, Inbox, Trash2 } from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';

interface NotificationBellProps {
  expanded: boolean;
}

function formatNotificationDate(value: string): string {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return 'Fecha no disponible';

  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (elapsedMinutes < 1) return 'Ahora';
  if (elapsedMinutes < 60) return `Hace ${elapsedMinutes} min`;

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `Hace ${elapsedHours} h`;

  return new Date(timestamp).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
  });
}

const NotificationBell = ({ expanded }: NotificationBellProps) => {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
  } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const sortedNotifications = [...notifications].sort((a, b) => {
    if (a.read_by_user !== b.read_by_user) return a.read_by_user ? 1 : -1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return (
    <div className="relative w-full shrink-0" ref={dropdownRef}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`Notificaciones${unreadCount ? `, ${unreadCount} sin leer` : ''}`}
        onClick={() => setIsOpen((open) => !open)}
        className={`flex w-full items-center gap-3 rounded-xl p-2 text-left text-white transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
          isOpen ? 'bg-white/10' : 'hover:bg-white/5'
        } ${expanded ? 'justify-start' : 'justify-center'}`}
      >
        <span className="relative flex h-[50px] w-[50px] shrink-0 items-center justify-center">
          <Bell size={22} strokeWidth={1.8} aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 border-slate-900 bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>

        {expanded && (
          <span className="flex min-w-0 flex-1 flex-col text-left leading-tight">
            <span className="truncate text-sm font-medium">Notificaciones</span>
            <span className="mt-1 truncate text-xs text-slate-400">
              {unreadCount > 0 ? `${unreadCount} sin leer` : 'Estás al día'}
            </span>
          </span>
        )}
      </button>

      {isOpen && (
        <section
          role="dialog"
          aria-label="Notificaciones"
          className={`absolute z-50 flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl shadow-slate-950/40 ${
            expanded
              ? 'bottom-[calc(100%+0.75rem)] left-0 w-full'
              : 'bottom-0 left-[calc(100%+0.75rem)] w-[min(360px,calc(100vw-6rem))]'
          }`}
        >
          <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-800/70 px-4 py-3.5">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white">Notificaciones</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {unreadCount > 0 ? `${unreadCount} pendientes de leer` : 'Todo al día'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllAsRead()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-blue-300 transition hover:bg-blue-400/10 hover:text-blue-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <CheckCheck size={14} aria-hidden="true" />
                <span className="hidden min-[380px]:inline">Marcar todas</span>
              </button>
            )}
          </header>

          <div className="max-h-[min(55vh,440px)] divide-y divide-white/[0.07] overflow-y-auto">
            {sortedNotifications.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-400">
                  <Inbox size={20} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-slate-200">No hay notificaciones</p>
                <p className="mt-1 text-xs text-slate-500">Las novedades aparecerán aquí.</p>
              </div>
            ) : (
              sortedNotifications.map((notification) => (
                <article
                  key={notification.id}
                  className={`group relative flex gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.04] ${
                    notification.read_by_user ? '' : 'bg-blue-500/[0.07]'
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      notification.read_by_user ? 'bg-slate-600' : 'bg-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.5)]'
                    }`}
                    aria-label={notification.read_by_user ? 'Leída' : 'Sin leer'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`break-words text-[13px] leading-5 ${
                        notification.read_by_user ? 'font-medium text-slate-300' : 'font-semibold text-white'
                      }`}>
                        {notification.name}
                      </p>
                      <time
                        dateTime={notification.created_at}
                        className="shrink-0 pt-0.5 text-[10px] text-slate-500"
                      >
                        {formatNotificationDate(notification.created_at)}
                      </time>
                    </div>
                    {notification.description && (
                      <p className="mt-1 line-clamp-2 break-words text-xs leading-[1.4rem] text-slate-400">
                        {notification.description}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-1">
                      {!notification.read_by_user && (
                        <button
                          type="button"
                          aria-label={`Marcar "${notification.name}" como leída`}
                          title="Marcar como leída"
                          onClick={() => void markAsRead(notification.id)}
                          className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-slate-400 transition hover:bg-blue-400/10 hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                        >
                          <Check size={13} aria-hidden="true" />
                          Marcar leída
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Eliminar "${notification.name}"`}
                        title="Eliminar notificación"
                        onClick={() => void removeNotification(notification.id)}
                        className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-slate-500 transition hover:bg-red-400/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Eliminar
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
};

export default NotificationBell;
