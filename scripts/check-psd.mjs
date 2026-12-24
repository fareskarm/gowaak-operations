// Local regression runner. Pass original PSD paths; files are never added to source.
import {readFile} from 'node:fs/promises';
import {createCanvas,ImageData} from 'canvas';
import {convert} from '../src/studio/psd-worker.js';
import {detectTemplate,configurationFor,inspectTemplate} from '../src/studio/inspection.js';
globalThis.document={createElement:()=>{const c=createCanvas(1,1);c.toBlob=callback=>callback(new Blob([c.toBuffer('image/png')],{type:'image/png'}));return c;}};globalThis.ImageData=ImageData;
for(const path of process.argv.slice(2)){const bytes=await readFile(path),doc=await convert(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),1200);const detected=detectTemplate(doc),config=configurationFor(doc,detected.mapping);const report=await inspectTemplate(doc,config.mapping);console.log(JSON.stringify({path,preview:[doc.width,doc.height],mapping:config.mapping,independentAreas:new Set(Object.values(config.links)).size,variants:config.variants.length,report}));}
