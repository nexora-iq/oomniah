import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { rolldown } from 'rolldown';

const root = resolve('.local-development/cloudflare-functions');
const functions = resolve('supabase/functions');
await mkdir(resolve(root, 'supabase'), { recursive: true });
await writeFile(resolve(root, 'supabase/config.toml'), await readFile('supabase/config.toml'));

for (const name of await readdir(functions)) {
  const entry = resolve(functions, name, 'index.ts');
  const source = await readFile(entry, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  });
  if (!source.includes('hostedRequestEnv')) continue;

  const bundle = await rolldown({
    input: entry,
    platform: 'neutral',
    external: id => !id.startsWith('.') && !id.startsWith('/') && !/^[A-Za-z]:[\\/]/.test(id),
  });
  try {
    const { output } = await bundle.generate({ format: 'esm', codeSplitting: false });
    if (output.length !== 1 || output[0].type !== 'chunk' || !output[0].isEntry) {
      throw new Error(`Expected a single bundled Edge Function for ${name}`);
    }
    const folder = resolve(root, 'supabase/functions', name);
    await mkdir(folder, { recursive: true });
    await writeFile(resolve(folder, 'index.ts'), output[0].code);
    for (const file of ['deno.json', 'import_map.json', 'deno.lock']) {
      const contents = await readFile(resolve(functions, name, file)).catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return null;
      });
      if (contents) await writeFile(resolve(folder, file), contents);
    }
    console.log(name);
  } finally {
    await bundle.close();
  }
}
