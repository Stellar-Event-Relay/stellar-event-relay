'use client';

import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/components/providers';
import { Button, ErrorNote, Input, Label } from '@/components/ui';
import { API_BASE_URL, RelayApiError } from '@/lib/api';
import { Logo } from '@/components/logo';

export function LoginPanel() {
  const { signIn } = useAuth();
  const [key, setKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signIn(key);
    } catch (cause) {
      setError(
        cause instanceof RelayApiError
          ? cause.message
          : 'Could not verify the API key. Check the API is running and try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="relative hidden overflow-hidden border-r border-line bg-ink-900/30 lg:block">
        <div className="grid-haze absolute inset-0 opacity-70" />
        <div className="absolute -left-24 top-1/3 size-[420px] rounded-full bg-signal-500/[0.06] blur-[100px]" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Logo />
          <div className="max-w-sm">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-signal-400">
              Operator console
            </p>
            <h1 className="mt-3 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] text-mist-50">
              Every delivery, attempt, and dead letter in one place.
            </h1>
            <p className="mt-4 text-[13px] leading-6 text-mist-400">
              Sign in with a tenant API key to manage endpoints, inspect signed payloads, and replay
              failed deliveries. Keys stay in this browser session.
            </p>
            <ul className="mt-7 space-y-3">
              {[
                'Tenant-scoped endpoints and subscriptions',
                'Attempt-level delivery history',
                'One-click replay and secret rotation',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[12px] text-mist-400">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-signal-400" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <p className="font-mono text-[10px] text-mist-600">MIT licensed · self-hosted</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-14 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <span className="grid size-10 place-items-center rounded-xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
            <KeyRound className="size-5" />
          </span>
          <h2 className="mt-5 text-2xl font-semibold tracking-[-0.02em] text-mist-50">
            Open the console
          </h2>
          <p className="mt-2 text-[12.5px] leading-6 text-mist-500">
            Paste a tenant API key. The seed script prints a demo key, or provision a tenant with
            the admin API.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="api-key" hint="Stored in sessionStorage">
                Tenant API key
              </Label>
              <Input
                id="api-key"
                name="apiKey"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="ser_..."
                value={key}
                onChange={(event) => setKey(event.target.value)}
                autoFocus
              />
            </div>

            {error ? <ErrorNote message={error} /> : null}

            <Button type="submit" variant="primary" loading={loading} className="w-full">
              Continue
              <ArrowRight className="size-3.5" />
            </Button>
          </form>

          <div className="mt-6 space-y-2 border-t border-line pt-5">
            <p className="text-[10.5px] leading-5 text-mist-600">
              API endpoint
              <span className="ml-2 rounded border border-line bg-ink-950 px-1.5 py-0.5 font-mono text-[10px] text-mist-400">
                {API_BASE_URL}
              </span>
            </p>
            <p className="text-[10.5px] leading-5 text-mist-600">
              Set <span className="font-mono text-mist-500">NEXT_PUBLIC_API_URL</span> to point the
              console at another relay.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
