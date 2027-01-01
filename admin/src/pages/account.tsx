import { useState } from "react";
import { useSession } from "../components/session";
import { ChangePasswordDialog } from "../components/staff-dialogs";
import { Button, Card, Page } from "../components/ui";
import { accessSummary } from "../lib/permissions";

export function AccountPage() {
  const { user, notify } = useSession();
  const [open, setOpen] = useState(false);
  return (
    <Page narrow title="Mon compte" actions={<Button onClick={() => setOpen(true)}>Changer mon mot de passe</Button>}>
      <Card><dl className="access"><dt>Nom</dt><dd className="anywhere">{user.name}</dd><dt>E-mail</dt><dd className="anywhere">{user.email}</dd><dt>Droits</dt><dd>{accessSummary(user)}</dd></dl></Card>
      {open && <ChangePasswordDialog onClose={() => setOpen(false)} onDone={(message) => { setOpen(false); notify(message); }} />}
    </Page>
  );
}
