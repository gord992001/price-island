import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('generated',{recursive:true});
await build({entryPoints:['client/auth-client.js'],outfile:'generated/drive-auth.js',bundle:true,minify:true,format:'esm',platform:'browser',target:'es2022'});
