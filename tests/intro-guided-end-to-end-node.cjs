/* Reproduces intro -> interactive click -> actual step 1 navigation in file and gated modes.
   DOM and authentication are mocked: NOT a real-browser test. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
class El {
  constructor(id=''){this.id=id;this.hidden=false;this.disabled=false;this.checked=false;this.value='';this.textContent='';this.innerHTML='';this.offsetHeight=230;this.style={};this.handlers={};this.attrs={};const classes=new Set();this.classList={add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v),toggle:(v,on)=>{if(on)classes.add(v);else classes.delete(v)}};}
  addEventListener(t,handler){(this.handlers[t]??=[]).push(handler)}
  async fire(t,evt={}){for(const handler of this.handlers[t]||[])await handler({target:this,preventDefault(){},...evt});}
  click(){return this.fire('click')}
  setAttribute(n,v){this.attrs[n]=v}getAttribute(n){return this.attrs[n]}focus(){}
  closest(){return this;}querySelector(sel){return element(this.id+sel)}querySelectorAll(){return []}insertBefore(){}appendChild(){}
  getBoundingClientRect(){return {left:35,top:110,right:210,bottom:160,width:175,height:50}}
}
let elems;
function element(k){return elems[k]??(elems[k]=new El(k))}
function rig(gated){
  elems={};const listeners={};const local=new Map([['fdis:first-use-tour:v1','seen']]);let dataWrites=0;let selectedDb=null;let visited=[];
  const rootEl=element('root');rootEl.dir='rtl';rootEl.clientWidth=1000;rootEl.clientHeight=750;
  rootEl.classList.add(gated?'hosted-gated':'intro-gated');
  const document={activeElement:element('active'),documentElement:rootEl,getElementById:element,querySelectorAll(){return []},querySelector(selector){return element(selector)},addEventListener(){},createElement(){return new El('created')}};
  const timers=[];
  const win={document,innerWidth:1000,innerHeight:750,FDISHosted:gated,FDISAlwaysIntro:true,
    setTimeout(f){timers.push(f);return timers.length},clearTimeout(){},
    addEventListener(t,f){(listeners[t]??=[]).push(f)},
    dispatchEvent(evt){(listeners[evt.type]||[]).forEach(f=>f(evt))},
    localStorage:{getItem(k){return local.get(k)??null},setItem(k,v){local.set(k,v)},removeItem(k){local.delete(k)}},
    sessionStorage:{getItem(){return null},setItem(){},removeItem(){}},
    FDISStorage:{selectAccountDatabase(id){selectedDb=id}},
    FDISApp:{navigate(v){visited.push(v)},showToast(){}},
    FDISAccountCore:{create(){return {available(){return true},byId(){return null},async register(){return {id:'a'.repeat(32),username:'demo'}},async login(){return {id:'a'.repeat(32),username:'demo'}}}}}
  };
  const ctx={window:win,document,console,Event:class Event{constructor(type){this.type=type}}};
  vm.runInNewContext(fs.readFileSync(path.join(base,'assets/js/onboarding.js'),'utf8'),ctx);
  if(gated){vm.runInNewContext(fs.readFileSync(path.join(base,'assets/js/access.js'),'utf8'),ctx);}
  let limit=0;
  function flush(){while(timers.length&&limit++<20)timers.shift()();assert(limit<20,'unbounded timers')}
  return {win,local,document,visited,flush,get:element,get selectedDb(){return selectedDb}};
}
async function pathTest(gated){
  const a=rig(gated);a.flush();
  assert(a.get('firstTour').classList.contains('open'),'intro shown');
  for(let i=0;i<3;i++)await a.get('tourNext').click();
  assert.equal(a.get('tourStartInteractive').hidden,false,'CTA shown at fourth intro slide');
  await a.get('tourStartInteractive').click();
  assert.equal(a.get('firstTour').classList.contains('open'),false,'intro removed immediately');
  assert.equal(a.get('firstTour').attrs['aria-hidden'],'true');
  if(gated){
    assert.equal(a.get('authGate').hidden,false,'authentication visible before tour');
    assert.equal(a.get('guidedShade').hidden,true,'spotlight should not appear behind authentication');
    await a.get('authSignupTab').click();
    a.get('authUsername').value='demo';a.get('authPassword').value='pass';
    await a.get('authForm').fire('submit');
    assert.equal(a.get('authGate').hidden,true,'auth removed after signup');
    assert.equal(a.selectedDb,'a'.repeat(32),'selected account database');
    a.win.dispatchEvent({type:'fdis:storage-ready'});a.flush();
  }
  assert.equal(a.get('guidedShade').hidden,false,'spotlight visible');
  assert.equal(a.get('guidedPosition').textContent,'1 من 9');
  assert.equal(a.visited.at(-1),'products','step 1 navigates to products');
  assert.equal(a.get('guidedTitle').textContent,'المنتجات');
  assert.equal(a.get('guidedCard').hidden,false);
  assert.equal(a.local.get('fdis:first-use-tour:v1'),'seen','existing seen state unchanged');
  assert.equal(a.document.documentElement.classList.contains('intro-gated'),false,'unblocked local app');
  assert.equal(a.document.documentElement.classList.contains('hosted-gated'),false,'unblocked gated app');
  if(gated){
    assert.equal(a.local.get('fdis:account-tour-started:v1:'+'a'.repeat(32)),'yes','account first-start marker');
  }
  console.log('PASS',gated?'?gate=on / hosted':'file://','intro -> interactive -> [signup if gated] -> products step 1/9, overlays cleared');
}
async function newSignupAutoTour(){
  const a=rig(true);a.flush();
  await a.get('tourSkip').click();
  assert.equal(a.get('authGate').hidden,false,'skip reveals authentication');
  await a.get('authSignupTab').click();
  a.get('authUsername').value='demo';a.get('authPassword').value='pass';
  await a.get('authForm').fire('submit');
  a.win.dispatchEvent({type:'fdis:storage-ready'});a.flush();
  assert.equal(a.get('guidedPosition').textContent,'1 من 9','first signup starts tour even after skip');
  assert.equal(a.get('guidedShade').hidden,false);
  assert.equal(a.visited.at(-1),'products');
  console.log('PASS hosted signup after intro skip -> automatically starts first account tour');
}
(async()=>{await pathTest(false);await pathTest(true);await newSignupAutoTour();})().catch(e=>{console.error(e.stack);process.exitCode=1});
