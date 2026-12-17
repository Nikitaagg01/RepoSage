import { NavLink, Outlet, Navigate, useNavigate } from 'react-router-dom';
import { LayoutDashboard, PlusCircle, Settings, LogOut, SunMoon, Sparkles } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { Spinner } from './ui.jsx';

export default function Layout() {
  const { user, loading, logout } = useAuth();
  const nav = useNavigate();
  if (loading) return <Spinner label="Loading…" />;
  if (!user) return <Navigate to="/login" replace />;
  const toggle = () => { const l = document.documentElement.classList.toggle('light'); localStorage.setItem('theme', l ? 'light' : 'dark'); };
  const link = ({ isActive }) => `flex items-center gap-2 rounded-md px-3 py-2 text-sm ${isActive ? 'bg-accent/15 text-fg' : 'text-muted hover:bg-line/40 hover:text-fg'}`;
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-row items-center gap-1 border-b border-line bg-panel p-2 md:w-56 md:flex-col md:items-stretch md:border-b-0 md:border-r md:p-3">
        <div className="flex items-center gap-2 px-2 py-1 font-semibold md:mb-4"><Sparkles className="h-5 w-5 text-accent" />RepoSage</div>
        <nav className="flex flex-1 gap-1 md:flex-col">
          <NavLink to="/dashboard" className={link}><LayoutDashboard className="h-4 w-4" /><span className="hidden sm:inline">Dashboard</span></NavLink>
          <NavLink to="/connect" className={link}><PlusCircle className="h-4 w-4" /><span className="hidden sm:inline">Connect repo</span></NavLink>
          <NavLink to="/settings" className={link}><Settings className="h-4 w-4" /><span className="hidden sm:inline">Settings</span></NavLink>
        </nav>
        <div className="flex items-center gap-1 md:flex-col md:items-stretch">
          <div className="hidden truncate px-3 text-xs text-muted md:block">{user.email}</div>
          <button className="btn-ghost" onClick={toggle}><SunMoon className="h-4 w-4" /></button>
          <button className="btn-ghost" onClick={() => { logout(); nav('/'); }}><LogOut className="h-4 w-4" /><span className="hidden md:inline">Logout</span></button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-6"><Outlet /></main>
    </div>
  );
}
