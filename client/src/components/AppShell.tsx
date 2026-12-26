import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Building2,
  Command,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  BriefcaseBusiness,
  ListTodo,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/leads', label: 'Leads', icon: Users },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/deals', label: 'Deals', icon: BriefcaseBusiness },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
];
const titles: Record<string, string> = {
  '/': 'Overview',
  '/leads': 'Leads',
  '/contacts': 'Contacts',
  '/companies': 'Companies',
  '/deals': 'Deals',
  '/tasks': 'Tasks',
};

export function AppShell() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  async function signOut() {
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await logout();
    } catch {
      setLogoutError(true);
    } finally {
      setLoggingOut(false);
    }
  }
  const location = useLocation();
  const title = titles[location.pathname] ?? 'Workspace';

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-ink/30 lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col border-r border-[#B3C8BB] bg-[#C8DAD0] shadow-[5px_0_18px_rgba(31,47,44,0.13)] px-5 py-6 text-ink transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : 'invisible -translate-x-full lg:visible'}`}
      >
        <div className="mb-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#2E5A54] text-white">
              <Command size={21} />
            </div>
            <div>
              <div className="font-display text-lg font-extrabold tracking-tight">
                nexus<span className="text-[#2E5A54]">.</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[.18em] text-muted">
                Customer intelligence
              </div>
            </div>
          </div>
          <button
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-muted">
          Workspace
        </div>
        <nav className="space-y-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition ${isActive ? 'bg-[#AECBC0] text-[#21443D] shadow-sm' : 'text-[#5E736E] hover:bg-[#F5F8F6] hover:text-ink focus-visible:bg-[#F5F8F6]'}`
              }
            >
              <Icon size={17} strokeWidth={1.8} />
              {label}
              {label === 'Leads' && (
                <span className="ml-auto rounded-md bg-[#DCE9E6] px-2 py-0.5 text-[10px] text-[#2E5A54]">
                  CRM
                </span>
              )}
            </NavLink>
          ))}
        </nav>

      </aside>

      <main className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-[#B9CFC3] bg-[#CCDDD3] px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 hover:bg-[#F5F8F6] lg:hidden"
            >
              <Menu size={19} />
            </button>
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[.14em] text-muted">
                Workspace / {title}
              </div>
              <h1 className="font-display text-lg font-extrabold">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            <div className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-[#AECBC0] text-xs font-bold text-sage-700">
                {user?.name
                  ?.split(' ')
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-bold">{user?.name}</div>
                <div className="text-[10px] capitalize text-muted">
                  {user?.role?.toLowerCase().replace('_', ' ')}
                </div>
              </div>
              <button
                aria-label="Sign out"
                disabled={loggingOut}
                onClick={() => void signOut()}
                className="ml-1 rounded-lg p-2 text-muted hover:bg-[#F5F8F6]"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </header>
        {logoutError && (
          <p role="alert" className="px-4 py-2 text-red-700">
            Sign-out failed. Check your connection and try again.
          </p>
        )}
        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 md:px-8 md:py-9">
          <Outlet />
        </div>
        <footer className="mt-auto border-t border-[#B9CFC3] bg-[#D6E4DB] px-4 py-4 text-xs text-[#405B54] md:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>&copy; {new Date().getFullYear()} <span className="font-semibold text-[#21443D]">Nexus CRM</span>. All rights reserved.</span>
            <span className="font-medium">Sales &amp; customer workspace</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
