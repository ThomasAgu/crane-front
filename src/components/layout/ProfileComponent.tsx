'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import profile from "@/assets/profile.svg";
import profile_active from "@/assets/profile_active.svg";
import { useUserId } from '@/hooks/useUserId';

interface ProfileDropdownProps {
  expanded: boolean;
  handleLogout: () => Promise<void>;
}

const ITEM = "block w-full rounded px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-blue-400";

const ProfileDropdown = ({ expanded, handleLogout }: ProfileDropdownProps) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const userId = useUserId();

  useEffect(() => {
    if (!open) return;
    const closeOnClickOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOnClickOutside);
    return () => document.removeEventListener('mousedown', closeOnClickOutside);
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative mt-auto w-full shrink-0 border-t border-white/10 pt-4"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-label="Mi perfil"
        onClick={() => setOpen(!open)}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg text-white focus-visible:outline-2 focus-visible:outline-white ${expanded ? "justify-start" : "justify-center"}`}
      >
        <span className={`rounded-lg p-2 transition-colors duration-200 ${open ? 'bg-white' : 'hover:bg-white/10'}`}>
          <Image src={open ? profile_active : profile} alt="" width={50} height={50} />
        </span>
        {expanded && (
          <span className="flex flex-col overflow-hidden text-left leading-tight">
            <span className="truncate text-sm font-medium">Mi perfil</span>
            <span className="truncate text-xs text-blue-100">Ver opciones</span>
          </span>
        )}
      </button>

      {open && (
        <div
          className={`enter absolute z-50 min-w-[160px] rounded-lg border border-slate-700 bg-slate-800 p-1 shadow-xl ${expanded ? "bottom-20 left-0 w-full" : "bottom-0 left-16"}`}
        >
          <Link
            href={userId ? `/profile/${userId}` : '/profile'}
            onClick={() => setOpen(false)}
            className={`${ITEM} text-gray-100 hover:bg-slate-700`}
          >
            Perfil
          </Link>
          <div className="my-1 h-px bg-slate-700" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              void handleLogout();
            }}
            className={`${ITEM} cursor-pointer font-medium text-red-300 hover:bg-red-500/10`}
          >
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
};

export default ProfileDropdown;
