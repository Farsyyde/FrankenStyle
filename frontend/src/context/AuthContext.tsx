import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { SiweMessage } from "siwe";
import { useAccount, useDisconnect, useSignMessage } from "wagmi";
import { api, ApiError } from "../lib/api";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  isLoadingUser: boolean;
  isSigningIn: boolean;
  signInError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { address, chainId, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { disconnect } = useDisconnect();

  const [user, setUser] = useState<User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    try {
      const { user } = await api.get<{ user: User }>("/auth/me");
      setUser(user);
    } catch {
      setUser(null);
    } finally {
      setIsLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!isConnected) {
      setUser(null);
    } else if (user && address && user.wallet_address.toLowerCase() !== address.toLowerCase()) {
      setUser(null);
    }
  }, [isConnected, address, user]);

  const signIn = useCallback(async () => {
    if (!address || !chainId) return;
    setIsSigningIn(true);
    setSignInError(null);
    try {
      const { nonce } = await api.get<{ nonce: string }>("/auth/nonce");

      const siweMessage = new SiweMessage({
        domain: window.location.host,
        address,
        statement: "Sign in to FudIt.fun - no gas, just vibes.",
        uri: window.location.origin,
        version: "1",
        chainId,
        nonce,
      });
      const message = siweMessage.prepareMessage();

      const signature = await signMessageAsync({ message });

      const { user } = await api.post<{ user: User }>("/auth/verify", { message, signature });
      setUser(user);
    } catch (err) {
      if (err instanceof ApiError) {
        setSignInError(err.message);
      } else if (err instanceof Error && !err.message.toLowerCase().includes("reject")) {
        setSignInError(err.message);
      }
    } finally {
      setIsSigningIn(false);
    }
  }, [address, chainId, signMessageAsync]);

  const signOut = useCallback(async () => {
    await api.post("/auth/logout").catch(() => {});
    setUser(null);
    disconnect();
  }, [disconnect]);

  const value = useMemo(
    () => ({ user, isLoadingUser, isSigningIn, signInError, signIn, signOut, refreshUser }),
    [user, isLoadingUser, isSigningIn, signInError, signIn, signOut, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
