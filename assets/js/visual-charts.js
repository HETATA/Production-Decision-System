/* Offline, dependency-free SVG charts. All series derived from the audited HiGHS solution.
   Review pass (Dec 2026): pixel-accurate layout, unit labels, compact axis numbers,
   dd/mm dates, hover tooltips, legend toggles, and full-width rendering on small screens. */
(function(root){'use strict';
var svgNS='http://www.w3.org/2000/svg'; // XML namespace identifier, not a network request.
var C=Array.from({length:10},function(_,i){return 'var(--chart-'+(i+1)+')';});
function el(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(v){var n=Number(v);return Number.isFinite(n)?n:0;}
function tidy(n,digits){var r=Number(Number(n).toFixed(digits==null?2:digits));return Object.is(r,-0)?0:r;}
function fmt(v,digits){var r=tidy(v,digits);return (r<0?'\u200E':'')+r.toLocaleString('ar-EG',{maximumFractionDigits:digits==null?2:digits});}
function pct(v){return fmt(v,1)+'٪';}
function axis(v){
  var a=Math.abs(v);
  if(a===0)return '';
  return fmt(v,a<10?1:0);
}
function shortDate(iso){var p=String(iso||'').slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]:String(iso||'');}
function width(target,fallback){var w=target&&target.clientWidth?target.clientWidth:0;return Math.round(Math.max(280,Math.min(1000,w||fallback||560)));}
function svg(w,h,inner,label){return '<svg xmlns="'+svgNS+'" viewBox="0 0 '+w+' '+h+'" width="100%" height="'+h+'" preserveAspectRatio="xMidYMid meet" direction="ltr" role="img" aria-label="'+esc(label)+'">'+inner+'</svg>';}
function empty(id,message){var target=el(id);if(target)target.innerHTML='<p class="viz-hint">'+esc(message||'لا توجد بيانات لرسم هذا المؤشر.')+'</p>';}
function caption(text){return text?'<p class="viz-caption">'+esc(text)+'</p>':'';}
function legend(names,state){
  return '<div class="viz-legend">'+names.map(function(x,i){
    var off=state&&state.hidden&&state.hidden[i];
    return '<button type="button" class="viz-legend-item'+(off?' off':'')+'" data-series="'+i+'" aria-pressed="'+(off?'false':'true')+'"><i class="viz-legend-dot" style="background:'+C[i%C.length]+'"></i>'+esc(x)+'</button>';
  }).join('')+'</div>';
}
function bindLegend(target,onToggle){
  if(!target)return;
  target.querySelectorAll('.viz-legend-item').forEach(function(btn){
    btn.addEventListener('click',function(){onToggle(Number(btn.getAttribute('data-series')));});
  });
}
/* Horizontal bars: one row per item, value printed at the end of the row. */
function bars(id,items,options){
  var target=el(id);if(!target)return;
  if(!items.length){empty(id);return;}
  var w=width(target,560),rowH=42,top=14,labelChars=Math.min(26,Math.max.apply(null,items.map(function(x){return String(x.label).length;})));
  var lw=Math.round(Math.min(180,Math.max(84,labelChars*7.2))),rw=Math.round(Math.min(120,Math.max(64,w*0.16)));
  var plot=Math.max(60,w-lw-rw-16),h=top+items.length*rowH+14;
  var max=Number(options&&options.max)||Math.max(1,...items.map(function(x){return Math.abs(x.value);}));
  var out='';
  items.forEach(function(x,i){
    var y=top+i*rowH,ratio=Math.min(1,Math.abs(x.value)/max),bar=Math.max(0,ratio*plot),color=x.color||C[i%C.length];
    var label=String(x.label);
    out+='<text x="'+(w-2)+'" y="'+(y+13)+'" text-anchor="end">'+esc(label.length>labelChars?label.slice(0,labelChars-1)+'…':label)+'</text>';
    out+='<rect x="'+(w-lw-plot)+'" y="'+y+'" width="'+plot+'" height="18" rx="9" fill="var(--chart-track)"/>';
    if(bar>0)out+='<rect class="viz-bar" x="'+(w-lw-plot)+'" y="'+y+'" width="'+bar.toFixed(1)+'" height="18" rx="9" fill="'+color+'"><title>'+esc(label+': '+(x.suffix==='%'?pct(x.value):fmt(x.value)+(x.suffix||''))+(x.hours?' — '+x.hours:''))+'</title></rect>';
    out+='<text class="viz-value" x="'+(w-lw-plot-8)+'" y="'+(y+13)+'" text-anchor="end">'+esc(x.suffix==='%'?pct(x.value):fmt(x.value)+(x.suffix||''))+'</text>';
  });
  target.innerHTML=svg(w,h,out,options&&options.label||'مقارنة الأعمدة')+caption(options&&options.unit);
}
/* Line chart: one or more series over dates. Values shown on hover; legend toggles series. */
function lines(id,dates,series,label,options){
  var target=el(id);if(!target)return;
  options=options||{};
  if(!dates.length||!series.length){empty(id);return;}
  var state=target.__vizState||(target.__vizState={hidden:{}});
  var visible=series.filter(function(s,i){return !state.hidden[i];});
  var w=width(target,640),h=options.height||260,l=Math.round(Math.min(96,Math.max(56,w*0.13))),r=18,t=24,b=46,pw=Math.max(60,w-l-r),ph=h-t-b;
  var all=visible.reduce(function(a,s){return a.concat(s.values.map(num));},[]);
  var max=all.length?Math.max.apply(null,all):1,min=Math.min(0,...(all.length?all:[0]));
  if(max===min)max=min+1;
  var span=max-min;
  var px=function(i){return l+6+(dates.length===1?pw/2-6:(pw-12)*i/(dates.length-1));};
  var py=function(v){return t+ph-(num(v)-min)/span*ph;};
  var out='';
  for(var i=0;i<=4;i++){
    var y=t+i*ph/4,v=max-span*i/4;
    out+='<line class="viz-gridline" x1="'+l+'" y1="'+y.toFixed(1)+'" x2="'+(w-r)+'" y2="'+y.toFixed(1)+'"/>';
    var tick=axis(v);
    if(tick)out+='<text x="'+(l-8)+'" y="'+(y+4).toFixed(1)+'" text-anchor="end">'+esc(tick)+'</text>';
  }
  var marks=[0,Math.floor((dates.length-1)/2),dates.length-1].filter(function(x,i,a){return a.indexOf(x)===i;});
  marks.forEach(function(i,idx){
    var anchor=idx===0?'start':(idx===marks.length-1?'end':'middle');
    var x=idx===0?l:(idx===marks.length-1?w-r:px(i));
    out+='<text x="'+x.toFixed(1)+'" y="'+(h-16)+'" text-anchor="'+anchor+'">'+esc(shortDate(dates[i]))+'</text>';
  });
  visible.forEach(function(s){
    var si=series.indexOf(s);
    var path=s.values.map(function(v,i){return (i===0?'M':'L')+px(i).toFixed(2)+','+py(num(v)).toFixed(2);}).join(' ');
    out+='<path class="viz-line" d="'+path+'" stroke="'+C[si%C.length]+'" fill="none"/>';
    s.values.forEach(function(v,i){
      if(i===0||i===s.values.length-1||dates.length<=8){
        out+='<circle class="viz-dot" cx="'+px(i).toFixed(2)+'" cy="'+py(num(v)).toFixed(2)+'" r="3.4" fill="'+C[si%C.length]+'"><title>'+esc(s.name+' — '+shortDate(dates[i])+': '+fmt(v))+'</title></circle>';
      }
    });
  });
  var hover='<g class="viz-hover" style="display:none"><line y1="'+t+'" y2="'+(t+ph)+'" stroke="var(--line)" stroke-dasharray="4 4"/><circle r="4" fill="var(--primary)"/></g>';
  target.innerHTML=svg(w,h,out+hover,label)+legend(series.map(function(s){return s.name;}),state)+caption(options.unit)+'<p class="viz-readout" aria-live="polite"></p>';
  bindLegend(target,function(i){state.hidden[i]=!state.hidden[i];lines(id,dates,series,label,options);});
  var svgEl=target.querySelector('svg'),readout=target.querySelector('.viz-readout'),hgroup=svgEl&&svgEl.querySelector('.viz-hover');
  if(svgEl&&hgroup){
    var move=function(ev){
      var box=svgEl.getBoundingClientRect();
      var rel=((ev.clientX-box.left)/box.width)*w;
      if(dates.length<2){return;}
      var i=Math.round((rel-l)/pw*(dates.length-1));
      i=Math.max(0,Math.min(dates.length-1,i));
      var x=px(i);
      hgroup.style.display='';
      hgroup.querySelector('line').setAttribute('x1',x.toFixed(1));
      hgroup.querySelector('line').setAttribute('x2',x.toFixed(1));
      hgroup.querySelector('circle').setAttribute('cx',x.toFixed(1));
      hgroup.querySelector('circle').setAttribute('cy',py(num(visible[0].values[i])).toFixed(1));
      readout.textContent=shortDate(dates[i])+' — '+visible.map(function(s){return s.name+': '+fmt(s.values[i]);}).join(' | ');
    };
    svgEl.addEventListener('mousemove',move);
    svgEl.addEventListener('mouseleave',function(){hgroup.style.display='none';readout.textContent='';});
  }
}
function production(input,model,audit){
  var d=input.config.days,v=audit.values,dates=[];
  for(var t=0;t<d;t++)dates.push(new Date(Date.parse(input.config.startDate+'T00:00:00Z')+t*86400000).toISOString().slice(0,10));
  var capacity=new Map();
  model.rows.forEach(function(row){
    if(!row.name.startsWith('capacity_'))return;
    var ids=row.name.split('_'),mi=Number(ids[1]);
    var used=Object.keys(row.coefs).reduce(function(sum,k){return sum+row.coefs[k]*num(v[k]);},0);
    var old=capacity.get(mi)||{used:0,available:0};
    old.used+=used;old.available+=row.rhs;capacity.set(mi,old);
  });
  bars('vizUtilization',input.machines.map(function(m,mi){
    var c=capacity.get(mi)||{used:0,available:0};
    return {label:m.name,value:c.available>0?100*c.used/c.available:0,suffix:'%',color:C[mi%C.length],
      hours:'ساعات مستخدمة '+fmt(c.used,1)+' من '+fmt(c.available,1)};
  }),{max:100,label:'نسبة استغلال الماكينات من ساعات الطاقة المتاحة خلال أفق الخطة',unit:'النسبة = إجمالي ساعات الاستخدام ÷ إجمالي ساعات الطاقة المتاحة خلال كل أيام الخطة (٪).'});
  var cumulative=[],sum=0;
  for(var t2=0;t2<d;t2++){input.products.forEach(function(p,pi){input.machines.forEach(function(m,mi){sum+=num(v['x_'+pi+'_'+mi+'_'+t2]);});});cumulative.push(sum);}
  lines('vizCumulative',dates,[{name:'إجمالي الإنتاج المتراكم',values:cumulative}],'تطور الإنتاج التراكمي يومًا بيوم',{unit:'الوحدة: كمية المنتج (وحدات تراكمية من بداية أفق الخطة).'});
  var groups={};
  input.materials.forEach(function(r,ri){var unit=r.unit||'وحدة غير محددة';if(!groups[unit])groups[unit]=[];groups[unit].push({name:r.name,values:dates.map(function(_,t){return num(v['s_'+ri+'_'+t]);})});});
  var materialsElement=el('vizMaterials'),units=Object.keys(groups);
  if(materialsElement){
    materialsElement.innerHTML=units.map(function(unit,i){return '<h4 class="viz-unit-title">الوحدة: '+esc(unit)+'</h4><div class="viz-graph" id="vizMaterialUnit'+i+'"></div>';}).join('');
    units.forEach(function(unit,i){lines('vizMaterialUnit'+i,dates,groups[unit],'أرصدة الخامات بوحدة '+unit,{unit:'الوحدة: '+unit+' — رصيد آخر اليوم لكل خامة.'});});
    if(!units.length)empty('vizMaterials');
  }
  var ordered=input.orders.map(function(o,oi){var shipped=0;for(var t3=0;t3<d;t3++)shipped+=num(v['q_'+oi+'_'+t3]);return {name:o.orderNo||o.name||('طلب '+(oi+1)),required:num(o.quantity),delivered:shipped};});
  var ot=el('vizOrders');
  if(ot){
    var w=width(ot,560),rowH=56,h=18+ordered.length*rowH,maxReq=Math.max(1,...ordered.map(function(o){return o.required;}));
    var lw=Math.round(Math.min(130,Math.max(70,w*0.22))),rw=Math.round(Math.min(110,Math.max(60,w*0.18))),plot=Math.max(50,w-lw-rw-14),out='';
    ordered.forEach(function(o,i){
      var y=14+i*rowH;
      out+='<text x="'+(w-2)+'" y="'+(y+13)+'" text-anchor="end">'+esc(String(o.name).slice(0,18))+'</text>';
      out+='<rect class="viz-bar" x="'+(w-lw-plot)+'" y="'+y+'" width="'+(plot*o.required/maxReq).toFixed(1)+'" height="15" rx="7" fill="'+C[0]+'"><title>'+esc(o.name+' — المطلوب: '+fmt(o.required))+'</title></rect>';
      out+='<text class="viz-value" x="'+(w-lw-plot-8)+'" y="'+(y+12)+'" text-anchor="end">'+esc(fmt(o.required))+'</text>';
      out+='<rect class="viz-bar" x="'+(w-lw-plot)+'" y="'+(y+19)+'" width="'+(plot*o.delivered/maxReq).toFixed(1)+'" height="15" rx="7" fill="'+C[1]+'"><title>'+esc(o.name+' — المسلّم: '+fmt(o.delivered)+' ('+pct(o.required>0?100*o.delivered/o.required:0)+')')+'</title></rect>';
      out+='<text class="viz-value" x="'+(w-lw-plot-8)+'" y="'+(y+31)+'" text-anchor="end">'+esc(fmt(o.delivered))+'</text>';
    });
    ot.innerHTML=svg(w,h,out,'كمية كل طلب مقارنة بما تم تسليمه')+legend(['المطلوب','المسلّم'])+caption('الوحدة: كمية الطلب — الشريط الأعلى المطلوب والأسفل المسلّم.');
  }
  var f=audit.financials||{};
  bars('vizProfit',[
    {label:'الإيرادات',value:num(f.revenue),color:C[1]},
    {label:'تكلفة الماكينات',value:num(f.machine),color:C[0]},
    {label:'الخامات',value:num(f.materials),color:C[2]},
    {label:'تخزين المنتج',value:num(f.finishedHolding),color:C[3]},
    {label:'تخزين الخامات',value:num(f.materialHolding),color:C[4]},
    {label:'غرامة التأخير',value:num(f.late),color:C[5]},
    {label:'غرامة العجز',value:num(f.shortage),color:C[6]},
    {label:'صافي الربح',value:num(f.actualProfit),color:num(f.actualProfit)<0?'var(--danger)':'var(--success)'}
  ],{label:'إيرادات، تكاليف، غرامات وصافي الربح',unit:'الوحدة: العملة المسجلة في إعدادات المصنع — كل القيم من حل HiGHS نفسه.'});
  var tb=el('planBindingTable');
  if(tb){tb.querySelectorAll('tbody tr').forEach(function(row){row.classList.toggle('viz-binding',!!row.lastElementChild&&row.lastElementChild.textContent.indexOf('Binding')===0);});}
}
function scenario(a,b){
  var target=el('scenarioVisual');if(!target)return;
  var k=[['الربح الحقيقي','profit'],['قيمة الهدف الموزونة','weighted'],['الإنتاج','produced'],['التسليم','delivered'],['العجز','shortage'],['التأخير (وحدة × يوم)','lateUnitDays']];
  var w=width(target,620),lw=Math.round(Math.min(160,Math.max(96,w*0.26))),rw=Math.round(Math.min(96,Math.max(58,w*0.15)));
  var plot=Math.max(60,w-lw-rw-14),rowH=74,h=k.length*rowH+14,out='';
  k.forEach(function(row,i){
    var x=num(a[row[1]]),y=num(b[row[1]]),max=Math.max(1,Math.abs(x),Math.abs(y)),top=14+i*rowH;
    var diff=tidy(y-x,2),diffText=diff===0?'لا تغيير':fmt(Math.abs(diff))+(diff>0?' أعلى':' أقل');
    out+='<text x="'+(w-2)+'" y="'+(top+20)+'" text-anchor="end">'+esc(row[0])+'</text>';
    out+='<rect x="'+(w-lw-plot)+'" y="'+top+'" width="'+plot+'" height="14" rx="7" fill="var(--chart-track)"/>';
    out+='<rect class="viz-bar" x="'+(w-lw-plot)+'" y="'+top+'" width="'+(plot*Math.abs(x)/max).toFixed(1)+'" height="14" rx="7" fill="'+C[0]+'"><title>'+esc('الأساس — '+row[0]+': '+fmt(x))+'</title></rect>';
    out+='<text class="viz-value" x="'+(w-lw-plot-8)+'" y="'+(top+12)+'" text-anchor="end">'+esc(fmt(x))+'</text>';
    out+='<rect x="'+(w-lw-plot)+'" y="'+(top+20)+'" width="'+plot+'" height="14" rx="7" fill="var(--chart-track)"/>';
    out+='<rect class="viz-bar" x="'+(w-lw-plot)+'" y="'+(top+20)+'" width="'+(plot*Math.abs(y)/max).toFixed(1)+'" height="14" rx="7" fill="'+C[1]+'"><title>'+esc('السيناريو — '+row[0]+': '+fmt(y))+'</title></rect>';
    out+='<text class="viz-value" x="'+(w-lw-plot-8)+'" y="'+(top+32)+'" text-anchor="end">'+esc(fmt(y))+'</text>';
    out+='<text class="viz-diff" x="'+(w-lw-plot)+'" y="'+(top+52)+'">'+esc('الفرق: '+diffText)+'</text>';
  });
  target.innerHTML=svg(w,h,out,'مقارنة ستة مؤشرات بين خطتي الأساس والسيناريو، مقياس مستقل لكل مؤشر')+legend(['الخطة الأساسية','السيناريو'])+caption('أطوال الأعمدة تمثل القيمة المطلقة؛ راجع الإشارة والفروق الرقمية، خاصة عند وجود ربح سالب.')+'<p class="viz-hint">القيم من نتيجتي HiGHS؛ لكل مؤشر مقياسه المستقل.</p>';
}
function countMetrics(target,metrics){
  if(!target||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var nodes=target.querySelectorAll('.plan-metric strong');
  nodes.forEach(function(node,i){
    var value=metrics[i]&&metrics[i][1];
    if(!value||/[^0-9\-.,٬٫٠-٩]/.test(String(value)))return;
    var en=String(value).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);}).replace(/٬/g,'').replace(/٫/g,'.').replace(/,/g,'');
    var goal=Number(en);if(!Number.isFinite(goal)||Math.abs(goal)>1e12)return;
    var start=null,original=node.textContent;
    function tick(time){if(!node.isConnected)return;if(start===null)start=time;var progress=Math.min(1,(time-start)/700),ease=1-Math.pow(1-progress,3);node.textContent=fmt(goal*ease);if(progress<1)requestAnimationFrame(tick);else node.textContent=original;}
    requestAnimationFrame(tick);
  });
}
var lastRender=null;
function remember(type,args){lastRender={type:type,args:args};}
var productionBase=production,scenarioBase=scenario;
production=function(input,model,audit){remember('production',[input,model,audit]);return productionBase(input,model,audit);};
scenario=function(a,b){remember('scenario',[a,b]);return scenarioBase(a,b);};
var resizeTimer=null;
function redrawOnResize(){
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(function(){
    if(!lastRender)return;
    if(lastRender.type==='production')productionBase.apply(null,lastRender.args);
    else scenarioBase.apply(null,lastRender.args);
  },250);
}
root.addEventListener('resize',redrawOnResize);
function redrawNow(){
  if(!lastRender)return;
  if(lastRender.type==='production')productionBase.apply(null,lastRender.args);
  else scenarioBase.apply(null,lastRender.args);
}
root.FDISVisualCharts={production:production,scenario:scenario,countMetrics:countMetrics,redraw:redrawNow};
})(window);
