import { useCallback, useEffect, useState } from "react";
import { api, money } from "../api.js";
import Field from "../components/Field.jsx";
import IdPhoto from "../components/IdPhoto.jsx";
import Modal from "../components/Modal.jsx";
import Pagination from "../components/Pagination.jsx";
import { Empty, ErrorBox, Loading } from "../components/State.jsx";
import { useToast } from "../components/Toast.jsx";

const TABS = [["pending", "Waiting"], ["approved", "Approved"], ["rejected", "Rejected"]];

export default function Approvals() {
  const toast = useToast();
  const [tab, setTab] = useState("pending");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [n, setN] = useState(0);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    setError("");
    api("/purchases?status=" + tab + "&page=" + page + "&limit=6", { signal: ctl.signal })
      .then((d) => { setData(d); setLoading(false); })
      .catch((e) => { if (e.name !== "AbortError") { setError(e.message); setLoading(false); } });
    return () => ctl.abort();
  }, [tab, page, n]);

  const decide = useCallback(async (id, decision, note) => {
    setBusy(true);
    try {
      await api("/purchases/" + id + "/decision", { method: "POST", body: { decision, note } });
      toast(decision === "approve" ? "Purchase approved" : "Purchase rejected");
      setRejecting(null);
      setReason("");
      setN((x) => x + 1);
    } catch (e) {
      toast(e.message, "error");
      setN((x) => x + 1);
    } finally {
      setBusy(false);
    }
  }, [toast]);

  return (
    <section className="page">
      <h2>Purchase approvals</h2>
      <p className="sub">Check the buyer's ID card and paperwork date, then approve or reject. The customer sees your answer in My bookings.</p>

      <div className="tabs" role="tablist" aria-label="Purchase status">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={"tab" + (tab === key ? " on" : "")} onClick={() => { setTab(key); setPage(1); }}>{label}</button>
        ))}
      </div>

      {error ? <ErrorBox message={error} onRetry={() => setN((x) => x + 1)} /> : null}
      {loading && !data ? <Loading /> : null}
      {data && !error ? (
        <div aria-busy={loading}>
          {data.items.length ? data.items.map((p) => (
            <article className="panel approval" key={p.id}>
              <div className="approval-info">
                <h3>{p.car} <span className="tag">{p.status}</span></h3>
                <dl>
                  <dt>Buyer</dt><dd>{p.clientName} · {p.clientPhone}{p.username ? " (" + p.username + ")" : ""}</dd>
                  <dt>Price</dt><dd>{money(p.amount)} · {p.paymentMethod}</dd>
                  <dt>Paperwork date</dt><dd>{p.paperworkDate || "not given"}</dd>
                  <dt>Requested</dt><dd>{new Date(p.createdAt).toLocaleString()}</dd>
                  {p.note ? <><dt>Your note</dt><dd>{p.note}</dd></> : null}
                </dl>
                {tab === "pending" ? (
                  <div className="row">
                    <button type="button" className="btn" disabled={busy} onClick={() => decide(p.id, "approve")}>Approve</button>
                    <button type="button" className="btn ghost" disabled={busy} onClick={() => { setRejecting(p); setReason(""); }}>Reject</button>
                  </div>
                ) : null}
              </div>
              <div className="approval-photo">
                {p.hasIdPhoto ? <IdPhoto purchaseId={p.id} /> : <p className="meta">No ID photo</p>}
              </div>
            </article>
          )) : <Empty>Nothing here.</Empty>}
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </div>
      ) : null}

      {rejecting ? (
        <Modal title={"Reject: " + rejecting.car} onClose={() => setRejecting(null)}>
          <form onSubmit={(e) => { e.preventDefault(); decide(rejecting.id, "reject", reason); }}>
            <Field label="Reason (the customer will see it)" as="textarea" rows="3" maxLength="200" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="actions">
              <button type="button" className="btn ghost" onClick={() => setRejecting(null)}>Cancel</button>
              <button type="submit" className="btn" disabled={busy}>Reject purchase</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </section>
  );
}
