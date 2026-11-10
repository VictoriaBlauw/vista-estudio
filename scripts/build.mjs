import {build} from 'esbuild';import fs from 'node:fs/promises';
await build({entryPoints:['src/worker.js'],bundle:true,format:'esm',platform:'browser',target:'es2022',outfile:'dist/server/index.js'});

import {readWorkbook} from '../src/catalog.js';
const seed=readWorkbook(new Uint8Array(await fs.readFile('dist/client/assets/Vista_Catalogo_Web.xlsx')));await fs.writeFile('dist/client/catalog-seed.json',JSON.stringify(seed));
