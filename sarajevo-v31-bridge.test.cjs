const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');const sandbox={module:{exports:{}}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'sarajevo-v31-bridge.js'),'utf8'),sandbox);const {createBridge}=sandbox.module.exports;
test('V31 waits for intro, reports completion once, never restarts behind outro',()=>{let mounted=0,removed=0,complete=false,passes=[],wins=0;const b=createBridge({mount:()=>mounted++,unmount:()=>removed++,readProgress:()=>({complete}),flow:{progress:x=>passes.push(x),won:()=>{wins++;b.setPaused(true)}}});b.reset();b.setPaused(true);assert.equal(mounted,0);assert.equal(b.poll(),false);b.setPaused(false);b.setPaused(false);assert.equal(mounted,1);assert.equal(b.poll(),false);complete=true;assert.equal(b.poll(),true);assert.equal(JSON.stringify(passes),JSON.stringify([[1,2,3,4,5]]));assert.equal(wins,1);assert.equal(b.poll(),false);b.setPaused(false);assert.equal(mounted,1);b.reset();complete=false;b.setPaused(false);assert.equal(mounted,2);assert.equal(wins,1);});
test('the browser back/forward cache keeps the loaded Sarajevo frame',()=>{
 const events={};let mounted=0,removed=0,cleared=0;
 const host={append(){mounted++;}},loading={hidden:false};
 const win={
  document:{getElementById:id=>id==='game'?host:loading,createElement:()=>({remove(){removed++}})},
  setInterval:()=>1,clearInterval(){cleared++},
  addEventListener:(name,f)=>{events[name]=f;},
  SarajevoCinema:{ready(){win.SarajevoGame.setPaused(false);}},
 };
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'sarajevo-v31-bridge.js'),'utf8'),{window:win});
 assert.equal(mounted,1);
 events.pagehide({persisted:true});
 assert.equal(removed,0);assert.equal(cleared,0);assert.equal(win.SarajevoGame.active,true);
 events.pagehide({persisted:false});
 assert.equal(removed,1);assert.equal(cleared,1);
});
