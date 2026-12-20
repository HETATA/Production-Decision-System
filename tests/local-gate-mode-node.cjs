/* Browserless checks for the file:// unconditional intro and explicit ?gate=on route. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const boot=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function bootstrap(protocol,search){const classes=new Set();const doc={documentElement:{classList:{add:x=>classes.add(x)}}};const ctx={window:{},document:doc,location:{protocol,search},URLSearchParams};vm.runInNewContext(boot,ctx);return {...ctx.window,classes};}
for(const [protocol,search,expectedGate] of [['file:','',false],['file:','?gate=on',true],['https:','',true],['http:','',true],['file:','?gate=off',false]]){
  const result=bootstrap(protocol,search);assert.equal(result.FDISHosted,expectedGate);assert.equal(result.FDISAlwaysIntro,true);assert(result.classes.has(expectedGate?'hosted-gated':'intro-gated'));
}
class Node {constructor(id){this.id=id;this.textContent='';this.checked=false;this.hidden=false;this.disabled=false;this.innerHTML='';this.events={};this.style={};this.classList={values:new Set(),add:x=>this.classList.values.add(x),remove:x=>this.classList.values.delete(x),contains:x=>this.classList.values.has(x)};}
addEventListener(type,fn){(this.events[type]??=[]).push(fn);} click(){for(const fn of this.events.click||[])fn({target:this});}setAttribute(){}focus(){}closest(){return this;}querySelector(){return get('next');}querySelectorAll(){return [];}insertBefore(){}appendChild(){}getBoundingClientRect(){return {left:10,top:10,right:100,bottom:60,width:90,height:50};}}
const nodes={};function get(k){return nodes[k]??(nodes[k]=new Node(k));}
function runIntro(hosted,seen){for(const k of Object.keys(nodes))delete nodes[k];const storage=new Map(seen?[['fdis:first-use-tour:v1','seen']]:[]);let writes=0;let init=[];const classes=new Set(hosted?['hosted-gated']:['intro-gated']);const doc={activeElement:get('active'),documentElement:{classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},clientWidth:900,clientHeight:700},getElementById:get,querySelectorAll(){return []},querySelector(){return null},addEventListener(){},createElement(){return new Node('created')}};
const w={FDISHosted:hosted,FDISAlwaysIntro:true,document:doc,innerWidth:900,innerHeight:700,setTimeout(fn){init.push(fn);return init.length;},clearTimeout(){},addEventListener(){},localStorage:{getItem(k){return storage.get(k)||null},setItem(k,v){writes++;storage.set(k,v)},removeItem(k){writes++;storage.delete(k)}},FDISApp:{navigate(){}},FDISAccess:{isLocked(){return true},showAuthentication(){w.authShown=true}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'assets/js/onboarding.js'),'utf8'),{window:w,document:doc,console});
init.forEach(fn=>fn());if(hosted)w.FDISOnboarding.open();
assert.equal(get('firstTour').classList.contains('open'),true);assert.equal(get('tourNever').hidden,true);assert.equal(get('tourStartInteractive').hidden,true);assert.equal(get('tourBeginAuth').hidden,true);get('tourSkip').click();assert.equal(get('firstTour').classList.contains('open'),false);
assert.equal(writes,0);assert.equal(storage.get('fdis:first-use-tour:v1'),seen?'seen':undefined);
if(hosted)assert.equal(w.authShown,true);else assert.equal(classes.has('intro-gated'),false);
w.FDISOnboarding.open();for(let i=0;i<3;i++)get('tourNext').click();assert.equal(get('tourStartInteractive').hidden,false);get('tourSkip').click();assert.equal(writes,0);
return true;}
runIntro(false,true);runIntro(false,false);runIntro(true,true);
const storageSrc=fs.readFileSync(path.join(root,'assets/js/storage.js'),'utf8');assert(storageSrc.includes('var DB_VERSION = 4;'));assert(storageSrc.includes('var selectedAccountDb = !global.FDISHosted;'));
const accessSrc=fs.readFileSync(path.join(root,'assets/js/access.js'),'utf8');assert(accessSrc.includes('accountCore.available()'));assert(accessSrc.includes('WebCrypto غير متاح في وضع التشغيل الحالي'));
console.log('PASS: file:// welcome every load even when seen, skip/start preserve flag and original DB route; ?gate=on enters hosted isolated-account route; HTTPS unchanged; WebCrypto unavailable message. DOM and bootstrap mocks only.');
