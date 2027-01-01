import { useEffect, useState } from "react";

const SHOWN_MS = 2000;

/** `what` completes the label for screen readers: "l’adresse". */
export function CopyButton({ text, what }: { readonly text: string; readonly what: string }) {
  const [result, setResult] = useState<string>();
  useEffect(() => {
    if (!result) return undefined;
    const timer = setTimeout(() => setResult(undefined), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [result]);
  const copy = () => navigator.clipboard.writeText(text).then(() => setResult("Copié"), () => setResult("Copie impossible"));
  return <button type="button" className="link" onClick={() => void copy()}><span aria-live="polite">{result ?? "Copier"}</span><span className="visually-hidden"> {what}</span></button>;
}
