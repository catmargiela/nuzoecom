import { Download } from "lucide-react";
import type { Action } from "../lib/hooks";
import { download } from "../lib/api";
import { Button } from "./ui";

/** The page shows `action.error`. */
export function ExportButton({ path, fileName, action }: { readonly path: string; readonly fileName: string; readonly action: Action }) {
  return <Button pending={action.pending} onClick={() => void action.run(() => download(path, fileName))}><Download size={16} aria-hidden /> Exporter</Button>;
}
