'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ExternalLink,
  KeyRound,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Webhook,
} from 'lucide-react';
import { useState } from 'react';
import type { EndpointSummary, SubscriptionSummary } from '@stellar-relay/shared';
import { AddSubscriptionDialog } from '@/components/add-subscription-dialog';
import { CreateEndpointDialog } from '@/components/create-endpoint-dialog';
import { useAuth, useToast } from '@/components/providers';
import {
  Button,
  Card,
  CopyButton,
  EmptyState,
  ErrorNote,
  Modal,
  PageHeader,
  Spinner,
  StatusBadge,
} from '@/components/ui';
import { RelayApiError, relayApi } from '@/lib/api';
import { relativeTime, shortUrl, truncateMiddle } from '@/lib/format';

function subscriptionLabel(subscription: SubscriptionSummary): string {
  if (subscription.sourceType === 'contract_event') {
    return `contract ${truncateMiddle(subscription.contractId ?? '', 8, 5)}${
      subscription.eventName ? ` · ${subscription.eventName}` : ''
    }`;
  }
  const parts = [
    subscription.account ? truncateMiddle(subscription.account, 6, 4) : 'any account',
    subscription.assetCode
      ? `${subscription.assetCode}${subscription.assetIssuer ? `:${truncateMiddle(subscription.assetIssuer, 5, 4)}` : ''}`
      : 'any asset',
  ];
  return parts.join(' · ');
}

