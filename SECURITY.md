# Security policy

## Supported versions

This project is pre-1.0 and testnet-focused. Security fixes are applied to `main`.

## Reporting

Please report vulnerabilities privately through GitHub Security Advisories for this repository.
Do not open a public issue with exploit details.

## Built-in protections

- Tenant API keys are HMAC-SHA256 hashed with a server-side pepper and shown once.
- Admin provisioning and simulation use a separate token.
- Webhook secrets are AES-256-GCM encrypted at rest.
- Signature verification is timing-safe and rejects stale timestamps.
- Outbound webhook URLs are checked against private, loopback, link-local, and metadata ranges.
- The HTTP client does not follow redirects automatically.
- Responses are wrapped, helmet is enabled, and rate limiting is applied to API routes.

## Deployment expectations

Operators must provide fresh secrets, TLS, network restrictions for admin routes, and backups.
The local development flags `ALLOW_PRIVATE_WEBHOOKS` and `ALLOW_HTTP_WEBHOOKS` must remain false
outside development.
