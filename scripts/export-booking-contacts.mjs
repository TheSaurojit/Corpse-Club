import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Pool } from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const defaultOutDir = path.join(projectRoot, 'exports');

const BLOCKED_NUMBERS = new Set(['1234567890', '0123456789', '9876543210']);
const CHUNK_SIZE = 20;

export function normalizePhone(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.trim().replace(/[\s\-().]/g, '');

  if (cleaned.startsWith('+91')) {
    cleaned = cleaned.slice(3);
  } else if (cleaned.startsWith('+')) {
    return null; // Non-+91 international number
  } else if (cleaned.length === 12 && cleaned.startsWith('91')) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.length === 11 && cleaned.startsWith('0')) {
    cleaned = cleaned.slice(1);
  }

  if (!/^\d{10}$/.test(cleaned)) return null;
  if (BLOCKED_NUMBERS.has(cleaned) || /^(\d)\1{9}$/.test(cleaned)) return null;

  return `+91${cleaned}`;
}

export function buildUniqueContacts(rows, limit = Infinity) {
  const seen = new Set();
  const contacts = [];

  for (const row of rows) {
    const phone = normalizePhone(row.customer_phone);
    if (!phone || seen.has(phone)) continue;
    seen.add(phone);
    contacts.push({ name: `Booking ${contacts.length + 1}`, phone });
    if (contacts.length >= limit) break;
  }

  return contacts;
}

export function toGoogleContactsCsv(chunk) {
  const header = 'Name,Phone 1 - Type,Phone 1 - Value';
  const lines = chunk.map((c) => `${c.name},Mobile,${c.phone}`);
  return `${[header, ...lines].join('\n')}\n`;
}

export function writeContactChunks(contacts, outDir = defaultOutDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const writtenFiles = [];

  for (let i = 0; i < contacts.length; i += CHUNK_SIZE) {
    const chunk = contacts.slice(i, i + CHUNK_SIZE);
    const fileIndex = Math.floor(i / CHUNK_SIZE) + 1;
    const filePath = path.join(outDir, `booking-${fileIndex}.csv`);
    fs.writeFileSync(filePath, toGoogleContactsCsv(chunk), 'utf8');
    writtenFiles.push({ filePath, count: chunk.length, first: chunk[0].name, last: chunk[chunk.length - 1].name });
  }

  return writtenFiles;
}

function runSelfTest() {
  assert.equal(normalizePhone('+919874561230'), '+919874561230');
  assert.equal(normalizePhone('+91 98745-61230'), '+919874561230');
  assert.equal(normalizePhone('9874561230'), '+919874561230');
  assert.equal(normalizePhone('09874561230'), '+919874561230');
  assert.equal(normalizePhone('919874561230'), '+919874561230');
  assert.equal(normalizePhone('1234567890'), null);
  assert.equal(normalizePhone('+911234567890'), null);
  assert.equal(normalizePhone('9999999999'), null);
  assert.equal(normalizePhone('12345'), null);

  const sampleRows = Array.from({ length: 25 }, (_, i) => ({
    customer_phone: `98000000${String(i).padStart(2, '0')}`,
  }));
  sampleRows.splice(2, 0, { customer_phone: '1234567890' }, { customer_phone: '+919800000000' });

  const contacts = buildUniqueContacts(sampleRows);
  assert.equal(contacts.length, 25);
  assert.equal(contacts[0].name, 'Booking 1');
  assert.equal(contacts[19].name, 'Booking 20');
  assert.equal(contacts[20].name, 'Booking 21');

  const csv = toGoogleContactsCsv(contacts.slice(0, 2));
  assert.equal(
    csv,
    'Name,Phone 1 - Type,Phone 1 - Value\nBooking 1,Mobile,+919800000000\nBooking 2,Mobile,+919800000001\n'
  );
  console.log('Self-test passed.');
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has('--test')) {
    runSelfTest();
    return;
  }

  dotenv.config({ path: path.join(projectRoot, '.env') });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is missing in corpseclubbb/.env');
  }

  const fetchAll = args.has('--all');
  const limit = fetchAll ? Infinity : CHUNK_SIZE;
  const pool = new Pool({ connectionString });

  try {
    // In test mode, fetch a small buffer so filtering/dedup still yields 20 unique contacts.
    const sql = fetchAll
      ? 'SELECT customer_phone FROM bookings ORDER BY created_at ASC'
      : 'SELECT customer_phone FROM bookings ORDER BY created_at ASC LIMIT 200';

    const { rows } = await pool.query(sql);
    const contacts = buildUniqueContacts(rows, limit);
    const files = writeContactChunks(contacts);

    console.log(`Fetched ${rows.length} booking row(s), exported ${contacts.length} unique contact(s):`);
    for (const f of files) {
      console.log(`- ${f.filePath} (${f.count} contacts: ${f.first} .. ${f.last})`);
    }
  } finally {
    await pool.end();
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
