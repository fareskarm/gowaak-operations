import {build} from 'esbuild';
await build({entryPoints:{studio:'src/studio/index.js','studio-psd-worker':'src/studio/psd-worker.js'},outdir:'dist',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'linked'});
