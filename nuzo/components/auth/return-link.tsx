import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { safeRedirectPath, withReturn } from "@/lib/auth/safe-redirect";
import { routes } from "@/lib/routes";

interface ReturnLinkProps {
  /** The sign-in or the sign-up page. */
  href: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  children: ReactNode;
}

const LINK_CLASS = "text-mauve-deep underline underline-offset-4";

async function Kept({ href, searchParams, children }: ReturnLinkProps) {
  const destination = safeRedirectPath((await searchParams).callbackUrl, routes.account);
  return (
    <Link href={withReturn(href, destination)} className={LINK_CLASS}>
      {children}
    </Link>
  );
}

/** From sign-in to sign-up or back, without losing the page the visitor was going to. */
export function ReturnLink(props: ReturnLinkProps) {
  return (
    <Suspense fallback={<Link href={props.href} className={LINK_CLASS}>{props.children}</Link>}>
      <Kept {...props} />
    </Suspense>
  );
}
