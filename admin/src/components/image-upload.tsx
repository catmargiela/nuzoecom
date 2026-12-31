import { ImagePlus } from "lucide-react";
import { useEffect, useRef } from "react";
import { api } from "../lib/api";
import { useAction } from "../lib/hooks";
import { Button, ErrorBanner } from "./ui";

interface ImageUploadProps {
  readonly multiple?: boolean;
  /** Receives each address as soon as its picture is stored. */
  readonly onUploaded: (url: string) => void;
  readonly onPending: (pending: boolean) => void;
}

export function ImageUpload({ multiple = false, onUploaded, onPending }: ImageUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const action = useAction();
  const { pending } = action;
  useEffect(() => onPending(pending), [pending, onPending]);
  const upload = async (files: readonly File[]) => {
    await action.run(async () => {
      for (const file of files) {
        const form = new FormData();
        form.set("file", file);
        onUploaded((await api<{ readonly url: string }>("/files", { method: "POST", body: form })).url);
      }
    });
    if (input.current) input.current.value = "";
  };
  return (
    <div className="stack">
      <ErrorBanner error={action.error} />
      <input ref={input} type="file" hidden multiple={multiple} accept="image/jpeg,image/png,image/webp" aria-label="Choisir une image" onChange={(event) => void upload([...(event.target.files ?? [])])} />
      <Button pending={action.pending} onClick={() => input.current?.click()}><ImagePlus size={16} aria-hidden /> {action.pending ? "Envoi…" : multiple ? "Ajouter des images" : "Choisir une image"}</Button>
      <p className="muted small">JPEG, PNG ou WebP, 10 Mo au maximum.</p>
    </div>
  );
}
