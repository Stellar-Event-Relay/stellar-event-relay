'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowUpRight, Radio, Send, Skull, Webhook, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { DeliverySummary } from '@stellar-relay/shared';
import { useAuth } from '@/components/providers';
import { DeliveryDetailDialog } from '@/components/delivery-detail-dialog';
import { DeliveryTable } from '@/components/delivery-table';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Spinner,
  StatusBadge,
} from '@/components/ui';
import { relayApi } from '@/lib/api';
import { compactNumber, relativeTime } from '@/lib/format';

function StatCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = 'default',
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  tone?: 'default' | 'good' | 'warn';
}) {
  return (
    <div className="rounded-xl border border-line bg-ink-900/50 p-4">
      <div className="flex items-center justify-between">
        <p className="text-[9.5px] font-medium uppercase tracking-[0.13em] text-mist-600">
          {label}
        </p>
        <Icon
          className={`size-3.5 ${
            tone === 'good'
              ? 'text-signal-400'
              : tone === 'warn'
                ? 'text-amber-400'
                : 'text-mist-600'
          }`}
        />
      </div>
      <p className="mt-2.5 text-[26px] font-semibold leading-none tracking-tight text-mist-50">
        {value}
      </p>
      <p className="mt-2 text-[10.5px] text-mist-500">{detail}</p>
    </div>
  );
}

