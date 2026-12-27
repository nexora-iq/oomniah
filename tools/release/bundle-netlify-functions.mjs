import { isBuiltin } from 'node:module';
import { resolve } from 'node:path';
import { rolldown } from 'rolldown';

for (const [name, source] of Object.entries({
 'production-operations': 'production-operations.ts',
 'push-delivery': 'push-delivery.mjs',
})) {
 const bundle = await rolldown({input: resolve('netlify/functions', source), platform: 'node'});
 try {
  const {output} = await bundle.generate({format: 'esm'});
  const [entry] = output;
  if(output.length!==1||entry.type!=='chunk'||!entry.isEntry||entry.imports.some(id=>!isBuiltin(id))){
   throw Error(`Netlify function ${name} must be a standalone Node bundle`);
  }
  await bundle.write({file: resolve('.local-development/netlify-functions', name+'.mjs'), format: 'esm'});
 } finally {
  await bundle.close();
 }
}
