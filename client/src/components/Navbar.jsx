import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);

  if (!user) return null;

  const staffish = user.role === "admin" || user.role === "staff";

  return (
    <header className="topbar">
      <NavLink to="/" className="logo" onClick={close}>Autowise Motors</NavLink>
      <button type="button" className="burger" aria-expanded={open} aria-controls="mainnav" aria-label="Menu" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">☰</span>
      </button>
      <nav id="mainnav" className={open ? "open" : ""} aria-label="Main">
        <NavLink to="/" end onClick={close}>Cars</NavLink>
        <NavLink to="/service" onClick={close}>Service</NavLink>
        {user.role === "customer" ? <NavLink to="/my" onClick={close}>My bookings</NavLink> : null}
        {staffish ? <NavLink to="/dashboard" onClick={close}>Dashboard</NavLink> : null}
        {staffish ? <NavLink to="/clients" onClick={close}>Clients</NavLink> : null}
        {user.role === "admin" ? <NavLink to="/approvals" onClick={close}>Approvals</NavLink> : null}
        {user.role === "admin" ? <NavLink to="/admin" onClick={close}>Admin</NavLink> : null}
        <span className="who">{user.name} ({user.role})</span>
        <button type="button" className="btn ghost small" onClick={async () => { close(); await logout(); navigate("/login"); }}>Log out</button>
      </nav>
    </header>
  );
}
