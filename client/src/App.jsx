import { useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import Account from './pages/Account';
import PasswordRecovery from './pages/PasswordRecovery';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import TourDetail from './pages/TourDetail';
import Login from './pages/Login';
import Signup from './pages/Signup';
import MyBookings from './pages/MyBookings';

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { user, loading, unavailable, restore } = useAuth();

  const location = useLocation();
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <span role="status" className="sr-only">Checking session…</span><div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (unavailable) return <div role="alert" className="p-8 text-center">
    Could not verify your session. <button onClick={restore} className="underline">Try again</button>
  </div>;

  if (!user) {
    return <Navigate to={'/login?redirect=' + encodeURIComponent(location.pathname)} replace />;
  }

  return children;
};

function PageContent() {
  const { pathname } = useLocation();
  const main = useRef(null);
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current !== pathname) {
      main.current.focus();
      previous.current = pathname;
    }
  }, [pathname]);
  return <main id="content" ref={main} tabIndex={-1} className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/tour/:id" element={<TourDetail key={pathname} />} />
            <Route path="/login" element={<Login />} />
            <Route path="/me" element={<ProtectedRoute><Account /></ProtectedRoute>} />
            <Route path="/forgot-password" element={<PasswordRecovery key={pathname} />} />
            <Route path="/reset-password/:token" element={<PasswordRecovery key={pathname} />} />
            <Route path="/signup" element={<Signup />} />
            <Route
              path="/my-bookings"
              element={
                <ProtectedRoute>
                  <MyBookings />
                </ProtectedRoute>
              }
            />
            <Route
              path="*"
              element={
                <div className="flex-1 flex flex-col items-center justify-center py-24 text-center px-4">
                  <h1 className="text-6xl font-extrabold text-slate-800">404</h1>
                  <p className="text-slate-500 mt-2 text-lg">Page not found</p>
                  <a
                    href="/"
                    className="mt-6 px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-medium"
                  >
                    Back to Home
                  </a>
                </div>
              }
            />
          </Routes>
  </main>;
}

export default function App() {
  return <Router><AuthProvider><div className="flex min-h-screen flex-col">
    <a href="#content" className="sr-only focus:not-sr-only focus:p-2">Skip to content</a>
    <Navbar /><PageContent /><Footer />
  </div></AuthProvider></Router>;
}
