import { ApiError } from "./api";
import { plural } from "./format";
import type { ImportReport } from "./types";

/** "2 créés, 1 modifié, 4 inchangés"; only what happened once it is done. */
export function importSummary({ created, updated, unchanged }: ImportReport, done = false): string {
  const parts = [
    created > 0 && plural(created, "créé"),
    updated > 0 && plural(updated, "modifié"),
    !done && unchanged > 0 && plural(unchanged, "inchangé"),
  ].filter((part) => part !== false);
  if (done) return `Import terminé : ${parts.join(", ") || "rien à changer"}`;
  return created + updated > 0 ? parts.join(", ") : "Ce fichier ne change rien.";
}

const isLine = (field: string): boolean => /^\d+$/.test(field);

/** The lines to correct, in the order of the file. */
export const lineProblems = (error: ApiError | undefined): readonly { readonly line: number; readonly message: string }[] =>
  Object.entries(error?.fields ?? {}).filter(([field]) => isLine(field)).map(([field, message]) => ({ line: Number(field), message })).sort((a, b) => a.line - b.line);

/** A refusal that names no line says what is wrong by itself. */
export function importFailure(error: ApiError | undefined): ApiError | undefined {
  const other = Object.entries(error?.fields ?? {}).find(([field]) => !isLine(field));
  return error && other ? new ApiError(error.status, error.code, other[1]) : error;
}
