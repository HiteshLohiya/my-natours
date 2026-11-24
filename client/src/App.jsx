import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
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

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (unavailable) return <div role="alert" className="p-8 text-center">
    Could not verify your session. <button onClick={restore} className="underline">Try again</button>
  </div>;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <div className="flex flex-col min-h-screen">
          <Navbar />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/tour/:id" element={<TourDetail />} />
            <Route path="/login" element={<Login />} />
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
          <Footer />
        </div>
      </AuthProvider>
    </Router>
  );
}

export default App;
