import test from 'node:test';
import assert from 'node:assert/strict';
import {libraryEntries,decodeLibraryEntry} from '../src/studio/library-import.js';
test('library parser handles streamed Arabic names and rejects truncated or extra entries',async()=>{
 const collect=async text=>{const items=[];for await(const item of libraryEntries(new Blob([text])))items.push(item);return items;};
 const header=JSON.stringify({format:'gowaak-library-v1',count:1});assert.equal((await collect(header+'\n'+JSON.stringify({name:'بوف جواك'})+'\n'))[1].entry.name,'بوف جواك');
 await assert.rejects(collect(header+'\n'));await assert.rejects(collect(header+'\n{}\n{}\n'));await assert.rejects(collect('{"format":"other","count":1}\n{}\n'));
});
test('prepared entry validates byte size, safe category identity, thumbnail, and source filename',()=>{
 const bytes=Buffer.from('{"width":2,"height":2,"children":[]}'),entry={meta:{id:'driveFile',name:'موكاب',filename:'driveFile.gwmockup',size:bytes.length,categoryId:'product-1',categoryName:'بوف',rootId:'home',config:{mapping:{}},needsReview:false},fileData:bytes.toString('base64'),thumbnailData:Buffer.from([137,80,78,71,13,10,26,10]).toString('base64')};
 assert.equal(decodeLibraryEntry(entry).file.size,bytes.length);assert.throws(()=>decodeLibraryEntry({...entry,meta:{...entry.meta,size:999}}));assert.throws(()=>decodeLibraryEntry({...entry,meta:{...entry.meta,categoryId:'bad/id'}}));assert.throws(()=>decodeLibraryEntry({...entry,thumbnailData:''}));
});
