import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Compass, LogOut, BookmarkCheck, Menu } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [openAt, setOpenAt] = useState(null);
  const open = openAt === pathname;
  const toggle = useRef(null);
  function closeOnEscape(event) {
    if (event.key === 'Escape' && open) {
      setOpenAt(null);
      toggle.current?.focus();
    }
  }

  const [logoutError, setLogoutError] = useState(false);
  const handleLogout = async () => {
    setLogoutError(false);
    try { await logout(); setOpenAt(null); navigate('/'); }
    catch { setLogoutError(true); }
  };

  return (
    <header onKeyDown={closeOnEscape} className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand / Logo */}
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
            <Compass className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-emerald-700 to-teal-600 bg-clip-text text-transparent">
              NATOURS
            </span>
            <span className="text-xs font-semibold text-emerald-600 tracking-widest block uppercase">
              MERN Edition
            </span>
          </div>
        </Link>

        {/* Navigation Actions */}
        <button type="button" ref={toggle} aria-label="Navigation menu" aria-controls="primary-nav" aria-expanded={open}
          className="btn-secondary md:hidden" onClick={() => setOpenAt(open ? null : pathname)}><Menu aria-hidden="true" /></button>
        <nav id="primary-nav" aria-label="Main navigation" onClick={event => { if (event.target.closest('a')) setOpenAt(null); }}
          className={`${open ? 'flex' : 'hidden'} absolute top-full left-0 right-0 flex-col items-start gap-4 bg-white p-4 shadow-md md:static md:flex md:flex-row md:items-center md:bg-transparent md:p-0 md:shadow-none`}>
          <Link
            to="/"
            className="text-sm font-medium text-slate-600 hover:text-emerald-600 transition-colors"
          >
            Explore Tours
          </Link>

          {user ? (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/my-bookings"
                className="flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-emerald-600 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <BookmarkCheck className="w-4 h-4 text-emerald-600" />
                <span>My Bookings</span>
              </Link>
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <Link to="/me" aria-label="My account" className="flex items-center gap-2"><img
                  src={
                    `/img/users/${user.photo || 'default.jpg'}`
                  }
                  alt=""
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-emerald-500/20"
                />
                <span className="text-sm font-semibold text-slate-800 max-w-32 truncate">
                  {user.name?.split(' ')[0]}
                </span></Link>
                <button
                  onClick={handleLogout}
                  aria-label="Log out" title="Log out"
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="text-sm font-medium text-slate-700 hover:text-emerald-600 px-4 py-2 rounded-lg hover:bg-slate-100 transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 px-4 py-2 rounded-lg shadow-sm shadow-emerald-600/30 transition-all hover:shadow-md"
              >
                Sign up
              </Link>
            </div>
          )}
        </nav>
      </div>
      {logoutError && user && <p role="alert" className="text-center text-red-700">Logout could not be confirmed. Please try again.</p>}
    </header>
  );
};

export default Navbar;
