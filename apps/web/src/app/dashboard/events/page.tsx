'use client';

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownRight, ChevronDown, ExternalLink, Radio, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import type { ContractEventData, EventSummary, PaymentData } from '@stellar-relay/shared';
import { useAuth } from '@/components/providers';
import {
  Button,
  Card,
  CopyButton,
  EmptyState,
  ErrorNote,
  PageHeader,
  Select,
  Spinner,
} from '@/components/ui';
import { RelayApiError, relayApi } from '@/lib/api';
import { absoluteTime, relativeTime, truncateMiddle } from '@/lib/format';

function eventTitle(event: EventSummary): string {
  if (event.type === 'payment.received') {
    const data = event.data as PaymentData;
    if (data.amount) {
      return `${data.amount} ${data.asset?.code ?? ''}`.trim();
    }
  }
  if (event.type === 'contract.event') {
    const data = event.data as ContractEventData;
    return data.eventName ?? 'contract event';
  }
  return event.type;
}

function eventDetail(event: EventSummary): string {
  if (event.type === 'payment.received') {
    const data = event.data as PaymentData;
    if (data.from && data.to) {
      return `${truncateMiddle(data.from, 6, 4)} → ${truncateMiddle(data.to, 6, 4)}`;
    }
  }
  if (event.type === 'contract.event') {
    const data = event.data as ContractEventData;
    return data.contractId ? truncateMiddle(data.contractId, 8, 5) : '—';
  }
  return '—';
}

export default function EventsPage() {
  const { apiKey } = useAuth();
  const queryClient = useQueryClient();
  const [type, setType] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const query = useInfiniteQuery({
    queryKey: ['events', type],
    queryFn: ({ pageParam }) =>
      relayApi.listEvents(apiKey!, {
        cursor: pageParam ?? undefined,
        type: type || undefined,
        limit: 25,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: Boolean(apiKey),
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Events"
        title="Normalized event stream"
        description="Horizon payments and Soroban contract events share one canonical envelope. These are the events that matched at least one of your subscriptions."
        actions={
          <>
            <Select
              aria-label="Filter by event type"
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="w-44"
            >
              <option value="">All event types</option>
              <option value="payment.received">payment.received</option>
              <option value="contract.event">contract.event</option>
            </Select>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ['events'] })}
            >
              <RefreshCw className="size-3.5" />
              Refresh
            </Button>
          </>
        }
      />

      {query.isLoading ? (
        <div className="grid place-items-center py-20">
          <Spinner className="size-5" />
        </div>
      ) : null}

      {query.error ? (
        <ErrorNote
          message={
            query.error instanceof RelayApiError ? query.error.message : 'Could not load events.'
          }
        />
      ) : null}

      {!query.isLoading && items.length === 0 ? (
        <Card>
          <EmptyState
            title="No matching events"
            body={
              type
                ? 'No events of this type have been dispatched yet. Try another filter.'
                : 'Once the ingester matches a subscription, the event will appear here.'
            }
          />
        </Card>
      ) : null}

      <div className="space-y-2">
        {items.map((event) => {
          const open = expanded === event.id;
          const data = event.data as PaymentData & ContractEventData;
          return (
            <Card key={event.id} className="overflow-hidden">
              <button
                type="button"
                onClick={() => setExpanded(open ? null : event.id)}
                className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.02] sm:px-5"
              >
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-ink-950 text-mist-500">
                  <Radio className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-[10.5px] text-signal-300">{event.type}</span>
                    <span className="font-mono text-[9.5px] text-mist-600">·</span>
                    <span className="text-[11.5px] font-medium text-mist-200">
                      {eventTitle(event)}
                    </span>
                    <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] text-mist-600">
                      {event.network}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-mist-500">
                    {eventDetail(event)} · ledger {event.ledger.toLocaleString()} ·{' '}
                    {relativeTime(event.occurredAt)}
                  </p>
                </div>
                <ChevronDown
                  className={`mt-1 size-3.5 shrink-0 text-mist-600 transition-transform ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {open ? (
                <div className="border-t border-line bg-ink-950/30 px-4 py-4 sm:px-5">
                  <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
                    <div className="space-y-3">
                      <div>
                        <p className="text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
                          Event ID
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <code className="break-all font-mono text-[10px] text-mist-400">
                            {event.id}
                          </code>
                          <CopyButton value={event.id} label="" />
                        </div>
                      </div>
                      <div>
                        <p className="text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
                          Transaction
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <code className="break-all font-mono text-[10px] text-mist-400">
                            {event.txHash}
                          </code>
                          <CopyButton value={event.txHash} label="" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
                            Occurred
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-mist-400">
                            {absoluteTime(event.occurredAt)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
                            Ingested
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-mist-400">
                            {absoluteTime(event.createdAt)}
                          </p>
                        </div>
                      </div>
                      <a
                        href={`https://stellar.expert/explorer/${event.network}/tx/${event.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10.5px] text-signal-300 hover:underline"
                      >
                        View on Stellar Expert
                        <ExternalLink className="size-3" />
                      </a>
                      {data.memo ? (
                        <p className="text-[10.5px] text-mist-500">
                          Memo: <span className="font-mono text-mist-300">{data.memo}</span>{' '}
                          <span className="text-mist-600">({data.memoType})</span>
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <p className="mb-1.5 text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
                        Event data
                      </p>
                      <pre className="max-h-72 overflow-auto rounded-lg border border-line bg-ink-950 p-3 font-mono text-[10px] leading-5 text-mist-400">
                        {JSON.stringify(event.data, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>

      {query.hasNextPage ? (
        <div className="flex justify-center">
          <Button
            variant="secondary"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            <ArrowDownRight className="size-3.5" />
            Load more
          </Button>
        </div>
      ) : items.length > 0 ? (
        <p className="text-center text-[10.5px] text-mist-600">End of event stream</p>
      ) : null}
    </div>
  );
}
