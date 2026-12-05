import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, money } from "../api.js";
import { Empty, ErrorBox, Loading } from "../components/State.jsx";

const statusClass = (s) => (s === "Approved" ? "ok" : s === "Rejected" || s === "Cancelled" ? "bad" : "wait");

export default function MyBookings() {
  const [list, setList] = useState(null);
  const [notes, setNotes] = useState([]);
  const [error, setError] = useState("");
  const [n, setN] = useState(0);

  useEffect(() => {
    setError("");
    api("/my").then(setList).catch((e) => setError(e.message));
    api("/notifications").then(setNotes).catch(() => {});
  }, [n]);

  const dismiss = useCallback(async (id) => {
    try {
      await api("/notifications/" + id + "/read", { method: "POST", body: {} });
      setNotes((l) => l.map((x) => (x.id === id ? { ...x, read: true } : x)));
    } catch (e) { /* ignore */ }
  }, []);

  const unread = notes.filter((x) => !x.read);

  return (
    <section className="page narrow">
      <h2>My bookings</h2>
      <p className="sub">Everything you have bought, rented, booked or scheduled.</p>

      {unread.length ? (
        <div className="panel" aria-live="polite">
          <h3>News</h3>
          <ul className="list">
            {unread.slice(0, 5).map((x) => (
              <li key={x.id}>
                <span><strong>{x.title}</strong><br /><span className="meta">{x.message}</span></span>
                <button type="button" className="linkbtn neutral" onClick={() => dismiss(x.id)}>Dismiss</button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {error ? <ErrorBox message={error} onRetry={() => setN(n + 1)} /> : null}
      {!list && !error ? <Loading /> : null}
      {list && !list.length ? <Empty>No bookings yet. <Link to="/">Pick a car</Link> to get started.</Empty> : null}
      {list && list.length ? (
        <div className="panel tablewrap">
          <table>
            <caption className="sr-only">Your bookings</caption>
            <thead><tr><th scope="col">Type</th><th scope="col">Car</th><th scope="col">Details</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col" className="num">Amount</th></tr></thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={i}>
                  <td><span className="tag">{r.kind}</span></td>
                  <td>{r.car}</td>
                  <td>{r.detail}</td>
                  <td>{r.date}</td>
                  <td>
                    {r.status ? <span className={"status " + statusClass(r.status)}>{r.status}</span> : <span className="meta">Booked</span>}
                    {r.note ? <div className="meta">{r.note}</div> : null}
                  </td>
                  <td className="num">{money(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
