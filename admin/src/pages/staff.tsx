import { useState } from "react";
import { Link } from "react-router";
import { useSession } from "../components/session";
import { AccessDialog, InviteDialog, PermissionsDialog, type AccessChange } from "../components/staff-dialogs";
import { Badge, Button, Card, ErrorBanner, Loading, Page, RefreshError } from "../components/ui";
import { formatDate } from "../lib/format";
import { useLoad } from "../lib/hooks";
import { accessSummary } from "../lib/permissions";
import type { TeamMember } from "../lib/types";

type Open = { readonly kind: "invite" } | { readonly kind: "permissions"; readonly member: TeamMember } | { readonly kind: "access"; readonly member: TeamMember; readonly change: AccessChange };

function StatusBadge({ member }: { readonly member: TeamMember }) {
  if (member.disabled) return <Badge tone="neutral">Désactivé</Badge>;
  return member.hasPasskey ? <Badge tone="success">Actif</Badge> : <Badge tone="attention">Jamais connecté</Badge>;
}

interface MemberLineProps {
  readonly member: TeamMember;
  readonly isMe: boolean;
  readonly onOpen: (open: Open) => void;
}

function MemberLine({ member, isMe, onOpen }: MemberLineProps) {
  const action = (change: AccessChange, label: string) => <Button onClick={() => onOpen({ kind: "access", member, change })}>{label}<span className="visually-hidden"> l’accès de {member.name}</span></Button>;
  return (
    <li>
      <div className="grow anywhere"><strong>{member.name}</strong>{isMe && " (vous)"} <StatusBadge member={member} />
        <div className="small muted">{member.email}</div>
        <div className="small">{accessSummary(member)}</div>
        {member.lastSignIn && <div className="small muted">Dernière connexion : {formatDate(member.lastSignIn)}</div>}</div>
      <div className="row wrap">
        {isMe ? <Link className="button button-secondary" to="/account">Mon compte</Link>
          : member.disabled ? action("enable", "Réactiver")
            : <><Button onClick={() => onOpen({ kind: "permissions", member })}>Droits<span className="visually-hidden"> de {member.name}</span></Button>{action("reset", "Réinitialiser")}{action("disable", "Désactiver")}</>}
      </div>
    </li>
  );
}

export function StaffPage() {
  const { user, notify } = useSession();
  const { data, error, reload } = useLoad<readonly TeamMember[]>("/staff");
  const [open, setOpen] = useState<Open>();
  const close = () => setOpen(undefined);
  const done = (message: string) => { close(); notify(message); reload(); };
  return (
    <Page narrow title="Équipe" back="/settings" subtitle="Les personnes qui ont accès à l’administration." actions={<Button variant="primary" onClick={() => setOpen({ kind: "invite" })}>Ajouter une personne</Button>}>
      {data ? <RefreshError error={error} retry={reload} /> : <ErrorBanner error={error} retry={reload} />}
      {data ? <Card flush><ul className="plain-list line-items line-items-flush">{data.map((member) => <MemberLine key={member.id} member={member} isMe={member.id === user.id} onOpen={setOpen} />)}</ul></Card> : !error && <Loading />}
      {open?.kind === "invite" && <InviteDialog onClose={close} onDone={done} />}
      {open?.kind === "permissions" && <PermissionsDialog member={open.member} onClose={close} onDone={done} />}
      {open?.kind === "access" && <AccessDialog member={open.member} change={open.change} onClose={close} onDone={done} />}
    </Page>
  );
}
