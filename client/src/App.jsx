import { Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Admin from "./pages/Admin.jsx";
import Approvals from "./pages/Approvals.jsx";
import Cars from "./pages/Cars.jsx";
import Clients from "./pages/Clients.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Login from "./pages/Login.jsx";
import MyBookings from "./pages/MyBookings.jsx";
import Service from "./pages/Service.jsx";

const STAFF = ["admin", "staff"];

export default function App() {
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <Navbar />
      <div id="content">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<ProtectedRoute><Cars /></ProtectedRoute>} />
          <Route path="/service" element={<ProtectedRoute><Service /></ProtectedRoute>} />
          <Route path="/my" element={<ProtectedRoute roles={["customer"]}><MyBookings /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute roles={STAFF}><Dashboard /></ProtectedRoute>} />
          <Route path="/clients" element={<ProtectedRoute roles={STAFF}><Clients /></ProtectedRoute>} />
          <Route path="/approvals" element={<ProtectedRoute roles={["admin"]}><Approvals /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute roles={["admin"]}><Admin /></ProtectedRoute>} />
          <Route path="*" element={<ProtectedRoute><Cars /></ProtectedRoute>} />
        </Routes>
      </div>
    </>
  );
}
