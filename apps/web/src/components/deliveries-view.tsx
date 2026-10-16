'use client';

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownRight, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import type { DeliverySummary } from '@stellar-relay/shared';
import { useAuth } from '@/components/providers';
import { DeliveryDetailDialog } from '@/components/delivery-detail-dialog';
import { DeliveryTable } from '@/components/delivery-table';
import { Button, Card, EmptyState, ErrorNote, PageHeader, Select, Spinner } from '@/components/ui';
import { RelayApiError, relayApi } from '@/lib/api';

export function DeliveriesView({ dead = false }: { dead?: boolean }) {
  const { apiKey } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [endpointId, setEndpointId] = useState('');
  const [selected, setSelected] = useState<DeliverySummary | null>(null);

  const endpoints = useQuery({
    queryKey: ['endpoints'],
    queryFn: () => relayApi.listEndpoints(apiKey!),
    enabled: Boolean(apiKey),
  });

  const query = useInfiniteQuery({
    queryKey: ['deliveries', dead ? 'dead' : 'all', status, endpointId],
    queryFn: ({ pageParam }) =>
      relayApi.listDeliveries(
        apiKey!,
        {
          cursor: pageParam ?? undefined,
          status: status || undefined,
          endpointId: endpointId || undefined,
          limit: 25,
        },
        dead,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: Boolean(apiKey),
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={dead ? 'Dead letters' : 'Deliveries'}
        title={dead ? 'Exhausted deliveries' : 'Delivery ledger'}
        description={
          dead
            ? 'Deliveries that exhausted every retry. Inspect the final attempt, fix the receiver, then replay as a new generation.'
            : 'Every attempt is recorded with response status, duration, and captured body. Replay creates a new generation without losing history.'
        }
        actions={
          <>
            {!dead ? (
              <Select
                aria-label="Filter by status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="w-36"
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="delivering">Delivering</option>
                <option value="retrying">Retrying</option>
                <option value="succeeded">Succeeded</option>
                <option value="dead">Dead</option>
              </Select>
            ) : null}
            <Select
              aria-label="Filter by endpoint"
              value={endpointId}
              onChange={(event) => setEndpointId(event.target.value)}
              className="w-44"
            >
              <option value="">All endpoints</option>
              {(endpoints.data ?? []).map((endpoint) => (
                <option key={endpoint.id} value={endpoint.id}>
                  {endpoint.name}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ['deliveries'] })}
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
            query.error instanceof RelayApiError
              ? query.error.message
              : 'Could not load deliveries.'
          }
        />
      ) : null}

      {!query.isLoading && items.length === 0 ? (
        <Card>
          <EmptyState
            title={dead ? 'No dead letters' : 'No deliveries found'}
            body={
              dead
                ? 'Nothing has exhausted its retry budget. That is a good thing.'
                : 'Adjust the filters or wait for the next matched event.'
            }
          />
        </Card>
      ) : null}

      {items.length > 0 ? (
        <Card className="overflow-hidden">
          <DeliveryTable deliveries={items} onSelect={setSelected} />
        </Card>
      ) : null}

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
        <p className="text-center text-[10.5px] text-mist-600">End of delivery ledger</p>
      ) : null}

      <DeliveryDetailDialog deliveryId={selected?.id ?? null} onClose={() => setSelected(null)} />
    </div>
  );
}
