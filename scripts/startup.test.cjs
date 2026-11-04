const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const entry = {id:'0|Run|Example',name:'Example',command:'C:\\Example.exe',enabled:false,admin:false,location:'user'};
function fixture({ confirm=true, admin=true, items=[entry], failure=null } = {}) {
  const calls=[], notices=[], nodes=new Map();
  let currentItems=items.map(item=>({...item}));
  const node = key => { if (!nodes.has(key)) nodes.set(key,{innerHTML:'',focus(){},addEventListener(){}}); return nodes.get(key); };
  const pageEl={innerHTML:'',addEventListener(){}};
  const context=vm.createContext({console,window:{},pageEl,current:'startup',admin,PAGES:{},$:node,
    esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
    adminBanner:()=>'',paintAdmin(){},toast:message=>notices.push(message),listen:()=>Promise.resolve(),
    confirmBox:async()=>confirm,
    invoke:async(command,args)=>{
      calls.push({command,args});
      if(command==='remove_startup') {
        if(failure) throw failure;
        currentItems=currentItems.filter(item=>item.id!==args.id);
        return {backup:'Data/startup-backup/test',warning:null};
      }
      if(command==='list_startup') return currentItems;
      if(command==='list_icons') return {};
      if(command==='get_status') return {admin};
    },
    render:()=>context.renderStartup(),
  });
  context.window.render=context.render;
  for(const file of ['i18n.js','care-i18n.js','care.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file),'utf8'),context);
  context.initialItems=items;
  vm.runInContext('startup=initialItems.map(item=>({...item}));',context);
  return {context,calls,notices,pageEl};
}
test('each startup row offers Remove independently of its switch',()=>{
  const f=fixture(); f.context.renderStartup();
  assert.ok(f.pageEl.innerHTML.includes('data-startup-remove="0|Run|Example"'));
  assert.ok(f.pageEl.innerHTML.includes('data-toggle="0|Run|Example"'));
});
test('cancel never invokes removal',async()=>{
  const f=fixture({confirm:false}); await f.context.removeStartup(entry.id);
  assert.ok(!f.calls.some(call=>call.command==='remove_startup'));
  assert.ok(f.pageEl.innerHTML.includes('Example'));
});
test('confirmed removal sends the reviewed command and refreshes the list',async()=>{
  const f=fixture(); await f.context.removeStartup(entry.id);
  const call=f.calls.find(call=>call.command==='remove_startup');
  assert.equal(call.args.id,entry.id); assert.equal(call.args.command,entry.command);
  assert.ok(f.calls.some(call=>call.command==='list_startup'));
  assert.ok(!f.pageEl.innerHTML.includes('data-startup-remove="0|Run|Example"'));
  assert.ok(f.pageEl.innerHTML.includes('Data/startup-backup/test'));
});
test('all-user removal is disabled without administrator access',async()=>{
  const item={...entry,id:'1|Run|Example',admin:true,location:'machine'};
  const f=fixture({admin:false,items:[item]}); f.context.renderStartup();
  await f.context.removeStartup(item.id);
  assert.ok(!f.calls.some(call=>call.command==='remove_startup'));
  assert.match(f.pageEl.innerHTML,/data-startup-remove="1\|Run\|Example"[^>]*disabled/);
});
test('changed-entry errors keep the row and display an error',async()=>{
  const f=fixture({failure:'startupChanged'}); await f.context.removeStartup(entry.id);
  assert.ok(f.pageEl.innerHTML.includes('data-startup-remove="0|Run|Example"'));
  assert.equal(f.notices.length,1);
});
