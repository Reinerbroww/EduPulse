"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogOut, UserRound } from "lucide-react";

import { accountNav, isActivePath } from "@/components/app/nav-config";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/utils/cn";

// Desktop account dropdown: profile, mentor space and sign out.
export function AccountMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Close when the route changes.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const accountActive = accountNav.some((item) =>
    isActivePath(pathname, item.href),
  );

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-full border pl-1 pr-2.5 text-sm font-medium transition-colors",
          accountActive || open
            ? "border-primary/40 bg-primary/5 text-primary"
            : "border-border-strong text-ink hover:border-primary/50",
        )}
      >
        <span className="grid size-7 place-items-center rounded-full bg-primary/10 text-primary">
          <UserRound aria-hidden className="size-4" />
        </span>
        Akun
        <ChevronDown
          aria-hidden
          className={cn("size-4 transition-transform", open && "rotate-180")}
        />
      </button>

      {open ? (
        <div
          id={menuId}
          className="absolute right-0 top-full z-30 mt-2 w-56 overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface p-1.5 shadow-soft"
        >
          <ul className="flex flex-col">
            {accountNav.map(({ href, label, icon: Icon }) => {
              const active = isActivePath(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-2 text-sm no-underline transition-colors",
                      active
                        ? "bg-primary/10 font-medium text-primary"
                        : "text-ink hover:bg-neutral-soft",
                    )}
                  >
                    <Icon aria-hidden className="size-4 text-muted" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="my-1.5 border-t border-border" />
          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-danger-soft"
            >
              <LogOut aria-hidden className="size-4" />
              Keluar
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
