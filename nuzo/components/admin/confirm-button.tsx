"use client";

import type { ReactNode } from "react";
import { adminButton } from "./admin-ui";

interface ConfirmButtonProps {
  /** Question asked before the form is sent. */
  question: string;
  children: ReactNode;
}

/** Submit button for actions that cannot be undone. */
export function ConfirmButton({ question, children }: ConfirmButtonProps) {
  return (
    <button
      type="submit"
      onClick={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
      className={adminButton("secondary")}
    >
      {children}
    </button>
  );
}
