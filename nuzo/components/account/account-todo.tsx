import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import type { Product } from "@/lib/catalog/types";
import { formatDate } from "@/lib/format";
import type { AccountDashboardData } from "@/lib/account/dashboard";
import { routes } from "@/lib/routes";
import { ChevronRightIcon, HeartIcon, HomeIcon, TruckIcon } from "../ui/icons";
import { ACCOUNT_PANEL } from "./account-ui";

interface Task {
  readonly href: string;
  readonly title: string;
  readonly detail: string;
  readonly Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

type TodoData = Pick<AccountDashboardData, "latestOrder" | "returnDeadline" | "reviewableSlugs" | "address"> & {
  /** Products on sale: the others have no page to review them on. */
  products: readonly Product[];
};

function tasksFrom({ latestOrder, returnDeadline, reviewableSlugs, address, products }: TodoData): readonly Task[] {
  const reviews = reviewableSlugs.flatMap((slug): Task[] => {
    const product = products.find((candidate) => candidate.slug === slug);
    if (!product) return [];
    return [{ href: `${routes.product(slug)}#reviews-title`, title: `Donner mon avis sur ${product.name}`, detail: "Il aide les autres clientes à choisir", Icon: HeartIcon }];
  });
  const returns: readonly Task[] =
    latestOrder && returnDeadline
      ? [{ href: `${routes.order(latestOrder.id)}#retour`, title: "Demander un retour", detail: `Commande n° ${latestOrder.number}, possible jusqu’au ${formatDate(returnDeadline)}`, Icon: TruckIcon }]
      : [];
  const missingAddress: readonly Task[] = address
    ? []
    : [{ href: `${routes.addresses}?ajouter=1`, title: "Ajouter mon adresse", detail: "Elle sera déjà remplie à la prochaine commande", Icon: HomeIcon }];
  return [...reviews, ...returns, ...missingAddress];
}

/** What the customer can do now; nothing at all when there is nothing to do. */
export function AccountTodo(props: TodoData) {
  const tasks = tasksFrom(props);
  if (tasks.length === 0) return null;
  return (
    <section className={`p-5 sm:p-7 ${ACCOUNT_PANEL}`}>
      <h2 className="font-display text-2xl italic">À faire</h2>
      <ul className="mt-2 divide-y divide-line">
        {tasks.map(({ href, title, detail, Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-4 py-3 transition-colors hover:text-mauve-deep">
              <Icon aria-hidden="true" className="shrink-0 text-xl text-mauve" />
              <span className="min-w-0 flex-1">
                <span className="block leading-snug">{title}</span>
                <span className="block text-sm text-ink-soft">{detail}</span>
              </span>
              <ChevronRightIcon aria-hidden="true" className="shrink-0 text-ink-soft" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
