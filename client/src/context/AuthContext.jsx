import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem('esds_user');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [selectedLocationId, setSelectedLocationId] = useState('all');
  const [locations, setLocations] = useState([]);

  const loadLocations = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/locations');
      setLocations(data.locations || []);
    } catch {
      setLocations([]);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('esds_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then(({ data }) => {
        setUser(data.user);
        localStorage.setItem('esds_user', JSON.stringify(data.user));
        return loadLocations();
      })
      .catch(() => {
        localStorage.removeItem('esds_token');
        localStorage.removeItem('esds_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [loadLocations]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('esds_token', data.token);
    localStorage.setItem('esds_user', JSON.stringify(data.user));
    setUser(data.user);
    await loadLocations();
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('esds_token');
    localStorage.removeItem('esds_user');
    setUser(null);
    setLocations([]);
    setSelectedLocationId('all');
  };

  const can = useCallback(
    (permission) => {
      if (!user) return false;
      if (user.role === 'admin') return true;
      return Array.isArray(user.permissions) && user.permissions.includes(permission);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        can,
        locations,
        refreshLocations: loadLocations,
        selectedLocationId,
        setSelectedLocationId,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
