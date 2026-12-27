const names=['Фитолампа','Вытяжка','Обдув','Увлажнитель','Насос'];
const icons=['sun','fan','wind','mist','drop'];
const labels=['Температура воздуха','Влажность воздуха','Влажность грунта','Сигнал грунта'];
const short=['Воздух','Влажность','Влага в грунте','Сигнал D34'];
const units=['°C','%','%','ADC'];
const metricIcon=['thermo','drop','leaf','probe'];
const fmt=(n,d=0)=>Number(n).toFixed(d).replace('.',',');
const pad=n=>String(Math.floor(n)).padStart(2,'0');
const mod=(n,m)=>(n%m+m)%m;
const parseTime=s=>{const [h,m]=s.split(':').map(Number);return h*3600+m*60};
const clock=(s,ss=false)=>pad(mod(s,86400)/3600)+':'+pad(mod(s,3600)/60)+(ss?':'+pad(mod(s,60)):'');
const timeLeft=s=>{s=Math.max(0,Math.ceil(s));return s>=3600?Math.floor(s/3600)+' ч '+pad(s%3600/60)+' мин':s>=60?Math.floor(s/60)+' мин '+pad(s%60)+' с':s+' с'};
const span=s=>s>=3600?Math.floor(s/3600)+' ч'+(Math.floor(s%3600/60)?' '+Math.floor(s%3600/60)+' мин':''):s>=60?Math.ceil(s/60)+' мин':Math.ceil(s)+' с';
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const cfg=()=>S.cfg;
const dayLength=()=>mod(parseTime(cfg().off)-parseTime(cfg().on),86400);
const untilSwitch=()=>mod(parseTime(isDay()?cfg().off:cfg().on)-tod(),86400);
const part=()=>isDay()?'D':'N';
const timed=k=>cfg()[k+part()];
const onoff=b=>b?'Вкл':'Выкл';
const flow=(c=cfg())=>(c.f1+c.f2+c.f3)/90;
const duration=(c=cfg())=>Math.ceil(c.dose/flow(c)*1000)/1000;
const $=q=>document.querySelector(q);
const tabs=['Обзор','Графики','Полив','Устройства','Настройки'];
let page=0,metric=0,range=6,focusTime=null,sheet='',selected=-1,noticeTimer;
const modal=$('dialog');
const btn=(a,t,c='action',extra='')=>`<button type="button" class="${c}" data-do="${a}" ${extra}>${t}</button>`;
const link=(a,t)=>btn(a,t,'link');
const round=(a,i,t)=>btn(a,ico(i,20),'round',`title="${t}" aria-label="${t}"`);
const card=(t,b,side='')=>`<section class="card">${t?`<div class="title"><h2>${t}</h2>${side}</div>`:''}${b}</section>`;
const heading=(t,s='',extra='')=>`<div class="pageTop"><div><h1>${t}</h1>${s?`<p>${s}</p>`:''}</div>${extra}</div>`;
const section=(i,t)=>`<div class="sepHead"><h3 class="inline">${ico(i,18)}${t}</h3></div>`;
const note=(s,cls='')=>`<div class="note ${cls}">${ico('info',18)}<div>${s}</div></div>`;
const datum=(a,b)=>`<div class="datum"><span>${a}</span><b>${b}</b></div>`;
const block=(a,t,i,s='',tone='',right='')=>btn(a,`${tile(i,tone)}<div class="grow"><b>${t}</b>${s?`<small>${s}</small>`:''}</div>${right||ico('edit',17)}`,'actionRow');
const segments=(a,arr,value)=>`<div class="seg">${arr.map((t,i)=>btn(a+':'+i,t,i===value?'sel':'',`aria-pressed="${i===value}"`)).join('')}</div>`;
const live=(what,val)=>`<span data-live="${what}">${val}</span>`;
const status=i=>`<span class="status ${i===4&&S.latch?'bad':S.on[i]?'good':''}">${i===4&&S.latch?'Стоп':onoff(S.on[i])}</span>`;
function series(i,h){
 const begin=S.t-h*3600,arr=S.hist.filter(x=>x[0]>begin);
 let values=arr.map(x=>[x[0],x[i+1]]);
 if(!values.length||values.at(-1)[0]!==S.t)values.push([S.t,reading(i)]);
 return values;
}
function plot(i,big=false){
 const h=big?range:6,a=series(i,h),nums=a.filter(x=>x[1]!==null).map(x=>x[1]);
 if(nums.length<2&&!big)return '<small class=rawline>Идёт запись</small>';if(!nums.length)return '<p class="gap">За это время данных нет.</p>';
 let mn=Math.min(...nums),mx=Math.max(...nums),m=mx-mn,eps=[.3,1,1,.3][i],lo=mn-Math.max(m*.14,eps),hi=mx+Math.max(m*.14,eps);
 let w=big?344:162,H=big?189:37,top=big?9:4,bottom=H-(big?26:2),start=big?38:-1,right=w-(big?7:-1),color=`var(--c${i})`,k=(big?'big':'small')+i;
 const X=t=>start+(right-start)*(1-(S.t-t)/(h*3600)),Y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
 let svg=`<svg class="${big?'plot':'spark'}" viewBox="0 0 ${w} ${H}" preserveAspectRatio="${big?'xMidYMid meet':'none'}" aria-hidden="true"><defs><linearGradient id="g${k}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".26"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs>`;
 if(big){
  for(let j=0;j<4;j++){
   let n=lo+(hi-lo)*j/3,y=Y(n);svg+=`<path d="M${start} ${y}H${right}" fill="none" stroke="var(--faint)" stroke-dasharray="3 3"/><text x="0" y="${y+4}" fill="var(--muted)" font-size="13">${fmt(n,1)}</text>`;
  }
  for(let j=0;j<=4;j++)svg+=`<text x="${start+j*(right-start)/4}" y="185" text-anchor="${j===0?'start':j===4?'end':'middle'}" fill="var(--muted)" font-size="13">${S.wall<0?(j===4?'сейчас':'−'+Math.round(h*60*(1-j/4))+'м'):clock(tod()-h*3600*(1-j/4))}</text>`;
 }
 let paths=[],run=[];
 a.forEach(p=>{if(p[1]===null){if(run.length)paths.push(run);run=[]}else run.push(p)});
 if(run.length)paths.push(run);
 for(const points of paths){
  let group=Math.max(1,Math.floor(points.length/(big?190:37))),smooth=[];
  for(let j=0;j<points.length;j+=group){
   const b=points.slice(j,j+group);
   smooth.push([X(b[0][0]),Y(b.reduce((s,p)=>s+p[1],0)/b.length)]);
  }
  smooth[0]=[X(points[0][0]),Y(points[0][1])];
  if(points.length>1)smooth.push([X(points.at(-1)[0]),Y(points.at(-1)[1])]);
  let d=`M${smooth[0][0].toFixed(2)} ${smooth[0][1].toFixed(2)}`;
  for(let j=1;j<smooth.length;j++){
    const [u,v]=smooth[j-1],[x,y]=smooth[j],mid=(u+x)*.5;
    d+=` C${mid.toFixed(2)} ${v.toFixed(2)} ${mid.toFixed(2)} ${y.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  svg+=`<path d="${d}V${bottom}H${smooth[0][0]}Z" fill="url(#g${k})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${big?2.45:2}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
 }
 if(!big)return svg+'</svg>';
 let pos=focusTime==null?a.length-1:clamp(focusTime,0,a.length-1);
 svg+=`<path id="cross" d="M0 ${top}V${bottom}" transform="translate(${X(a[pos][0])} 0)" stroke="var(--muted)" stroke-dasharray="3 3"/><circle id="point" r="4.3" cx="${X(a[pos][0])}" cy="${Y(a[pos][1])}" stroke="var(--card)" stroke-width="2" fill="${color}" opacity="${a[pos][1]==null?0:1}"/></svg>`;
 graphData={a,X,Y};
 return svg+`<input class="plotSlide" aria-label="Точка на графике" type="range" min="0" max="${a.length-1}" value="${pos}" id="plotSlide" style="accent-color:${color}">
 <div class="row chartinfo"><span class="muted" id="atTime">${S.wall<0?timeLeft(S.t-a[pos][0])+' назад':clock(a[pos][0]+S.offset)}</span><b id="atValue">${graphValue(a[pos][1])}</b></div>
 <div class="tinygrid">${[['Минимум',mn],['Среднее',nums.reduce((s,v)=>s+v,0)/nums.length],['Максимум',mx]].map(([l,x])=>`<div><b>${fmt(x,1)} ${units[i]}</b><small>${l}</small></div>`).join('')}</div>`;
}
let graphData;
function graphValue(v){return v===null?'Нет данных':fmt(v,metric===0||metric===1?1:0)+' '+units[metric]}
function bar(n,c=''){return `<div class="track ${c}"><i style="width:${clamp(n,0,100)}%"></i></div>`}
function budget(){
 const c=cfg();
 return `<div class="row"><div><div class="waterN">${used()} <span>из ${c.cap} мл</span></div><small>За последние 24 часа</small></div>${tile('drop','blue',24)}</div>
 ${bar(used()/c.cap*100,quota()<c.dose?'red':'fluid')}
 <div class="row"><span class="small">Доступно ещё ${quota()} мл</span><b class="small">${c.dose} мл за раз</b></div>`;
}
function go(n){closeSheet();page=n;focusTime=null;render();window.scrollTo(0,0)}
function toast(t){
 const el=$('#toast');el.hidden=false;el.textContent=t;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.hidden=true,3200);
}

