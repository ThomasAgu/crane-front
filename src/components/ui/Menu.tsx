"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import Button from "./Button";
import styles from "./Menu.module.css";

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  onSelect: () => void;
}

interface MenuProps {
  /** Qué hace el botón, para lectores de pantalla. */
  label: string;
  /** Icono del botón. */
  children: ReactNode;
  items: MenuItem[];
  variant?: "secondary" | "ghost";
}

const ITEM_HEIGHT = 40;

/** Botón de icono que abre una lista de acciones. */
export default function Menu({ label, children, items, variant = "secondary" }: MenuProps) {
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const containerRef = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const open = position !== null;
  const close = () => setPosition(null);

  // Fijo en la ventana, para que no lo corte una tabla con scroll.
  const toggle = () => {
    if (open) return close();
    const box = containerRef.current!.getBoundingClientRect();
    const fitsBelow = window.innerHeight - box.bottom > items.length * ITEM_HEIGHT + 24;
    const fitsRight = window.innerWidth - box.left > 220;
    setPosition({
      ...(fitsBelow ? { top: box.bottom + 6 } : { bottom: window.innerHeight - box.top + 6 }),
      ...(fitsRight ? { left: box.left } : { right: document.documentElement.clientWidth - box.right }),
    });
  };

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector("button")?.focus();
    const closeOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) close();
    };
    const closeOnScroll = (event: Event) => {
      if (!listRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("mousedown", closeOutside);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const focusTrigger = () => containerRef.current?.querySelector("button")?.focus();

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Tab") return close();
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
      return focusTrigger();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...listRef.current!.querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(index + step + buttons.length) % buttons.length].focus();
  };

  return (
    <span ref={containerRef} className={styles.menu}>
      <Button variant={variant} size="sm" iconOnly aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        {children}
      </Button>
      {open && (
        <div ref={listRef} role="menu" aria-label={label} className={styles.list} style={position} onKeyDown={handleKeyDown}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={item.danger ? styles.danger : undefined}
              onClick={() => {
                close();
                focusTrigger();
                item.onSelect();
              }}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
