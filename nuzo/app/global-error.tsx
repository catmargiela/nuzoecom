"use client";

import { PageError } from "@/components/layout/page-error";
import "./globals.css";

/** Takes the place of the whole document when the layout breaks, sign-out in the header included. */
export default function GlobalError() {
  return (
    <html lang="fr">
      <body className="flex min-h-dvh flex-col justify-center bg-cream font-serif text-ink">
        <title>Page indisponible · NUZO</title>
        <PageError />
      </body>
    </html>
  );
}
