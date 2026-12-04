"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="empty-page">
      <span className="eyebrow">SYSTEM / CONNECTION INTERRUPTED</span>
      <h1>A momentary pause.</h1>
      <p>We couldn’t load this page. Please try again in a moment.</p>
      <button className="button primary" onClick={reset}>
        Try again ↗
      </button>
      <a href="/" className="button">
        Return home
      </a>
    </main>
  );
}
