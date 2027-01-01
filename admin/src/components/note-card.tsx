import { useState } from "react";
import { useAction } from "../lib/hooks";
import { SaveBar } from "./save-bar";
import { Card, ErrorBanner, TextArea } from "./ui";

interface NoteCardProps {
  readonly saved: string;
  readonly onSave: (note: string) => Promise<void>;
}

/** Private note of the shop. Give it a key per order or customer. */
export function NoteCard({ saved, onSave }: NoteCardProps) {
  const [base, setBase] = useState(saved);
  const [note, setNote] = useState(saved);
  // The page was read again: follow it, unless something is being written here.
  if (saved !== base) {
    setBase(saved);
    if (note.trim() === base) setNote(saved);
  }
  const action = useAction();
  return (
    <Card title="Note interne">
      <SaveBar dirty={note.trim() !== saved} pending={action.pending} holdWhilePending onSave={() => void action.run(() => onSave(note))} onDiscard={() => { setNote(saved); action.clear(); }} />
      <div className="stack">
        <ErrorBanner error={action.error} />
        <TextArea label="Note interne" hideLabel rows={3} maxLength={2000} placeholder="Jamais visible par le client" value={note} disabled={action.pending} onChange={setNote} />
      </div>
    </Card>
  );
}