export default function OverviewPage() {
  const { apiKey, tenant } = useAuth();
  const [selectedDelivery, setSelectedDelivery] = useState<DeliverySummary | null>(null);

  const stats = useQuery({
    queryKey: ['stats'],
    queryFn: () => relayApi.stats(apiKey!),
    enabled: Boolean(apiKey),
    refetchInterval: 30_000,
  });

  const deliveries = useQuery({
    queryKey: ['deliveries', 'recent'],
    queryFn: () => relayApi.listDeliveries(apiKey!, { limit: 8 }),
    enabled: Boolean(apiKey),
    refetchInterval: 15_000,
  });

  const events = useQuery({
    queryKey: ['events', 'recent'],
    queryFn: () => relayApi.listEvents(apiKey!, { limit: 5 }),
    enabled: Boolean(apiKey),
    refetchInterval: 15_000,
  });

  const summary = stats.data;
  const successRate = Math.round((summary?.successRate24h ?? 0) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back${tenant ? `, ${tenant.name}` : ''}`}
        description="Live delivery health across your Stellar payment and Soroban contract event subscriptions."
        actions={
          <Link href="/dashboard/endpoints">
            <Button variant="primary">
              <Webhook className="size-3.5" />
              New endpoint
            </Button>
          </Link>
        }
      />

      {stats.isError ? (
        <Card className="border-red-400/20 px-4 py-3 text-[12px] text-red-200">
          Could not load dashboard stats. The API may be offline.
        </Card>
      ) : null}

      {summary && summary.endpoints === 0 ? (
        <Card className="relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-signal-500/[0.06] blur-3xl" />
          <div className="relative">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-signal-400">
              First delivery
            </p>
            <h2 className="mt-2 text-[19px] font-semibold tracking-tight text-mist-50">
              Create an endpoint and subscribe it to an event source.
            </h2>
            <p className="mt-2 max-w-2xl text-[12px] leading-6 text-mist-400">
              Add an HTTPS receiver, choose a payment or contract event filter, then send a signed
              test event. The seed script also creates a demo endpoint if you prefer a shortcut.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/dashboard/endpoints">
                <Button variant="primary">Create endpoint</Button>
              </Link>
              <a href="http://127.0.0.1:3001/docs" target="_blank" rel="noreferrer">
                <Button variant="secondary">
                  Read API docs
                  <ArrowUpRight className="size-3.5" />
                </Button>
              </a>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Webhook}
          label="Endpoints"
          value={summary ? String(summary.endpoints) : '—'}
          detail={
            summary
              ? `${summary.activeEndpoints} active · ${summary.subscriptions} subscriptions`
              : 'Loading'
          }
        />
        <StatCard
          icon={Send}
          label="Deliveries · 24h"
          value={summary ? compactNumber(summary.deliveries24h) : '—'}
          detail={
            summary
              ? `${summary.succeeded24h} succeeded · ${summary.pendingDeliveries} pending`
              : 'Loading'
          }
          tone="good"
        />
        <StatCard
          icon={Activity}
          label="Success rate · 24h"
          value={summary ? `${successRate}%` : '—'}
          detail={summary ? `${summary.events24h} events ingested` : 'Loading'}
          tone={successRate >= 95 ? 'good' : 'warn'}
        />
        <StatCard
          icon={Skull}
          label="Dead letters"
          value={summary ? String(summary.deadLetters) : '—'}
          detail="Exhausted deliveries awaiting replay"
          tone={summary && summary.deadLetters > 0 ? 'warn' : 'default'}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Recent deliveries"
            description="Newest first, refreshed every 15 seconds"
            action={
              <Link
                href="/dashboard/deliveries"
                className="text-[11px] text-mist-500 transition-colors hover:text-mist-200"
              >
                View all
              </Link>
            }
          />
          {deliveries.isLoading ? (
            <div className="grid place-items-center py-14">
              <Spinner />
            </div>
          ) : deliveries.data && deliveries.data.items.length > 0 ? (
            <DeliveryTable deliveries={deliveries.data.items} onSelect={setSelectedDelivery} />
          ) : (
            <EmptyState
              title="No deliveries yet"
              body="Once an event matches a subscription, the worker will create a delivery here."
            />
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Delivery health" description="Rolling 24 hour window" />
            <div className="flex items-center gap-5 px-5 py-5">
              <div
                className="relative grid size-24 shrink-0 place-items-center rounded-full"
                style={{
                  background: `conic-gradient(var(--color-signal-400) ${successRate * 3.6}deg, rgb(255 255 255 / 0.06) 0deg)`,
                }}
              >
                <div className="grid size-[76px] place-items-center rounded-full bg-ink-900">
                  <span className="text-[19px] font-semibold text-mist-50">{successRate}%</span>
                </div>
              </div>
              <div className="min-w-0 space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-mist-500">Succeeded</span>
                  <span className="font-mono text-signal-300">{summary?.succeeded24h ?? 0}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-mist-500">Attempted</span>
                  <span className="font-mono text-mist-300">{summary?.deliveries24h ?? 0}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-mist-500">Pending</span>
                  <span className="font-mono text-amber-400">
                    {summary?.pendingDeliveries ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-mist-500">Dead</span>
                  <span className="font-mono text-red-300">{summary?.deadLetters ?? 0}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="Latest events"
              action={
                <Link
                  href="/dashboard/events"
                  className="text-[11px] text-mist-500 transition-colors hover:text-mist-200"
                >
                  All events
                </Link>
              }
            />
            {events.isLoading ? (
              <div className="grid place-items-center py-10">
                <Spinner />
              </div>
            ) : events.data && events.data.items.length > 0 ? (
              <ul className="divide-y divide-line">
                {events.data.items.map((event) => (
                  <li key={event.id} className="flex items-start gap-3 px-4 py-3">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border border-line bg-ink-950 text-mist-500">
                      <Radio className="size-3" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-mono text-[10.5px] text-mist-200">
                          {event.type}
                        </p>
                        <span className="shrink-0 text-[9.5px] text-mist-600">
                          {relativeTime(event.occurredAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[9.5px] text-mist-600">
                        ledger {event.ledger.toLocaleString()} · {event.txHash.slice(0, 12)}…
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No events yet"
                body="Events appear when the ingester finds a match on Horizon or Soroban RPC."
              />
            )}
          </Card>

          {summary && summary.deadLetters > 0 ? (
            <Card className="border-amber-400/20 bg-amber-400/[0.03] p-4">
              <div className="flex items-start gap-3">
                <Skull className="mt-0.5 size-4 shrink-0 text-amber-400" />
                <div>
                  <p className="text-[12px] font-medium text-amber-200">
                    {summary.deadLetters} dead letter{summary.deadLetters === 1 ? '' : 's'}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-5 text-mist-500">
                    Inspect the final attempt and replay once the receiver is healthy.
                  </p>
                  <Link
                    href="/dashboard/dead-letters"
                    className="mt-2 inline-flex items-center gap-1 text-[10.5px] text-amber-300 hover:underline"
                  >
                    Open dead letters
                    <ArrowUpRight className="size-3" />
                  </Link>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-mist-600">
        <StatusBadge status="active" />
        <span>Worker and ingester health is reported by the API readiness probe.</span>
        <a
          href="http://127.0.0.1:3001/v1/healthz"
          target="_blank"
          rel="noreferrer"
          className="text-mist-500 hover:text-mist-200"
        >
          Check health
        </a>
      </div>

      <DeliveryDetailDialog
        deliveryId={selectedDelivery?.id ?? null}
        onClose={() => setSelectedDelivery(null)}
      />
    </div>
  );
}
