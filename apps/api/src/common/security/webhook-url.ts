import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { ApiError } from '../http/api-error';

export interface UrlSafetyOptions {
  allowHttp: boolean;
  allowPrivate: boolean;
}

export async function assertSafeWebhookUrl(
  rawUrl: string,
  options: UrlSafetyOptions,
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw ApiError.badRequest('invalid_url', 'The webhook URL is not a valid absolute URL');
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw ApiError.badRequest('invalid_url', 'Webhook URLs must use http or https');
  }
  if (url.protocol === 'http:' && !options.allowHttp) {
    throw ApiError.badRequest(
      'https_required',
      'Webhook URLs must use https (set ALLOW_HTTP_WEBHOOKS=true for local development)',
    );
  }
  if (url.username || url.password) {
    throw ApiError.badRequest('invalid_url', 'Webhook URLs must not contain credentials');
  }
  if (url.hostname.length === 0) {
    throw ApiError.badRequest('invalid_url', 'Webhook URLs must include a hostname');
  }

  const hostname = normalizeHostname(url.hostname);
  if (isLocalHostname(hostname) && !options.allowPrivate) {
    throw ApiError.badRequest('private_network_blocked', 'Local webhook targets are disabled');
  }

  const literalVersion = isIP(hostname);
  if (literalVersion !== 0) {
    assertAddressAllowed(hostname, options.allowPrivate);
    return url;
  }

  let addresses: { address: string }[];
  try {
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw ApiError.badRequest('unresolvable_url', 'The webhook hostname could not be resolved');
  }
  if (addresses.length === 0) {
    throw ApiError.badRequest('unresolvable_url', 'The webhook hostname could not be resolved');
  }
  if (!options.allowPrivate) {
    for (const entry of addresses) {
      assertAddressAllowed(entry.address, false);
    }
  }

  return url;
}

function normalizeHostname(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, '').toLowerCase();
}

function isLocalHostname(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  );
}

function assertAddressAllowed(address: string, allowPrivate: boolean): void {
  if (allowPrivate) {
    if (isUnspecified(address) || isMulticast(address)) {
      throw ApiError.badRequest(
        'private_network_blocked',
        'That address is not a valid webhook target',
      );
    }
    return;
  }
  if (isPrivateAddress(address)) {
    throw ApiError.badRequest(
      'private_network_blocked',
      'Webhook targets must not resolve to private or reserved addresses',
    );
  }
}

function isPrivateAddress(address: string): boolean {
  if (isIPv4(address)) {
    return isPrivateIPv4(address);
  }
  return isPrivateIPv6(address);
}

function isIPv4(address: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(address);
}

function isPrivateIPv4(address: string): boolean {
  const octets = address.split('.').map(Number);
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part > 255)) {
    return true;
  }
  const [a = 0, b = 0] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && (b === 51 || b === 100)) return true;
  if (a === 203 && b === 0 && octets[2] === 113) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIPv6(address: string): boolean {
  const lower = address.toLowerCase();
  const mapped = lower.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped?.[1]) {
    return isPrivateIPv4(mapped[1]);
  }
  if (lower === '::1' || lower === '::') return true;
  if (/^f[cd][0-9a-f]{2}:/.test(lower)) return true;
  if (/^fe[89ab][0-9a-f]:/.test(lower)) return true;
  if (/^ff[0-9a-f]{2}:/.test(lower)) return true;
  if (lower.startsWith('2001:db8:')) return true;
  return false;
}

function isUnspecified(address: string): boolean {
  return address === '0.0.0.0' || address === '::';
}

function isMulticast(address: string): boolean {
  if (isIPv4(address)) {
    return Number(address.split('.')[0]) >= 224;
  }
  return address.toLowerCase().startsWith('ff');
}
