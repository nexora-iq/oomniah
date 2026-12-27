/* Run while the official local site is available on port 5173. */
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {join,resolve,dirname,basename} from 'node:path';
import {browserSession} from '../development/browser-session.mjs';
import {stateDir} from '../development/paths.mjs';
import {LAUNCH_THEMES} from '../../src/theme-management/displayNames.ts';

const browser=await browserSession();
try{
 await browser.call('Page.navigate',{url:'http://127.0.0.1:5173/__preview/brand'});
 await browser.until('document.readyState==="complete"');
 for(const [slug,theme] of Object.entries(LAUNCH_THEMES)){
  const directory=join('public','official','launch-artwork','v1',slug,theme.release);
  await mkdir(directory,{recursive:true});
  for(const [mode,file] of [['catalog','catalog.webp'],['share','share.jpg']]){
   const launch=JSON.stringify({slug,release:theme.release});
   const data=await browser.evaluate(`(async()=>{const {render}=await import('/tools/theme-artwork/compose.mjs');return await render(${launch},${JSON.stringify(mode)});})()`);
   if(!data.startsWith('data:image/'))throw Error('Art render failed for '+slug);
   const bytes=Buffer.from(data.split(',')[1],'base64');
   await writeFile(join(directory,file),bytes);
   console.log(slug,file,bytes.length);
  }
 }
}finally{
 await browser.close();
 const target=resolve(browser.folder);
 if(dirname(target)===resolve(stateDir)&&basename(target).startsWith('browser-review-'))await rm(target,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
