import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';
import { DAY_NAMES } from '../lib/format.js';

export default function AppShell({ navItems = [] }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState(0);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let active = true;
    const loadCount = async () => {
      try {
        const data = await apiFetch('/api/dashboard/admin');
        if (active) setPendingApprovals(data.summary?.pendingApprovalsCount || 0);
      } catch {
        // Silent in sidebar badge fetch
      }
    };
    loadCount();
    const handler = () => loadCount();
    window.addEventListener('agenttrack:refresh-counts', handler);
    return () => {
      active = false;
      window.removeEventListener('agenttrack:refresh-counts', handler);
    };
  }, [user?.role]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderLinks = (onClick) =>
    navItems.map((item) => {
      const label =
        item.showBadge && pendingApprovals > 0
          ? `${item.label} (${pendingApprovals})`
          : item.label;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onClick}
          className={({ isActive }) =>
            `block rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'bg-white text-navy font-semibold shadow-xs'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`
          }
        >
          {label}
        </NavLink>
      );
    });

  const userSubtitle =
    user?.role === 'admin'
      ? 'Administrator'
      : user?.weeklyOffDay !== null && user?.weeklyOffDay !== undefined
        ? `Weekly off: ${DAY_NAMES[user.weeklyOffDay]}`
        : 'Agent';

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-navy text-white">
        <div className="px-6 pt-7 pb-6">
          <p className="text-xl font-bold tracking-tight">AgentTrack</p>
        </div>

        <nav className="flex-1 space-y-1 px-3.5">{renderLinks()}</nav>

        <div className="border-t border-white/10 px-6 py-5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {user?.name}
            </p>
            <p className="truncate text-xs text-slate-400">{userSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-30 flex items-center justify-between bg-navy px-4 py-3 text-white shadow-sm">
        <span className="text-lg font-bold tracking-tight">AgentTrack</span>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-navy/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 flex w-64 flex-col bg-navy text-white shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <span className="text-lg font-bold">AgentTrack</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1 hover:bg-white/10 cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {renderLinks(() => setMobileOpen(false))}
            </nav>
            <div className="border-t border-white/10 px-5 py-4 flex items-center justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user?.name}</p>
                <p className="truncate text-xs text-slate-400">{userSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 lg:pl-60 pt-16 lg:pt-0 min-w-0">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
