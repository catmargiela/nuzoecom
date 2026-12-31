"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

interface AdminThemeProps {
  children: ReactNode;
}

/**
 * Switches the page to the back-office look (see app/admin/admin.css) while it is shown.
 * The marker is turned off on the way out: Next keeps the page we leave in the DOM,
 * hidden, so its mere presence would leave the shop grey and without its header.
 */
export function AdminTheme({ children }: AdminThemeProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const marker = ref.current;
    marker?.setAttribute("data-admin", "on");
    return () => marker?.setAttribute("data-admin", "off");
  }, []);
  return (
    <div ref={ref} data-admin="on" className="min-h-dvh">
      {children}
    </div>
  );
}
