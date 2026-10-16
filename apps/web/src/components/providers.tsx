'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { TenantSummary } from '@stellar-relay/shared';
import { RelayApiError, relayApi } from '@/lib/api';

const STORAGE_KEY = 'stellar-relay.api-key';

type AuthStatus = 'checking' | 'anonymous' | 'authenticated';

interface AuthContextValue {
  apiKey: string | null;
  tenant: TenantSummary | null;
  status: AuthStatus;
  signIn: (apiKey: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthProvider({ children }: { children: React.ReactNode }) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [tenant, setTenant] = useState<TenantSummary | null>(null);
  const [status, setStatus] = useState<AuthStatus>('checking');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    if (!stored) {
      queueMicrotask(() => {
        if (mounted.current) setStatus('anonymous');
      });
      return;
    }

    relayApi
      .me(stored)
      .then((result) => {
        if (!mounted.current) return;
        setApiKey(stored);
        setTenant(result);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!mounted.current) return;
        window.sessionStorage.removeItem(STORAGE_KEY);
        setStatus('anonymous');
      });

    return () => {
      mounted.current = false;
    };
  }, []);

  const signIn = useCallback(async (candidate: string) => {
    const key = candidate.trim();
    if (!key) {
      throw new RelayApiError(400, 'api_key_required', 'Enter a tenant API key to continue.');
    }
    const result = await relayApi.me(key);
    window.sessionStorage.setItem(STORAGE_KEY, key);
    setApiKey(key);
    setTenant(result);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(() => {
    window.sessionStorage.removeItem(STORAGE_KEY);
    setApiKey(null);
    setTenant(null);
    setStatus('anonymous');
  }, []);

  const value = useMemo(
    () => ({ apiKey, tenant, status, signIn, signOut }),
    [apiKey, tenant, status, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside DashboardProviders');
  }
  return context;
}

type ToastTone = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  push: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const push = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = ++idRef.current;
    setToasts((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4500);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[80] flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-lg border px-4 py-3 text-[12.5px] shadow-2xl backdrop-blur ${
              toast.tone === 'success'
                ? 'border-signal-400/30 bg-ink-900/95 text-signal-200'
                : toast.tone === 'error'
                  ? 'border-red-400/30 bg-ink-900/95 text-red-200'
                  : 'border-line-bright bg-ink-900/95 text-mist-200'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside DashboardProviders');
  }
  return context;
}

export function DashboardProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (failureCount, error) => {
              if (error instanceof RelayApiError && error.status >= 400 && error.status < 500) {
                return false;
              }
              return failureCount < 2;
            },
            staleTime: 10_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>{children}</ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
