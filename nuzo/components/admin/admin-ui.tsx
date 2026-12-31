import Link from "next/link";
import type { ReactNode } from "react";
import type { OrderStatus } from "@/lib/db/schema";
import { STATUS_LABELS } from "@/lib/orders/status";
import { ChevronLeftIcon } from "../ui/icons";

type AdminButtonVariant = "primary" | "secondary" | "critical";

const BUTTON_VARIANTS: Readonly<Record<AdminButtonVariant, string>> = {
  primary: "bg-[#303030] text-white hover:bg-[#1a1a1a]",
  critical: "bg-[#c70a24] text-white hover:bg-[#a30a24]",
  secondary: "border border-[#cfcfcf] bg-white text-ink hover:bg-[#f7f7f7]",
};

export function adminButton(variant: AdminButtonVariant = "primary"): string {
  return `inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg px-3 py-1.5 font-semibold shadow-[0_1px_0_rgba(0,0,0,0.08)] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]}`;
}

export const ADMIN_LINK = "text-[#005bd3] underline-offset-2 hover:underline";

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
        <div className="flex min-w-0 items-start gap-1.5">
          {back ? (
            <Link
              href={back.href}
              aria-label={`Retour : ${back.label}`}
              className="-ml-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-lg hover:bg-black/5"
            >
              <ChevronLeftIcon strokeWidth={2} />
            </Link>
          ) : null}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl leading-8 font-bold break-words [overflow-wrap:anywhere]">{title}</h1>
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
    <section className="overflow-hidden rounded-xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.12),0_0_0_1px_rgba(0,0,0,0.05)]">
      {title ? (
        <div className={`flex items-center justify-between gap-3 px-4 pt-4 ${flush ? "pb-3" : ""}`}>
          <h2 className="font-semibold">{title}</h2>
          {action}
        </div>
      ) : null}
      <div className={flush ? "overflow-x-auto" : `px-4 pb-4 ${title ? "pt-3" : "pt-4"}`}>{children}</div>
    </section>
  );
}

export type BadgeTone = "neutral" | "success" | "attention" | "warning" | "info" | "critical";

const BADGE_TONES: Readonly<Record<BadgeTone, string>> = {
  neutral: "bg-[#e3e3e3] text-[#4a4a4a]",
  success: "bg-[#cdfee1] text-[#014b40]",
  attention: "bg-[#ffef9d] text-[#4f4700]",
  warning: "bg-[#ffd6a4] text-[#5e4200]",
  info: "bg-[#d5ebff] text-[#003a5a]",
  critical: "bg-[#fedad9] text-[#8e1f0b]",
};

interface AdminBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

export function AdminBadge({ tone = "neutral", children }: AdminBadgeProps) {
  return (
    <span className={`inline-block rounded-lg px-2 py-0.5 text-xs font-medium whitespace-nowrap ${BADGE_TONES[tone]}`}>
      {children}
    </span>
  );
}

/** Colours say what to do: yellow waits for the shop, blue is on its way, green is done. */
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
      <p className="text-base font-semibold">{title}</p>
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
          className="rounded-lg px-3 py-1.5 font-medium whitespace-nowrap text-ink-soft hover:bg-[#f1f1f1] aria-[current=page]:bg-[#ebebeb] aria-[current=page]:text-ink"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

/** Table styles shared by the lists: grey header row, hover on the whole line. */
export const ADMIN_TABLE = {
  table: "w-full text-left",
  head: "border-b border-line bg-[#f7f7f7] text-xs text-ink-soft [&_th]:px-2 [&_th]:py-2 [&_th]:font-semibold sm:[&_th]:px-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4",
  body: "divide-y divide-[#ebebeb] [&_td]:px-2 [&_td]:py-2.5 sm:[&_td]:px-4 [&_td:first-child]:pl-4 [&_td:last-child]:pr-4",
  row: "transition-colors hover:bg-[#f7f7f7]",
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
      {title ? <p className="text-xl leading-8 font-bold">{title}</p> : <div className="h-8 w-48 animate-pulse rounded-lg bg-[#e3e3e3]" />}
      <div className="h-72 animate-pulse rounded-xl bg-white" />
    </div>
  );
}
