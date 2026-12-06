import { createContext, useContext, useEffect, useState } from 'react';
import api, { setToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore the session on page load using the refresh cookie
  useEffect(() => {
    api
      .post('/auth/refresh')
      .then((r) => {
        setToken(r.data.accessToken);
        setUser(r.data.user);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const authenticate = async (path, body) => {
    const r = await api.post(path, body);
    setToken(r.data.accessToken);
    setUser(r.data.user);
  };

  const value = {
    user,
    loading,
    login: (email, password) => authenticate('/auth/login', { email, password }),
    register: (name, email, password) => authenticate('/auth/register', { name, email, password }),
    logout: async () => {
      await api.post('/auth/logout').catch(() => {});
      setToken(null);
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
