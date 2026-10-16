import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const examplePath = resolve(root, '.env.example');
const envPath = resolve(root, '.env');

if (existsSync(envPath)) {
  console.log('.env already exists; leaving it untouched.');
  process.exit(0);
}

const pepper = randomBytes(32).toString('hex');
const encryptionKey = randomBytes(32).toString('base64');
const adminToken = `admin_${randomBytes(24).toString('hex')}`;

const content = readFileSync(examplePath, 'utf8')
  .replace('API_KEY_PEPPER=replace-me-with-a-long-random-string', `API_KEY_PEPPER=${pepper}`)
  .replace(
    'ENCRYPTION_KEY=replace-me-with-base64-encoded-32-bytes',
    `ENCRYPTION_KEY=${encryptionKey}`,
  )
  .replace('ADMIN_TOKEN=replace-me-with-a-long-random-admin-token', `ADMIN_TOKEN=${adminToken}`);

writeFileSync(envPath, content, { mode: 0o600 });

console.log('Created .env with fresh local-development secrets.');
console.log(`Admin token: ${adminToken}`);
console.log('Keep .env private. It is ignored by git.');
