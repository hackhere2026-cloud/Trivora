"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Wordmark } from "./wordmark";
import { Search, Check, Download } from "lucide-react";
import { api, Busy, Empty, Notice, Label } from "./ui";
import { ProjectDetails } from "./workspace";
import { PublicData } from "./public";
type Row = Record<string, any>;
export function Showcase({ data, id }: { data: PublicData; id?: string }) {
  const [result, setResult] = useState<Row | null>(null);
  const [query, setQuery] = useState("");
  const [challenge, setChallenge] = useState("");
  const [status, setStatus] = useState("");
  const [tech, setTech] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!data.connected) {
      setResult({ rows: [], total: 0 });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        q: query,
        challenge,
        status,
        tech,
        page: String(page),
      });
      fetch("/api/showcase" + (id ? "/" + id : "?" + params), {
        signal: controller.signal,
      })
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw Error(d.error);
          return d;
        })
        .then((d) => {
          setResult(d);
          setError("");
        })
        .catch((e) => {
          if (e.name !== "AbortError") setError(e.message);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, challenge, status, tech, page, id, data.connected]);
  if (id)
    return (
      <section className="section">
        <Notice message={error} error />
        {result && result.name ? (
          <>
            <Label>
              {result.team?.name} / {result.team?.challenge?.name}
            </Label>
            <h2>{result.name}</h2>
            <p>{result.description}</p>
            <ProjectDetails project={result} />
          </>
        ) : error ? null : (
          <Busy />
        )}
      </section>
    );
  return (
    <section className="section standalone">
      <div className="filter-row">
        <label className="search-field">
          <Search size={17} />
          <input
            placeholder="Search projects…"
            aria-label="Search projects"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <div className="form-grid">
          <label className="field" style={{ margin: 0 }}>
            <span>Challenge</span>
            <select
              value={challenge}
              onChange={(e) => {
                setChallenge(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All challenges</option>
              {data.challenges.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span>Recognition</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All projects</option>
              <option value="FINALIST">Finalists</option>
              <option value="WINNER">Winners</option>
            </select>
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span>Technology / AI / Cloud</span>
            <input
              placeholder="e.g. Python"
              value={tech}
              onChange={(e) => {
                setTech(e.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
      </div>
      <Notice message={error} error />
      {!result && !error ? (
        <Busy />
      ) : result?.rows?.length ? (
        <>
          <div className="challenge-grid">
            {result.rows.map((p: Row) => (
              <Link
                href={"/showcase/" + p.id}
                className="challenge-card"
                key={p.id}
              >
                <span className="mini-label">
                  {p.team.challenge?.name || "OPEN INNOVATION"}
                </span>
                <h3 style={{ marginTop: 25 }}>{p.name}</h3>
                <h4>{p.team.name}</h4>
                <p>{p.description}</p>
                <div className="card-bottom">
                  <span>{p.data.tech_stack}</span>
                  <span>View project ↗</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="pagination">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span>Page {page}</span>
            <button
              disabled={page * 12 >= result.total}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      ) : (
        !error && (
          <Empty
            title={
              query || challenge || status || tech
                ? "No matching projects."
                : "The next big thing could be yours."
            }
          >
            {query || challenge || status || tech
              ? "Try a different search or filter."
              : "Projects will appear here when the organizers publish the showcase. Build something worth discovering."}
          </Empty>
        )
      )}
    </section>
  );
}
export function VerifyCertificate({ id }: { id: string }) {
  const [cert, setCert] = useState<Row | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("verify/" + id)
      .then(setCert)
      .catch((e) => setError(e.message));
  }, [id]);
  return (
    <section className="section standalone">
      <Notice message={error} error />
      {cert ? (
        <>
          <div className="certificate">
            <div className="brand">
              <Wordmark />
            </div>
            <Label>CERTIFICATE OF {cert.type.toUpperCase()}</Label>
            <p>This recognizes</p>
            <h3>{cert.user.name}</h3>
            <p>for their contribution as a {cert.type.toLowerCase()} at</p>
            <h2>TRIVORA 2026</h2>
            <p>
              BUILD INTELLIGENT. SCALE LIMITLESS.
              <br />
              Presented by HackHere
            </p>
            <span className="pill">
              {cert.revoked ? "REVOKED" : "✓ VERIFIED"}
            </span>
            <p style={{ fontSize: 10, marginTop: 25 }}>
              Issued {new Date(cert.createdAt).toLocaleDateString()}
              <br />
              {cert.id}
            </p>
          </div>
          <div className="action-row" style={{ justifyContent: "center" }}>
            {!cert.revoked && (
              <button
                className="button secondary"
                onClick={() => window.print()}
              >
                Print / save PDF <Download size={16} />
              </button>
            )}
          </div>
        </>
      ) : (
        !error && <Busy />
      )}
    </section>
  );
}
export function Leaderboard() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("leaderboard")
      .then(setRows)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <section className="section standalone">
      {error ? (
        <Empty title="Great things take their time.">{error}</Empty>
      ) : !rows ? (
        <Busy />
      ) : rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {[
                  "Rank",
                  "Team",
                  "Project",
                  "Challenge",
                  "Score",
                  "Status",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.rank}</td>
                  <td>{r.team.name}</td>
                  <td>
                    <Link href={"/showcase/" + r.id}>{r.name} ↗</Link>
                  </td>
                  <td>{r.team.challenge?.name}</td>
                  <td>{r.score?.toFixed(1)}</td>
                  <td>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Results are on their way.">
          No scored projects have been published yet.
        </Empty>
      )}
    </section>
  );
}
