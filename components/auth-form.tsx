"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Label, Notice, api } from "./ui";
import Core from "./core";
export default function AuthForm({ mode }: { mode: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const router = useRouter();
  const register = mode === "register",
    login = mode === "login",
    reset = mode === "reset-password",
    verify = mode === "verify-email";
  const title = register
    ? "Your next chapter begins."
    : login
      ? "Welcome back, builder."
      : reset
        ? "A fresh start."
        : verify
          ? "Make it official."
          : "Let’s get you back in.";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setError(false);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const token = new URLSearchParams(window.location.search).get("token");
      const result = await api(
        "auth/" +
          (register
            ? "register"
            : login
              ? "login"
              : reset
                ? "reset"
                : verify
                  ? "verify"
                  : "forgot"),
        { ...data, token },
      );
      if (register) router.push("/dashboard?onboarding=1");
      else if (login)
        router.push(
          result.user.role === "JUDGE"
            ? "/judge"
            : ["ADMIN", "ORGANIZER"].includes(result.user.role)
              ? "/admin"
              : "/dashboard",
        );
      else setMessage(result.message);
    } catch (e) {
      setError(true);
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main" className="auth-layout">
      <div className="auth-story">
        <Label>TRIVORA 2026 / THE BUILDER PORTAL</Label>
        <h1>
          BIG IDEAS.
          <br />
          BRAVE MINDS.
          <br />
          <span className="gradient-text">YOUR MOVE.</span>
        </h1>
        <p>
          One day to turn possibility into something real. Build intelligent.
          Scale limitless.
        </p>
        <Core />
      </div>
      <div className="auth-form">
        <span className="mini-label">
          {register
            ? "01 / CREATE YOUR ACCOUNT"
            : login
              ? "YOUR WORKSPACE AWAITS"
              : "SECURE ACCOUNT ACCESS"}
        </span>
        <h2 style={{ marginTop: 15 }}>{title}</h2>
        <p>
          {register
            ? "Create your account, find your team, and choose your challenge."
            : login
              ? "Sign in to your TRIVORA workspace."
              : verify
                ? "Verify your email to complete your account setup."
                : "Enter your details below to securely recover your account."}
        </p>
        <form onSubmit={submit}>
          {register && (
            <label className="field">
              <span>Full name</span>
              <input
                name="name"
                autoComplete="name"
                placeholder="Your full name"
                required
                maxLength={200}
              />
            </label>
          )}
          {!reset && !verify && (
            <label className="field">
              <span>Email address</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                maxLength={254}
              />
            </label>
          )}
          {register && (
            <label className="field">
              <span>Phone number</span>
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="Your phone number"
                required
                minLength={7}
                maxLength={25}
              />
            </label>
          )}
          {(register || login || reset) && (
            <label className="field">
              <span>{reset ? "New password" : "Password"}</span>
              <input
                name="password"
                type="password"
                autoComplete={login ? "current-password" : "new-password"}
                placeholder={login ? "Your password" : "At least 12 characters"}
                required
                minLength={login ? 1 : 12}
                maxLength={72}
              />
              {!login && (
                <small>
                  Use at least 12 characters. Make it unique to TRIVORA.
                </small>
              )}
            </label>
          )}
          {register && (
            <label
              style={{
                display: "flex",
                gap: 10,
                fontSize: 10,
                color: "#77718A",
                marginBottom: 20,
              }}
            >
              <input type="checkbox" required />
              <span>
                I agree to the <Link href="/terms">terms</Link>,{" "}
                <Link href="/privacy">privacy policy</Link>, and{" "}
                <Link href="/code-of-conduct">code of conduct</Link>.
              </span>
            </label>
          )}
          <Notice message={message} error={error} />
          <button disabled={busy} className="button primary" type="submit">
            {busy
              ? "Please wait…"
              : register
                ? "Create account"
                : login
                  ? "Sign in"
                  : reset
                    ? "Reset password"
                    : verify
                      ? "Verify email"
                      : "Send recovery link"}
            <ArrowUpRight size={16} />
          </button>
        </form>
        <div className="form-bottom">
          <Link href={register ? "/login" : "/register"}>
            {register
              ? "Already a builder? Sign in"
              : "New here? Create an account"}
          </Link>
          {login && <Link href="/forgot-password">Forgot password?</Link>}
          {(reset || verify) && <Link href="/login">Back to sign in</Link>}
        </div>
        <p className="form-note">
          TRIVORA 2026 · Presented by HackHere
          <br />
          Your information is used to manage your event participation.
        </p>
      </div>
    </main>
  );
}
