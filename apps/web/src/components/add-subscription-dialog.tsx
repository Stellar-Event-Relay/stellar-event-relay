'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { EndpointSummary } from '@stellar-relay/shared';
import { useAuth, useToast } from '@/components/providers';
import { Button, ErrorNote, Input, Label, Modal, Select } from '@/components/ui';
import { RelayApiError, relayApi, type SubscriptionInput } from '@/lib/api';

export function AddSubscriptionDialog({
  endpoint,
  onClose,
}: {
  endpoint: EndpointSummary | null;
  onClose: () => void;
}) {
  const { apiKey } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();

  const [sourceType, setSourceType] = useState<'payment' | 'contract_event'>('payment');
  const [network, setNetwork] = useState<'testnet' | 'mainnet'>('testnet');
  const [account, setAccount] = useState('');
  const [assetCode, setAssetCode] = useState('');
  const [assetIssuer, setAssetIssuer] = useState('');
  const [contractId, setContractId] = useState('');
  const [eventName, setEventName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => {
      const input: SubscriptionInput = { sourceType, network };
      if (sourceType === 'payment') {
        if (account.trim()) input.account = account.trim();
        if (assetCode.trim()) {
          input.assetCode = assetCode.trim().toUpperCase();
          if (assetIssuer.trim()) input.assetIssuer = assetIssuer.trim();
        }
      } else {
        input.contractId = contractId.trim();
        if (eventName.trim()) input.eventName = eventName.trim();
      }
      return relayApi.createSubscription(apiKey!, endpoint!.id, input);
    },
    onSuccess: async () => {
      push('Subscription added', 'success');
      await queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      await queryClient.invalidateQueries({ queryKey: ['stats'] });
      onClose();
    },
    onError: (cause) => {
      setError(cause instanceof RelayApiError ? cause.message : 'Could not add the subscription.');
    },
  });

  const isContract = sourceType === 'contract_event';

  return (
    <Modal
      open={Boolean(endpoint)}
      onClose={onClose}
      title="Add subscription"
      description={endpoint ? `Route matching events to ${endpoint.name}.` : undefined}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          if (isContract && !contractId.trim()) {
            setError('Contract event subscriptions require a contract ID.');
            return;
          }
          create.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="sub-source">Source</Label>
            <Select
              id="sub-source"
              value={sourceType}
              onChange={(event) => setSourceType(event.target.value as typeof sourceType)}
            >
              <option value="payment">Horizon payment</option>
              <option value="contract_event">Soroban contract event</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="sub-network">Network</Label>
            <Select
              id="sub-network"
              value={network}
              onChange={(event) => setNetwork(event.target.value as typeof network)}
            >
              <option value="testnet">Testnet</option>
              <option value="mainnet">Mainnet</option>
            </Select>
          </div>
        </div>

        {isContract ? (
          <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
            <div>
              <Label htmlFor="sub-contract">Contract ID</Label>
              <Input
                id="sub-contract"
                value={contractId}
                onChange={(event) => setContractId(event.target.value)}
                placeholder="C..."
                spellCheck={false}
              />
            </div>
            <div>
              <Label htmlFor="sub-event" hint="Optional">
                Event name
              </Label>
              <Input
                id="sub-event"
                value={eventName}
                onChange={(event) => setEventName(event.target.value)}
                placeholder="transfer"
                maxLength={32}
              />
            </div>
          </div>
        ) : (
          <>
            <div>
              <Label htmlFor="sub-account" hint="Optional">
                Account filter
              </Label>
              <Input
                id="sub-account"
                value={account}
                onChange={(event) => setAccount(event.target.value)}
                placeholder="G..."
                spellCheck={false}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="sub-asset" hint="Optional">
                  Asset code
                </Label>
                <Input
                  id="sub-asset"
                  value={assetCode}
                  onChange={(event) => setAssetCode(event.target.value)}
                  placeholder="USDC"
                />
              </div>
              <div>
                <Label htmlFor="sub-issuer" hint="Required with code">
                  Asset issuer
                </Label>
                <Input
                  id="sub-issuer"
                  value={assetIssuer}
                  onChange={(event) => setAssetIssuer(event.target.value)}
                  placeholder="G..."
                  spellCheck={false}
                />
              </div>
            </div>
          </>
        )}

        {error ? <ErrorNote message={error} /> : null}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={create.isPending}>
            Add subscription
          </Button>
        </div>
      </form>
    </Modal>
  );
}
