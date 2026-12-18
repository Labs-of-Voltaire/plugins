import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,writeFile,readdir,mkdir,rm,symlink,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {syncProduct} from '../tools/sync-product.mjs';
import {checkPublicTree} from '../tools/check-public-tree.mjs';
import {toolkitRoot} from '../tools/lib.mjs';

async function fixture(t){
  const base=await mkdtemp(join(tmpdir(),'voltaire-sync-test-'));
  t.after(()=>rm(base,{recursive:true,force:true}));
  const root=join(base,'catalogue');
  await cp(toolkitRoot,root,{recursive:true,filter:path=>{const rel=relative(toolkitRoot,path).split('\\').join('/');return !/^(?:node_modules|artifacts|\.git|\.sync-[^/]+)(?:\/|$)/.test(rel);}});
  const source=join(base,'private-app-export');await cp(join(root,'plugins/oxbridge-tutors'),source,{recursive:true});
  return {root,source,product:join(root,'plugins/oxbridge-tutors')};
}
async function fingerprint(directory){
  const hash=createHash('sha256');
  const visit=async(path,prefix='')=>{for(const entry of (await readdir(path,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const name=prefix+entry.name;if(entry.isDirectory())await visit(join(path,entry.name),name+'/');else{hash.update(name);hash.update(await readFile(join(path,entry.name)));}}};
  await visit(directory);return hash.digest('hex');
}

test('sync imports only the declared public export and preserves private application extras outside the catalogue',async t=>{
  const f=await fixture(t);
  await writeFile(join(f.source,'.env'),'PRIVATE_EXPORT_ONLY=true\n');
  await writeFile(join(f.source,'customers.csv'),'name,email\nSample,private@example.invalid\n');
  await mkdir(join(f.source,'private'));await writeFile(join(f.source,'private/reviewer.json'),'DO NOT EXPORT');
  const result=await syncProduct({slug:'oxbridge-tutors',source:f.source,root:f.root});
  assert.equal(result.version,'1.4.0');assert.equal(result.files.length,10);
  assert.equal(result.publication,'not performed');
  for(const file of ['.env','customers.csv','private'])assert.ok(!(await readdir(f.product)).includes(file));
  const plugin=JSON.parse(await readFile(join(f.product,'plugin.json'),'utf8'));
  assert.equal(plugin.author.name,'Voltaire Labs');assert.equal(plugin.extensions['com.openai'].interface.displayName,'Oxbridge Tutors');
  assert.equal((await checkPublicTree({root:f.root})).result,'passed');
  assert.ok(!(await readdir(f.root)).some(name=>name.startsWith('.sync-')));
});

test('submitted release keeps its own scan results separate from previous approval and publication',async()=>{
  const catalog=JSON.parse(await readFile(join(toolkitRoot,'catalog.json'),'utf8'));
  const product=catalog.products.find(product=>product.slug==='oxbridge-tutors');
  const state=JSON.parse(await readFile(join(toolkitRoot,'publishing/oxbridge-tutors.json'),'utf8'));
  assert.equal(product.version,'1.4.0');assert.equal(state.version,product.version);
  assert.equal(state.openai.historicalDraft.version,'1.2.0');
  assert.equal(state.openai.historicalDraft.status,'uploaded-not-submitted');
  assert.equal(state.openai.historicalDraft.scanVersion,state.openai.historicalDraft.version);
  assert.deepEqual(state.openai.previousApproval,{version:'1.3.2',status:'approved',date:'2026-12-17'});
  const submitted=state.openai.preparedPackage;
  assert.equal(submitted.version,product.version);
  assert.equal(submitted.status,'submitted');
  assert.equal(submitted.submittedOn,'2026-12-18');
  assert.match(submitted.sha256,/^[a-f0-9]{64}$/);
  assert.equal(submitted.portalValidation,'non-blocking-finding');
  assert.equal(submitted.toolsDiscovered,75);
  assert.match(state.openai.scanStatusNote,/get_my_pro/);
  assert.equal(state.openai.status,'in-review');
  assert.deepEqual(state.openai.remaining,['review-decision','publication']);
  assert.equal(state.claude.status,'not-submitted');
  assert.equal(state.openai.publicInstallUrl,null);
  assert.equal(state.claude.publicInstallUrl,null);
});

test('failed or unsafe imports leave the existing published product bytes untouched',async t=>{
  for(const mode of ['symlink','wrong-publisher','embedded-token'])await t.test(mode,async t=>{
    const f=await fixture(t),before=await fingerprint(f.product);
    if(mode==='symlink'){
      const outside=join(f.root,'outside.png');await writeFile(outside,'PRIVATE SAMPLE');
      await unlink(join(f.source,'assets/icon.png'));await symlink(outside,join(f.source,'assets/icon.png'));
    }else if(mode==='wrong-publisher'){
      const path=join(f.source,'plugin.json'),plugin=JSON.parse(await readFile(path,'utf8'));plugin.author.name='Another owner';await writeFile(path,JSON.stringify(plugin));
    }else{
      await writeFile(join(f.source,'skills/start/SKILL.md'),'Unexpected credential '+'sk_'+'live_'+'a'.repeat(32));
    }
    await assert.rejects(syncProduct({slug:'oxbridge-tutors',source:f.source,root:f.root}));
    assert.equal(await fingerprint(f.product),before);
    assert.ok(!(await readdir(f.root)).some(name=>name.startsWith('.sync-')));
  });
});

test('public repository guard rejects accidental application exports and invented directory publication',async t=>{
  for(const mode of ['private-file','false-listing','wrong-marketplace','raw-openai-key','missing-policy','missing-licence'])await t.test(mode,async t=>{
    const f=await fixture(t);
    if(mode==='private-file')await writeFile(join(f.root,'customer-export.csv'),'private sample data');
    else if(mode==='false-listing'){
      const path=join(f.root,'publishing/oxbridge-tutors.json'),state=JSON.parse(await readFile(path,'utf8'));state.openai.publicInstallUrl='https://chatgpt.com/plugins/example';await writeFile(path,JSON.stringify(state));
    }else if(mode==='wrong-marketplace'){
      const path=join(f.root,'.claude-plugin/marketplace.json'),market=JSON.parse(await readFile(path,'utf8'));market.plugins[0].source='../private-app';await writeFile(path,JSON.stringify(market));
    }else if(mode==='raw-openai-key'){
      await writeFile(join(f.root,'README.md'),'Credential-shaped sample '+'sk-'+'proj-'+'x'.repeat(40));
    }else if(mode==='missing-licence'){
      await unlink(join(f.root,'licenses/agent-plugins-APACHE-2.0.txt'));
    }else{
      const path=join(f.root,'.agents/plugins/marketplace.json'),market=JSON.parse(await readFile(path,'utf8'));delete market.plugins[0].policy;await writeFile(path,JSON.stringify(market));
    }
    await assert.rejects(checkPublicTree({root:f.root}));
  });
});
