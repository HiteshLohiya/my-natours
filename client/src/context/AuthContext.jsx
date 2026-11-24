import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { session } from '../services/session';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  useEffect(() => {
    localStorage.removeItem('natours_token');
    session.restore();
  }, []);
  return <AuthContext.Provider value={{ ...state, login: session.login, signup: session.signup,
    updateProfile: session.updateProfile, changePassword: session.changePassword, resetPassword: session.resetPassword,
    logout: session.logout, restore: session.restore }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
