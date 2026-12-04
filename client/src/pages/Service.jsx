import { useEffect, useState } from "react";
import { api, money } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useForm } from "../hooks.js";
import { rules } from "../validators.js";
import Field from "../components/Field.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Service() {
  const { user } = useAuth();
  const toast = useToast();
  const isCustomer = user.role === "customer";
  const [types, setTypes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const form = useForm(
    { name: isCustomer ? user.name : "", phone: isCustomer ? user.phone : "", car: "", type: "", date: "" },
    { name: rules.name, phone: rules.phone, car: rules.required("Your car"), type: rules.required("Service"), date: rules.futureDate }
  );

  const v = form.values;
  const chosen = types.find((t) => t.name === v.type);
  const { setValues } = form;

  useEffect(() => {
    api("/service-types")
      .then((list) => { setTypes(list); setValues((s) => ({ ...s, type: s.type || (list[0] ? list[0].name : "") })); })
      .catch((e) => setError(e.message));
  }, [setValues]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!form.validate()) return;
    setBusy(true);
    try {
      await api("/services", { method: "POST", body: { name: v.name.trim(), phone: v.phone.trim(), car: v.car.trim(), type: v.type, date: v.date } });
      toast("Service booked");
      form.setValues((s) => ({ ...s, car: "", date: "" }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page narrow">
      <h2>Car service</h2>
      <p className="sub">Tell us what your car needs and when you can bring it in.</p>

      <form onSubmit={submit} noValidate className="panel formgrid">
        <Field label="Your name" {...form.bind("name")} readOnly={isCustomer} autoComplete="name" />
        <Field label="Phone" type="tel" {...form.bind("phone")} readOnly={isCustomer} autoComplete="tel" />
        <Field label="Your car (make and model)" placeholder="e.g. Kia Rio 2018" {...form.bind("car")} />
        <Field label="Service" as="select" {...form.bind("type")}>
          {types.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
        </Field>
        <Field label="Drop-off date" type="date" className="full" {...form.bind("date")} />
        <p className="full summary" aria-live="polite">{chosen ? <>Price: <strong>{money(chosen.price)}</strong></> : null}</p>
        {error ? <p className="full error" role="alert">{error}</p> : null}
        <div className="full actions"><button className="btn" type="submit" disabled={busy || !types.length}>{busy ? "Saving..." : "Book service"}</button></div>
      </form>
    </section>
  );
}
