import {createServer} from "node:http";
import {readFile,writeFile,mkdir,stat,readdir,mkdtemp} from "node:fs/promises";
import {Readable} from "node:stream";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {DatabaseSync} from "node:sqlite";
import worker from "../dist/server/index.js";

const sqlite=new DatabaseSync(":memory:");
for(const file of (await readdir("drizzle")).filter(x=>x.endsWith(".sql")).sort())sqlite.exec(await readFile("drizzle/"+file,"utf8"));
const bucketRoot=await mkdtemp(join(tmpdir(),"gowaak-demo-"));
const BUCKET={put:async(key,bytes)=>{const path=bucketRoot+"/"+key;await mkdir(path.slice(0,path.lastIndexOf("/")),{recursive:true});await writeFile(path,bytes);},get:async key=>{try{const bytes=await readFile(bucketRoot+"/"+key);return {body:bytes,size:bytes.length};}catch{return null;}},head:async key=>{try{return {size:(await stat(bucketRoot+"/"+key)).size};}catch{return null;}}};
function statement(sql,params=[]) {
  const stmt=sqlite.prepare(sql);
  return {
    execute:()=>stmt.sourceSQL.trimStart().toUpperCase().startsWith("SELECT")?{results:stmt.all(...params)}:{meta:{changes:Number(stmt.run(...params).changes)}},
    bind:(...values)=>statement(sql,values),
    first:async()=>stmt.get(...params)??null,
    all:async()=>({results:stmt.all(...params)}),
    run:async()=>({meta:{changes:Number(stmt.run(...params).changes)}})
  };
}
const env={BUCKET,DB:{prepare:statement,batch:async statements=>{sqlite.exec("BEGIN");try{const results=statements.map(s=>s.execute());sqlite.exec("COMMIT");return results;}catch(e){sqlite.exec("ROLLBACK");throw e;}}},WORKSPACE_OWNER_EMAIL:"demo@example.test"};
const argPort=process.argv.indexOf("--port");
const port=Number(process.env.PORT||(argPort!==-1?process.argv[argPort+1]:4173));
createServer(async(incoming,outgoing)=>{
  const headers=new Headers(incoming.headers);
  headers.set("oai-authenticated-user-id","demo-presenter");
  headers.set("oai-authenticated-user-email",env.WORKSPACE_OWNER_EMAIL);
  headers.set("oai-authenticated-user-full-name",encodeURIComponent("فريق العرض"));
  headers.set("oai-authenticated-user-full-name-encoding","percent-encoded-utf-8");
  const url=new URL(incoming.url,"http://"+incoming.headers.host);
  const args={method:incoming.method,headers};
  if(incoming.method!=="GET"&&incoming.method!=="HEAD") Object.assign(args,{body:Readable.toWeb(incoming),duplex:"half"});
  try {
    if (url.pathname==="/api/eo-config" && incoming.method==="GET") { outgoing.writeHead(200,{"Content-Type":"application/json"});outgoing.end(JSON.stringify({configured:false,webhook:false}));return; }
    if (["/api/eo-config","/api/eo-incoming","/api/eo-lookup"].includes(url.pathname)) { outgoing.writeHead(403,{"Content-Type":"application/json"});outgoing.end(JSON.stringify({error:"الربط الخارجي مقفول في الديمو."}));return; }
    const response=await worker.fetch(new Request(url,args),env);
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    outgoing.writeHead(500);
    outgoing.end("Preview failed");
  }
}).listen(port,"127.0.0.1",()=>console.log("Gowaak demo: http://127.0.0.1:"+port+" (local only)"));
