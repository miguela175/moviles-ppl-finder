import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import api, { TOKEN_KEY } from '../api/client';
import { User } from '../types';

type AuthCtx = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (form: FormData) => Promise<void>;
  refreshMe: () => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User | null) => void;
};

const Ctx = createContext<AuthCtx>({} as AuthCtx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const t = await SecureStore.getItemAsync(TOKEN_KEY);
        if (t) {
          setToken(t);
          const res = await api.get('/auth/me');
          setUser(res.data.user);
        }
      } catch {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    const t = res.data.token as string;
    await SecureStore.setItemAsync(TOKEN_KEY, t);
    setToken(t);
    setUser(res.data.user);
  };

  const register = async (form: FormData) => {
    const res = await api.post('/auth/register', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const t = res.data.token as string;
    await SecureStore.setItemAsync(TOKEN_KEY, t);
    setToken(t);
    setUser(res.data.user);
  };

  const refreshMe = async () => {
    const res = await api.get('/auth/me');
    setUser(res.data.user);
  };

  const logout = async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  return <Ctx.Provider value={{ user, token, loading, login, register, refreshMe, logout, setUser }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
