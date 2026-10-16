'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useAuth, useToast } from '@/components/providers';
import { Button, CopyButton, ErrorNote, Modal, Spinner, StatusBadge } from '@/components/ui';
import { RelayApiError, relayApi } from '@/lib/api';
import { absoluteTime, formatDuration, relativeTime } from '@/lib/format';

export function DeliveryDetailDialog({
  deliveryId,
  onClose,
}: {
  deliveryId: string | null;
  onClose: () => void;
}) {
  const { apiKey } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();

  const detail = useQuery({
    queryKey: ['delivery', deliveryId],
    queryFn: () => relayApi.getDelivery(apiKey!, deliveryId!),
    enabled: Boolean(apiKey && deliveryId),
  });

  const replay = useMutation({
    mutationFn: () => relayApi.replayDelivery(apiKey!, deliveryId!),
    onSuccess: async (result) => {
      push(`Queued as generation ${result.generation}`, 'success');
      await queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      await queryClient.invalidateQueries({ queryKey: ['delivery', deliveryId] });
      await queryClient.invalidateQueries({ queryKey: ['stats'] });
      onClose();
    },
    onError: (error) => {
      push(error instanceof RelayApiError ? error.message : 'Replay failed', 'error');
    },
  });

  const delivery = detail.data;

  return (
    <Modal
      open={Boolean(deliveryId)}
      onClose={onClose}
      wide
      title={
        <span className="flex items-center gap-2.5">
          Delivery
          {delivery ? <StatusBadge status={delivery.status} /> : null}
        </span>
      }
      description={
        deliveryId ? (
          <span className="flex items-center gap-2 font-mono text-[10.5px]">
            {deliveryId}
            <CopyButton value={deliveryId} />
          </span>
        ) : null
      }
    >
      {detail.isLoading ? (
        <div className="grid place-items-center py-16">
          <Spinner className="size-5" />
        </div>
      ) : null}

      {detail.error ? (
        <ErrorNote
          message={
            detail.error instanceof RelayApiError
              ? detail.error.message
              : 'Could not load this delivery.'
          }
        />
      ) : null}

      {delivery ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-ink-950/50 px-3.5 py-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px]">
              <span className="text-mist-600">
                Attempts{' '}
                <span className="ml-1 font-mono text-mist-300">
                  {delivery.attemptCount}/{delivery.maxAttempts}
                </span>
              </span>
              <span className="text-mist-600">
                Generation{' '}
                <span className="ml-1 font-mono text-mist-300">{delivery.generation}</span>
              </span>
              <span className="text-mist-600">
                Next try{' '}
                <span className="ml-1 text-mist-300">{relativeTime(delivery.nextAttemptAt)}</span>
              </span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={replay.isPending}
              onClick={() => replay.mutate()}
            >
              <RefreshCw className="size-3.5" />
              Replay
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[9.5px] uppercase tracking-[0.12em] text-mist-600">Endpoint</p>
              <p className="mt-1 text-[12px] text-mist-200">{delivery.endpoint?.name ?? '—'}</p>
              <p className="mt-0.5 break-all font-mono text-[10px] text-mist-500">
                {delivery.endpoint?.url ?? delivery.endpointId}
              </p>
            </div>
            <div>
              <p className="text-[9.5px] uppercase tracking-[0.12em] text-mist-600">Event</p>
              <p className="mt-1 text-[12px] text-mist-200">{delivery.event?.type ?? '—'}</p>
              <p className="mt-0.5 break-all font-mono text-[10px] text-mist-500">
                {delivery.event?.txHash ?? delivery.eventId}
              </p>
            </div>
          </div>

          {delivery.lastError ? <ErrorNote message={delivery.lastError} /> : null}

          <div>
            <p className="mb-3 text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
              Attempt history
            </p>
            {delivery.attempts.length === 0 ? (
              <p className="rounded-lg border border-line bg-ink-950/40 px-3 py-6 text-center text-[11.5px] text-mist-500">
                No attempts recorded yet. The worker will pick this up shortly.
              </p>
            ) : (
              <ol className="relative space-y-4 border-l border-line pl-5">
                {delivery.attempts.map((attempt) => (
                  <li key={attempt.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 size-2 rounded-full border border-line-bright bg-ink-900">
                      <span
                        className={`block size-full rounded-full ${
                          attempt.outcome === 'succeeded' ? 'bg-signal-400' : 'bg-red-400'
                        }`}
                      />
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10.5px] text-mist-500">
                          #{attempt.attemptNumber}
                        </span>
                        <StatusBadge status={attempt.outcome} />
                        {attempt.responseStatus ? (
                          <span className="font-mono text-[10.5px] text-mist-400">
                            HTTP {attempt.responseStatus}
                          </span>
                        ) : null}
                      </div>
                      <span className="font-mono text-[9.5px] text-mist-600">
                        {formatDuration(attempt.durationMs)} · {absoluteTime(attempt.createdAt)}
                      </span>
                    </div>
                    {attempt.errorMessage ? (
                      <p className="mt-1.5 rounded border border-red-400/15 bg-red-400/[0.04] px-2.5 py-1.5 font-mono text-[10px] leading-5 text-red-200">
                        {attempt.errorMessage}
                      </p>
                    ) : null}
                    {attempt.responseBody ? (
                      <pre className="mt-1.5 max-h-32 overflow-auto whitespace-pre-wrap break-all rounded border border-line bg-ink-950 px-2.5 py-1.5 font-mono text-[10px] leading-5 text-mist-400">
                        {attempt.responseBody}
                      </pre>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </div>

          {delivery.event ? (
            <div>
              <p className="mb-2 text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
                Event payload
              </p>
              <pre className="max-h-64 overflow-auto rounded-lg border border-line bg-ink-950 p-3 font-mono text-[10px] leading-5 text-mist-400">
                {JSON.stringify(delivery.event.data, null, 2)}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
