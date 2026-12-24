import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {makeZip,uniqueNames,safeName} from '../src/studio/zip.js';
test('ZIP preserves bytes, Arabic names, and duplicate filenames in an independent ZIP reader',async()=>{
 const items=[{name:'تصميم',format:'png',blob:new Blob(['image-one'])},{name:'تصميم',format:'png',blob:new Blob(['image-two'])},{name:'تصميم',format:'jpeg',blob:new Blob(['image-three'])},{name:'تصميم.webp',format:'webp',blob:new Blob(['RIFF-test-WEBP'])}];
 const zip=await makeZip(items),result=spawnSync('python',['-c',`import io,json,sys,zipfile
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
assert z.testzip() is None
print(json.dumps({n:z.read(n).decode() for n in z.namelist()}))`],{input:Buffer.from(await zip.arrayBuffer())});
 assert.equal(result.status,0,result.stderr.toString());assert.deepEqual(JSON.parse(result.stdout),{'تصميم.png':'image-one','تصميم (2).png':'image-two','تصميم.jpg':'image-three','تصميم.webp':'RIFF-test-WEBP'});
 assert.equal(safeName('../folder/name'),' -folder-name'.trim());
 assert.equal(uniqueNames([{name:'A',format:'png'},{name:'a',format:'png'}])[1].filename,'a (2).png');
 await assert.rejects(()=>makeZip([]),/فاضية/);
});
