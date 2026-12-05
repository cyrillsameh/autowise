import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "react-router-dom";
import { api, money } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { ErrorBox, Loading } from "../components/State.jsx";

const COLORS = ["#f2b134", "#2a9d8f", "#4f8cff", "#e76f51", "#9b6bff", "#6c7a89"];
const num = (n) => Number(n).toLocaleString("en-US");

export default function Dashboard() {
  const { user } = useAuth();
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const [n, setN] = useState(0);

  useEffect(() => {
    setError("");
    api("/stats").then(setS).catch((e) => setError(e.message));
  }, [n]);

  if (error) return <section className="page"><ErrorBox message={error} onRetry={() => setN(n + 1)} /></section>;
  if (!s) return <section className="page"><Loading label="Loading dashboard..." /></section>;

  const t = s.totals;

  return (
    <section className="page">
      <h2>Dashboard</h2>
      <p className="sub">Live numbers from every booking.</p>

      <div className="stats">
        <div className="stat"><span>Revenue</span><strong>{money(t.revenue)}</strong></div>
        <div className="stat"><span>Bookings</span><strong>{num(t.bookings)}</strong></div>
        <div className="stat"><span>Clients</span><strong>{num(t.clients)}</strong></div>
        <div className="stat"><span>Cars</span><strong>{num(t.cars)}</strong></div>
        <div className="stat"><span>Accounts</span><strong>{num(t.users)}</strong></div>
        <div className="stat"><span>Purchases waiting</span><strong>{num(t.pendingPurchases || 0)}</strong>{user.role === "admin" ? <Link to="/approvals">Review them</Link> : null}</div>
      </div>

      <div className="charts">
        <figure className="chart wide">
          <figcaption>Revenue per month (EGP)</figcaption>
          {s.monthly.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={s.monthly} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis tickFormatter={num} width={70} />
                <Tooltip formatter={(v) => money(v)} />
                <Bar dataKey="revenue" name="Revenue" fill="#f2b134" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="muted">No data yet.</p>}
        </figure>

        <figure className="chart">
          <figcaption>Bookings by type</figcaption>
          {s.byKind.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={s.byKind} dataKey="count" nameKey="kind" outerRadius={95} label={(e) => e.kind}>
                  {s.byKind.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="muted">No data yet.</p>}
        </figure>

        <figure className="chart">
          <figcaption>Most booked cars</figcaption>
          {s.topCars.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={s.topCars} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="car" width={120} />
                <Tooltip />
                <Bar dataKey="count" name="Bookings" fill="#2a9d8f" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="muted">No data yet.</p>}
        </figure>

        <figure className="chart">
          <figcaption>Cars by body type</figcaption>
          {s.carsByCategory.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={s.carsByCategory} dataKey="count" nameKey="category" innerRadius={50} outerRadius={95}>
                  {s.carsByCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="muted">No data yet.</p>}
        </figure>
      </div>

      <details className="panel datatable">
        <summary>Show the numbers as a table</summary>
        <table>
          <caption className="sr-only">Revenue per month</caption>
          <thead><tr><th scope="col">Month</th><th scope="col" className="num">Bookings</th><th scope="col" className="num">Revenue</th></tr></thead>
          <tbody>{s.monthly.map((m) => <tr key={m.month}><td>{m.month}</td><td className="num">{m.count}</td><td className="num">{money(m.revenue)}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}
