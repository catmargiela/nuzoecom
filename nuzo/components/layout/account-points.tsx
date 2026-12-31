import "server-only";
import { normaliseEmail } from "@/lib/auth/session-email";
import { getDb } from "@/lib/db/client";
import { getLoyaltyBalance } from "@/lib/loyalty/queries";
import { FREE_SHIPPING_POINTS } from "@/lib/loyalty/rules";

/** The balance, or null when it cannot be read: the header must never break a page. */
async function readBalance(email: string): Promise<number | null> {
  const db = getDb();
  const account = normaliseEmail(email);
  if (!db || !account) return null;
  try {
    return await getLoyaltyBalance(db, account);
  } catch (cause) {
    console.error("[header] Loyalty balance unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return null;
  }
}

interface AccountPointsProps {
  email: string;
}

/** Loyalty summary of the account menu: current points and what is left before free shipping. */
export async function AccountPoints({ email }: AccountPointsProps) {
  const balance = await readBalance(email);
  if (balance === null) return <span className="block text-ink-soft">Voir mes points</span>;
  const missing = Math.max(FREE_SHIPPING_POINTS - balance, 0);
  return (
    <>
      <span className="block font-display text-2xl leading-tight tabular-nums">
        {balance} point{Math.abs(balance) > 1 ? "s" : ""}
      </span>
      <span className="block text-sm text-ink-soft">
        {missing === 0
          ? "Livraison offerte disponible"
          : `Encore ${missing} point${missing > 1 ? "s" : ""} pour la livraison offerte`}
      </span>
    </>
  );
}
