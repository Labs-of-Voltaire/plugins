import {readFile,readdir,lstat} from 'node:fs/promises';
import {resolve,join,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readCatalog,toolkitRoot,validateCatalog} from './lib.mjs';

const secretPattern=/-----BEGIN (?:[A-Z ]+)?PRIVATE KEY-----|\bsk-[A-Za-z0-9_-]{16,}|\b(?:sk_live_|rk_live_|sk_test_|gh[pousr]_|github_pat_)[A-Za-z0-9_]{16,}|\bBearer\s+[A-Za-z0-9_.~+/-]{24,}|\b(?:OPENAI_API_KEY|DATABASE_URL|STRIPE_SECRET_KEY|RESEND_API_KEY)\s*=\s*["']?[^\s"']{12,}/i;
const allowedRoot=/^(?:README\.md|THIRD-PARTY-NOTICES\.md|licenses\/agent-plugins-[A-Z0-9.-]+\.txt|\.gitignore|\.gitattributes|package(?:-lock)?\.json|catalog\.json|docs\/[A-Z0-9-]+\.md|tools\/[a-z0-9-]+\.mjs|test\/[a-z0-9-]+\.test\.mjs|schemas\/(?:lock|plugin\.schema|mcp\.schema)\.json|\.github\/workflows\/[a-z0-9-]+\.ya?ml|\.agents\/plugins\/marketplace\.json|\.claude-plugin\/marketplace\.json)$/;
const sorted=values=>[...values].sort().join('\n');

export async function checkPublicTree({root=toolkitRoot}={}){
  root=resolve(root);const catalog=await readCatalog({root});
  const allowedProducts=new Set();
  for(const product of catalog.products){
    for(const name of [...product.files,product.openaiMcp,'.mcp.json','.claude-plugin/plugin.json'])allowedProducts.add(product.directory+'/'+name);
    allowedProducts.add('publishing/'+product.slug+'.json');
  }
  const files=[];
  const walk=async directory=>{
    for(const name of await readdir(directory)){
      if(directory===root&&(['.git','node_modules','artifacts'].includes(name)||name.startsWith('.sync-')))continue;
      const path=join(directory,name),stat=await lstat(path),rel=relative(root,path).split('\\').join('/');
      if(stat.isSymbolicLink())throw new Error('A public repository path is a symlink: '+rel);
      if(stat.isDirectory()){await walk(path);continue;}
      if(!stat.isFile()||(!allowedRoot.test(rel)&&!allowedProducts.has(rel)))throw new Error('Unexpected file in the public repository: '+rel);
      if(secretPattern.test((await readFile(path)).toString('utf8')))throw new Error('Possible credential in public repository: '+rel);
      files.push(rel);
    }
  };
  await walk(root);
  for(const name of ['THIRD-PARTY-NOTICES.md','licenses/agent-plugins-APACHE-2.0.txt'])if(!files.includes(name))throw new Error('The vendored schemas require their third-party notice and licence: '+name);
  await validateCatalog({root});
  const openai=JSON.parse(await readFile(join(root,'.agents/plugins/marketplace.json'),'utf8'));
  const claude=JSON.parse(await readFile(join(root,'.claude-plugin/marketplace.json'),'utf8'));
  if(openai.name!=='voltaire-labs-plugins'||openai.interface?.displayName!==catalog.publisher.name||claude.name!==openai.name||claude.owner?.name!==catalog.publisher.name)throw new Error('Marketplace publisher identity mismatch.');
  const expected=sorted(catalog.products.map(p=>p.slug));
  for(const market of [openai,claude])if(!Array.isArray(market.plugins)||new Set(market.plugins.map(p=>p.name)).size!==market.plugins.length||sorted(market.plugins.map(p=>p.name))!==expected)throw new Error('Marketplace products must match the catalogue exactly.');
  for(const product of catalog.products){
    const native=openai.plugins.find(p=>p.name===product.slug),other=claude.plugins.find(p=>p.name===product.slug);
    if(native.source?.source!=='local'||native.source?.path!=='./'+product.directory||other.source!=='./'+product.directory)throw new Error('Use only declared local product sources.');
    if(native.policy?.installation!=='AVAILABLE'||native.policy?.authentication!=='ON_USE'||!native.category)throw new Error('Declare available installation and on-use authentication for the marketplace.');
    const status=JSON.parse(await readFile(join(root,'publishing/'+product.slug+'.json'),'utf8'));
    if(status.schemaVersion!==1||status.product!==product.slug||status.version!==product.version||status.publisher!==catalog.publisher.name||new URL(status.setupUrl).origin!==product.origin)throw new Error('Publishing record identity mismatch.');
    for(const [platform,hosts] of [['openai',['chatgpt.com']],['claude',['claude.ai','claude.com']]]){
      const value=status[platform];if(!value||!['not-submitted','draft','in-review','approved','published'].includes(value.status))throw new Error('Use an explicit platform publication state.');
      if(value.publicInstallUrl!==null){const url=new URL(value.publicInstallUrl);if(value.status!=='published'||url.protocol!=='https:'||url.username||url.password||url.port||!hosts.includes(url.hostname))throw new Error('Public install URLs require an actual published platform listing.');}
      else if(value.status==='published')throw new Error('Published records need their actual public installation URL.');
    }
  }
  return {publisher:catalog.publisher.name,products:catalog.products.length,checkedFiles:files.length,result:'passed',platformApproval:'not implied'};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{console.log(JSON.stringify(await checkPublicTree(),null,2));}catch(error){console.error(error.message);process.exitCode=1;}
}
