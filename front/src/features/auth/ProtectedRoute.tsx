import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Spinner } from "react-bootstrap";
import { getCurrentUser } from "./auth.api";
import { currentUserQueryKey } from "./auth.keys";
import { isUnauthorized } from "../../lib/api";

/** Impide el acceso a rutas protegidas cuando no existe una sesión activa. */
export function ProtectedRoute() {
  const location = useLocation();
  const userQuery = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: async () => {
      try {
        return await getCurrentUser();
      } catch (error) {
        if (isUnauthorized(error)) return null;
        throw error;
      }
    },
  });

  if (userQuery.isPending) {
    return (
      <div className="loading-screen" role="status" aria-label="Cargando sesión">
        <Spinner animation="border" />
      </div>
    );
  }
  if (userQuery.isError) {
    return <main className="container py-5">No se pudo validar la sesión. Intenta de nuevo.</main>;
  }
  if (!userQuery.data) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}
