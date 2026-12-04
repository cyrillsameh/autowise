import { useCallback, useEffect, useState } from "react";
import { api, uploadPhoto } from "../api.js";
import { useForm } from "../hooks.js";
import { rules } from "../validators.js";
import Field from "../components/Field.jsx";
import { ErrorBox, Loading } from "../components/State.jsx";
import { useToast } from "../components/Toast.jsx";

const MAX = 5 * 1024 * 1024;

function AddCar() {
  const toast = useToast();
  const [types, setTypes] = useState([]);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useForm({ name: "", type: "", price: "", rent: "" }, {
    name: rules.required("Name"), type: rules.required("Type"), price: rules.positive("Price"), rent: rules.positive("Rent")
  });

  useEffect(() => { api("/categories").then(setTypes).catch(() => {}); }, []);

  function pick(e) {
    const f = e.target.files[0];
    setFileError("");
    if (!f) return setFile(null);
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setFileError("Choose a JPG, PNG or WebP image"); return setFile(null); }
    if (f.size > MAX) { setFileError("The image is larger than 5 MB"); return setFile(null); }
    setFile(f);
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!form.validate() || fileError) return;
    setBusy(true);
    try {
      const v = form.values;
      let image = "";
      if (file) image = (await uploadPhoto(file)).path;
      await api("/cars", { method: "POST", body: { name: v.name.trim(), type: v.type.trim(), price: Number(v.price), rent: Number(v.rent), image } });
      toast("Car added");
      form.setValues({ name: "", type: "", price: "", rent: "" });
      setFile(null);
      e.target.reset();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel formgrid" onSubmit={submit} noValidate aria-labelledby="addcar">
      <h3 id="addcar" className="full">Add a car</h3>
      <Field label="Name" maxLength="80" {...form.bind("name")} />
      <Field label="Type" list="typeList" maxLength="30" placeholder="Sedan, SUV, Electric..." {...form.bind("type")} />
      <datalist id="typeList">{types.map((t) => <option key={t} value={t} />)}</datalist>
      <Field label="Price (EGP)" type="number" min="1" {...form.bind("price")} />
      <Field label="Rent per day (EGP)" type="number" min="1" {...form.bind("rent")} />
      <Field label="Car photo (JPG, PNG or WebP, up to 5 MB, optional)" type="file" accept="image/jpeg,image/png,image/webp" className="full" error={fileError} onChange={pick} />
      {error ? <p className="full error" role="alert">{error}</p> : null}
      <div className="full actions"><button className="btn" type="submit" disabled={busy}>{busy ? "Saving..." : "Add car"}</button></div>
    </form>
  );
}

function Accounts() {
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useForm({ username: "", password: "" }, { username: rules.username, password: rules.password });

  const load = useCallback(() => api("/users").then(setUsers).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function create(e) {
    e.preventDefault();
    setError("");
    if (!form.validate()) return;
    setBusy(true);
    try {
      await api("/users", { method: "POST", body: { username: form.values.username.trim(), password: form.values.password } });
      toast("Staff account created");
      form.setValues({ username: "", password: "" });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(u) {
    if (!window.confirm("Remove account " + u.username + "?")) return;
    try {
      await api("/users/" + encodeURIComponent(u.username), { method: "DELETE" });
      toast("Account removed");
      load();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  return (
    <div className="panel">
      <h3>Accounts</h3>
      <p className="meta">Create a staff account here. Staff can view the client records but cannot change cars or accounts.</p>
      <form className="inline" onSubmit={create} noValidate>
        <Field label="Username" {...form.bind("username")} />
        <Field label="Password (min. 8 characters)" type="password" autoComplete="new-password" {...form.bind("password")} />
        <button className="btn" type="submit" disabled={busy}>Create staff account</button>
      </form>
      {error ? <p className="error" role="alert">{error}</p> : null}
      {!users && !error ? <Loading /> : null}
      {users ? (
        <ul className="list">
          {users.map((u) => (
            <li key={u.username}>
              <span>{u.username} <span className="meta">({u.role}{u.name ? ", " + u.name : ""})</span></span>
              {u.role !== "admin" ? <button type="button" className="linkbtn" onClick={() => remove(u)} aria-label={"Remove " + u.username}>Remove</button> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function Admin() {
  return (
    <section className="page narrow">
      <h2>Admin</h2>
      <p className="sub">Add cars with photos and manage staff accounts. To delete a car use the Delete button on its card in Cars.</p>
      <AddCar />
      <Accounts />
    </section>
  );
}
