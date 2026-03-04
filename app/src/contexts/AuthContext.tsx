import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { setOnUnauthorized } from '../services/api';

interface AuthContextType {
  token: string | null;
  phoneNumber: string | null;
  isLoading: boolean;
  signIn: (token: string, phone?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  token: null,
  phoneNumber: null,
  isLoading: true,
  signIn: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      SecureStore.getItemAsync('token'),
      SecureStore.getItemAsync('phone'),
    ]).then(([storedToken, storedPhone]) => {
      if (storedToken) setToken(storedToken);
      if (storedPhone) setPhoneNumber(storedPhone);
      setIsLoading(false);
    });

    setOnUnauthorized(() => {
      setToken(null);
    });
  }, []);

  const signIn = async (newToken: string, phone?: string) => {
    await SecureStore.setItemAsync('token', newToken);
    if (phone) {
      await SecureStore.setItemAsync('phone', phone);
      setPhoneNumber(phone);
    }
    setToken(newToken);
  };

  const signOut = async () => {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('phone');
    setToken(null);
    setPhoneNumber(null);
  };

  return (
    <AuthContext.Provider value={{ token, phoneNumber, isLoading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
