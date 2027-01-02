import { FileUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import { api, isUnsure } from "../lib/api";
import { plural } from "../lib/format";
import { useAction } from "../lib/hooks";
import { importFailure, importSummary, lineProblems } from "../lib/import-report";
import type { ImportReport } from "../lib/types";
import { useSession } from "./session";
import { Banner, Button, ErrorBanner, Modal } from "./ui";

interface ImportProps {
  readonly title: string;
  readonly path: string;
  /** What the file must look like. */
  readonly children: ReactNode;
  /** Sent with the file. */
  readonly fields?: Readonly<Record<string, string>>;
  readonly options?: ReactNode;
  readonly onDone: () => void;
}

function Report({ report }: { readonly report: ImportReport }) {
  const total = report.created + report.updated;
  return (
    <>
      <p role="status"><strong>{importSummary(report)}</strong></p>
      {report.ignoredColumns.length > 0 && <Banner tone="warning" title="Colonnes ignorées">{report.ignoredColumns.join(", ")}</Banner>}
      <ul className="plain-list history import-list">{report.changes.map((change, index) => <li key={index}><strong className="anywhere">{change.title}</strong>{change.details.map((detail, at) => <div key={at} className="small anywhere">{detail}</div>)}</li>)}</ul>
      {total > report.changes.length && <p className="muted small">Et {plural(total - report.changes.length, "autre")}.</p>}
    </>
  );
}

function ImportDialog({ title, path, children, fields = {}, options, onDone, onClose }: ImportProps & { readonly onClose: () => void }) {
  const { notify } = useSession();
  const [file, setFile] = useState<File>();
  const [report, setReport] = useState<ImportReport>();
  const reading = useAction();
  const applying = useAction();
  const pending = reading.pending || applying.pending;
  const send = (content: File, apply: boolean) => {
    const form = new FormData();
    for (const [name, value] of Object.entries({ ...fields, apply: String(apply) })) form.set(name, value);
    form.set("file", content);
    return api<ImportReport>(path, { method: "POST", body: form });
  };
  const choose = async (chosen: File | undefined) => {
    setReport(undefined);
    setFile(undefined);
    applying.clear();
    reading.clear();
    if (!chosen) return;
    await reading.run(async () => {
      // A copy: what is imported is what was previewed, even if the file is saved again meanwhile.
      const copy = new File([await chosen.arrayBuffer()], chosen.name);
      setReport(await send(copy, false));
      setFile(copy);
    });
  };
  const apply = async () => {
    if (!file) return;
    const done = await applying.run(async () => notify(importSummary(await send(file, true), true)));
    if (done) onDone();
    else setReport(undefined);
  };
  const error = applying.error ?? reading.error;
  const unsure = isUnsure(applying.error);
  const problems = lineProblems(error);
  const ready = file !== undefined && report !== undefined && report.created + report.updated > 0;
  const close = unsure ? onDone : onClose;
  return (
    <Modal title={title} busy={pending} onClose={close} onSubmit={() => void apply()} footer={<><Button disabled={pending} onClick={close}>{unsure ? "Fermer" : "Annuler"}</Button><Button type="submit" variant="primary" pending={pending} disabled={!ready}>{applying.pending ? "Import…" : "Importer"}</Button></>}>
      {children}
      {options}
      <input type="file" accept=".csv,text/csv" aria-label="Fichier CSV" disabled={pending} onClick={(event) => { event.currentTarget.value = ""; }} onChange={(event) => void choose(event.target.files?.[0])} />
      {reading.pending && <p className="muted" role="status">Lecture du fichier…</p>}
      {unsure ? <Banner tone="warning" title="On ne sait pas si l’import a été enregistré">Choisissez à nouveau le fichier : ce qui est déjà fait apparaîtra comme inchangé.</Banner> : <ErrorBanner error={importFailure(error)} />}
      {problems.length > 0 && <ul className="plain-list history import-list">{problems.map(({ line, message }) => <li key={line}><strong>Ligne {line}</strong><div className="small anywhere">{message}</div></li>)}</ul>}
      {report && <Report report={report} />}
    </Modal>
  );
}

/** Shows what the file would change before changing anything. */
export function ImportButton(props: ImportProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}><FileUp size={16} aria-hidden /> Importer</Button>
      {open && <ImportDialog {...props} onClose={() => setOpen(false)} onDone={() => { setOpen(false); props.onDone(); }} />}
    </>
  );
}
