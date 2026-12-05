import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import Field from "../components/Field.jsx";
import { useAuth } from "../AuthContext.jsx";
import { useForm } from "../hooks.js";
import { rules } from "../validators.js";

export default function Login() {
  const { user, login, register } = useAuth();
  const [tab, setTab] = useState("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const loginForm = useForm({ username: "", password: "" }, { username: rules.required("Username"), password: rules.required("Password") });
  const regForm = useForm(
    { name: "", phone: "", username: "", password: "", confirm: "" },
    {
      name: rules.name, phone: rules.phone, username: rules.username, password: rules.password,
      confirm: (x, v) => (x !== v.password ? "Passwords do not match" : "")
    }
  );

  if (user) return <Navigate to={location.state?.from || "/"} replace />;

  async function run(form, action) {
    setError("");
    if (!form.validate()) return;
    setBusy(true);
    try {
      await action(form.values);
      navigate(location.state?.from || "/", { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="stage">
      <section className="intro">
        <p className="brand">Autowise Motors</p>
        <h1>Find the car. Drive it today.</h1>
        <p>Buy, rent by the day, book a test drive or schedule a service. Log in to get started.</p>
      </section>

      <section className="card" aria-labelledby="welcome">
        <h2 id="welcome">Welcome</h2>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "login"} className={"tab" + (tab === "login" ? " on" : "")} onClick={() => { setTab("login"); setError(""); }}>Log in</button>
          <button type="button" role="tab" aria-selected={tab === "register"} className={"tab" + (tab === "register" ? " on" : "")} onClick={() => { setTab("register"); setError(""); }}>Create account</button>
        </div>

        {tab === "login" ? (
          <form noValidate onSubmit={(e) => { e.preventDefault(); run(loginForm, (v) => login(v.username.trim(), v.password)); }}>
            <Field label="Username" autoComplete="username" {...loginForm.bind("username")} />
            <Field label="Password" type="password" autoComplete="current-password" {...loginForm.bind("password")} />
            <button className="btn block" type="submit" disabled={busy}>{busy ? "Please wait..." : "Log in"}</button>
          </form>
        ) : (
          <form noValidate onSubmit={(e) => { e.preventDefault(); run(regForm, (v) => register({ name: v.name.trim(), phone: v.phone.trim(), username: v.username.trim(), password: v.password })); }}>
            <Field label="Full name" autoComplete="name" {...regForm.bind("name")} />
            <Field label="Phone" type="tel" autoComplete="tel" {...regForm.bind("phone")} />
            <Field label="Username" autoComplete="username" {...regForm.bind("username")} />
            <Field label="Password (min. 8 characters)" type="password" autoComplete="new-password" {...regForm.bind("password")} />
            <Field label="Confirm password" type="password" autoComplete="new-password" {...regForm.bind("confirm")} />
            <button className="btn block" type="submit" disabled={busy}>{busy ? "Please wait..." : "Create account"}</button>
          </form>
        )}

        <p className="error" role="alert">{error}</p>
        <p className="note">Staff and admins log in here too. Your account type is detected automatically.</p>
      </section>
    </main>
  );
}
