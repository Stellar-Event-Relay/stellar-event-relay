import { describe, expect, it, vi } from 'vitest';
import { RelayApiError, RelayClient } from '../src';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('RelayClient', () => {
  it('sends the API key and parses envelopes', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ data: [{ id: 'ep_1', name: 'Receiver' }] }),
    );
    const client = new RelayClient({
      baseUrl: 'http://localhost:3001/',
      apiKey: 'ser_test',
      fetch: fetchMock,
    });

    const response = await client.listEndpoints();

    expect(response.data[0]?.id).toBe('ep_1');
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://localhost:3001/v1/endpoints');
    expect((init?.headers as Record<string, string>)['x-api-key']).toBe('ser_test');
  });

  it('builds query strings and omits empty values', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ data: { items: [], nextCursor: null } }),
    );
    const client = new RelayClient({
      baseUrl: 'http://localhost:3001',
      apiKey: 'ser_test',
      fetch: fetchMock,
    });

    await client.listDeliveries({ status: 'dead', limit: 10, cursor: undefined });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://localhost:3001/v1/deliveries?limit=10&status=dead',
    );
  });

  it('throws structured API errors', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ error: { code: 'not_found', message: 'Endpoint not found' } }, 404),
    );
    const client = new RelayClient({
      baseUrl: 'http://localhost:3001',
      apiKey: 'ser_test',
      fetch: fetchMock,
    });

    await expect(client.getEndpoint('missing')).rejects.toMatchObject({
      name: 'RelayApiError',
      status: 404,
      code: 'not_found',
      message: 'Endpoint not found',
    } satisfies Partial<RelayApiError>);
  });

  it('replays a delivery', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({ data: { id: 'dlv_2', generation: 1 } }),
    );
    const client = new RelayClient({
      baseUrl: 'http://localhost:3001',
      apiKey: 'ser_test',
      fetch: fetchMock,
    });

    const response = await client.replayDelivery('dlv_1');

    expect(response.data.id).toBe('dlv_2');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:3001/v1/deliveries/dlv_1/replay');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
  });
});
