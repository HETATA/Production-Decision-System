/* DOM simulation checks for layout and actions; not a real Brave rendering test. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
class Node {constructor(id=''){this.id=id;this.textContent='';this.checked=false;this.disabled=false;this.hidden=false;this.innerHTML='';this.attrs={};this.events={};this.style={};this.offsetHeight=225;this.classList={values:new Set(),add:(v)=>this.classList.values.add(v),remove:(v)=>this.classList.values.delete(v),contains:(v)=>this.classList.values.has(v)};}
 addEventListener(k,fn){(this.events[k]??=[]).push(fn)} click(){for(const fn of this.events.click||[])fn({target:this});if(this.onclick)this.onclick({target:this})}setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]}focus(){}querySelector(sel){return get(this.id+':'+sel)}querySelectorAll(){return []}insertBefore(){}appendChild(){}getBoundingClientRect(){return this.rect||{left:40,top:90,right:230,bottom:135,width:190,height:45}}}
const nodes={};function get(id){return nodes[id]??(nodes[id]=new Node(id));}
let timers=[];const local={};const document={documentElement:{dir:'rtl',clientWidth:1200,clientHeight:700,classList:{add(){},remove(){}}},activeElement:get('focus'),getElementById:get,querySelectorAll(){return []},querySelector(sel){return this.fallback?null:get(sel)},addEventListener(){},createElement(){return new Node()}};
const win={document,innerWidth:1200,innerHeight:700,localStorage:{getItem(k){return local[k]??null},setItem(k,v){local[k]=v},removeItem(k){delete local[k]}},setTimeout(fn){timers.push(fn);return timers.length},clearTimeout(){},addEventListener(){},FDISApp:{navigate(v){win.destination=v;win.visited.push(v)},showToast(v){win.toast=v}},visited:[]};win.window=win;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/js/onboarding.js'),'utf8'),{window:win,document,console});
assert.equal(typeof win.FDISTourGeometry.place,'function');let g=win.FDISTourGeometry.place({left:100,top:100,right:250,bottom:160,width:150,height:60},1200,700,345,225);assert.equal(g.center,false);assert(g.top>160);assert(g.left>=12);
g=win.FDISTourGeometry.place({left:100,top:550,right:250,bottom:610,width:150,height:60},1200,700,345,225);assert.equal(g.center,false);assert(g.top<550);
g=win.FDISTourGeometry.place(null,390,720,345,225);assert.equal(g.center,true);assert(g.left>=12);
g=win.FDISTourGeometry.place({left:-100,top:-100,right:-10,bottom:-5,width:90,height:95},320,480,290,225);assert.equal(g.center,true);
win.FDISOnboarding.startGuided();assert.equal(win.destination,'products');assert.equal(get('guidedPosition').textContent,'1 من 9');
for(let i=1;i<9;i++){get('guidedNext').click();assert.equal(get('guidedPosition').textContent,`${i+1} من 9`);}
assert.deepStrictEqual(win.visited,['products','machines','materials','orders','production','production','production','scenarios','reports']);
get('guidedPrevious').click();assert.equal(win.destination,'scenarios');get('guidedNext').click();get('guidedNext').click();assert.equal(get('guidedDone').hidden,false);assert.equal(get('guidedShade').hidden,true);
get('guidedDoneNext').click();assert.equal(win.destination,'production');assert.equal(get('guidedDone').hidden,true);
win.FDISOnboarding.startGuided();document.fallback=true;get('guidedNext').click();assert.equal(get('guidedSpot').hidden,true);assert.equal(get('guidedShade').classList.contains('no-target'),true);get('guidedFinish').click();
// Replay-specific tests: start on demand, restart while active, complete then replay.
const snapshot=JSON.stringify(local);
get('restartTourHome').click();
assert.equal(get('guidedPosition').textContent,'1 من 9');
assert.equal(win.destination,'products');
assert.equal(get('firstTour').classList.contains('open'),false);
get('guidedNext').click();get('guidedNext').click();
assert.equal(get('guidedPosition').textContent,'3 من 9');
win.FDISOnboarding.restartGuided();
assert.equal(get('guidedPosition').textContent,'1 من 9');
assert.equal(get('guidedShade').hidden,false);
assert.equal(get('guidedDone').hidden,true);
assert.equal(JSON.stringify(local),snapshot,'Replay does not modify the seen marker');
for(let i=0;i<9;i++)get('guidedNext').click();
assert.equal(get('guidedDone').hidden,false);
assert.equal(JSON.stringify(local),snapshot,'Completing replay does not modify localStorage');
get('restartTourHome').click();
assert.equal(get('guidedPosition').textContent,'1 من 9');
assert.equal(get('guidedDone').hidden,true);
assert.equal(get('guidedShade').hidden,false);
get('guidedFinish').click();
assert.equal(get('guidedShade').hidden,true);
assert.equal(JSON.stringify(local),snapshot,'Finishing replay does not modify localStorage');
// Also confirm replay closes the simple four-slide introduction without saving its flag.
win.FDISOnboarding.open();
assert.equal(get('firstTour').classList.contains('open'),true);
win.FDISOnboarding.restartGuided();
assert.equal(get('firstTour').classList.contains('open'),false);
assert.equal(get('guidedPosition').textContent,'1 من 9');
assert.equal(JSON.stringify(local),snapshot);
get('guidedFinish').click();
console.log('PASS: replay start, mid-tour reset, complete/replay, introductory overlay close, no seen-flag mutation.');
console.log('PASS: 9 pages, previous/next/end, geometry above/below/center/offscreen, missing target, completion.');
