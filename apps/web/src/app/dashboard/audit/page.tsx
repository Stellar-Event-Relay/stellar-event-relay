'use client';

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownRight, RefreshCw, ScrollText } from 'lucide-react';
import { useState } from 'react';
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
import { absoluteTime, humanize, relativeTime } from '@/lib/format';

const actions = [
  'endpoint.created',
  'endpoint.updated',
  'endpoint.deleted',
  'endpoint.secret_rotated',
  'endpoint.test_sent',
  'subscription.created',
  'subscription.updated',
  'subscription.deleted',
  'delivery.replayed',
  'delivery.replayed_bulk',
  'delivery.dead_lettered',
];

export default function AuditPage() {
  const { apiKey, tenant } = useAuth();
  const queryClient = useQueryClient();
  const [action, setAction] = useState('');

  const query = useInfiniteQuery({
    queryKey: ['audit', action],
    queryFn: ({ pageParam }) =>
      relayApi.listAuditLogs(apiKey!, {
        cursor: pageParam ?? undefined,
        action: action || undefined,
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
        eyebrow="Audit log"
        title="Tenant activity"
        description={`An append-only record of control-plane actions for ${tenant?.name ?? 'this tenant'}. Delivery attempts are tracked separately on each delivery.`}
        actions={
          <>
            <Select
              aria-label="Filter audit log"
              value={action}
              onChange={(event) => setAction(event.target.value)}
              className="w-52"
            >
              <option value="">All actions</option>
              {actions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ['audit'] })}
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
              : 'Could not load the audit log.'
          }
        />
      ) : null}

      {!query.isLoading && items.length === 0 ? (
        <Card>
          <EmptyState
            title="No audit entries"
            body="Creating endpoints, rotating secrets, and replaying deliveries will show up here."
          />
        </Card>
      ) : null}

      {items.length > 0 ? (
        <Card className="overflow-hidden">
          <ol className="divide-y divide-line">
            {items.map((entry) => (
              <li key={entry.id} className="flex gap-3 px-4 py-3.5 sm:px-5">
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-ink-950 text-mist-500">
                  <ScrollText className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-mono text-[11px] text-mist-200">{entry.action}</p>
                    <span
                      className="text-[9.5px] text-mist-600"
                      title={absoluteTime(entry.createdAt)}
                    >
                      {relativeTime(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-mist-500">
                    {humanize(entry.actor.replace(/^tenant:/, 'tenant '))}
                    {entry.targetType ? (
                      <>
                        {' · '}
                        {entry.targetType}
                        {entry.targetId ? (
                          <span className="font-mono text-mist-600"> {entry.targetId}</span>
                        ) : null}
                      </>
                    ) : null}
                  </p>
                  {entry.metadata && Object.keys(entry.metadata as object).length > 0 ? (
                    <div className="mt-2 flex items-start gap-2">
                      <pre className="max-h-28 min-w-0 flex-1 overflow-auto rounded border border-line bg-ink-950 px-2.5 py-1.5 font-mono text-[9.5px] leading-5 text-mist-500">
                        {JSON.stringify(entry.metadata, null, 2)}
                      </pre>
                      <CopyButton value={JSON.stringify(entry.metadata, null, 2)} label="" />
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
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
        <p className="text-center text-[10.5px] text-mist-600">End of audit log</p>
      ) : null}
    </div>
  );
}
