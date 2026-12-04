import { Wordmark } from "@/components/wordmark";
export default function Loading() {
  return (
    <main id="main" className="loading-screen">
      <span className="brand">
        <Wordmark />
      </span>
      <div className="loading-bar" />
      <p>Connecting the dots…</p>
    </main>
  );
}
