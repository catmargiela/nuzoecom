import type { OrderStatus } from "@/lib/db/schema";
import { STATUS_LABELS } from "@/lib/orders/status";

const TONES: Readonly<Record<OrderStatus, string>> = {
  paid: "bg-blush text-mauve-deep",
  processing: "bg-blush text-mauve-deep",
  shipped: "bg-mauve text-ivory",
  delivered: "bg-shell text-ink",
  return_requested: "bg-shell text-mauve-deep",
  returned: "bg-shell text-ink-soft",
  refunded: "bg-shell text-ink-soft",
  cancelled: "bg-shell text-ink-soft",
};

interface StatusBadgeProps {
  status: OrderStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm ${TONES[status]}`}>{STATUS_LABELS[status]}</span>
  );
}
