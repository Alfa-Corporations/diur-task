import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Offcanvas } from "react-bootstrap";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  Moon,
  Search,
  Sun,
  Monitor,
  LogOut,
  ChevronDown,
  X,
} from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { signOut, type User } from "../features/auth/auth.api";
import { navigation, searchableRoutes } from "./navigation";
import { getDashboardSummary } from "../features/dashboard/dashboard.api";
import { synchronizeAccount } from "../lib/sync-service";
import { countConflicts, countPendingOperations } from "../lib/offline-store";
import { connectRealtime } from "../lib/realtime";

type ThemeMode = "light" | "dark" | "auto";

/** Renderiza la estructura principal y la navegación de la aplicación. */
export function AppShell({ children, user }: { children: ReactNode; user: User }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem("diur-theme");
    return saved === "dark" || saved === "light" || saved === "auto" ? saved : "auto";
  });
  const [connectionStatus, setConnectionStatus] = useState<"online" | "offline">(
    navigator.onLine ? "online" : "offline",
  );
  const [syncStatus, setSyncStatus] = useState<"synced" | "pending" | "syncing" | "conflict">(
    "synced",
  );
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const dashboardQuery = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: getDashboardSummary,
  });
  const logoutMutation = useMutation({
    mutationFn: signOut,
    onSettled: () => {
      queryClient.clear();
      navigate("/login", { replace: true });
    },
  });

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    /** Implementa la operación local denominada applyTheme. */
    const applyTheme = () =>
      (document.documentElement.dataset.theme =
        theme === "auto" ? (media.matches ? "dark" : "light") : theme);
    applyTheme();
    localStorage.setItem("diur-theme", theme);
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [theme]);

  useEffect(() => {
    return connectRealtime((event) => {
      if (event.userId && event.userId !== user.id) return;
      queryClient.invalidateQueries();
    });
  }, [queryClient, user.id]);

  useEffect(() => {
    let active = true;
    /** Implementa la operación local denominada refreshStatus. */
    const refreshStatus = async () => {
      const pending = await countPendingOperations(user.id);
      const conflicts = await countConflicts(user.id);
      if (!active) return;
      setSyncStatus(conflicts > 0 ? "conflict" : pending > 0 ? "pending" : "synced");
    };
    /** Implementa la operación local denominada handleConnection. */
    const handleConnection = () => {
      const online = navigator.onLine;
      setConnectionStatus(online ? "online" : "offline");
      if (online) {
        setSyncStatus("syncing");
        synchronizeAccount(user.id)
          .then((result) =>
            setSyncStatus(result.conflicts ? "conflict" : result.pending ? "pending" : "synced"),
          )
          .catch(() => setSyncStatus("pending"))
          .finally(refreshStatus);
      }
    };
    window.addEventListener("online", handleConnection);
    window.addEventListener("offline", handleConnection);
    refreshStatus();
    if (navigator.onLine) void handleConnection();
    return () => {
      active = false;
      window.removeEventListener("online", handleConnection);
      window.removeEventListener("offline", handleConnection);
    };
  }, [user.id]);

  /** Implementa la operación local denominada filteredRoutes. */
  const filteredRoutes = searchableRoutes.filter(
    (item) =>
      (user.isPlatformAdmin || item.to !== "/administracion") &&
      item.label.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const visibleNavigation = navigation
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => user.isPlatformAdmin || item.to !== "/administracion"),
    }))
    .filter((section) => section.items.length > 0);
  /** Implementa la operación local denominada closeDrawer. */
  const closeDrawer = () => setDrawerOpen(false);

  /** Implementa la operación local denominada SidebarContent. */
  const SidebarContent = () => (
    <div className="app-sidebar-content">
      <div className="sidebar-brand">
        <Link to="/" className="brand-lockup" aria-label="Ir al inicio">
          <span className="olive-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          {!collapsed && (
            <span>
              <strong>DIUR</strong>
              <small>TASK</small>
            </span>
          )}
        </Link>
        <button
          className="sidebar-collapse d-none d-lg-grid"
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Expandir navegación" : "Contraer navegación"}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Navegación principal">
        {visibleNavigation.map((section, sectionIndex) => (
          <div className="nav-section" key={section.label ?? `main-${sectionIndex}`}>
            {section.label && !collapsed && <p>{section.label}</p>}
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) => `nav-item-link${isActive ? " active" : ""}`}
                  onClick={closeDrawer}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  {!collapsed && <span>{item.label}</span>}
                  {!collapsed && item.badge && <small className="nav-badge">{item.badge}</small>}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      <aside className="app-sidebar d-none d-lg-block">
        <SidebarContent />
      </aside>

      <Offcanvas
        show={drawerOpen}
        onHide={closeDrawer}
        className="mobile-drawer"
        placement="start"
        aria-label="Menú de navegación"
      >
        <SidebarContent />
      </Offcanvas>

      <div className="app-main">
        <header className="app-header">
          <button
            className="icon-button d-lg-none"
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={21} />
          </button>

          <div className="global-search">
            <Search size={17} aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar en DIUR TASK"
              aria-label="Buscar"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Limpiar búsqueda">
                <X size={15} />
              </button>
            )}
            {search && (
              <div className="search-results">
                {filteredRoutes.length ? (
                  filteredRoutes.slice(0, 6).map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setSearch("")}
                      className="search-result"
                    >
                      <item.icon size={16} />
                      <span>{item.label}</span>
                    </Link>
                  ))
                ) : (
                  <p>No se encontraron resultados</p>
                )}
              </div>
            )}
          </div>

          <div className="header-actions">
            <div
              className={`sync-indicator ${connectionStatus} ${syncStatus}`}
              role="status"
              aria-label={
                connectionStatus === "offline"
                  ? "Sin conexión"
                  : syncStatus === "syncing"
                    ? "Sincronizando"
                    : syncStatus === "conflict"
                      ? "Conflictos pendientes"
                      : syncStatus === "pending"
                        ? "Cambios pendientes"
                        : "Sincronización completada"
              }
            >
              <span />
              <small>
                {connectionStatus === "offline"
                  ? "Sin conexión"
                  : syncStatus === "syncing"
                    ? "Sincronizando"
                    : syncStatus === "conflict"
                      ? "Conflictos"
                      : syncStatus === "pending"
                        ? "Pendientes"
                        : "Sincronizado"}
              </small>
            </div>
            <div className="theme-control" aria-label="Tema de la aplicación">
              <button
                type="button"
                className={theme === "light" ? "active" : ""}
                onClick={() => setTheme("light")}
                aria-label="Tema claro"
                title="Claro"
              >
                <Sun size={16} />
              </button>
              <button
                type="button"
                className={theme === "dark" ? "active" : ""}
                onClick={() => setTheme("dark")}
                aria-label="Tema oscuro"
                title="Oscuro"
              >
                <Moon size={16} />
              </button>
              <button
                type="button"
                className={theme === "auto" ? "active" : ""}
                onClick={() => setTheme("auto")}
                aria-label="Tema automático"
                title="Automático"
              >
                <Monitor size={15} />
              </button>
            </div>

            <div className="header-popover-anchor">
              <button
                className="icon-button notification-button"
                type="button"
                onClick={() => {
                  setNotificationsOpen((value) => !value);
                  setProfileOpen(false);
                }}
                aria-label="Centro de notificaciones"
                aria-expanded={notificationsOpen}
              >
                <Bell size={20} />
              </button>
              {notificationsOpen && (
                <div className="header-popover notification-popover">
                  <div className="popover-heading">
                    <strong>Notificaciones</strong>
                    <span>{dashboardQuery.data?.notifications.length ?? 0} nuevas</span>
                  </div>
                  {dashboardQuery.data?.notifications.length ? (
                    <div className="notification-list">
                      {dashboardQuery.data.notifications.map((notification) => (
                        <div className="notification-row" key={notification.id}>
                          <strong>{notification.title}</strong>
                          <span>{notification.body}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="popover-empty">Estás al día.</p>
                  )}
                </div>
              )}
            </div>

            <div className="header-popover-anchor">
              <button
                className="profile-trigger"
                type="button"
                onClick={() => {
                  setProfileOpen((value) => !value);
                  setNotificationsOpen(false);
                }}
                aria-expanded={profileOpen}
              >
                <span className="avatar">
                  {(user.displayName || user.email).slice(0, 1).toUpperCase()}
                </span>
                <span className="profile-trigger-copy d-none d-md-block">
                  <strong>{user.displayName || "Mi cuenta"}</strong>
                  <small>{user.email}</small>
                </span>
                <ChevronDown size={14} className="d-none d-md-block" />
              </button>
              {profileOpen && (
                <div className="header-popover profile-popover">
                  <Link to="/profile" onClick={() => setProfileOpen(false)}>
                    Perfil
                  </Link>
                  <Link to="/configuracion" onClick={() => setProfileOpen(false)}>
                    Configuración
                  </Link>
                  <button
                    type="button"
                    onClick={() => logoutMutation.mutate()}
                    disabled={logoutMutation.isPending}
                  >
                    <LogOut size={16} />
                    Cerrar sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="app-content">{children}</main>
        <footer className="app-legal-footer">
          <span>DIUR TASK es una herramienta independiente y no oficial.</span>
          <nav aria-label="Información legal">
            <Link to="/politica-de-privacidad">Privacidad</Link>
            <Link to="/terminos-y-condiciones">Términos</Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
