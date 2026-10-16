import type { Network } from './constants';

export function paymentDedupeKey(network: Network, operationId: string): string {
  return `payment:${network}:${operationId}`;
}

export function contractEventDedupeKey(
  network: Network,
  contractId: string,
  pagingToken: string,
): string {
  return `contract:${network}:${contractId}:${pagingToken}`;
}
