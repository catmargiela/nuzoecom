import type { ComponentType, SVGProps } from "react";
import { DELIVERY_PATH, isOnDeliveryPath, STATUS_LABELS, STATUS_NOTIFICATIONS, type DeliveryStatus } from "@/lib/orders/status";
import type { OrderStatus } from "@/lib/db/schema";
import { BoxIcon, HomeIcon, ShieldIcon, TruckIcon } from "../ui/icons";

const STEP_ICONS: Readonly<Record<DeliveryStatus, ComponentType<SVGProps<SVGSVGElement>>>> = {
  paid: ShieldIcon,
  processing: BoxIcon,
  shipped: TruckIcon,
  delivered: HomeIcon,
};

interface OrderStepsProps {
  status: DeliveryStatus;
}

/** The four steps of a normal delivery, linked by a line, up to the current one. */
export function OrderSteps({ status }: OrderStepsProps) {
  const current = DELIVERY_PATH.indexOf(status);
  return (
    <ol className="grid grid-cols-4">
      {DELIVERY_PATH.map((step, index) => {
        const Icon = STEP_ICONS[step];
        const isReached = index <= current;
        return (
          <li
            key={step}
            aria-current={index === current ? "step" : undefined}
            className="relative flex flex-col items-center text-center"
          >
            {index > 0 ? (
              <span aria-hidden="true" className={`absolute top-5.5 right-1/2 h-px w-full ${isReached ? "bg-mauve" : "bg-line"}`} />
            ) : null}
            <span
              className={`relative z-10 flex size-11 items-center justify-center rounded-full text-xl ${isReached ? "bg-mauve text-ivory" : "border border-line bg-ivory text-rose"}`}
            >
              <Icon />
            </span>
            <span className={`mt-2.5 text-xs leading-tight sm:text-sm ${index === current ? "text-ink" : "text-ink-soft"}`}>
              {STATUS_LABELS[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

interface OrderProgressProps {
  status: OrderStatus;
}

/** Where the order stands: a sentence, then the steps unless it left the delivery path (return, refund, cancellation). */
export function OrderProgress({ status }: OrderProgressProps) {
  return (
    <div>
      <p>{STATUS_NOTIFICATIONS[status]}</p>
      {isOnDeliveryPath(status) ? (
        <div className="mt-5">
          <OrderSteps status={status} />
        </div>
      ) : null}
    </div>
  );
}
