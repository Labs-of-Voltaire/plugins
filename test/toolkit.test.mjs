import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink, rename, cp, lstat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { validateCatalog, buildProduct, safePath, checkPublicBytes, loadSchemas, toolkitRoot } from '../tools/lib.mjs';

const publisher = { name: 'Voltaire Labs', url: 'https://voltairelabs.co.uk' };
const files = ['plugin.json', 'mcp.json', 'README.md', 'assets/icon.png', 'assets/brand-mark.svg', 'skills/start/SKILL.md', 'skills/find-tutors/SKILL.md'];
async function json(path, value) { await mkdir(dirname(path), { recursive: true }); await writeFile(path, JSON.stringify(value, null, 2) + '\n'); }
async function fixture(t, { second = false } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'plugin-toolkit-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const products = [];
  for (const [slug, displayName] of [['fixture-school', 'Fixture School'], ...(second ? [['fixture-music', 'Fixture Music']] : [])]) {
    const origin = 'https://' + slug + '.example.test', product = { slug, displayName, version: '1.2.3', directory: 'plugins/' + slug, origin, mcpPath: '/mcp', oauthPath: '/oauth', baseScopes: ['account:read'], files, openaiMcp: 'mcp.openai.json' };
    const source = join(root, product.directory);
    const plugin = { $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', name: slug, version: product.version, description: 'Private packaging fixture.', author: publisher, homepage: origin + '/assistants', extensions: { 'com.openai': {
      interface: { displayName, developerName: publisher.name, shortDescription: 'Fixture connection', longDescription: 'Fixture listing for packaging tests only.', websiteURL: origin + '/assistants', supportURL: origin + '/contact', privacyPolicyURL: origin + '/privacy', termsOfServiceURL: origin + '/terms', defaultPrompt: ['Find something useful.'], composerIcon: './assets/icon.png', logo: './assets/brand-mark.svg' },
      onboardingSkill: './skills/start/SKILL.md', review: { test_cases: { positive: [{ description: 'Read public fixture.' }], negative: [{ description: 'Do not send anything.' }] } },
    } } };
    const mcp = { $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json', mcpServers: { [slug]: { type: 'streamable-http', url: origin + '/mcp' } } };
    const openai = structuredClone(mcp); openai.mcpServers[slug].extensions = { 'com.openai': { auth: { type: 'mixed', client: { mode: 'cimd' }, authorizationUrl: origin + '/oauth/auth', tokenUrl: origin + '/oauth/token', authorizationServerBase: origin + '/oauth', resource: origin + '/mcp', baseScopes: ['account:read'] } } };
    await json(join(source, 'plugin.json'), plugin); await json(join(source, 'mcp.json'), mcp); await json(join(source, 'mcp.openai.json'), openai);
    for (const file of files.filter(file => !file.endsWith('.json'))) { await mkdir(dirname(join(source, file)), { recursive: true }); await writeFile(join(source, file), file.endsWith('.svg') ? '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h2"/></svg>' : file.endsWith('.png') ? Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]) : 'Public fixture text.'); }
    await json(join(source, '.claude-plugin/plugin.json'), { name: slug, displayName, version: product.version, description: 'Private fixture.', author: publisher, homepage: origin + '/assistants' });
    await json(join(source, '.mcp.json'), { mcpServers: { [slug]: { type: 'http', url: origin + '/mcp' } } });
    products.push(product);
  }
  const catalog = { schemaVersion: 1, publisher, products }; await json(join(root, 'catalog.json'), catalog);
  return { root, catalog, product: products[0], source: join(root, products[0].directory) };
}

test('two private fixture brands validate offline and build exactly their own reviewed portable/OpenAI files', async t => {
  const f = await fixture(t, { second: true });
  const originalFetch = globalThis.fetch; globalThis.fetch = () => { throw new Error('Runtime network must not be used.'); }; t.after(() => { globalThis.fetch = originalFetch; });
  const validation = await validateCatalog({ root: f.root });
  assert.deepEqual(validation.publisher, publisher); assert.equal(validation.products.length, 2);
  for (const product of validation.products) {
    assert.equal(product.variants.portable.genericMcpValid, true);
    assert.equal(product.variants.openai.genericMcpValid, false);
    assert.equal(product.variants.openai.schemaStatus, 'documented-openai-extension-exception');
    assert.match(product.variants.openai.schemaException, /not a generic schema pass/);
    assert.equal(product.variants.openai.claudeCompatibility, 'checked-source-only');
    for (const variant of ['portable', 'openai']) {
      const built = await buildProduct({ root: f.root, slug: product.slug, variant });
      assert.deepEqual(built.files, files); assert.match(built.sha256, /^[a-f0-9]{64}$/);
      const entries = execFileSync('unzip', ['-Z1', join(f.root, built.archive)], { encoding: 'utf8' }).trim().split('\n');
      assert.deepEqual(entries, files); assert.ok(!entries.includes('.mcp.json')); assert.ok(!entries.includes('mcp.openai.json'));
      const server = JSON.parse(execFileSync('unzip', ['-p', join(f.root, built.archive), 'mcp.json'], { encoding: 'utf8' })).mcpServers[product.slug];
      assert.equal(server.url, 'https://' + product.slug + '.example.test/mcp');
      assert.equal(Boolean(server.extensions), variant === 'openai');
    }
  }
});

