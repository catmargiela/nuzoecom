import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArchMark } from "../components/arch-mark";
import { Banner, Button, ErrorBanner, Loading, TextField } from "../components/ui";
import { api, ApiError, toApiError } from "../lib/api";
import { useAction } from "../lib/hooks";
import { answerPasskey, hasHandoff, resumeSignIn } from "../lib/passkey";
import type { PasskeyStep, StaffUser } from "../lib/types";

interface LoginProps {
  readonly onSignedIn: (user: StaffUser) => void;
}

interface PasskeyFormProps extends LoginProps {
  readonly step: PasskeyStep;
  readonly cancelled: boolean;
  readonly onRefused: (error: ApiError) => void;
  readonly onBack: () => void;
}

const PASSKEY_TEXT = {
  create: {
    title: "Créez votre passkey",
    text: "Elle protège l’administration en plus de votre mot de passe. Votre appareil va vous demander votre empreinte, votre visage ou votre code. Elle vous sera demandée à chaque connexion.",
    button: "Créer ma passkey",
  },
  get: { title: "Confirmez avec votre passkey", text: "Votre appareil va vous demander votre empreinte, votre visage ou votre code.", button: "Utiliser ma passkey" },
} as const;

function PasskeyForm({ step, cancelled, onSignedIn, onRefused, onBack }: PasskeyFormProps) {
  const action = useAction();
  const text = PASSKEY_TEXT[step.passkey];
  const confirm = () => action.run(async () => {
    try {
      onSignedIn(await answerPasskey(step));
    } catch (cause: unknown) {
      // The server asks for the password again; anything else can be retried here.
      if (cause instanceof ApiError && cause.status === 401) onRefused(cause);
      else throw cause;
    }
  });
  return (
    <form className="card stack" onSubmit={(event) => { event.preventDefault(); void confirm(); }}>
      <div><span className="login-brand"><ArchMark height={44} /><span className="brand-name">NUZO</span></span><h1>{text.title}</h1><p className="muted">{text.text}</p></div>
      {action.error ? <ErrorBanner error={action.error} /> : cancelled && <Banner tone="info">Passkey non confirmée. Vous pouvez réessayer.</Banner>}
      <Button type="submit" variant="primary" autoFocus pending={action.pending}>{action.pending ? "En attente de votre appareil…" : text.button}</Button>
      <Button variant="plain" disabled={action.pending} onClick={onBack}>Changer de compte</Button>
    </form>
  );
}

interface LoginFormProps extends LoginProps {
  readonly reason: string;
  /** Goes on with the sign-in started on the storefront. */
  readonly resume?: boolean;
}

function LoginForm({ onSignedIn, reason, resume = false }: LoginFormProps) {
  const [resuming, setResuming] = useState(resume);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<PasskeyStep>();
  const [refusal, setRefusal] = useState<ApiError>();
  const [cancelled, setCancelled] = useState(false);
  const action = useAction();
  useEffect(() => {
    if (!resume) return;
    resumeSignIn().then(setStep, (cause: unknown) => setRefusal(toApiError(cause))).finally(() => setResuming(false));
  }, [resume]);
  const submit = () => action.run(async () => {
    setRefusal(undefined);
    setCancelled(false);
    const next = await api<PasskeyStep>("/session", { method: "POST", body: { email, password } });
    setPassword("");
    // Creating one is explained first; using one starts right away.
    if (next.passkey === "create") {
      setStep(next);
      return;
    }
    try {
      onSignedIn(await answerPasskey(next));
    } catch (cause: unknown) {
      if (cause instanceof ApiError && cause.status === 401) throw cause;
      setCancelled(true);
      setStep(next);
    }
  });
  if (resuming) return <div className="card"><Loading /></div>;
  if (step) {
    return <PasskeyForm step={step} cancelled={cancelled} onSignedIn={onSignedIn} onBack={() => setStep(undefined)} onRefused={(error) => { setRefusal(error); setStep(undefined); }} />;
  }
  return (
    <form className="card stack" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <div><span className="login-brand"><ArchMark height={44} /><span className="brand-name">NUZO</span></span><h1>Se connecter</h1><p className="muted">{reason}</p></div>
      <ErrorBanner error={action.error ?? refusal} />
      <TextField label="E-mail" type="email" autoComplete="username" required autoFocus value={email} onChange={setEmail} />
      <TextField label="Mot de passe" type="password" autoComplete="current-password" required value={password} onChange={setPassword} />
      <Button type="submit" variant="primary" pending={action.pending}>{action.pending ? "Connexion…" : "Se connecter"}</Button>
    </form>
  );
}

/** The storefront's sign-in is only taken up by the first page shown, not after signing out. */
export function LoginPage({ onSignedIn, first }: LoginProps & { readonly first: boolean }) {
  return <main className="login"><LoginForm onSignedIn={onSignedIn} resume={first && hasHandoff} reason="Accès à l’administration de la boutique" /></main>;
}

/** Above everything, dialogs included, so that nothing being written is lost. */
export function SignInAgain({ onSignedIn }: LoginProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const stay = () => { if (ref.current && !ref.current.open) ref.current.showModal(); };
  return (
    <dialog ref={ref} className="login login-again" aria-label="Se reconnecter" onCancel={(event) => event.preventDefault()} onClose={stay}>
      <LoginForm onSignedIn={onSignedIn} reason="Votre session a expiré. Reconnectez-vous pour continuer là où vous en étiez." />
    </dialog>
  );
}
