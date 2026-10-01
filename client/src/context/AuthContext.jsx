import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check login status on page refresh
  useEffect(() => {
    const fetchCurrentUser = async () => {
      const storedToken = localStorage.getItem('natours_token');
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await api.get('/users/me');
        if (res.data?.data?.data) {
          setUser(res.data.data.data);
        } else if (res.data?.data?.user) {
          setUser(res.data.data.user);
        }
      } catch (err) {
        console.error('Session expired or invalid token:', err);
        localStorage.removeItem('natours_token');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    fetchCurrentUser();
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/users/login', { email, password });
    const { token, data } = res.data;
    localStorage.setItem('natours_token', token);
    setUser(data.user);
    return data.user;
  };

  const signup = async (userData) => {
    const res = await api.post('/users/signup', userData);
    const { token, data } = res.data;
    localStorage.setItem('natours_token', token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.get('/users/logout');
    } catch (e) {
      // Ignore network errors on logout
    }
    localStorage.removeItem('natours_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
