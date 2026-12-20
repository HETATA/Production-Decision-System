/* Lightweight browser-API mock. This is not a browser/IndexedDB integration test. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
class Node {
 constructor(id=''){this.id=id;this.textContent='';this.checked=false;this.disabled=false;this.hidden=false;this.innerHTML='';this.attrs={};this.events={};this.style={};this.classList={values:new Set(),add:(v)=>this.classList.values.add(v),remove:(v)=>this.classList.values.delete(v),contains:(v)=>this.classList.values.has(v)};}
 addEventListener(e,fn){(this.events[e]??=[]).push(fn)}
 click(){for(const fn of this.events.click||[])fn({target:this});if(this.onclick)this.onclick({target:this});}
 setAttribute(k,v){this.attrs[k]=v}
 getAttribute(k){return this.attrs[k]}
 focus(){}
 querySelector(sel){return get(`${this.id}:${sel}`)}
 querySelectorAll(){return []}
 insertBefore(){}
 appendChild(){}
}
const nodes={};function get(id){return nodes[id]??(nodes[id]=new Node(id))}
let timer;
const local={};const storage={getItem(k){return local[k]??null},setItem(k,v){local[k]=v},removeItem(k){delete local[k]}};
const document={activeElement:get('focus'),getElementById:get,querySelectorAll(){return []},addEventListener(){},createElement(){return new Node()}};
const win={document,localStorage:storage,setTimeout(fn){timer=fn},addEventListener(){},FDISStorage:{async getAll(name){return name==='products'?[{id:1}]:name==='machines'?[{id:1}]:name==='materials'?[{id:1}]:name==='orders'?[{id:1}]:[]}},FDISDataManager:{async validate(){return {passed:true,errors:[]}}},FDISApp:{navigate(view){win.destination=view}}};
win.window=win;
const file=path.join(__dirname,'..','assets/js/onboarding.js');
vm.runInNewContext(fs.readFileSync(file,'utf8'),{window:win,document,setTimeout:fn=>timer=fn,console});
assert.equal(typeof timer,'function');timer();assert.equal(get('firstTour').classList.contains('open'),true);
assert.equal(get('tourPosition').textContent,'1 من 4');get('tourNext').click();assert.equal(get('tourPosition').textContent,'2 من 4');get('tourPrevious').click();assert.equal(get('tourPosition').textContent,'1 من 4');get('tourSkip').click();assert.equal(get('firstTour').classList.contains('open'),false);
assert.equal(storage.getItem('fdis:first-use-tour:v1'),'seen');win.FDISOnboarding.open();assert.equal(get('firstTour').classList.contains('open'),true);get('tourClose').click();
(async()=>{await win.FDISOnboarding.refreshJourney();assert.equal(get('journeyBar').attrs['aria-valuenow'],'5');assert.equal(get('journeyNextButton').textContent.includes('خطة محفوظة'),true);get('journeyNextButton').click();assert.equal(win.destination,'production');console.log('PASS tour next/back/skip/reopen, guarded marker, read-only journey.');})().catch(e=>{console.error(e);process.exitCode=1});