test('traversal, absolute paths, option names, duplicate members and output symlinks are rejected', async t => {
  for (const path of ['../outside', '/tmp/escape', 'assets/../../escape', 'assets\\escape', 'a//b', 'a/./b', '-option', 'a/-option', 'a\0b']) assert.throws(() => safePath(path));
  const f = await fixture(t);
  f.catalog.products[0].files = [...files, files[0]]; await json(join(f.root, 'catalog.json'), f.catalog);
  await assert.rejects(() => validateCatalog({ root: f.root }), /unique public file allowlist/);
  f.catalog.products[0].files = files; await json(join(f.root, 'catalog.json'), f.catalog);
  const outside = await mkdtemp(join(tmpdir(), 'plugin-output-test-')); t.after(() => rm(outside, { recursive: true, force: true }));
  await symlink(outside, join(f.root, 'linked-output'));
  await assert.rejects(() => buildProduct({ root: f.root, slug: f.product.slug, outDir: 'linked-output/new-directory' }), /symlinks/);
  await assert.rejects(() => lstat(join(outside, 'new-directory')), error => error.code === 'ENOENT');
});

test('symlinks in a file, parent directory or source-only extra cannot enter validation or archives', async t => {
  for (const attack of ['file', 'directory', 'extra']) {
    const f = await fixture(t), target = join(f.root, 'harmless-fixture.txt'); await writeFile(target, 'Harmless outside text.');
    if (attack === 'file') { await rm(join(f.source, 'README.md')); await symlink(target, join(f.source, 'README.md')); }
    if (attack === 'directory') { await rename(join(f.source, 'assets'), join(f.root, 'outside-assets')); await symlink(join(f.root, 'outside-assets'), join(f.source, 'assets')); }
    if (attack === 'extra') await symlink(target, join(f.source, 'extra.txt'));
    await assert.rejects(() => validateCatalog({ root: f.root }), /symlinks/);
    await assert.rejects(() => buildProduct({ root: f.root, slug: f.product.slug }), /symlinks/);
  }
});

test('credential checks inspect every member including asset metadata and source-only compatibility files', async t => {
  for (const parts of [['sk', 'proj'], ['sk', 'admin'], ['sk']]) {
    const fakeOpenAiKey = parts.join('-') + '-' + 'FAKEONLY'.repeat(8);
    assert.throws(() => checkPublicBytes(Buffer.from('In-memory fixture metadata ' + fakeOpenAiKey), 'fixture.txt'), /Possible credential/);
  }
  const fake = ['sk', 'live', 'FAKE_FIXTURE_NOT_A_REAL_CREDENTIAL'].join('_');
  for (const file of ['README.md', 'assets/icon.png', 'skills/find-tutors/SKILL.md', '.mcp.json']) {
    const f = await fixture(t);
    if (file === '.mcp.json') await json(join(f.source, file), { token: fake });
    else await writeFile(join(f.source, file), Buffer.from('Fixture asset metadata ' + fake));
    await assert.rejects(() => validateCatalog({ root: f.root }), /Possible credential/);
  }
  for (const json of [{ command: 'fixture-command' }, { hooks: {} }, { headers: { Authorization: 'fixture-fixed-value' } }, { clientSecret: 'FAKE_ONLY' }]) assert.throws(() => checkPublicBytes(Buffer.from(JSON.stringify(json)), 'fixture.json'));
  assert.throws(() => checkPublicBytes(Buffer.from('<svg onload="fixture()"/>'), 'fixture.svg'), /active content/);
});

test('cross-brand metadata, endpoints, incorrect auth and hidden schema errors never become an extension exception', async t => {
  for (const attack of ['publisher', 'product', 'endpoint', 'authorization', 'token', 'scope', 'extra-property', 'extension', 'claude']) {
    const f = await fixture(t), path = join(f.source, attack === 'claude' ? '.mcp.json' : attack === 'publisher' || attack === 'product' ? 'plugin.json' : 'mcp.openai.json');
    const data = JSON.parse(await readFile(path));
    if (attack === 'publisher') data.author.name = 'Another publisher';
    if (attack === 'product') data.extensions['com.openai'].interface.displayName = 'Another brand';
    if (attack === 'endpoint') data.mcpServers[f.product.slug].url = publisher.url + '/mcp';
    if (attack === 'authorization') delete data.mcpServers[f.product.slug].extensions['com.openai'].auth.authorizationUrl;
    if (attack === 'token') data.mcpServers[f.product.slug].extensions['com.openai'].auth.tokenUrl = publisher.url + '/token';
    if (attack === 'scope') data.mcpServers[f.product.slug].extensions['com.openai'].auth.baseScopes.push('profile:write');
    if (attack === 'extra-property') data.mcpServers[f.product.slug].undocumented = true;
    if (attack === 'extension') data.mcpServers[f.product.slug].extensions['com.other'] = {};
    if (attack === 'claude') data.mcpServers[f.product.slug].url = publisher.url + '/mcp';
    await json(path, data); await assert.rejects(() => validateCatalog({ root: f.root }), undefined, attack);
  }
});

test('pinned schemas cannot be modified silently and missing files do not produce partial archives', async t => {
  const f = await fixture(t), copied = join(f.root, 'schemas'); await cp(join(toolkitRoot, 'schemas'), copied, { recursive: true });
  await writeFile(join(copied, 'mcp.schema.json'), '{}');
  await assert.rejects(() => loadSchemas({ directory: copied }), /checksum mismatch/);
  await rm(join(f.source, 'skills/start/SKILL.md'));
  await assert.rejects(() => buildProduct({ root: f.root, slug: f.product.slug }), /missing/);
  await assert.rejects(() => lstat(join(f.root, 'artifacts')), error => error.code === 'ENOENT');
});
