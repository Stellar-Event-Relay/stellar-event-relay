import { createServer } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';

const port = Number(process.env.DEMO_RECEIVER_PORT ?? 4000);
const secret = process.env.DEMO_WEBHOOK_SECRET ?? 'whsec_demo_local_development_secret_0001';
const toleranceSeconds = 300;

const server = createServer((req, res) => {
  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    const raw = Buffer.concat(chunks);
    const header = String(req.headers['x-relay-signature'] ?? '');
    const match = /^t=(\d+),v1=([0-9a-f]+)$/.exec(header);

    let valid = false;
    let reason = 'missing signature';

    if (!match) {
      reason = 'malformed signature header';
    } else {
      const timestamp = Number(match[1]);
      const age = Math.abs(Math.floor(Date.now() / 1000) - timestamp);
      if (age > toleranceSeconds) {
        reason = 'stale timestamp';
      } else {
        const expected = createHmac('sha256', secret).update(`${match[1]}.`).update(raw).digest();
        const provided = Buffer.from(match[2], 'hex');
        valid = provided.length === expected.length && timingSafeEqual(provided, expected);
        reason = valid ? 'verified' : 'signature mismatch';
      }
    }

    let event = {};
    try {
      event = JSON.parse(raw.toString('utf8'));
    } catch {
      event = {};
    }

    console.log(
      `${valid ? '✓' : '✗'} ${String(event.type ?? 'unknown')} ` +
        `delivery=${String(req.headers['x-relay-id'] ?? '-')} ` +
        `attempt=${String(req.headers['x-relay-attempt'] ?? '-')} reason=${reason}`,
    );

    res.writeHead(valid ? 200 : 401, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ received: valid, reason }));
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Demo receiver listening on http://127.0.0.1:${port}/webhook`);
  console.log(`Using secret ${secret.slice(0, 12)}… (override with DEMO_WEBHOOK_SECRET)`);
});
