import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, Search, X, XCircle } from "lucide-react";
import { useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Link } from "react-router";
import type { ApiError } from "../lib/api";
import type { Tone } from "../lib/format";

interface PageProps {
  readonly title: ReactNode;
  readonly back?: string;
  readonly badge?: ReactNode;
  readonly subtitle?: ReactNode;
  readonly actions?: ReactNode;
  readonly narrow?: boolean;
  readonly children: ReactNode;
}

export function Page({ title, back, badge, subtitle, actions, narrow = false, children }: PageProps) {
  return (
    <div className={narrow ? "page page-narrow" : "page"}>
      <header className="page-header">
        {back && <Link to={back} className="icon-button" aria-label="Retour"><ChevronLeft size={20} /></Link>}
        <div className="page-heading">
          <h1>{title} {badge}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {actions && <div className="row page-actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

interface CardProps {
  readonly title?: ReactNode;
  readonly actions?: ReactNode;
  readonly flush?: boolean;
  readonly children: ReactNode;
}

export function Card({ title, actions, flush = false, children }: CardProps) {
  return (
    <section className={flush ? "card card-flush" : "card"}>
      {(title || actions) && <div className="card-header"><h2>{title}</h2>{actions}</div>}
      {children}
    </section>
  );
}

export function Badge({ tone, children }: { readonly tone: Tone; readonly children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: "primary" | "secondary" | "plain" | "critical";
  readonly pending?: boolean;
}

export function Button({ variant = "secondary", pending = false, disabled, type = "button", children, ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} disabled={disabled || pending} aria-busy={pending} className={`button button-${variant}`}>
      {children}
    </button>
  );
}

interface FieldProps {
  readonly label: string;
  readonly error?: string | undefined;
  readonly help?: ReactNode;
  readonly hideLabel?: boolean;
}

function FieldFrame({ id, label, error, help, hideLabel, children }: FieldProps & { readonly id: string; readonly children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? "visually-hidden" : undefined}>{label}</label>
      {children}
      {error ? <p id={`${id}-note`} className="field-error"><XCircle size={14} aria-hidden /> {error}</p> : help && <p id={`${id}-note`} className="muted small">{help}</p>}
    </div>
  );
}

const describedBy = (id: string, { error, help }: FieldProps) => ({ "aria-invalid": error ? true : undefined, "aria-describedby": error || help ? `${id}-note` : undefined });

type TextFieldProps = FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & { readonly onChange: (value: string) => void; readonly suffix?: string };

export function TextField({ label, error, help, hideLabel, onChange, suffix, ...rest }: TextFieldProps) {
  const id = useId();
  const frame = { label, error, help, hideLabel: hideLabel ?? false };
  return (
    <FieldFrame id={id} {...frame}>
      <div className="input-wrap">
        <input {...rest} id={id} {...describedBy(id, frame)} onChange={(event) => onChange(event.target.value)} />
        {suffix && <span className="suffix" aria-hidden>{suffix}</span>}
      </div>
    </FieldFrame>
  );
}

type TextAreaProps = FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> & { readonly onChange: (value: string) => void };

export function TextArea({ label, error, help, hideLabel, onChange, ...rest }: TextAreaProps) {
  const id = useId();
  const frame = { label, error, help, hideLabel: hideLabel ?? false };
  return <FieldFrame id={id} {...frame}><textarea {...rest} id={id} {...describedBy(id, frame)} onChange={(event) => onChange(event.target.value)} /></FieldFrame>;
}

type SelectProps<T extends string> = FieldProps & Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value"> & {
  readonly value: T;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly onChange: (value: T) => void;
};

export function Select<T extends string>({ label, error, help, hideLabel, value, options, onChange, ...rest }: SelectProps<T>) {
  const id = useId();
  const frame = { label, error, help, hideLabel: hideLabel ?? false };
  const choose = (raw: string) => {
    const chosen = options.find((option) => option.value === raw);
    if (chosen) onChange(chosen.value);
  };
  return (
    <FieldFrame id={id} {...frame}>
      <select {...rest} id={id} value={value} {...describedBy(id, frame)} onChange={(event) => choose(event.target.value)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </FieldFrame>
  );
}

export function Checkbox({ label, checked, onChange, disabled = false }: { readonly label: string; readonly checked: boolean; readonly onChange: (checked: boolean) => void; readonly disabled?: boolean }) {
  return <label className="checkbox"><input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /> {label}</label>;
}

const BANNER_ICONS = { info: Info, warning: AlertTriangle, critical: XCircle, success: CheckCircle2 } as const;

export function Banner({ tone, title, children, action }: { readonly tone: keyof typeof BANNER_ICONS; readonly title?: string; readonly children?: ReactNode; readonly action?: ReactNode }) {
  const Icon = BANNER_ICONS[tone];
  return (
    <div className={`banner banner-${tone}`} role={tone === "critical" ? "alert" : "status"}>
      <Icon size={18} aria-hidden />
      <div>{title && <strong>{title}</strong>}{children && <div>{children}</div>}</div>
      {action}
    </div>
  );
}

export function ErrorBanner({ error, retry }: { readonly error: ApiError | undefined; readonly retry?: () => void }) {
  if (!error) return null;
  return <Banner tone="critical" action={retry && <Button onClick={retry}>Recharger</Button>}>{error.message}</Banner>;
}

/** Above a page still showing what it had read before. */
export function RefreshError({ error, retry }: { readonly error: ApiError | undefined; readonly retry: () => void }) {
  return error ? <div className="page refresh-error"><ErrorBanner error={error} retry={retry} /></div> : null;
}

export function CloseButton({ label, disabled = false, onClick }: { readonly label: string; readonly disabled?: boolean; readonly onClick: () => void }) {
  return <button type="button" className="icon-button" aria-label={label} disabled={disabled} onClick={onClick}><X size={18} /></button>;
}

interface ModalProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly footer: ReactNode;
  readonly onSubmit?: () => void;
  /** While a request is on its way, the dialog cannot be closed. */
  readonly busy?: boolean;
  readonly children: ReactNode;
}

/** Native dialog: focus stays inside, Escape closes, focus comes back to the button. */
export function Modal({ title, onClose, footer, onSubmit, busy = false, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Before the element leaves the page: that is what gives the focus back.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const close = () => { if (!busy) onClose(); };
  // The browser may close the dialog by itself, on a second Escape.
  const closed = () => {
    if (!ref.current || ref.current.open) return;
    if (busy) ref.current.showModal();
    else onClose();
  };
  return (
    <dialog ref={ref} aria-labelledby={titleId} className="modal" onCancel={(event) => { event.preventDefault(); close(); }} onClose={closed}>
      <form onSubmit={(event) => { event.preventDefault(); onSubmit?.(); }}>
        <div className="modal-header"><h2 id={titleId}>{title}</h2><CloseButton label="Fermer" disabled={busy} onClick={close} /></div>
        <div className="modal-body stack">{children}</div>
        <div className="modal-footer row">{footer}</div>
      </form>
    </dialog>
  );
}

/** More tabs than this would fill a phone's screen: a list to choose from takes their place there. */
const MAX_PHONE_TABS = 5;

export function Tabs<T extends string>({ tabs, value, onChange }: { readonly tabs: readonly { readonly value: T; readonly label: string }[]; readonly value: T; readonly onChange: (value: T) => void }) {
  const many = tabs.length > MAX_PHONE_TABS;
  return (
    <>
      <div className={many ? "tabs wide-only" : "tabs"} role="group" aria-label="Filtrer">
        {tabs.map((tab) => <button key={tab.value} type="button" aria-pressed={tab.value === value} onClick={() => onChange(tab.value)}>{tab.label}</button>)}
      </div>
      {many && <div className="phone-only tabs-select"><Select label="Filtrer" hideLabel options={tabs} value={value} onChange={onChange} /></div>}
    </>
  );
}

export function SearchBox({ value, onChange, placeholder }: { readonly value: string; readonly onChange: (value: string) => void; readonly placeholder: string }) {
  return (
    <div className="search-box">
      <Search size={16} aria-hidden />
      <input type="search" value={value} aria-label={placeholder} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function Pagination({ page, pageSize, total, onChange }: { readonly page: number; readonly pageSize: number; readonly total: number; readonly onChange: (page: number) => void }) {
  if (total <= pageSize && page === 1) return null;
  const last = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="pagination row" aria-label="Pages">
      <button type="button" className="icon-button" aria-label="Page précédente" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={16} /></button>
      <span className="small">{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} sur {total}</span>
      <button type="button" className="icon-button" aria-label="Page suivante" disabled={page >= last} onClick={() => onChange(page + 1)}><ChevronRight size={16} /></button>
    </nav>
  );
}

export function EmptyState({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  return <div className="empty"><h2>{title}</h2>{children && <div className="muted">{children}</div>}</div>;
}

export function Loading() {
  return <div className="skeleton" role="status"><span className="visually-hidden">Chargement…</span></div>;
}

export function Thumbnail({ url, size = 40 }: { readonly url: string; readonly size?: number }) {
  const box = { width: size, height: size };
  return url ? <img className="thumbnail" src={url} alt="" loading="lazy" style={box} /> : <span className="thumbnail" style={box} aria-hidden />;
}
