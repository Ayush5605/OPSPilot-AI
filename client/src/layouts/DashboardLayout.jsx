import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Siren, BellRing, Server, ListChecks, BarChart3, Users, Settings,
  Menu, X, ChevronsUpDown, Check, Plus, LogOut, Satellite, Wifi, WifiOff,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useWorkspace } from "../hooks/useWorkspace";
import { useSocket } from "../hooks/useSocket";
import Avatar from "../components/common/Avatar";
import { RoleBadge } from "../components/common/Badge";
import NotificationBell from "../components/common/NotificationBell";
import { PageLoader } from "../components/common/Feedback";
import CreateWorkspace from "../pages/CreateWorkspace";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/incidents", label: "Incidents", icon: Siren },
  { to: "/alerts", label: "Alerts", icon: BellRing },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/services", label: "Services", icon: Server },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/team", label: "Team", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];

function WorkspaceSwitcher() {
  const { workspaces, current, select } = useWorkspace();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-white px-3 py-2 text-left hover:bg-slate-50">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-xs font-semibold text-white">
          {current?.name?.[0]?.toUpperCase() ?? "?"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{current?.name}</span>
          <span className="block text-xs capitalize text-slate-500">{current?.role?.toLowerCase()}</span>
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 rounded-xl border border-line bg-white p-1.5 shadow-xl">
          {workspaces.map((w) => (
            <button key={w._id} onClick={() => { select(w._id); setOpen(false); navigate("/dashboard"); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-slate-50">
              <span className="min-w-0 flex-1 truncate">{w.name}</span>
              {w._id === current?._id && <Check className="h-4 w-4 text-indigo-600" />}
            </button>
          ))}
          <button onClick={() => { setOpen(false); navigate("/settings#new-workspace"); }} className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-line px-2.5 py-2 text-left text-sm text-indigo-700 hover:bg-slate-50">
            <Plus className="h-4 w-4" /> New workspace
          </button>
        </div>
      )}
    </div>
  );
}

function Sidebar({ onNavigate }) {
  return (
    <div className="flex h-full flex-col gap-5 bg-white p-4">
      <div className="flex items-center gap-2.5 px-1 pt-1 text-base font-semibold">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white"><Satellite className="h-4.5 w-4.5" /></span>
        OpsPilot AI
      </div>
      <WorkspaceSwitcher />
      <nav className="flex-1 space-y-0.5" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50 hover:text-ink"}`
            }
          >
            <Icon className="h-[18px] w-[18px]" /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { loading, workspaces, current, role } = useWorkspace();
  const { connected } = useSocket();
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuBox = useRef(null);
  const location = useLocation();

  useEffect(() => setDrawer(false), [location.pathname]);
  useEffect(() => {
    if (!menu) return undefined;
    const onDown = (e) => menuBox.current && !menuBox.current.contains(e.target) && setMenu(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menu]);

  if (loading) return <PageLoader label="Loading your workspaces" />;
  if (workspaces.length === 0 || !current) return <CreateWorkspace first />;

  return (
    <div className="flex min-h-full">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line lg:block">
        <Sidebar />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDrawer(false)} />
          <div className="relative h-full w-72 max-w-[85vw] shadow-xl">
            <Sidebar onNavigate={() => setDrawer(false)} />
            <button onClick={() => setDrawer(false)} aria-label="Close menu" className="absolute right-3 top-4 rounded-md p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"><Menu className="h-5 w-5" /></button>
          <div className="ml-auto flex items-center gap-1.5">
            <span
              title={connected ? "Live updates connected" : "Live updates offline. The page refreshes when the connection returns."}
              className={`mr-1 hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ${connected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}
            >
              {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {connected ? "Live" : "Offline"}
            </span>
            <NotificationBell />
            <div className="relative" ref={menuBox}>
              <button onClick={() => setMenu((m) => !m)} aria-label="Account menu" aria-expanded={menu} className="rounded-full p-0.5 hover:ring-2 hover:ring-slate-200">
                <Avatar name={user.name} />
              </button>
              {menu && (
                <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-line bg-white p-2 shadow-xl">
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-medium">{user.name}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                    <div className="mt-2"><RoleBadge value={role} /></div>
                  </div>
                  <button onClick={logout} className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-line px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
