import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

if (process.argv.length !== 3 || process.argv[2] !== '--download') throw new Error('Explicit schema installation only: node tools/update-schemas.mjs --download. Review lock.json URLs and checksums before updating them.');
const directory = new URL('../schemas/', import.meta.url);
const lock = JSON.parse(await readFile(new URL('lock.json', directory), 'utf8'));
const pending = await Promise.all(Object.entries(lock.schemas).map(async ([name, entry]) => {
  if (!['plugin', 'mcp'].includes(name) || entry.file !== name + '.schema.json' || !new RegExp('^https://agent-plugins\\.org/schemas/\\d+\\.\\d+\\.\\d+/' + name + '\\.schema\\.json$').test(entry.url) || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error('Invalid pinned schema source.');
  const response = await fetch(entry.url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Could not download the pinned ' + name + ' schema.');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 1_000_000 || createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error('Schema checksum mismatch: ' + name + '. No schema files were changed. Review upstream changes explicitly.');
  JSON.parse(bytes.toString('utf8'));
  return { file: entry.file, bytes };
}));
for (const entry of pending) await writeFile(new URL(entry.file, directory), entry.bytes);
console.log('Installed both schemas with reviewed pinned checksums. Validation and builds use these local files without network access.');
