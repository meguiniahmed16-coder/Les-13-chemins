import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotAction,paragraphList,editParagraph} from './writing-pilot.mjs';
function setup(){
 const values=new Map();
 let etag=0,rev='r1',writes=0,fail=false;
 const store={
  async getWithMetadata(k){return values.get(k)||null},
  async get(k){return values.get(k)?.data||null},
  async setJSON(k,v,o={}){if(o.onlyIfNew&&values.has(k)||o.onlyIfMatch&&values.get(k)?.etag!==o.onlyIfMatch)return {modified:false};values.set(k,{data:v,etag:++etag+''});return {modified:true};},
  async set(k,v,o){return this.setJSON(k,v,o)}
 };
 const row={key:'1',start:1,end:8,style:'HEADING_2',text:'Titre!',editable:true};
 const bridge={async read(){return{revision:rev,rows:[row],tabId:'t.0'}},async update(expected){assert.equal(expected,rev);rev='r'+(++writes+1);return rev},async word(){if(fail)throw Error('offline');return Buffer.from('fake export')}};
 const go=(action,body)=>pilotAction({action:'owner-writing-'+action,store,bridge,body,now:()=>12345});
 return {go,writes:()=>writes,fail:v=>fail=v,values};
}
test('only plain single-run paragraphs are editable and the paragraph mark is preserved',()=>{
 const body={tabs:[{tabProperties:{tabId:'t.0'},documentTab:{body:{content:[{startIndex:1,paragraph:{elements:[{startIndex:1,endIndex:8,textRun:{content:'Titre!\n'}}],paragraphStyle:{namedStyleType:'HEADING_2'}}},{startIndex:8,paragraph:{elements:[{startIndex:8,endIndex:13,textRun:{content:'Lien\n',textStyle:{link:{url:'https://example.test'}}}}]}}]}}}],revisionId:'r1'};
 const {rows}=paragraphList(body);
 assert.equal(rows[0].editable,true); assert.equal(rows[1].editable,false);
 assert.equal(editParagraph(rows[0],'Écrit','t.0')[1].deleteContentRange.range.endIndex,12);
 assert.throws(()=>editParagraph(rows[1],'Non','t.0'),{status:400});
});
test('a Drive save and private site copy are separate, and retries do not replay writes',async()=>{
 const x=setup();
 x.fail(true);
 const partial=await x.go('drive',{revision:'r1',paragraph:'1',text:'Nouveau titre'});
 assert.deepEqual([partial.status,partial.payload.driveSaved,partial.payload.siteSaved],[202,true,false]);
 assert.equal(x.writes(),1);
 assert.equal(x.values.has('catalog-v1'),false);
 await assert.rejects(x.go('drive',{revision:'r1',paragraph:'1',text:'Obsolète'}),{status:409});
 x.fail(false);
 assert.equal((await x.go('retry',{revision:partial.payload.revision})).payload.siteSaved,true);
 assert.equal(x.writes(),1);
 assert.equal(Buffer.from((await x.go('copy')).file).toString(),'fake export');
 assert.equal(x.values.has('catalog-v1'),false);
});
test('token configuration stays off without a dedicated document and credential',async()=>{
 const {configFromEnv}=await import('./writing-pilot.mjs');
 assert.equal(configFromEnv({TDA_WRITING_GOOGLE_DOC_ID:'a'.repeat(30)}),null);
});
