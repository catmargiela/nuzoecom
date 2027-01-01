import Link from "next/link";
import type { ReactNode } from "react";
import type { OrderStatus } from "@/lib/db/schema";
import { STATUS_LABELS } from "@/lib/orders/status";
import { ChevronLeftIcon } from "../ui/icons";

type AdminButtonVariant = "primary" | "secondary" | "critical";

const BUTTON_VARIANTS: Readonly<Record<AdminButtonVariant, string>> = {
  primary: "bg-mauve text-ivory hover:bg-mauve-deep",
  critical: "bg-[#a63a32] text-ivory hover:bg-[#8a2c26]",
  secondary: "border border-line bg-ivory text-ink hover:bg-blush",
};

export function adminButton(variant: AdminButtonVariant = "primary"): string {
  return `inline-flex min-h-10 cursor-pointer items-center justify-center rounded-[4px] px-4 py-1.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]}`;
}

export const ADMIN_LINK = "text-mauve-deep underline underline-offset-4 hover:text-ink";

interface AdminPageProps {
  title: string;
  /** Beside the title: status badge. */
  badge?: ReactNode;
  /** Under the title: one line of context. */
  subtitle?: ReactNode;
  back?: { readonly href: string; readonly label: string };
  actions?: ReactNode;
  /** Detail pages are narrower than lists. */
  narrow?: boolean;
  children: ReactNode;
}

/** Page frame of the back office: back arrow, title, actions, then the cards. */
export function AdminPage({ title, badge, subtitle, back, actions, narrow = false, children }: AdminPageProps) {
  return (
    <div className={`mx-auto space-y-4 ${narrow ? "max-w-5xl" : "max-w-6xl"}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {back ? (
            <Link
              href={back.href}
              aria-label={`Retour : ${back.label}`}
              className="-ml-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-lg text-mauve hover:bg-shell"
            >
              <ChevronLeftIcon strokeWidth={2} />
            </Link>
          ) : null}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[2rem] leading-9 italic break-words [overflow-wrap:anywhere]">{title}</h1>
              {badge}
            </div>
            {subtitle ? <p className="max-w-2xl text-ink-soft">{subtitle}</p> : null}
          </div>
        </div>
        {actions}
      </header>
      {children}
    </div>
  );
}

interface AdminCardProps {
  title?: ReactNode;
  action?: ReactNode;
  /** No inner padding: for tables and row lists that run edge to edge. */
  flush?: boolean;
  children: ReactNode;
}

export function AdminCard({ title, action, flush = false, children }: AdminCardProps) {
  return (
    <section className="overflow-hidden rounded-[20px] bg-ivory shadow-[0_24px_60px_-44px_rgba(90,50,54,0.55)] ring-1 ring-line/60">
      {title ? (
        <div className={`flex items-center justify-between gap-3 px-5 pt-4 ${flush ? "pb-3" : ""}`}>
          <h2 className="font-display text-2xl leading-tight italic">{title}</h2>
          {action}
        </div>
      ) : null}
      <div className={flush ? "overflow-x-auto" : `px-5 pb-5 ${title ? "pt-3" : "pt-4"}`}>{children}</div>
    </section>
  );
}

export type BadgeTone = "neutral" | "success" | "attention" | "warning" | "info" | "critical";

const BADGE_TONES: Readonly<Record<BadgeTone, string>> = {
  neutral: "bg-shell text-ink-soft",
  success: "bg-[#e0e8d8] text-[#42532f]",
  attention: "bg-[#f5e4c4] text-[#6b4a14]",
  warning: "bg-[#f4d2ba] text-[#7a3b1a]",
  info: "bg-[#dde2ea] text-[#3f4f66]",
  critical: "bg-[#f3cdc9] text-[#8a2c26]",
};

interface AdminBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

export function AdminBadge({ tone = "neutral", children }: AdminBadgeProps) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${BADGE_TONES[tone]}`}>
      {children}
    </span>
  );
}

/** Colours say what to do: gold waits for the shop, blue is on its way, sage is done. */
const ORDER_TONES: Readonly<Record<OrderStatus, BadgeTone>> = {
  paid: "attention",
  processing: "attention",
  shipped: "info",
  delivered: "success",
  return_requested: "warning",
  returned: "warning",
  refunded: "neutral",
  cancelled: "critical",
};

interface OrderBadgeProps {
  status: OrderStatus;
}

export function OrderBadge({ status }: OrderBadgeProps) {
  return <AdminBadge tone={ORDER_TONES[status]}>{STATUS_LABELS[status]}</AdminBadge>;
}

interface AdminEmptyProps {
  title: string;
  children?: ReactNode;
}

export function AdminEmpty({ title, children }: AdminEmptyProps) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-display text-2xl italic">{title}</p>
      {children ? <p className="mt-1 text-ink-soft">{children}</p> : null}
    </div>
  );
}

interface AdminTab {
  readonly label: string;
  readonly href: string;
  readonly current: boolean;
}

interface AdminTabsProps {
  label: string;
  tabs: readonly AdminTab[];
}

/** Filter tabs at the top of a list card. */
export function AdminTabs({ label, tabs }: AdminTabsProps) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line p-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.current ? "page" : undefined}
          className="rounded-full px-4 py-1.5 whitespace-nowrap text-ink-soft transition-colors hover:bg-blush aria-[current=page]:bg-shell aria-[current=page]:text-ink"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

/** Table styles shared by the lists: blush header row, hover on the whole line. */
export const ADMIN_TABLE = {
  table: "w-full text-left",
  head: "border-b border-line bg-blush/60 text-xs text-ink-soft [&_th]:px-2 [&_th]:py-2 [&_th]:font-semibold sm:[&_th]:px-4 [&_th:first-child]:pl-5 [&_th:last-child]:pr-5",
  body: "divide-y divide-line [&_td]:px-2 [&_td]:py-2.5 sm:[&_td]:px-4 [&_td:first-child]:pl-5 [&_td:last-child]:pr-5",
  row: "transition-colors hover:bg-blush/60",
  /** The link covers its whole cell. Not the row: Safari may ignore position:relative on a <tr>. */
  linkCell: "relative",
  rowLink: "font-semibold text-ink underline-offset-2 hover:underline after:absolute after:inset-0",
} as const;

interface AdminSkeletonProps {
  title?: string;
}

export function AdminSkeleton({ title }: AdminSkeletonProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {title ? <p className="font-display text-[2rem] leading-9 italic">{title}</p> : <div className="h-8 w-48 animate-pulse rounded-full bg-shell" />}
      <div className="h-72 animate-pulse rounded-[20px] bg-ivory" />
    </div>
  );
}
