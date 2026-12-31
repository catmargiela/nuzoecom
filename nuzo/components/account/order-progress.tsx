import type { OrderStatus } from "@/lib/db/schema";
import { STATUS_LABELS, STATUS_NOTIFICATIONS } from "@/lib/orders/status";

const STEPS = ["paid", "processing", "shipped", "delivered"] as const satisfies readonly OrderStatus[];

interface OrderProgressProps {
  status: OrderStatus;
}

/** Where the order stands: a sentence, and the four steps of a normal delivery. */
export function OrderProgress({ status }: OrderProgressProps) {
  const current = STEPS.findIndex((step) => step === status);
  return (
    <div>
      <p>{STATUS_NOTIFICATIONS[status]}</p>
      {/* Returns, refunds and cancellations have left this path: the sentence is enough. */}
      {current >= 0 ? (
        <ol className="mt-4 grid grid-cols-4 gap-1.5">
          {STEPS.map((step, index) => (
            <li key={step} aria-current={index === current ? "step" : undefined}>
              <span aria-hidden="true" className={`block h-1.5 rounded-full ${index <= current ? "bg-mauve" : "bg-shell"}`} />
              <span className={`mt-2 block text-xs leading-tight sm:text-sm ${index === current ? "text-ink" : "text-ink-soft"}`}>
                {STATUS_LABELS[step]}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
