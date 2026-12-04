import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, money } from "../api.js";
import { Empty, ErrorBox, Loading } from "../components/State.jsx";

export default function MyBookings() {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [n, setN] = useState(0);

  useEffect(() => {
    setError("");
    api("/my").then(setList).catch((e) => setError(e.message));
  }, [n]);

  return (
    <section className="page narrow">
      <h2>My bookings</h2>
      <p className="sub">Everything you have bought, rented, booked or scheduled.</p>

      {error ? <ErrorBox message={error} onRetry={() => setN(n + 1)} /> : null}
      {!list && !error ? <Loading /> : null}
      {list && !list.length ? <Empty>No bookings yet. <Link to="/">Pick a car</Link> to get started.</Empty> : null}
      {list && list.length ? (
        <div className="panel tablewrap">
          <table>
            <caption className="sr-only">Your bookings</caption>
            <thead><tr><th scope="col">Type</th><th scope="col">Car</th><th scope="col">Details</th><th scope="col">Date</th><th scope="col" className="num">Amount</th></tr></thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={i}>
                  <td><span className="tag">{r.kind}</span></td>
                  <td>{r.car}</td>
                  <td>{r.detail}</td>
                  <td>{r.date}</td>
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