export default function EndpointsPage() {
  const { apiKey } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [addTo, setAddTo] = useState<EndpointSummary | null>(null);
  const [revealed, setRevealed] = useState<{ name: string; secret: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EndpointSummary | null>(null);
  const [deleteSubscription, setDeleteSubscription] = useState<{
    endpointId: string;
    subscription: SubscriptionSummary;
  } | null>(null);

  const endpoints = useQuery({
    queryKey: ['endpoints'],
    queryFn: () => relayApi.listEndpoints(apiKey!),
    enabled: Boolean(apiKey),
  });

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['endpoints'] });
    await queryClient.invalidateQueries({ queryKey: ['stats'] });
  }

  const toggle = useMutation({
    mutationFn: (endpoint: EndpointSummary) =>
      relayApi.updateEndpoint(apiKey!, endpoint.id, {
        status: endpoint.status === 'active' ? 'paused' : 'active',
      }),
    onSuccess: async (updated) => {
      push(updated.status === 'active' ? 'Endpoint resumed' : 'Endpoint paused', 'success');
      await refresh();
    },
    onError: (error) => {
      push(
        error instanceof RelayApiError ? error.message : 'Could not update the endpoint',
        'error',
      );
    },
  });

  const test = useMutation({
    mutationFn: (endpoint: EndpointSummary) => relayApi.testEndpoint(apiKey!, endpoint.id),
    onSuccess: (result) => {
      if (result.ok) {
        push(`Test delivered · HTTP ${result.status ?? 200} in ${result.durationMs}ms`, 'success');
      } else {
        push(
          `Test failed · ${result.error ?? result.outcome}${result.status ? ` (HTTP ${result.status})` : ''}`,
          'error',
        );
      }
    },
    onError: (error) => {
      push(
        error instanceof RelayApiError ? error.message : 'Could not send the test event',
        'error',
      );
    },
  });

  const rotate = useMutation({
    mutationFn: (endpoint: EndpointSummary) => relayApi.rotateSecret(apiKey!, endpoint.id),
    onSuccess: async (result, endpoint) => {
      setRevealed({ name: endpoint.name, secret: result.secret });
      await refresh();
    },
    onError: (error) => {
      push(error instanceof RelayApiError ? error.message : 'Could not rotate the secret', 'error');
    },
  });

  const remove = useMutation({
    mutationFn: (endpoint: EndpointSummary) => relayApi.deleteEndpoint(apiKey!, endpoint.id),
    onSuccess: async () => {
      push('Endpoint deleted', 'success');
      setDeleteTarget(null);
      await refresh();
    },
    onError: (error) => {
      push(
        error instanceof RelayApiError ? error.message : 'Could not delete the endpoint',
        'error',
      );
    },
  });

  const toggleSubscription = useMutation({
    mutationFn: ({
      endpointId,
      subscription,
    }: {
      endpointId: string;
      subscription: SubscriptionSummary;
    }) =>
      relayApi.updateSubscription(apiKey!, endpointId, subscription.id, {
        enabled: !subscription.enabled,
      }),
    onSuccess: async (_result, variables) => {
      push(
        variables.subscription.enabled ? 'Subscription paused' : 'Subscription enabled',
        'success',
      );
      await refresh();
    },
    onError: (error) => {
      push(
        error instanceof RelayApiError ? error.message : 'Could not update subscription',
        'error',
      );
    },
  });

  const removeSubscription = useMutation({
    mutationFn: (target: { endpointId: string; subscription: SubscriptionSummary }) =>
      relayApi.deleteSubscription(apiKey!, target.endpointId, target.subscription.id),
    onSuccess: async () => {
      push('Subscription removed', 'success');
      setDeleteSubscription(null);
      await refresh();
    },
    onError: (error) => {
      push(
        error instanceof RelayApiError ? error.message : 'Could not remove subscription',
        'error',
      );
    },
  });

  const items = endpoints.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Endpoints"
        title="Webhook receivers"
        description="Each endpoint has its own signing secret and set of filters. Paused endpoints keep their history but skip new deliveries."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void refresh()}>
              <RefreshCw className="size-3.5" />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="size-3.5" />
              New endpoint
            </Button>
          </>
        }
      />

      {endpoints.isLoading ? (
        <div className="grid place-items-center py-20">
          <Spinner className="size-5" />
        </div>
      ) : null}

      {endpoints.error ? (
        <ErrorNote
          message={
            endpoints.error instanceof RelayApiError
              ? endpoints.error.message
              : 'Could not load endpoints.'
          }
        />
      ) : null}

      {!endpoints.isLoading && items.length === 0 ? (
        <Card>
          <EmptyState
            title="No endpoints yet"
            body="Create a receiver to start collecting signed Stellar events."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="size-3.5" />
                Create your first endpoint
              </Button>
            }
          />
        </Card>
      ) : null}

      <div className="space-y-4">
        {items.map((endpoint) => {
          const subscriptions = endpoint.subscriptions ?? [];
          const isTesting = test.isPending && test.variables?.id === endpoint.id;
          const isRotating = rotate.isPending && rotate.variables?.id === endpoint.id;
          const isToggling = toggle.isPending && toggle.variables?.id === endpoint.id;

          return (
            <Card key={endpoint.id} className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid size-7 place-items-center rounded-lg border border-line bg-ink-950 text-mist-400">
                      <Webhook className="size-3.5" />
                    </span>
                    <h2 className="text-[13.5px] font-semibold text-mist-50">{endpoint.name}</h2>
                    <StatusBadge status={endpoint.status} />
                    <span className="font-mono text-[9.5px] text-mist-600">
                      {endpoint.secretPrefix}••••••
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <a
                      href={endpoint.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 break-all font-mono text-[10.5px] text-mist-400 hover:text-signal-300"
                    >
                      {shortUrl(endpoint.url)}
                      <ExternalLink className="size-2.5 shrink-0" />
                    </a>
                    <CopyButton value={endpoint.url} label="URL" />
                  </div>
                  {endpoint.description ? (
                    <p className="mt-1.5 text-[11px] leading-5 text-mist-500">
                      {endpoint.description}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={isTesting}
                    onClick={() => test.mutate(endpoint)}
                  >
                    <Send className="size-3" />
                    Test
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={isRotating}
                    onClick={() => rotate.mutate(endpoint)}
                  >
                    <KeyRound className="size-3" />
                    Rotate secret
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={isToggling}
                    onClick={() => toggle.mutate(endpoint)}
                  >
                    {endpoint.status === 'active' ? (
                      <Pause className="size-3" />
                    ) : (
                      <Play className="size-3" />
                    )}
                    {endpoint.status === 'active' ? 'Pause' : 'Resume'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-300 hover:bg-red-400/[0.06] hover:text-red-200"
                    onClick={() => setDeleteTarget(endpoint)}
                  >
                    <Trash2 className="size-3" />
                  </Button>
                </div>
              </div>

              <div className="px-4 py-4 sm:px-5">
                <div className="mb-2.5 flex items-center justify-between">
                  <p className="text-[9.5px] font-medium uppercase tracking-[0.12em] text-mist-600">
                    Subscriptions · {subscriptions.length}
                  </p>
                  <Button size="sm" variant="ghost" onClick={() => setAddTo(endpoint)}>
                    <Plus className="size-3" />
                    Add filter
                  </Button>
                </div>

                {subscriptions.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[11px] text-mist-500">
                    No filters yet. This endpoint will not receive events.
                  </p>
                ) : (
                  <ul className="divide-y divide-line rounded-lg border border-line bg-ink-950/30">
                    {subscriptions.map((subscription) => (
                      <li
                        key={subscription.id}
                        className="flex flex-wrap items-center gap-2 px-3 py-2.5"
                      >
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[9px] ${
                            subscription.sourceType === 'payment'
                              ? 'border-signal-400/25 bg-signal-400/[0.06] text-signal-300'
                              : 'border-violet-400/25 bg-violet-400/[0.06] text-violet-400'
                          }`}
                        >
                          {subscription.sourceType === 'payment' ? 'payment' : 'contract'}
                        </span>
                        <span className="font-mono text-[10.5px] text-mist-300">
                          {subscriptionLabel(subscription)}
                        </span>
                        <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] text-mist-600">
                          {subscription.network}
                        </span>
                        {!subscription.enabled ? (
                          <span className="text-[9.5px] text-amber-400">paused</span>
                        ) : null}
                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              toggleSubscription.mutate({
                                endpointId: endpoint.id,
                                subscription,
                              })
                            }
                            className="rounded px-1.5 py-1 text-[10px] text-mist-500 hover:bg-white/[0.04] hover:text-mist-200"
                          >
                            {subscription.enabled ? 'Pause' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteSubscription({
                                endpointId: endpoint.id,
                                subscription,
                              })
                            }
                            className="rounded p-1 text-mist-600 hover:bg-red-400/[0.06] hover:text-red-300"
                            aria-label="Remove subscription"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <p className="mt-3 text-[9.5px] text-mist-600">
                  Created {relativeTime(endpoint.createdAt)} · Updated{' '}
                  {relativeTime(endpoint.updatedAt)}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      <CreateEndpointDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void refresh()}
      />

      <AddSubscriptionDialog endpoint={addTo} onClose={() => setAddTo(null)} />

      <Modal
        open={Boolean(revealed)}
        onClose={() => setRevealed(null)}
        title="New signing secret"
        description="The previous secret no longer verifies. Update your receiver before sending more events."
      >
        {revealed ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-signal-400/25 bg-signal-400/[0.05] p-3.5">
              <p className="text-[11px] font-medium text-signal-200">{revealed.name}</p>
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded border border-line bg-ink-950 px-2 py-1.5 font-mono text-[10.5px] text-mist-300">
                  {revealed.secret}
                </code>
                <CopyButton value={revealed.secret} />
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" onClick={() => setRevealed(null)}>
                Done
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete endpoint"
        description="This permanently removes the endpoint, its subscriptions, and its delivery history."
      >
        <div className="space-y-4">
          <p className="text-[12px] leading-6 text-mist-400">
            Delete <span className="font-medium text-mist-50">{deleteTarget?.name}</span>? This
            cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => deleteTarget && remove.mutate(deleteTarget)}
            >
              Delete endpoint
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteSubscription)}
        onClose={() => setDeleteSubscription(null)}
        title="Remove subscription"
        description="The filter is removed immediately. Existing delivery history is kept."
      >
        <div className="space-y-4">
          <p className="text-[12px] leading-6 text-mist-400">
            Remove the{' '}
            <span className="font-mono text-mist-200">
              {deleteSubscription ? subscriptionLabel(deleteSubscription.subscription) : ''}
            </span>{' '}
            filter?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteSubscription(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={removeSubscription.isPending}
              onClick={() => deleteSubscription && removeSubscription.mutate(deleteSubscription)}
            >
              Remove
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
