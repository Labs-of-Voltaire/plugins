import { readFile, writeFile, readdir, lstat, mkdir, mkdtemp, rm, utimes } from 'node:fs/promises';
import { resolve, dirname, join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const toolkitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const schemaDirectory = join(toolkitRoot, 'schemas');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fail = message => { throw new Error(message); };
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const plainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keys = (value, allowed, label) => { if (!plainObject(value) || Object.keys(value).some(key => !allowed.includes(key))) fail('Check ' + label + ' fields.'); };
export function safePath(value) {
  if (typeof value !== 'string' || value.length > 240 || !value || value.includes('\\') || value.split('/').some(part => !/^[A-Za-z0-9_.-]+$/.test(part) || ['.', '..'].includes(part) || part.startsWith('-'))) fail('Use a plain relative path without traversal, backslashes or option-like names.');
  return value;
}
async function plainPath(root, path, { directory = false } = {}) {
  safePath(path);
  let current = root;
  const rootInfo = await lstat(root);
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) fail('The source root must be a plain directory.');
  const parts = path.split('/');
  for (const [index, part] of parts.entries()) {
    current = join(current, part);
    const info = await lstat(current);
    if (info.isSymbolicLink() || (index < parts.length - 1 || directory ? !info.isDirectory() : !info.isFile())) fail('Only plain files and directories are allowed: ' + path);
  }
  return current;
}
async function ensurePlainDirectory(root, path) {
  safePath(path); let current = root;
  const rootInfo = await lstat(root);
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) fail('The output root must be a plain directory.');
  for (const part of path.split('/')) {
    current = join(current, part);
    let info = await lstat(current).catch(error => error.code === 'ENOENT' ? null : Promise.reject(error));
    if (!info) { await mkdir(current); info = await lstat(current); }
    if (!info.isDirectory() || info.isSymbolicLink()) fail('Output directories must not be symlinks.');
  }
  return current;
}
function httpsOrigin(value) {
  let url; try { url = new URL(value); } catch { fail('Use an HTTPS product origin.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.origin !== value || !url.hostname.includes('.')) fail('Use a canonical HTTPS product origin without credentials or paths.');
  return value;
}
function productUrl(value, origin, label) {
  let url; try { url = new URL(value); } catch { fail('Check the product ' + label + ' URL.'); }
  if (url.origin !== origin || url.protocol !== 'https:' || url.username || url.password) fail('Product links must use the product origin: ' + label);
}
export function checkPublicBytes(bytes, name = 'package member') {
  if (bytes.length > 5_000_000) fail('Public file exceeds the 5 MB limit: ' + name);
  const text = bytes.toString('utf8');
  const secrets = /-----BEGIN (?:[A-Z ]+)?PRIVATE KEY-----|\b(?:sk_live_|rk_live_|sk_test_|gh[pousr]_|github_pat_)[A-Za-z0-9_]{12,}|\bsk-(?:(?:proj|admin)-)?[A-Za-z0-9_-]{20,}|\bAKIA[A-Z0-9]{16}\b|\bAIza[A-Za-z0-9_-]{30,}|\bBearer\s+[A-Za-z0-9_.~+\/-]{12,}|["'](?:clientSecret|client_secret|access_token|refresh_token|api_key|private_key|password_hash|password_digest|password)["']\s*:\s*["'][^"']{4,}/i;
  if (secrets.test(text)) fail('Possible credential in public file: ' + name);
  if (/\.(?:env|pem|key|p12|pfx|sqlite|db|zip|sh|js|mjs|cjs|py)$/i.test(name) || /(?:^|\/)\.env(?:\.|$)/i.test(name)) fail('Unsupported secret or executable file: ' + name);
  if (!['.json', '.md', '.png', '.svg', '.jpg', '.jpeg', '.webp', '.txt'].includes(extname(name).toLowerCase())) fail('Unsupported public file type: ' + name);
  if (/\b(?:eval|exec|spawn)\s*\(|child_process|\$\(|`(?:curl|wget|npx|node|bash)\b|<script\b|<foreignObject\b|\son[a-z]+\s*=|(?:href|src)\s*=\s*["'](?:javascript|data):/i.test(text)) fail('Local execution or active content is not allowed: ' + name);
  if (name.endsWith('.json')) {
    let json; try { json = JSON.parse(text); } catch { fail('Invalid public JSON: ' + name); }
    const visit = value => {
      if (Array.isArray(value)) return value.forEach(visit);
      if (!plainObject(value)) return;
      for (const [key, entry] of Object.entries(value)) {
        if (['hooks', 'command', 'args', 'env', 'apps', 'scripts', 'clientSecret', 'client_secret', 'clientId', 'client_id'].includes(key)) fail('Local commands, app references or fixed client credentials are not allowed: ' + name);
        if (key === 'headers' && (!plainObject(entry) || Object.keys(entry).length)) fail('Fixed headers are not allowed: ' + name);
        visit(entry);
      }
    };
    visit(json);
  }
}

export async function loadSchemas({ directory = schemaDirectory } = {}) {
  const lockBytes = await readFile(await plainPath(directory, 'lock.json'));
  const lock = JSON.parse(lockBytes);
  if (lock.schemaVersion !== 1 || Object.keys(lock.schemas || {}).sort().join(' ') !== 'mcp plugin') fail('Check the pinned schema lock.');
  const ajv = new Ajv({ allErrors: true, strict: false }); addFormats(ajv);
  const validators = {}, hashes = {};
  for (const name of ['plugin', 'mcp']) {
    const entry = lock.schemas[name];
    if (entry.file !== name + '.schema.json' || !new RegExp('^https://agent-plugins\\.org/schemas/\\d+\\.\\d+\\.\\d+/' + name + '\\.schema\\.json$').test(entry.url) || !/^[a-f0-9]{64}$/.test(entry.sha256)) fail('Check the pinned schema source: ' + name);
    const bytes = await readFile(await plainPath(directory, entry.file));
    if (sha(bytes) !== entry.sha256) fail('Pinned schema checksum mismatch: ' + name + '. Runtime downloads are disabled.');
    const schema = JSON.parse(bytes);
    if (schema.$id !== entry.url) fail('Pinned schema identity mismatch: ' + name);
    validators[name] = ajv.compile(schema); hashes[name] = entry.sha256;
  }
  return { validators, hashes };
}

export async function readCatalog({ root = toolkitRoot } = {}) {
  const catalog = JSON.parse(await readFile(await plainPath(resolve(root), 'catalog.json'), 'utf8'));
  keys(catalog, ['schemaVersion', 'publisher', 'products'], 'catalogue');
  keys(catalog.publisher, ['name', 'url'], 'publisher');
  if (catalog.schemaVersion !== 1 || catalog.publisher.name !== 'Voltaire Labs' || catalog.publisher.url !== 'https://voltairelabs.co.uk') fail('The catalogue publisher must be Voltaire Labs at https://voltairelabs.co.uk.');
  if (!Array.isArray(catalog.products) || !catalog.products.length || catalog.products.length > 50) fail('Declare one to fifty products.');
  const slugs = new Set();
  for (const product of catalog.products) {
    keys(product, ['slug', 'displayName', 'version', 'directory', 'origin', 'mcpPath', 'oauthPath', 'baseScopes', 'files', 'openaiMcp'], 'product');
    if (!slugPattern.test(product.slug || '') || slugs.has(product.slug) || product.directory !== 'plugins/' + product.slug || typeof product.displayName !== 'string' || !product.displayName.trim() || product.displayName.length > 60 || !/^\d+\.\d+\.\d+$/.test(product.version || '')) fail('Check the unique stable product identity, directory and version.');
    slugs.add(product.slug); safePath(product.directory); httpsOrigin(product.origin);
    for (const field of ['mcpPath', 'oauthPath']) if (typeof product[field] !== 'string' || !/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(product[field])) fail('Check canonical product endpoint paths.');
    if (!Array.isArray(product.baseScopes) || !product.baseScopes.length || product.baseScopes.length > 8 || new Set(product.baseScopes).size !== product.baseScopes.length || product.baseScopes.some(scope => !/^[a-z][a-z0-9:-]{0,60}$/.test(scope))) fail('Declare explicit minimal base OAuth scopes.');
    if (product.slug === 'oxbridge-tutors' && product.baseScopes.join(' ') !== 'account:read') fail('Oxbridge starts with account:read only.');
    if (!Array.isArray(product.files) || product.files.length < 2 || product.files.length > 50 || new Set(product.files).size !== product.files.length || !product.files.includes('plugin.json') || !product.files.includes('mcp.json')) fail('Declare an exact unique public file allowlist including plugin.json and mcp.json.');
    product.files.forEach(safePath); safePath(product.openaiMcp);
    if (product.files.includes(product.openaiMcp) || product.openaiMcp === 'plugin.json') fail('The OpenAI MCP source must be a distinct source-only file.');
  }
  return catalog;
}

async function sourceSnapshot(root, product) {
  const source = await plainPath(root, product.directory, { directory: true }), snapshots = new Map();
  const walk = async (directory, prefix = '') => {
    for (const entry of await readdir(directory)) {
      const name = prefix ? prefix + '/' + entry : entry; safePath(name);
      const path = join(directory, entry), info = await lstat(path);
      if (info.isSymbolicLink()) fail('Product source must not contain symlinks: ' + name);
      if (info.isDirectory()) { await walk(path, name); continue; }
      if (!info.isFile()) fail('Product source must contain plain files only: ' + name);
      const bytes = await readFile(path); checkPublicBytes(bytes, name); snapshots.set(name, bytes);
      if (snapshots.size > 100) fail('Product source has too many files.');
    }
  };
  await walk(source);
  for (const name of [...product.files, product.openaiMcp]) if (!snapshots.has(name)) fail('Declared product file is missing: ' + name);
  return snapshots;
}
function metadataChecks(plugin, mcp, product, publisher, variant, schemas) {
  if (!schemas.validators.plugin(plugin)) fail('Official plugin schema failed: ' + product.slug);
  const extension = plugin.extensions?.['com.openai'], ui = extension?.interface;
  if (plugin.name !== product.slug || plugin.version !== product.version || plugin.author?.name !== publisher.name || plugin.author?.url !== publisher.url || ui?.developerName !== publisher.name || ui?.displayName !== product.displayName) fail('Product identity and publisher metadata disagree with the catalogue: ' + product.slug);
  productUrl(plugin.homepage, product.origin, 'homepage');
  if (typeof ui.shortDescription !== 'string' || !ui.shortDescription.trim() || ui.shortDescription.length > 30 || typeof ui.longDescription !== 'string' || !ui.longDescription.trim() || ui.longDescription.length > 2000) fail('Check public listing description bounds.');
  for (const field of ['websiteURL', 'supportURL', 'privacyPolicyURL', 'termsOfServiceURL']) productUrl(ui[field], product.origin, field);
  const prompts = typeof ui.defaultPrompt === 'string' ? [ui.defaultPrompt] : ui.defaultPrompt;
  if (!Array.isArray(prompts) || !prompts.length || prompts.length > 3 || prompts.some(value => typeof value !== 'string' || !value.trim() || value.length > 128)) fail('Use one to three starter prompts of at most 128 characters.');
  for (const file of [ui.composerIcon, ui.logo, extension.onboardingSkill]) if (typeof file !== 'string' || !file.startsWith('./') || !product.files.includes(safePath(file.slice(2)))) fail('Declared interface and onboarding assets must be in the public allowlist.');
  const cases = extension.review?.test_cases;
  if (!Array.isArray(cases?.positive) || !Array.isArray(cases?.negative) || cases.positive.length < 1 || cases.negative.length < 1 || (product.slug === 'oxbridge-tutors' && (cases.positive.length !== 5 || cases.negative.length !== 3))) fail('Provide the product review cases (Oxbridge: five positive, three negative).');
  const entries = Object.entries(mcp.mcpServers || {}), server = entries[0]?.[1];
  if (entries.length !== 1 || entries[0][0] !== product.slug || server.type !== 'streamable-http' || server.url !== product.origin + product.mcpPath || Object.keys(server.headers || {}).length) fail('Use only the canonical remote product MCP server without fixed headers.');
  if (variant === 'openai') {
    keys(server.extensions, ['com.openai'], 'MCP extensions'); keys(server.extensions['com.openai'], ['auth'], 'OpenAI server extension');
    const auth = server.extensions['com.openai'].auth;
    keys(auth, ['type', 'client', 'authorizationUrl', 'tokenUrl', 'authorizationServerBase', 'resource', 'baseScopes'], 'OpenAI authentication'); keys(auth.client, ['mode'], 'OpenAI client');
    if (auth.type !== 'mixed' || auth.client.mode !== 'cimd' || auth.authorizationServerBase !== product.origin + product.oauthPath || auth.authorizationUrl !== auth.authorizationServerBase + '/auth' || auth.tokenUrl !== auth.authorizationServerBase + '/token' || auth.resource !== product.origin + product.mcpPath || JSON.stringify(auth.baseScopes) !== JSON.stringify(product.baseScopes)) fail('OpenAI mixed authentication must use canonical product OAuth/resource and minimal base scopes.');
  } else if (server.extensions !== undefined) fail('The portable MCP manifest must not contain platform-specific authentication extensions.');
  const genericMcpValid = schemas.validators.mcp(mcp), genericErrors = structuredClone(schemas.validators.mcp.errors || []);
  let documentedExtensionOnly = false;
  if (!genericMcpValid && variant === 'openai') {
    const portable = structuredClone(mcp); delete portable.mcpServers[product.slug].extensions;
    documentedExtensionOnly = schemas.validators.mcp(portable) && genericErrors.some(error => error.keyword === 'additionalProperties' && error.params.additionalProperty === 'extensions' && error.instancePath === '/mcpServers/' + product.slug);
  }
  if (!genericMcpValid && !documentedExtensionOnly) fail('Official MCP schema failed: ' + product.slug);
  return { genericMcpValid, genericErrors, schemaStatus: genericMcpValid ? 'generic-schema-valid' : 'documented-openai-extension-exception',
    ...(documentedExtensionOnly ? { schemaException: 'Generic agent-plugins 1.0.0 rejects the documented OpenAI mixed-auth extensions property. The manifest without that property validates; the full extension is separately checked and retained. This is not a generic schema pass or platform approval.' } : {}),
    schemas: schemas.hashes, platformApproval: 'not performed', allMembersSecretChecked: true };
}
async function inspectProduct({ root, product, publisher, variant, schemas }) {
  if (!['openai', 'portable'].includes(variant)) fail('Use openai or portable.');
  const source = await sourceSnapshot(root, product), members = new Map(product.files.map(name => [name, source.get(name === 'mcp.json' && variant === 'openai' ? product.openaiMcp : name)]));
  if ([...members.values()].reduce((sum, bytes) => sum + bytes.length, 0) > 15_000_000) fail('The public package exceeds 15 MB.');
  const plugin = JSON.parse(members.get('plugin.json')), mcp = JSON.parse(members.get('mcp.json'));
  const claudeFiles = ['.mcp.json', '.claude-plugin/plugin.json'];
  if (claudeFiles.some(name => source.has(name))) {
    if (!claudeFiles.every(name => source.has(name))) fail('Claude compatibility requires both native manifest files.');
    const claude = JSON.parse(source.get(claudeFiles[1])), remote = JSON.parse(source.get(claudeFiles[0]));
    keys(claude, ['name', 'displayName', 'version', 'description', 'author', 'homepage'], 'Claude plugin');
    if (claude.name !== product.slug || claude.displayName !== product.displayName || claude.version !== product.version || claude.author?.name !== publisher.name || claude.author?.url !== publisher.url) fail('Claude identity and publisher must match the catalogue.');
    productUrl(claude.homepage, product.origin, 'Claude homepage');
    keys(remote, ['mcpServers'], 'Claude MCP manifest');
    if (Object.keys(remote.mcpServers || {}).join(' ') !== product.slug) fail('Claude must use only the product server.');
    const server = remote.mcpServers[product.slug]; keys(server, ['type', 'url'], 'Claude remote server');
    if (server.type !== 'http' || server.url !== product.origin + product.mcpPath) fail('Claude must use the canonical remote HTTP product server.');
  }
  return { members, report: { slug: product.slug, name: product.displayName, version: product.version, variant, files: [...members.keys()], claudeCompatibility: claudeFiles.every(name => source.has(name)) ? 'checked-source-only' : 'not-present', ...metadataChecks(plugin, mcp, product, publisher, variant, schemas) } };
}
export async function validateProduct({ root = toolkitRoot, product, variant = 'openai' }) {
  const catalog = await readCatalog({ root }), entry = catalog.products.find(item => item.slug === (typeof product === 'string' ? product : product?.slug));
  if (!entry) fail('Unknown product.');
  return (await inspectProduct({ root: resolve(root), product: entry, publisher: catalog.publisher, variant, schemas: await loadSchemas() })).report;
}
export async function validateCatalog({ root = toolkitRoot } = {}) {
  const catalog = await readCatalog({ root }), schemas = await loadSchemas(), products = [];
  for (const product of catalog.products) {
    const variants = {};
    for (const variant of ['portable', 'openai']) variants[variant] = (await inspectProduct({ root: resolve(root), product, publisher: catalog.publisher, variant, schemas })).report;
    products.push({ slug: product.slug, name: product.displayName, version: product.version, variants });
  }
  return { publisher: catalog.publisher, products };
}
export async function buildProduct({ root = toolkitRoot, slug, variant = 'openai', outDir = 'artifacts' } = {}) {
  root = resolve(root); safePath(outDir);
  const catalog = await readCatalog({ root }), product = catalog.products.find(item => item.slug === slug);
  if (!product) fail('Unknown product.');
  const { members, report } = await inspectProduct({ root, product, publisher: catalog.publisher, variant, schemas: await loadSchemas() });
  const stage = await mkdtemp(join(tmpdir(), 'voltaire-plugin-'));
  try {
    for (const [name, bytes] of members) { const path = join(stage, name); await mkdir(dirname(path), { recursive: true }); await writeFile(path, bytes, { mode: 0o644 }); await utimes(path, new Date('2000-01-01T00:00:00Z'), new Date('2000-01-01T00:00:00Z')); }
    const archiveName = `${slug}-${product.version}-${variant}.zip`, stagedArchive = join(stage, archiveName);
    execFileSync('zip', ['-q', '-X', stagedArchive, ...members.keys()], { cwd: stage });
    const files = execFileSync('unzip', ['-Z1', stagedArchive], { encoding: 'utf8' }).trim().split('\n');
    if (JSON.stringify(files) !== JSON.stringify([...members.keys()])) fail('Archive members differ from the declared allowlist.');
    for (const [name, bytes] of members) { const archived = execFileSync('unzip', ['-p', stagedArchive, name], { maxBuffer: 6_000_000 }); checkPublicBytes(archived, name); if (!archived.equals(bytes)) fail('Archive content changed: ' + name); }
    const output = await ensurePlainDirectory(root, outDir);
    const archive = join(output, archiveName), receipt = archive.replace(/\.zip$/, '.validation.json');
    for (const path of [archive, receipt]) { const info = await lstat(path).catch(error => error.code === 'ENOENT' ? null : Promise.reject(error)); if (info && (!info.isFile() || info.isSymbolicLink())) fail('Output must be a plain file.'); }
    const bytes = await readFile(stagedArchive), result = { ...report, publisher: catalog.publisher, archive: relative(root, archive), sha256: sha(bytes), builtAt: new Date().toISOString() };
    await writeFile(archive, bytes); await writeFile(receipt, JSON.stringify(result, null, 2) + '\n'); return result;
  } finally { await rm(stage, { recursive: true, force: true }); }
}
