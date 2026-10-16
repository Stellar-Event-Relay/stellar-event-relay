'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import type { EndpointCreated } from '@stellar-relay/shared';
import { useAuth } from '@/components/providers';
import {
  Button,
  CopyButton,
  ErrorNote,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import { RelayApiError, relayApi, type SubscriptionInput } from '@/lib/api';

interface FormState {
  name: string;
  url: string;
  description: string;
  addSubscription: boolean;
  sourceType: 'payment' | 'contract_event';
  network: 'testnet' | 'mainnet';
  account: string;
  assetCode: string;
  assetIssuer: string;
  contractId: string;
  eventName: string;
}

const initialState: FormState = {
  name: '',
  url: '',
  description: '',
  addSubscription: true,
  sourceType: 'payment',
  network: 'testnet',
  account: '',
  assetCode: '',
  assetIssuer: '',
  contractId: '',
  eventName: '',
};

function buildSubscription(state: FormState): SubscriptionInput {
  const base: SubscriptionInput = {
    sourceType: state.sourceType,
    network: state.network,
  };
  if (state.sourceType === 'payment') {
    if (state.account.trim()) base.account = state.account.trim();
    if (state.assetCode.trim()) {
      base.assetCode = state.assetCode.trim().toUpperCase();
      if (state.assetIssuer.trim()) base.assetIssuer = state.assetIssuer.trim();
    }
  } else {
    base.contractId = state.contractId.trim();
    if (state.eventName.trim()) base.eventName = state.eventName.trim();
  }
  return base;
}

export function CreateEndpointDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { apiKey } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(initialState);
  const [created, setCreated] = useState<EndpointCreated | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => {
      const subscription = form.addSubscription ? buildSubscription(form) : null;
      return relayApi.createEndpoint(apiKey!, {
        name: form.name.trim(),
        url: form.url.trim(),
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
        ...(subscription ? { subscriptions: [subscription] } : {}),
      });
    },
    onSuccess: async (result) => {
      setCreated(result);
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      await queryClient.invalidateQueries({ queryKey: ['stats'] });
      onCreated();
    },
    onError: (cause) => {
      setError(cause instanceof RelayApiError ? cause.message : 'Could not create the endpoint.');
    },
  });

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function finish() {
    setForm(initialState);
    setCreated(null);
    setError(null);
    onClose();
  }

  if (created) {
    return (
      <Modal
        open={open}
        onClose={finish}
        title="Endpoint created"
        description="Store the signing secret now. It is encrypted at rest and only shown once."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-signal-400/25 bg-signal-400/[0.05] p-3.5">
            <KeyRound className="mt-0.5 size-4 shrink-0 text-signal-300" />
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-medium text-signal-200">
                {created.name} · signing secret
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded border border-line bg-ink-950 px-2 py-1.5 font-mono text-[10.5px] text-mist-300">
                  {created.secret}
                </code>
                <CopyButton value={created.secret} />
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2 text-[11px] leading-5 text-mist-500">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-amber-400" />
            Use this secret with the SDK&apos;s verifyWebhook helper. Rotating it invalidates the
            old secret immediately.
          </div>
          <div className="flex justify-end">
            <Button variant="primary" onClick={finish}>
              I&apos;ve stored the secret
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New endpoint"
      description="Webhook receivers must be public HTTPS URLs. Private and loopback addresses are blocked unless the API enables local development overrides."
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          if (!form.name.trim() || !form.url.trim()) {
            setError('Name and URL are required.');
            return;
          }
          if (
            form.addSubscription &&
            form.sourceType === 'contract_event' &&
            !form.contractId.trim()
          ) {
            setError('Contract event subscriptions require a contract ID.');
            return;
          }
          create.mutate();
        }}
      >
        <div>
          <Label htmlFor="endpoint-name">Name</Label>
          <Input
            id="endpoint-name"
            value={form.name}
            onChange={(event) => set('name', event.target.value)}
            placeholder="Production payments"
            maxLength={80}
          />
        </div>

        <div>
          <Label htmlFor="endpoint-url" hint="HTTPS">
            Webhook URL
          </Label>
          <Input
            id="endpoint-url"
            value={form.url}
            onChange={(event) => set('url', event.target.value)}
            placeholder="https://api.example.com/hooks/stellar"
            inputMode="url"
          />
        </div>

        <div>
          <Label htmlFor="endpoint-description" hint="Optional">
            Description
          </Label>
          <Textarea
            id="endpoint-description"
            value={form.description}
            onChange={(event) => set('description', event.target.value)}
            placeholder="What consumes these events?"
            maxLength={240}
            className="min-h-16"
          />
        </div>

        <div className="rounded-lg border border-line bg-ink-950/40 p-3.5">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={form.addSubscription}
              onChange={(event) => set('addSubscription', event.target.checked)}
              className="mt-0.5 size-3.5 accent-signal-400"
            />
            <span>
              <span className="block text-[11.5px] font-medium text-mist-200">
                Add a subscription
              </span>
              <span className="mt-0.5 block text-[10.5px] leading-5 text-mist-500">
                Start receiving matching payments or contract events right away.
              </span>
            </span>
          </label>

          {form.addSubscription ? (
            <div className="mt-4 space-y-3 border-t border-line pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="endpoint-source">Source</Label>
                  <Select
                    id="endpoint-source"
                    value={form.sourceType}
                    onChange={(event) =>
                      set('sourceType', event.target.value as FormState['sourceType'])
                    }
                  >
                    <option value="payment">Horizon payment</option>
                    <option value="contract_event">Soroban contract event</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="endpoint-network">Network</Label>
                  <Select
                    id="endpoint-network"
                    value={form.network}
                    onChange={(event) => set('network', event.target.value as FormState['network'])}
                  >
                    <option value="testnet">Testnet</option>
                    <option value="mainnet">Mainnet</option>
                  </Select>
                </div>
              </div>

              {form.sourceType === 'payment' ? (
                <>
                  <div>
                    <Label htmlFor="endpoint-account" hint="Optional">
                      Account filter
                    </Label>
                    <Input
                      id="endpoint-account"
                      value={form.account}
                      onChange={(event) => set('account', event.target.value)}
                      placeholder="G..."
                      spellCheck={false}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="endpoint-asset" hint="Optional">
                        Asset code
                      </Label>
                      <Input
                        id="endpoint-asset"
                        value={form.assetCode}
                        onChange={(event) => set('assetCode', event.target.value)}
                        placeholder="USDC"
                      />
                    </div>
                    <div>
                      <Label htmlFor="endpoint-issuer" hint="Required with code">
                        Asset issuer
                      </Label>
                      <Input
                        id="endpoint-issuer"
                        value={form.assetIssuer}
                        onChange={(event) => set('assetIssuer', event.target.value)}
                        placeholder="G..."
                        spellCheck={false}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
                  <div>
                    <Label htmlFor="endpoint-contract">Contract ID</Label>
                    <Input
                      id="endpoint-contract"
                      value={form.contractId}
                      onChange={(event) => set('contractId', event.target.value)}
                      placeholder="C..."
                      spellCheck={false}
                    />
                  </div>
                  <div>
                    <Label htmlFor="endpoint-event" hint="Optional">
                      Event name
                    </Label>
                    <Input
                      id="endpoint-event"
                      value={form.eventName}
                      onChange={(event) => set('eventName', event.target.value)}
                      placeholder="transfer"
                      maxLength={32}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {error ? <ErrorNote message={error} /> : null}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={create.isPending}>
            Create endpoint
          </Button>
        </div>
      </form>
    </Modal>
  );
}
