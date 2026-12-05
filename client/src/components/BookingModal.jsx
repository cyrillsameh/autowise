import { useEffect, useState } from "react";
import { api, money, uploadIdPhoto } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useForm } from "../hooks.js";
import { MAX_PHOTO, okImageType, shrinkImage } from "../image.js";
import { rules, today } from "../validators.js";
import Field from "./Field.jsx";
import Modal from "./Modal.jsx";
import { useToast } from "./Toast.jsx";

const TITLES = { buy: "Buy", rent: "Rent", drive: "Test drive" };
const PAYMENTS = ["Cash", "Bank financing (5 years)", "Bank financing (7 years)"];
const TIMES = ["09:00", "11:00", "13:00", "15:00", "17:00"];

const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const takenAt = (av, date, time) => !!av && !!date && av.testDrives.some((d) => d.date === date && Math.abs(mins(d.time) - mins(time)) < 30);
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

function days(start, end) {
  return start && end ? Math.round((new Date(end) - new Date(start)) / 864e5) : 0;
}

export default function BookingModal({ mode, car, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const isCustomer = user.role === "customer";
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");
  const [av, setAv] = useState(null);   // what is already booked for this car
  const [idFile, setIdFile] = useState(null);
  const [idError, setIdError] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => {
    api("/cars/" + car.id + "/availability").then(setAv).catch(() => setAv({ sold: false, reserved: false, rentals: [], testDrives: [] }));
  }, [car.id]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const form = useForm(
    { name: isCustomer ? user.name : "", phone: isCustomer ? user.phone : "", payment: PAYMENTS[0], paperworkDate: "", start: "", end: "", date: "", time: TIMES[0] },
    {
      name: rules.name,
      phone: rules.phone,
      paperworkDate: mode === "buy" ? (x) => (rules.futureDate(x) || (x > inDays(90) ? "Choose a date within the next 90 days" : "")) : () => "",
      start: mode === "rent" ? (x) => {
        const e = rules.futureDate(x);
        const hit = av && av.rentals.find((r) => r.start <= x && x < r.end);
        return e || (hit ? "Already rented from " + hit.start + " to " + hit.end : "");
      } : () => "",
      end: mode === "rent" ? (x, v) => {
        if (!x) return "Pick a date";
        if (days(v.start, x) < 1) return "Return date must be after pick-up";
        if (days(v.start, x) > 90) return "Maximum rental is 90 days";
        const hit = av && av.rentals.find((r) => v.start < r.end && r.start < x);
        return hit ? "The car is rented from " + hit.start + " to " + hit.end : "";
      } : () => "",
      date: mode === "drive" ? (x) => {
        const e = rules.futureDate(x);
        const hit = av && !e && av.rentals.find((r) => r.start <= x && x < r.end);
        return e || (hit ? "The car is rented from " + hit.start + " to " + hit.end : "");
      } : () => "",
      time: mode === "drive" ? (x, v) => (takenAt(av, v.date, x) ? "This time is already booked. Choose another." : "") : () => ""
    }
  );

  const v = form.values;
  const n = days(v.start, v.end);
  const quote = n >= 1 && n <= 90 ? Math.round(n * car.rent * (n >= 7 ? 0.9 : 1)) : null;
  const unavailable = av && (av.sold || av.reserved);

  function pickId(e) {
    const f = e.target.files[0];
    setIdError("");
    setIdFile(null);
    setPreview("");
    if (!f) return;
    if (!okImageType(f)) return setIdError("Choose a JPG, PNG or WebP photo");
    setIdFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function submit(e) {
    e.preventDefault();
    setServerError("");
    const formOk = form.validate();
    if (mode === "buy" && !idFile) setIdError("Add a photo of your ID card");
    if (!formOk || (mode === "buy" && !idFile)) return;
    setBusy(true);

    try {
      const base = { carId: car.id, name: v.name.trim(), phone: v.phone.trim() };

      if (mode === "buy") {
        const blob = await shrinkImage(idFile);
        if (blob.size > MAX_PHOTO) throw new Error("The photo is larger than 5 MB");
        const { id } = await uploadIdPhoto(blob);
        await api("/purchases", { method: "POST", body: { ...base, payment: v.payment, paperworkDate: v.paperworkDate, idDocumentId: id } });
        toast("Purchase request sent for " + car.name + ". The admin will review it.");
      }
      if (mode === "rent") {
        await api("/rentals", { method: "POST", body: { ...base, start: v.start, end: v.end } });
        toast("Rental booked: " + car.name);
      }
      if (mode === "drive") {
        await api("/test-drives", { method: "POST", body: { ...base, date: v.date, time: v.time } });
        toast("Test drive booked: " + car.name);
      }

      onClose(true);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={TITLES[mode] + ": " + car.name} onClose={() => onClose(false)}>
      {av && av.sold ? <p className="notice" role="alert">This car has already been sold and can no longer be booked.</p> : null}
      {av && av.reserved ? <p className="notice" role="alert">This car is reserved: another purchase is waiting for the admin's approval.</p> : null}

      <form onSubmit={submit} noValidate className="formgrid">
        <Field label="Your name" {...form.bind("name")} readOnly={isCustomer} autoComplete="name" />
        <Field label="Phone" type="tel" {...form.bind("phone")} readOnly={isCustomer} autoComplete="tel" />

        {mode === "buy" ? (
          <>
            <Field label="Payment" as="select" {...form.bind("payment")}>
              {PAYMENTS.map((p) => <option key={p}>{p}</option>)}
            </Field>
            <Field label="Date to finish the paperwork" type="date" min={today()} max={inDays(90)} hint="The day you come to sign and collect the car." {...form.bind("paperworkDate")} />
            <Field label="Photo of your ID card" type="file" accept="image/jpeg,image/png,image/webp" className="full" error={idError} onChange={pickId}
              hint="JPG, PNG or WebP. Only the admin can see it." />
            {preview ? <img className="idpreview full" src={preview} alt="Preview of the ID card you chose" /> : null}
            <p className="full summary">Price: <strong>{money(car.price)}</strong>. Your purchase becomes final only after the admin approves it; you will see the answer in My bookings.</p>
          </>
        ) : null}

        {mode === "rent" ? (
          <>
            <Field label="Pick-up date" type="date" min={today()} {...form.bind("start")} />
            <Field label="Return date" type="date" min={v.start || today()} {...form.bind("end")} />
            {av && av.rentals.length ? (
              <p className="full notice small" aria-live="polite">
                Already booked: {av.rentals.map((r) => r.start + " to " + r.end).join(" · ")}
              </p>
            ) : null}
            <p className="full summary" aria-live="polite">
              {quote ? <>{n} day{n > 1 ? "s" : ""} · <strong>{money(quote)}</strong>{n >= 7 ? " (10% discount applied)" : ""}</> : "Rentals of 7 days or more get 10% off."}
            </p>
          </>
        ) : null}

        {mode === "drive" ? (
          <>
            <Field label="Date" type="date" min={today()} {...form.bind("date")} />
            <Field label="Time" as="select" {...form.bind("time")}>
              {TIMES.map((t) => {
                const taken = takenAt(av, v.date, t);
                return <option key={t} value={t} disabled={taken}>{taken ? t + " (booked)" : t}</option>;
              })}
            </Field>
          </>
        ) : null}

        {serverError ? <p className="full error" role="alert">{serverError}</p> : null}

        <div className="full actions">
          <button type="button" className="btn ghost" onClick={() => onClose(false)}>Cancel</button>
          <button type="submit" className="btn" disabled={busy || !av || unavailable}>{busy ? "Sending..." : mode === "buy" ? "Send purchase request" : "Confirm"}</button>
        </div>
      </form>
    </Modal>
  );
}
