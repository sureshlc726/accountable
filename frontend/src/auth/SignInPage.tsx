import { type FormEvent, useEffect, useRef, useState } from "react";
import styles from "./SignInPage.module.css";
import { authClient } from "./supabase";

type Errors = { email?: string; password?: string; form?: string };

const MESSAGES = {
  noEmail: "Enter your email",
  noPassword: "Enter your password",
  noMatch: "That email and password don't match",
  tooMany: "Too many tries. Wait a minute and try again",
  unreachable: "Couldn't reach the sign-in service. Check your connection and try again",
};

type SignInError = { status?: number; code?: string };

/** Supabase's error, in the words of R-AUTH-3. */
function messageFor(error: SignInError): string {
  if (error.status === 429 || error.code === "over_request_rate_limit") return MESSAGES.tooMany;
  if (error.code === "invalid_credentials" || error.status === 400) return MESSAGES.noMatch;
  return MESSAGES.unreachable;
}

function check(email: string, password: string): Errors {
  const errors: Errors = {};
  if (!email.trim()) errors.email = MESSAGES.noEmail;
  if (!password) errors.password = MESSAGES.noPassword;
  return errors;
}

async function signIn(email: string, password: string): Promise<string | null> {
  try {
    const auth = await authClient();
    const { error } = await auth.signInWithPassword({ email: email.trim(), password });
    return error ? messageFor(error) : null;
  } catch {
    return MESSAGES.unreachable;
  }
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span className="field-error" id={id} role="alert">
      {message}
    </span>
  );
}

/** The sign-in screen (R-AUTH-1 to R-AUTH-4). Once signed in, the session change shows the app. */
export function SignInPage({ ended = false }: { ended?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>(ended ? { form: "Your session ended. Sign in again" } : {});
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  // The first thing anyone does here is type their email.
  useEffect(() => emailRef.current?.focus(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const fieldErrors = check(email, password);
    setErrors(fieldErrors);
    if (fieldErrors.email || fieldErrors.password) return;
    setBusy(true);
    const failure = await signIn(email, password);
    if (failure) {
      setErrors({ form: failure });
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <form className={styles.panel} onSubmit={submit} noValidate aria-labelledby="sign-in-title">
        <h1 id="sign-in-title" className={styles.word}>
          Accountable
        </h1>
        <p className={styles.tagline}>Your customers and sales, in one place</p>
        <div className="field">
          <label htmlFor="sign-in-email">Email</label>
          <input
            id="sign-in-email"
            className="input"
            type="email"
            autoComplete="username"
            ref={emailRef}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "sign-in-email-error" : undefined}
          />
          <FieldError id="sign-in-email-error" message={errors.email} />
        </div>
        <div className="field">
          <label htmlFor="sign-in-password">Password</label>
          <input
            id="sign-in-password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "sign-in-password-error" : undefined}
          />
          <FieldError id="sign-in-password-error" message={errors.password} />
        </div>
        {errors.form && (
          <p className={styles.formError} role="alert">
            {errors.form}
          </p>
        )}
        <button type="submit" className={`btn btn-primary ${styles.submit}`} disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className={styles.foot}>Accounts are added by your team's admin.</p>
      </form>
    </main>
  );
}
