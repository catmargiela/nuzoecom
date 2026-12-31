import type { AccountDashboardData } from "@/lib/account/dashboard";
import type { Product } from "@/lib/catalog/types";
import { ProductGrid } from "../product/product-grid";
import { AccountDetails, type AccountDetailsProps } from "./account-details";
import { AccountTiles } from "./account-tiles";
import { AccountTodo } from "./account-todo";
import { FirstOrder, LatestOrder } from "./latest-order";
import { PastOrders } from "./past-orders";
import { RecentNotifications } from "./recent-notifications";

const MAX_SUGGESTIONS = 4;

interface AccountHomeProps extends Omit<AccountDetailsProps, "address"> {
  data: AccountDashboardData;
  /** Products on sale in the shop. */
  products: readonly Product[];
}

/** Account home under the greeting: figures, orders on the left, account on the right, then products to discover. */
export function AccountHome({ data, products, fullName, email }: AccountHomeProps) {
  const { orders, latestOrder, returnDeadline, notifications, reviewableSlugs, address } = data;
  const onSale = new Set(products.map((product) => product.slug));
  const ordered = new Set(orders.flatMap((order) => order.items.map((item) => item.productSlug)));
  const suggestions = products.filter((product) => !ordered.has(product.slug)).slice(0, MAX_SUGGESTIONS);
  return (
    <>
      <AccountTiles
        orderCount={orders.length}
        unreadCount={notifications.filter((notification) => notification.unread).length}
      />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {latestOrder ? (
            <>
              <LatestOrder order={latestOrder} onSale={onSale} />
              <PastOrders orders={orders.slice(1)} />
            </>
          ) : (
            <>
              <FirstOrder />
              <ProductGrid products={suggestions} className="lg:grid-cols-2!" />
            </>
          )}
        </div>
        <div className="space-y-5">
          <AccountTodo
            latestOrder={latestOrder}
            returnDeadline={returnDeadline}
            reviewableSlugs={reviewableSlugs.filter((slug) => onSale.has(slug))}
            address={address}
          />
          <RecentNotifications notifications={notifications} />
          <AccountDetails fullName={fullName} email={email} address={address} />
        </div>
      </div>
      {latestOrder && suggestions.length > 0 ? (
        <section className="pt-4">
          <h2 className="font-display text-3xl italic">Pour compléter votre rangement</h2>
          <ProductGrid products={suggestions} className="mt-5" />
        </section>
      ) : null}
    </>
  );
}
