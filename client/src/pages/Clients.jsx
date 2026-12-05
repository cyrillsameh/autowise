import { useEffect, useState } from "react";
import { api, money } from "../api.js";
import { useDebounced } from "../hooks.js";
import Field from "../components/Field.jsx";
import Pagination from "../components/Pagination.jsx";
import { Empty, ErrorBox, Loading } from "../components/State.jsx";

const KINDS = ["Rental", "Test drive", "Purchase", "Service"];

export default function Clients() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [n, setN] = useState(0);
  const dq = useDebounced(q);

  useEffect(() => {
    const ctl = new AbortController();
    const p = new URLSearchParams({ page, limit: 8 });
    if (dq.trim()) p.set("q", dq.trim());
    if (kind) p.set("kind", kind);

    setLoading(true);
    setError("");
    api("/clients?" + p, { signal: ctl.signal })
      .then((d) => { setData(d); setLoading(false); })
      .catch((e) => { if (e.name !== "AbortError") { setError(e.message); setLoading(false); } });

    return () => ctl.abort();
  }, [page, dq, kind, n]);

  return (
    <section className="page">
      <h2>Clients</h2>
      <p className="sub">Every purchase, rental, test drive and service is saved under the client's phone number.</p>

      <form className="filterbar" role="search" onSubmit={(e) => e.preventDefault()}>
        <Field label="Search name or phone" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <Field label="Has booked" as="select" value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }}>
          <option value="">Anything</option>
          {KINDS.map((k) => <option key={k}>{k}</option>)}
        </Field>
      </form>

      {error ? <ErrorBox message={error} onRetry={() => setN(n + 1)} /> : null}
      {loading && !data ? <Loading /> : null}
      {data && !error ? (
        <div aria-busy={loading}>
          {data.items.length ? data.items.map((c) => (
            <article className="client panel" key={c.phone}>
              <h3>{c.name} <span className="meta">{c.phone}</span></h3>
              {c.records.length ? (
                <ul>
                  {c.records.map((r, i) => (
                    <li key={i}>
                      <span><span className="tag">{r.kind}</span> {r.car}{r.status ? <span className="status wait"> {r.status}</span> : null}</span>
                      <span className="meta">{r.detail} · {r.date} · {money(r.amount)}{r.username ? " · " + r.username : ""}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="meta">No bookings yet.</p>}
            </article>
          )) : <Empty>No clients found.</Empty>}
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </div>
      ) : null}
    </section>
  );
}