const field=(k,t,min,max,step=1)=>`<label class="field"><span>${t}</span><input name="${k}" type="${min==null?'time':'number'}" ${min==null?'':`min="${min}" max="${max}" step="${step}" inputmode="${step===1?'numeric':'decimal'}"`} value="${cfg()[k]}" required></label>`;
const check=(k,t,value=cfg()[k])=>`<label class="field"><span>${t}</span><input class="toggle" role="switch" name="${k}" type="checkbox" ${value?'checked':''}></label>`;
const buttons=(s,a,cls='')=>`<div class="sheetEnd">${btn(a,s,`action wide ${cls}`)}</div>`;
const form=(content,t='Сохранить')=>`<form id="edit"><div class="sheetBody">${content}</div><div class="sheetEnd" style="display:block"><div class="formError" id="err" role="alert" hidden></div><button class="action wide" type="submit">${t}</button></div></form>`;
function schedule(which){
 const vent=which==='vent';
 return ['D','N'].map((k,i)=>section(i?'moon':'sun',i?`Ночь · ${cfg().off} – ${cfg().on}`:`День · ${cfg().on} – ${cfg().off}`)+check((vent?'periodic':'blow')+k,'Работа по таймеру')+field((vent?'every':'freq')+k,vent?'Пауза после вытяжки, мин':'Период цикла, мин',1,720)+field((vent?'duration':'span')+k,vent?'Длительность, с':'Работа в цикле, мин',1,vent?600:720)).join('');
}
function editView(id){
 let c=cfg();
 switch(id){
 case 'light':return form(`<p>Границы дня и ночи задаёт расписание лампы, даже если ты переключаешь её вручную.</p>${section('sun','Световой день')}${field('on','Включать в')}${field('off','Выключать в')}<div class="panel" id="lightOut"></div>${note('D18 · Реле HIGH. Расписание работает через полночь. После настройки выбери «Авто» в устройствах.')}`);
 case 'climate':return form(`<p>Единые пороги на весь день. При остывании вытяжка проверяет ещё и влажность.</p>
 ${section('fan','Вытяжка по температуре')}${field('hot','Включать от, °C',5,34,.1)}${field('cool','Выключать при, °C',4,33,.1)}${field('cold','Остановить при холоде, °C',0,32,.1)}
 ${note('При холоде останавливаются вытяжка, обдув и туман. Обогревателя нет.')}<p class="gap">Приточный воздух не охладит бокс ниже комнатной температуры. При 35 °C свет отключится до охлаждения до 32 °C. При потере SHT3X свет и туман тоже отключаются.</p>`);
 case 'humidity':return form(`${section('mist','Увлажнитель')}${field('low','Включать при и ниже, %',1,92)}${field('high','Выключать при, %',2,94)}
 ${section('fan','Вытяжка по влажности')}${field('wet','Включать от, %',3,95)}${field('dry','Выключать при, %',2,94)}
 ${note('Между порогами сохраняется предыдущий запрос на увлажнение. Увлажнитель выключен, пока идёт вытяжка, и ещё 2 минуты после её остановки. Затем влажность проверяется заново. Автотуман работает импульсами до 60 с с паузой 60 с. Предельная влажность блокирует ручной пуск.')}`);
 case 'vent':return form(`<p>Вытяжка M1 обновляет воздух. Порог температуры и порог влажности работают независимо от таймера.</p>${schedule(id)}
 ${note('Пауза отсчитывается заново после остановки вентилятора, в том числе после перегрева. При холоде плановое проветривание приостанавливается.')}
 <div class="gap">${btn('altvent','Подставить 15 мин / 20 с и 30 мин / 15 с','action secondary wide')}</div>`);
 case 'blow':return form(`<p>Малый вентилятор M2 перемешивает воздух внутри. Его собственный таймер не связан с включениями вытяжки.</p>${schedule(id)}${note('Чтобы совсем отключить обдув, выключи оба таймера и оставь «Авто» либо выбери «Выкл» в устройствах.')}`);
 case 'water':return form(`<p>Порог срабатывает на старте цикла, цель проверяется после каждой порции.</p>
 ${section('drop','Подача воды')}${field('start','Начинать ниже, %',1,98)}${field('goal','Остановить при, %',2,100)}${field('dose','Порция, мл',1,300)}${field('soak','Пауза на впитывание, мин',1,180)}
 ${section('shield','Ограничения')}${field('count','Порций за цикл',1,10)}${field('rest','Между циклами, мин',5,1440)}${field('cap','За последние 24 часа, мл',1,3000)}${field('timeout','Не дольше за пуск, с',1,60)}
 <div class="panel" id="waterOut"></div>${note('Лимит, отсечка времени и паузы действуют также для ручного полива. Правка полива отключает автопуск и сохраняет текущую паузу.')}`);

 }
}
function closeSheet(){
 if(modal.open)modal.close();document.body.classList.remove('lock');modal.innerHTML='';sheet='';
}

