import { Suspense } from "react";
import { isAdmin } from "@/lib/admin/session";
import { getSession } from "@/lib/auth/session";
import { normaliseEmail } from "@/lib/auth/session-email";
import { AdminAlert } from "./admin-alert";

async function AdminOnlyAlert() {
  const email = (await getSession())?.user?.email;
  return email && isAdmin(normaliseEmail(email)) ? <AdminAlert /> : null;
}

/**
 * The admin's notification bell, on every page. Kept outside the header: its
 * backdrop blur would pin a fixed element to the header instead of the window.
 */
export function AdminAlertSlot() {
  return (
    <Suspense fallback={null}>
      <AdminOnlyAlert />
    </Suspense>
  );
}
