import { Navigate, Outlet } from "react-router-dom";

export default function ProtectedRoute() {
  const token = sessionStorage.getItem("token");

  // If there is no login token, send the visitor to the login page.
  return token ? <Outlet /> : <Navigate to="/login" replace />;
}