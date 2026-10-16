'use client';

import type { DeliverySummary } from '@stellar-relay/shared';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDuration, relativeTime, shortUrl } from '@/lib/format';
import { StatusBadge } from '@/components/ui';

export function DeliveryTable({
  deliveries,
  onSelect,
  showEndpoint = true,
  emptyLabel = 'No deliveries yet',
}: {
  deliveries: DeliverySummary[];
  onSelect?: (delivery: DeliverySummary) => void;
  showEndpoint?: boolean;
  emptyLabel?: string;
}) {
  if (deliveries.length === 0) {
    return <p className="px-4 py-10 text-center text-[12px] text-mist-500">{emptyLabel}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-left">
        <thead>
          <tr className="border-b border-line text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
            <th className="px-4 py-2.5 font-medium sm:px-5">Event</th>
            {showEndpoint ? <th className="px-4 py-2.5 font-medium">Endpoint</th> : null}
            <th className="px-4 py-2.5 font-medium">Status</th>
            <th className="px-4 py-2.5 font-medium">Attempts</th>
            <th className="hidden px-4 py-2.5 font-medium md:table-cell">Response</th>
            <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Updated</th>
            <th className="w-8 px-2 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {deliveries.map((delivery) => (
            <tr
              key={delivery.id}
              onClick={() => onSelect?.(delivery)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect?.(delivery);
                }
              }}
              role={onSelect ? 'button' : undefined}
              tabIndex={onSelect ? 0 : undefined}
              className={cn(
                'border-b border-line/70 text-[11.5px] transition-colors last:border-0',
                onSelect
                  ? 'cursor-pointer hover:bg-white/[0.025] focus:bg-white/[0.03] focus:outline-none'
                  : '',
              )}
            >
              <td className="max-w-[200px] px-4 py-3 sm:px-5">
                <p className="font-mono text-[11px] text-mist-200">
                  {delivery.event?.type ?? 'payment.received'}
                </p>
                <p className="mt-0.5 truncate font-mono text-[9.5px] text-mist-600">
                  {delivery.event?.id ?? delivery.eventId}
                </p>
              </td>
              {showEndpoint ? (
                <td className="max-w-[180px] px-4 py-3">
                  <p className="truncate text-mist-300">{delivery.endpoint?.name ?? 'Endpoint'}</p>
                  <p className="mt-0.5 truncate font-mono text-[9.5px] text-mist-600">
                    {delivery.endpoint ? shortUrl(delivery.endpoint.url) : delivery.endpointId}
                  </p>
                </td>
              ) : null}
              <td className="px-4 py-3">
                <StatusBadge status={delivery.status} />
                {delivery.generation > 0 ? (
                  <span className="ml-1.5 rounded border border-line px-1 py-0.5 font-mono text-[8.5px] text-mist-600">
                    gen {delivery.generation}
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-3 font-mono text-[10.5px] text-mist-400">
                {delivery.attemptCount}/{delivery.maxAttempts}
              </td>
              <td className="hidden px-4 py-3 md:table-cell">
                <span
                  className={cn(
                    'font-mono text-[10.5px]',
                    delivery.lastResponseStatus && delivery.lastResponseStatus < 300
                      ? 'text-signal-300'
                      : delivery.lastResponseStatus
                        ? 'text-red-300'
                        : 'text-mist-500',
                  )}
                >
                  {delivery.lastResponseStatus ?? '—'}
                </span>
                <span className="ml-2 font-mono text-[9.5px] text-mist-600">
                  {formatDuration(delivery.lastDurationMs)}
                </span>
              </td>
              <td className="hidden px-4 py-3 text-right text-[10.5px] text-mist-500 sm:table-cell">
                {relativeTime(delivery.updatedAt)}
              </td>
              <td className="px-2 py-3">
                {onSelect ? <ChevronRight className="size-3.5 text-mist-600" /> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
