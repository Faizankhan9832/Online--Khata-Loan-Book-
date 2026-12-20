import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Spinner } from './ui';

/** Wraps all logged-in pages: redirects to /login when there is no session. */
export function ProtectedLayout() {
  const { user, loading, logout } = useAuth();

  if (loading) return <Spinner label="Opening your khata..." />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div>
            <p className="topbar-shop">{user.shop_name}</p>
            <p className="topbar-sub">Digital Khata</p>
          </div>
          <button type="button" className="btn btn-small btn-ghost-light" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main className="page">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Main">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'tab tab-active' : 'tab')}>
          Home
        </NavLink>
        <NavLink to="/customers" className={({ isActive }) => (isActive ? 'tab tab-active' : 'tab')}>
          Customers
        </NavLink>
      </nav>
    </div>
  );
}
