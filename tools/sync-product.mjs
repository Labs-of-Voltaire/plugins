import {readFile,writeFile,copyFile,lstat,mkdir,mkdtemp,rename,rm} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readCatalog,safePath,checkPublicBytes,validateProduct,toolkitRoot} from './lib.mjs';

const compatibilityFiles=['.claude-plugin/plugin.json','.mcp.json'];
async function checkedFile(root,name){
  safePath(name);let path=root;
  if(!(await lstat(root)).isDirectory()||(await lstat(root)).isSymbolicLink())throw new Error('The export root must be a plain directory.');
  for(const [index,part] of name.split('/').entries()){
    path=join(path,part);const stat=await lstat(path);
    if(stat.isSymbolicLink()||(index===name.split('/').length-1?!stat.isFile():!stat.isDirectory()))throw new Error('The export must contain only plain files and directories: '+name);
  }
  return path;
}

export async function syncProduct({slug,source,root=toolkitRoot}){
  if(typeof source!=='string'||!source.trim())throw new Error('Supply the reviewed export directory.');
  root=resolve(root);source=resolve(source);
  const catalog=await readCatalog({root}),product=catalog.products.find(item=>item.slug===slug);
  if(!product)throw new Error('Choose a product already declared in catalog.json.');
  const target=resolve(root,product.directory);
  if(source===target)throw new Error('The source must be the separate reviewed product export.');
  const files=[...new Set([...product.files,product.openaiMcp,...compatibilityFiles])];
  const stage=await mkdtemp(join(root,'.sync-'));
  let oldMoved=false,newMoved=false,preserveStage=false;
  const stagedProduct=join(stage,product.directory),backup=join(stage,'previous-product');
  try{
    await writeFile(join(stage,'catalog.json'),JSON.stringify(catalog));
    for(const name of files){
      const from=await checkedFile(source,name),bytes=await readFile(from);
      checkPublicBytes(bytes,name);
      const to=join(stagedProduct,name);await mkdir(dirname(to),{recursive:true});await copyFile(from,to);
    }
    // Validate the copied snapshot, not a source that could have changed mid-copy.
    for(const variant of ['portable','openai'])await validateProduct({root:stage,product:slug,variant});
    const parent=join(root,'plugins');
    await mkdir(parent,{recursive:true});
    const parentStat=await lstat(parent);if(parentStat.isSymbolicLink()||!parentStat.isDirectory())throw new Error('The product destination must be a plain directory.');
    let exists=false;try{const stat=await lstat(target);if(stat.isSymbolicLink()||!stat.isDirectory())throw new Error('Refusing an unsafe product destination.');exists=true;}catch(error){if(error.code!=='ENOENT')throw error;}
    if(exists){await rename(target,backup);oldMoved=true;}
    await rename(stagedProduct,target);newMoved=true;
    return {product:slug,version:product.version,publisher:catalog.publisher.name,files,validation:'passed',publication:'not performed'};
  }catch(error){
    if(oldMoved&&!newMoved){
      try{await rename(backup,target);}catch{
        preserveStage=true;
        throw new Error('Import failed and the previous product could not be restored. Its backup is retained at '+backup+'.');
      }
    }
    throw error;
  }finally{if(!preserveStage)await rm(stage,{recursive:true,force:true});}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [slug,source,...extra]=process.argv.slice(2);
  try{if(!slug||!source||extra.length)throw new Error('Use sync-product.mjs <product-slug> <reviewed-export-directory>.');console.log(JSON.stringify(await syncProduct({slug,source}),null,2));}
  catch(error){console.error(error.message);process.exitCode=1;}
}
