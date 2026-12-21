const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {build,LIMITS}=require('../src/diagnosis.js');
const GB=1024**3;
function evidence(overrides={}) {
  return {status:{total:1000*GB,free:100*GB,memoryLoad:40,uptime:3600,diskHealth:{state:'ready',checked:1,unknown:0,problems:[],critical:false}},
    junk:[],startup:[],plans:[{active:true,guid:'balanced',name:'Balanced'}],drivers:{state:'ready',problems:[]},...overrides};
}
const item=(input,id)=>build(input).findings.find(f=>f.id===id);
test('startup count, uptime, power choice and cache size do not invent health penalties',()=>{
  const input=evidence({startup:Array.from({length:100},()=>({enabled:true})),junk:[{default:true,bytes:999*GB}],plans:[{active:true,guid:'a1841308-3541-4fab-bc81-f71556f20b4a',name:'Saver'}]});
  input.status.uptime=365*86400;
  const result=build(input);
  assert.equal(result.alerts,0); assert.equal(result.opportunities,1);
  for(const id of ['startup','uptime','power','cleanup'])assert.equal(result.findings.find(f=>f.id===id).level,'info');
  assert(!Object.hasOwn(result,'score')); assert(result.findings.every(f=>!Object.hasOwn(f,'penalty')));
});
test('disk thresholds are explicit and percentages alone do not flag large drives',()=>{
  for(const [free,total,level] of [[9,1000,'bad'],[10,1000,'warn'],[29,1000,'warn'],[30,1000,'ok'],[200,10000,'ok'],[20,100,'ok']]) {
    const input=evidence();Object.assign(input.status,{free:free*GB,total:total*GB});
    const finding=item(input,'space');assert.equal(finding.level,level);assert.equal(finding.rule,'dx_spaceRule');
  }
  assert.equal(LIMITS.memory,90);
});
test('missing, invalid and pending readings never become successful checks',()=>{
  const missing=build({checks:{status:'pending',junk:'pending',startup:'pending',plans:'pending'},drivers:{state:'pending'}});
  assert.equal(missing.unknown,8);assert.equal(missing.checked,0);assert.equal(missing.alerts,0);
  for(const memoryLoad of [null,undefined,-1,101,NaN]) {
    const input=evidence();input.status.memoryLoad=memoryLoad;
    assert.equal(item(input,'memory').level,'unknown');
  }
  for(const free of [-1,2000*GB,NaN]){const input=evidence();input.status.free=free;assert.equal(item(input,'space').level,'unknown');}
});
test('disk health needs actual provider coverage and retains confirmed failures',()=>{
  for(const health of [undefined,{state:'pending'},{state:'unavailable'},{state:'ready',checked:0,unknown:0,problems:[]},{state:'partial',checked:1,unknown:1,problems:[]}]) {
    const input=evidence();input.status.diskHealth=health;assert.equal(item(input,'disks').level,'unknown');
  }
  const input=evidence();input.status.diskHealth={state:'partial',checked:1,unknown:1,critical:true,problems:['Drive A']};
  assert.equal(item(input,'disks').level,'bad');assert.equal(item(input,'disks').action.page,'storage');
  assert.equal(build(input).unknown,1);
  assert.equal(item(input,'disks').coverage.missing.number,1);
  input.status.diskHealth.critical=false;assert.equal(item(input,'disks').level,'warn');
});
test('memory is a qualified snapshot and 90 percent is the boundary',()=>{
  const input=evidence();input.status.memoryLoad=89;assert.equal(item(input,'memory').level,'ok');
  input.status.memoryLoad=90;const finding=item(input,'memory');assert.equal(finding.level,'warn');assert.equal(finding.action.tool,'taskmgr');
});
test('disabled and disconnected devices do not produce false active-device alerts',()=>{
  assert.equal(item(evidence({drivers:{state:'ready',problems:[{code:22},{code:45},{code:0}]}}),'drivers').level,'ok');
  assert.equal(item(evidence({drivers:{state:'ready',problems:[{code:28}]}}),'drivers').level,'warn');
  assert.equal(item(evidence({drivers:{state:'unavailable',problems:[]}}),'drivers').level,'unknown');
});
test('locked, optional and invalid cleanup sizes are excluded from recoverable space',()=>{
  const finding=item(evidence({junk:[{bytes:2*GB,default:true,locked:true},{bytes:2*GB,default:false},{bytes:-1,default:true},{bytes:GB,default:true}]}),'cleanup');
  assert.equal(finding.params.size.bytes,GB);assert.equal(finding.level,'info');
});
test('all diagnosis strings and placeholders exist in English, Portuguese and Spanish',()=>{
  const context=vm.createContext({});
  for(const file of ['i18n.js','diagnosis-i18n.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file),'utf8'),context);
  const tables=vm.runInContext('I18N',context);
  const keys=Object.keys(tables.en.ui).filter(k=>k.startsWith('dx_'));
  assert(keys.length>50);
  for(const lang of ['pt','es'])for(const key of keys){assert(tables[lang].ui[key],`${lang}:${key}`);assert.deepEqual(tables[lang].ui[key].match(/\{\w+\}/g)?.sort()||[],tables.en.ui[key].match(/\{\w+\}/g)?.sort()||[],`${lang}:${key}`);}
});

function windowFixture({failStatus=false}={}) {
  const calls=[],handlers={};let resolveJunk;
  const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',hidden:false,addEventListener(){}});return nodes.get(id);};
  const pageEl={innerHTML:'',scrollTop:0,addEventListener(type,fn){handlers[type]=fn;}};
  const input=evidence();
  const context=vm.createContext({console,Map,Date,window:{XpaceDiagnosis:{build}},pageEl,current:'overview',admin:false,PAGES:{},$:node,
    svg:()=>'<svg></svg>',ICONS:{ok:'',bad:'',warn:''},esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),num:String,bytes:v=>`${v} B`,
    paintAdmin(){},toast(){},listen:async()=>()=>{},attempt:fn=>fn(),go(){},confirmBox:async()=>false,
    render:()=>context.renderOverview(),invoke:async(command)=>{
      calls.push(command);
      if(command==='get_status'){if(failStatus)throw Error('status unavailable');return input.status;}
      if(command==='scan_junk')return new Promise(r=>{resolveJunk=r;});
      if(command==='list_startup')return [];
      if(command==='list_power_plans')return input.plans;
      if(command==='list_icons')return {};
    }});
  for(const file of ['i18n.js','care-i18n.js','diagnosis-i18n.js','care.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file),'utf8'),context);
  context.window.XpaceDrivers={diagnosis:()=>input.drivers,refresh:async()=>{}};
  return {context,pageEl,calls,resolveJunk:()=>resolveJunk([])};
}
test('overview renders partial results while cleanup is pending, without mutations',async()=>{
  const f=windowFixture();const checking=f.context.checkAll();
  await new Promise(r=>setImmediate(r));
  assert(f.pageEl.innerHTML.includes('System drive space'));assert(f.pageEl.innerHTML.includes('Waiting for this reading'));
  assert(f.pageEl.innerHTML.includes('data-action="check" disabled'));
  f.resolveJunk();await checking;
  assert(!f.pageEl.innerHTML.includes('data-action="check" disabled'));
  assert(!f.calls.some(c=>/clean_junk|set_startup|install|set_power|run_tool/.test(c)));
});
test('a failed core read finishes the check and keeps its findings unavailable',async()=>{
  const f=windowFixture({failStatus:true});const checking=f.context.checkAll();
  await new Promise(r=>setImmediate(r));f.resolveJunk();await checking;
  assert.equal(vm.runInContext('busy',f.context),null);
  assert(f.pageEl.innerHTML.includes('Check incomplete'));
  assert(f.pageEl.innerHTML.includes('This reading is unavailable'));
});
