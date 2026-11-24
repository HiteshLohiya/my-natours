import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Compass, LogOut, BookmarkCheck } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [logoutError, setLogoutError] = useState(false);
  const handleLogout = async () => {
    setLogoutError(false);
    try { await logout(); navigate('/'); }
    catch { setLogoutError(true); }
  };

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200">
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
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="text-sm font-medium text-slate-600 hover:text-emerald-600 transition-colors"
          >
            Explore Tours
          </Link>

          {user ? (
            <div className="flex items-center gap-3">
              <Link
                to="/my-bookings"
                className="flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-emerald-600 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <BookmarkCheck className="w-4 h-4 text-emerald-600" />
                <span>My Bookings</span>
              </Link>
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <img
                  src={
                    user.photo && !user.photo.startsWith('default')
                      ? `/img/users/${user.photo}`
                      : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'
                  }
                  alt={user.name}
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-emerald-500/20"
                />
                <span className="text-sm font-semibold text-slate-800 hidden sm:inline">
                  {user.name?.split(' ')[0]}
                </span>
                <button
                  onClick={handleLogout}
                  title="Log out"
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
        </div>
      </div>
      {logoutError && user && <p role="alert" className="text-center text-red-700">Logout could not be confirmed. Please try again.</p>}
    </header>
  );
};

export default Navbar;
