import "./build-studio.mjs";
import {readFile,readdir,mkdir,writeFile,copyFile} from "node:fs/promises";
import {extname} from "node:path";
const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".png":"image/png",".woff":"font/woff",".txt":"text/plain; charset=utf-8"};
const files=(await readdir("dist",{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile()&&types[extname(entry.name)]&&!entry.parentPath.includes("/.openai")&&!entry.parentPath.endsWith("/server"));
const assets={};
for(const file of files) {
  const source=file.parentPath+"/"+file.name;
  assets["/"+source.replace(/^dist\//,"")]=[types[extname(file.name)],(await readFile(source)).toString("base64")];
}
const sample=JSON.parse(await readFile('assets/studio/sample.json','utf8'));
sample.fileBase64=(await readFile('assets/studio/mouse-pad.gwmockup')).toString('base64');
sample.thumbnailBase64=(await readFile('assets/studio/mouse-pad.png')).toString('base64');
const {build}=await import("esbuild");
const operations=await build({entryPoints:["worker/operations.js"],bundle:true,format:"iife",globalName:"GowaakOps",write:false,target:"es2022"});
const code=operations.outputFiles[0].text+"\n"+(await readFile("worker/studio.js","utf8"))+"\n"+(await readFile("worker/index.js","utf8"));
await mkdir("dist/server",{recursive:true});
await writeFile("dist/server/index.js","const ASSETS = "+JSON.stringify(assets)+";\nconst STUDIO_SAMPLE = "+JSON.stringify(sample)+";\n"+code);
