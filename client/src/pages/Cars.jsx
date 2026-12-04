import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useDebounced } from "../hooks.js";
import BookingModal from "../components/BookingModal.jsx";
import CarCard from "../components/CarCard.jsx";
import Field from "../components/Field.jsx";
import Pagination from "../components/Pagination.jsx";
import { Empty, ErrorBox, Loading } from "../components/State.jsx";
import { useToast } from "../components/Toast.jsx";

const LIMIT = 9;

export default function Cars() {
  const { user } = useAuth();
  const toast = useToast();
  const [types, setTypes] = useState([]);
  const [f, setF] = useState({ q: "", type: "", minPrice: "", maxPrice: "", sort: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [reload, setReload] = useState(0);

  const q = useDebounced(f.q);
  const minPrice = useDebounced(f.minPrice, 500);
  const maxPrice = useDebounced(f.maxPrice, 500);

  useEffect(() => { api("/categories").then(setTypes).catch(() => {}); }, [reload]);

  useEffect(() => {
    const ctl = new AbortController();
    const p = new URLSearchParams({ page, limit: LIMIT });
    if (q.trim()) p.set("q", q.trim());
    if (f.type) p.set("type", f.type);
    if (minPrice) p.set("minPrice", minPrice);
    if (maxPrice) p.set("maxPrice", maxPrice);
    if (f.sort) p.set("sort", f.sort);

    setLoading(true);
    setError("");
    api("/cars?" + p, { signal: ctl.signal })
      .then((d) => { setData(d); setLoading(false); })
      .catch((e) => { if (e.name !== "AbortError") { setError(e.message); setLoading(false); } });

    return () => ctl.abort();
  }, [page, q, f.type, minPrice, maxPrice, f.sort, reload]);

  const set = (k) => (e) => { setF((s) => ({ ...s, [k]: e.target.value })); setPage(1); };

  const remove = useCallback(async (car) => {
    if (!window.confirm("Delete " + car.name + "?")) return;
    try {
      await api("/cars/" + car.id, { method: "DELETE" });
      toast("Car deleted");
      setReload((n) => n + 1);
    } catch (e) {
      toast(e.message, "error");
    }
  }, [toast]);

  return (
    <>
      <div className="hero">
        <div>
          <h1>Find the car. Drive it today.</h1>
          <p>Buy, rent by the day, book a test drive or schedule a service, all in one place.</p>
        </div>
        <img src="/images/hero.jpg" alt="The Autowise Motors team" />
      </div>

      <section className="page">
        <h2>Cars for sale and rent</h2>
        <p className="sub">Search and filter, then buy, rent or test drive any car.</p>

        <form className="filterbar" role="search" onSubmit={(e) => e.preventDefault()}>
          <Field label="Search" type="search" placeholder="e.g. BMW" value={f.q} onChange={set("q")} />
          <Field label="Body type" as="select" value={f.type} onChange={set("type")}>
            <option value="">All types</option>
            {types.map((t) => <option key={t}>{t}</option>)}
          </Field>
          <Field label="Min price (EGP)" type="number" min="0" value={f.minPrice} onChange={set("minPrice")} />
          <Field label="Max price (EGP)" type="number" min="0" value={f.maxPrice} onChange={set("maxPrice")} />
          <Field label="Sort by" as="select" value={f.sort} onChange={set("sort")}>
            <option value="">Default</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="name">Name</option>
            <option value="newest">Newest</option>
          </Field>
        </form>

        {error ? <ErrorBox message={error} onRetry={() => setReload((n) => n + 1)} /> : null}
        {loading && !data ? <Loading label="Loading cars..." /> : null}
        {data && !error ? (
          <div aria-busy={loading}>
            {data.items.length ? (
              <div className="grid">
                {data.items.map((c) => <CarCard key={c.id} car={c} isAdmin={user.role === "admin"} onAction={(mode, car) => setModal({ mode, car })} onDelete={remove} />)}
              </div>
            ) : <Empty>No cars match your filters.</Empty>}
            <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
          </div>
        ) : null}
      </section>

      {modal ? <BookingModal mode={modal.mode} car={modal.car} onClose={() => setModal(null)} /> : null}
    </>
  );
}
