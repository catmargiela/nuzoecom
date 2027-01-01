import { useEffect } from "react";
import { useBlocker } from "react-router";
import { Button, Modal } from "./ui";

interface SaveBarProps {
  readonly dirty: boolean;
  readonly pending: boolean;
  /** Something the form is still waiting for, such as a picture on its way. */
  readonly waiting?: boolean;
  /** Also holds the page while saving. Not for forms that leave by themselves once saved. */
  readonly holdWhilePending?: boolean;
  /** What is unsaved, and the button that settles it. */
  readonly label?: string;
  readonly saveLabel?: string;
  readonly pendingLabel?: string;
  readonly onSave: () => void;
  readonly onDiscard: () => void;
}

/** Appears over the top bar while something is unsaved, and stops the page from being left by mistake. */
export function SaveBar({ dirty, pending, waiting = false, holdWhilePending = false, label = "Modifications non enregistrées", saveLabel = "Enregistrer", pendingLabel = "Enregistrement…", onSave, onDiscard }: SaveBarProps) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && (!pending || holdWhilePending) && currentLocation.pathname + currentLocation.search !== nextLocation.pathname + nextLocation.search);
  // Saved while the question was on screen: nothing left to lose.
  useEffect(() => {
    if (!dirty && blocker.state === "blocked") blocker.proceed();
  }, [dirty, blocker]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  // The bar covers the top bar: its buttons must not be reachable from the keyboard either.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-unsaved", dirty);
    return () => document.documentElement.removeAttribute("data-unsaved");
  }, [dirty]);
  return (
    <>
      {dirty && (
        <div className="save-bar" role="region" aria-label={label}>
          <span>{label}</span>
          <div className="row">
            <Button variant="plain" onClick={onDiscard} disabled={pending}>Ignorer</Button>
            <Button onClick={onSave} pending={pending} disabled={waiting}>{pending ? pendingLabel : saveLabel}</Button>
          </div>
        </div>
      )}
      {blocker.state === "blocked" && (
        <Modal title="Quitter sans enregistrer ?" onClose={() => blocker.reset()} footer={<>
          <Button onClick={() => blocker.reset()}>Rester</Button>
          <Button variant="critical" onClick={() => blocker.proceed()}>Quitter la page</Button>
        </>}>
          <p>Ce que vous avez saisi sera perdu.</p>
        </Modal>
      )}
    </>
  );
}
