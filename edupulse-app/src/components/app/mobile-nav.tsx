"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogOut, Menu, X } from "lucide-react";

import {
  isActivePath,
  mobileMore,
  mobileTabs,
} from "@/components/app/nav-config";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/utils/cn";

// Bottom tab bar for phones and tablets (below lg): four everyday tabs plus a
// "Lainnya" sheet with the remaining destinations and sign out.
export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const sheetRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheetRef.current?.querySelector<HTMLElement>("a, button")?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const moreActive = mobileMore.some((item) =>
    isActivePath(pathname, item.href),
  );

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]"
          />
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu lainnya"
            className="absolute inset-x-0 bottom-0 rounded-t-[20px] border-t border-border bg-surface px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] shadow-soft"
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">Menu lainnya</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-9 place-items-center rounded-full text-muted hover:bg-neutral-soft hover:text-ink"
                aria-label="Tutup menu"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <ul className="grid grid-cols-2 gap-2">
              {mobileMore.map(({ href, label, shortLabel, icon: Icon }) => {
                const active = isActivePath(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-full items-center gap-3 rounded-[var(--radius-card)] border px-3 py-3 text-sm font-medium no-underline transition-colors",
                        active
                          ? "border-primary/40 bg-primary/5 text-primary"
                          : "border-border text-ink hover:bg-neutral-soft",
                      )}
                    >
                      <Icon aria-hidden className="size-5 shrink-0" />
                      {shortLabel ?? label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <form action={signOut} className="mt-3">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-card)] border border-danger/25 px-3 py-3 text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
              >
                <LogOut aria-hidden className="size-4" />
                Keluar
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {mobileTabs.map(({ href, label, shortLabel, icon: Icon }) => {
            const active = isActivePath(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium no-underline transition-colors",
                    active ? "text-primary" : "text-muted hover:text-ink",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-7 w-12 place-items-center rounded-full transition-colors",
                      active && "bg-primary/10",
                    )}
                  >
                    <Icon aria-hidden className="size-5" />
                  </span>
                  {shortLabel ?? label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              ref={triggerRef}
              type="button"
              aria-expanded={open}
              aria-haspopup="dialog"
              onClick={() => setOpen((value) => !value)}
              className={cn(
                "flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                moreActive || open
                  ? "text-primary"
                  : "text-muted hover:text-ink",
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-12 place-items-center rounded-full transition-colors",
                  (moreActive || open) && "bg-primary/10",
                )}
              >
                <Menu aria-hidden className="size-5" />
              </span>
              Lainnya
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
