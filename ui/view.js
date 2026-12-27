
const html=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let S, online=false,key='',busy=false,offline=false,dark=false,rev=0;
try{key=sessionStorage.getItem('guzkey')||'';dark=localStorage.getItem('guztheme')==='night'}catch{}
const pins=[18,25,26,32,27],testSec=[5,10,10,10,2];
const quota=()=>Math.max(0,cfg().cap-S.used),used=()=>S.used;
const tod=()=>Math.max(S.wall,0);
const isDay=()=>S.wall>=0&&mod(tod()-parseTime(cfg().on),86400)<dayLength();
const reading=i=>S.v[i];
const show=i=>reading(i)==null?'—':fmt(reading(i),i<2?1:0);
const views=['light','vent','blow','humidity','water'];
const locks=['','Недостоверный сигнал датчика грунта','После полива влажность не выросла','Прерван полив. Проверь питание и журнал','Ошибка памяти. Выходы отключены'];
glyph.wifi='M2 8q10-8 20 0M5 12q7-6 14 0M8 16q4-4 8 0M11 20a1 1 0 1 0 2 0a1 1 0 1 0-2 0';
const run=(a,t,c='',extra='')=>btn(a,t,'action wide '+c,extra);
function timeOf(age){return S.wall<0?timeLeft(age)+' назад':clock(S.wall-age,true)}
function warnings(){
 const a=[];
 if(S.lock)a.push([locks[S.lock],'Проверь систему перед сбросом.','go:2']);
 if(S.v[0]==null)a.push(['Нет связи с SHT3X','Туман и свет заблокированы. Проверь D21 и D22.','open:about']);
 else if(S.over)a.push(['Перегрев','Свет отключён до охлаждения до 32 °C.','open:climate']);
 if(S.wall<0)a.push(['Часы не настроены','Установи время телефона для расписания.','open:clock']);
 if(S.v[3]==null)a.push(['Нет стабильного сигнала D34','Проверь кабель датчика грунта.','open:soil']);
 else if(cfg().rawDry&&S.v[2]==null)a.push(['Грунт за границами калибровки','Проверь датчик и точки ADC.','open:soil']);
 return a;
}
function navigation(){
 let alerts=warnings();
 $('header').innerHTML=`<div class="frame bar">${btn('go:0',`<span class="logo">${ico('sprout',25)}</span><span>Guzbox <em>One</em></span>`,'mark','aria-label="Guzbox One, обзор"')}
 <nav aria-label="Разделы">${tabs.map((name,i)=>btn('go:'+i,`<span class="icoWrap">${ico(['home','chart','drop','grid','tune'][i])}</span>${name}`,i===page?'active':'',i===page?'aria-current="page"':'')).join('')}</nav>
 <div class="flex">${btn('open:wifi',ico('wifi',19)+`<span>${S.ip?'Дом':'Бокс'}</span>`,'demo','aria-label="Wi-Fi"')}${round('theme',dark?'sun':'moon','Сменить тему')}${btn('open:log',ico('bell')+(alerts.length?`<span class="counter">${alerts.length}</span>`:''),'round','aria-label="События"')}</div></div>`;
}
function logs(n=4){
 return `<div class="rows">${S.log.slice(0,n).map(([age,i,text])=>`<div class="log">${tile(icons[i]||'log',i===4?'blue':'',18)}<div class="grow"><b>${html(text)}</b>${i>=0?`<small>${names[i]} · D${pins[i]}</small>`:''}</div><time>${timeOf(age)}${age>=86400?`<small>${Math.floor(age/86400)} дн. назад</small>`:''}</time></div>`).join('')}</div>`;
}
function reason(i){
 if(S.test===i)return `Тест · ещё ${S.testLeft} с`;
 if(i===4){
  if(S.lock)return 'Полив заблокирован';
  if(S.phase)return (S.phase===1?'Подача · ':'Впитывание · ')+timeLeft(S.wait);
  if(S.pause)return 'Пауза · '+timeLeft(S.pause);
  if(S.auto&&S.reserveWait>=0)return S.reserveWait?'Резерв через '+timeLeft(S.reserveWait):(S.reason==='Проверь датчик и калибровку грунта'?'Резерв ожидает разрешения подачи':S.reason||'Резерв');
  return S.reason||(S.auto?'Авто · ниже '+cfg().start+' %':'Только вручную');
 }
 if(i===0&&(S.v[0]==null||S.over))return 'Защита по температуре';
 if(S.mode[i]===2)return 'Выключено вручную';
 if(i>0&&S.cold)return 'Пауза из-за холода';
 if(i===3){
  if(S.v[1]==null)return 'Нет данных SHT3X';
  if(S.on[1])return 'Работает вытяжка';
  if(S.fog)return 'Пауза · '+timeLeft(S.fog);
  if(S.v[1]>=cfg().wet)return 'Высокая влажность';
 }
 if(S.mode[i]===1)return 'Вручную · ещё '+timeLeft(S.hold[i]);
 if(i===0)return S.wall<0?'Ожидание времени':`Авто · ${cfg().on} – ${cfg().off}`;
 if(i===1){
  if(S.heat||S.damp)return S.heat&&S.damp?'Жарко и влажно':S.heat?'По температуре':'По влажности';
  if(S.fan)return 'Ещё '+timeLeft(S.fan);
  return !timed('periodic')?'По климату':'Через '+timeLeft(S.due);
 }
 if(i===2){
  if(!timed('blow'))return 'Таймер выключен';
  let n=S.blow%(timed('freq')*60);
  return S.on[2]?'Ещё '+timeLeft(timed('span')*60-n):'Через '+timeLeft(timed('freq')*60-n);
 }
 return `Авто · ${cfg().low}–${cfg().high} %`;
}
function hero(){
 return `<section class="hero ${isDay()?'':'night'}">${scenery()}
 <div><div class="eyebrow">${ico(isDay()?'sun':'moon',18)}${S.wall<0?'Часы бокса':isDay()?'Световой день':'Ночной период'}</div>
 ${btn('open:clock',S.wall<0?'--:--':clock(tod()),'big','aria-label="Часы бокса"')}
 <span class="period">Свет ${S.on[0]?'включён':'выключен'}</span>
 <span class="hours">${!S.mode[0]&&S.wall>=0&&S.on[0]==isDay()?'До '+(isDay()?cfg().off:cfg().on)+' · ещё '+span(untilSwitch()):S.mode[0]===2?'Расписание выключено':reason(0)}</span></div>
 ${btn('open:vent',`${ico('fan',21,S.on[1]?'spin':'')}<span>${S.on[1]?'Вытяжка':'Проветривание'}</span><b>${reason(1)}</b>`,'next')}</section>`;
}
function metrics(){
 return `<div><div class="sectionPhone"><h2>Датчики</h2>${link('go:1','Все графики')}</div><div class="metrics">${short.map((name,i)=>btn(i===2&&!cfg().rawDry?'open:soil':'graph:'+i,`<span class="label">${ico(metricIcon[i],19)}${name}</span><span class="reading">${show(i)} <i>${units[i]}</i></span>${reading(i)==null?`<span class="rawline">${i===2&&!cfg().rawDry?'Калибровать →':'Нет сигнала'}</span>`:plot(i)}`,'card metric',`style="--ink:var(--c${i})" aria-label="${labels[i]}, ${show(i)} ${units[i]}"`)).join('')}</div></div>`;
}
function device(i,full=false){
 let t=S.on[i]?'good':'';
 const main=`${tile(icons[i],t,22,(i===1||i===2)&&S.on[i])}<div class="grow"><b>${names[i]}</b><small>${reason(i)}</small></div>${status(i)}`;
 if(!full)return btn(i===4?'go:2':'device:'+i,main,'device');
 return `<section class="card" id="dev${i}"><div class="ctrlTitle">${main}</div>
 ${i===4?run('go:2',ico('drop',18)+'Управление поливом','secondary'):segments('mode:'+i,['Авто',i===3?'На 30 с':'На 15 мин','Выкл'],S.mode[i])}
 <div class="row gap"><small>D${pins[i]} · ${['Реле HIGH','M1','M2','M4','M3'][i]}</small>${link('open:'+views[i],'Параметры')}</div>
 </section>`;
}
function overview(){
 let alerts=warnings();
 return `${alerts.length?`<div class="warns">${alerts.map(([t,s,a])=>btn(a,ico('alert',20)+`<div class="grow"><b>${t}</b>${s}</div>`,'warn')).join('')}</div>`:''}
 <div class="front">${hero()}${metrics()}</div>
 <div class="bottom">
 ${card('Оборудование',`<div class="rows">${names.map((_,i)=>device(i)).join('')}</div>`,link('go:3','Управление'))}
 <div class="stack">
 ${card('Полив',budget()+`<div class="row gap"><span class="tag ${S.lock?'bad':S.auto?'good':''}">${S.lock?'Заблокирован':S.auto?'Автоматический':'Вручную'}</span>${link('go:2','Открыть полив')}</div>`)}
 ${card('События',logs(3),link('open:log','Журнал'))}
 </div></div>`;
}
function graphs(){
 let i=metric;
 return heading('Графики','История за '+(range===1?'60 минут':range+' ч'))+`<div class="graphGrid">${card('',`
 <div class="select"><select aria-label="Датчик" id="selectMetric">${labels.map((n,j)=>`<option value="${j}" ${j===i?'selected':''}>${n}</option>`).join('')}</select></div>
 <div class="row gap"><div class="reading">${show(i)} <i>${units[i]}</i></div><span class="tag">${S.wall<0?'Время не задано':clock(tod())}</span></div>
 <div class="gap">${segments('range',['1 ч','6 ч','24 ч'],[1,6,24].indexOf(range))}</div>
 ${plot(i,true)}<small>Одна точка каждые 5 минут и текущее значение. История хранится в памяти до перезапуска.${S.wall<0?' Для подписей времени синхронизируй часы.':''}</small>`)}
 <div class="stack">${card('Датчики',`<div class="miniMetrics">${labels.map((n,j)=>btn('graph:'+j,`<span style="color:var(--c${j})">${ico(metricIcon[j])}</span><div class="grow simple">${n}</div><b>${show(j)} ${units[j]}</b>`,'device'+(i===j?' sel':''))).join('')}</div>`)}
 ${card('События',logs(3),link('open:log','Журнал'))}</div></div>`;
}
function devices(){
 return heading('Устройства','Режим каждого канала выбирается отдельно.',btn('open:test',ico('lab',17)+'Тест','tag good'))+`<div class="matrix">${names.map((_,i)=>device(i,true)).join('')}
 ${card('Управление',`<p>Ручной пуск ограничен по времени, потом канал выключится. Для постоянной работы по правилам выбери «Авто».</p>
 <div class="gap">${run('normal','Авто для света и вентиляторов','secondary')}${run('open:test','Проверить все каналы по очереди','secondary')}</div>
 <small>Туман и насос включаются отдельно. Состояние показывает команду ESP32. Обратной связи от механизмов нет.</small>`)}</div>`;
}
function water(){
 const c=cfg();
 let ctl='';
 if(S.lock){
  ctl=`<div class="warn bad">${ico('alert')}<div><b>${locks[S.lock]}</b>Проверь воду, шланг, насос и датчик.</div></div>`+(S.lock===4?'':run('unlock','Снять блокировку после проверки','secondary gap'));
 }else if(S.phase){
  ctl=`<div class="panel"><div class="row"><strong>${S.phase===1?'Подача воды':'Впитывание'}</strong>${timeLeft(S.wait)}</div>${bar(100*(1-S.wait/(S.phase===1?duration():60*c.soak)),'fluid')}<small>${S.backup?'Резервная порция':S.hand?'Ручная порция':`Порция ${S.part} из ${c.count}`} · ${c.dose} мл ${S.backup?'':'· до полива '+S.base+' %'}</small></div>${run('disarm','Остановить цикл','danger')}`;
 }else{
  ctl=`<div class="gap">${segments('waterMode',['Вручную','Авто'],S.auto?1:0)}</div>`+
   (!S.auto?run('dose',ico('drop',18)+'Подать '+c.dose+' мл','gap',S.reason?'disabled':''):'')+
   `<p class="gap">${reason(4)}</p>`;
 }
 return heading('Полив','Один горшок · капельная подача',btn('open:cal','Калибровка','tag good'))+`<div class="two">
 <div class="stack">
 ${card('Резерв при потере датчика',datum('Интервал',S.reserve?S.reserve+' ч':'Выключен')+
 (S.auto&&!S.phase&&S.v[2]!=null?[0,12,24,48].map(h=>btn('reserve:'+h,h?h+' ч':'Выкл',h===S.reserve?'tag good':'tag')).join(' '):'')+
 note('Настраивается при работающем датчике в режиме Авто. После непрерывной потери сигнала — одна порция '+c.dose+' мл за интервал. При восстановлении возврат к датчику. Отключается вместе с авто или при перезагрузке.'))}
 ${card('Влажность грунта',`<div class="row"><div class="reading">${show(2)} <i>%</i></div>${link('graph:2','График')}</div>
 ${bar(S.v[2]||0)}<div class="row"><small>Старт ниже ${c.start} %</small><small>Цель ${c.goal} %</small></div>${ctl}`,link('open:water','Настроить'))}
 ${card('Расход воды',budget()+`<small class="gap">Расчётный объём. Списываем порцию целиком при старте, даже при досрочной остановке. Датчика уровня воды нет.</small>`)}
 </div><div class="stack">
 ${card('Калибровка',`<div class="rows">${block('open:soil','Датчик грунта','sprout',c.rawDry?`Сухо ${c.rawDry} · влажно ${c.rawWet} ADC`:'Снять две точки','good')}${block('open:cal','Подача насоса','flask',flow()?fmt(flow(),3)+' мл/с':'Измерить три порции','blue')}</div>`)}
 ${card('Защита от перелива',`<div class="rows">${datum('Порция',c.dose+' мл'+(flow()?' · '+fmt(duration(),2)+' с':''))}${datum('На впитывание',c.soak+' мин')}${datum('Порций за цикл','До '+c.count)}${datum('Между циклами',span(c.rest*60))}${datum('Отсечка насоса',c.timeout+' с')}${datum('Предел за 24 часа',c.cap+' мл')}</div>
 ${note('Если нет сигнала и резерв выключен или после паузы влажность не выросла, насос блокируется до ручной проверки. Лимиты действуют и на ручную порцию.')}`,link('open:water','Изменить'))}
 </div></div>`;
}
function settings(){
 const c=cfg(),timer=k=>c['periodic'+k]?c['duration'+k]+' с после '+c['every'+k]+' мин':'выкл';
 const blow=k=>c['blow'+k]?c['span'+k]+' из '+c['freq'+k]+' мин':'выкл';
 return heading('Настройки','Пороги и расписания сохраняются в ESP32.')+`<div class="two"><div class="stack">
 ${card('Климат и свет',`<div class="rows">
 ${block('open:light','Фитолампа','sun',c.on+' – '+c.off+' · '+span(dayLength()),'amber')}
 ${block('open:climate','Температура','thermo',`Вкл от ${fmt(c.hot,1)} °C · выкл при ${fmt(c.cool,1)} °C`)}
 ${block('open:humidity','Влажность воздуха','mist',`Туман ${c.low}–${c.high} % · вытяжка ${c.dry}–${c.wet} %`,'blue')}
 ${block('open:vent','Проветривание','fan',`День · ${timer('D')}<br>Ночь · ${timer('N')}`,'good')}
 ${block('open:blow','Внутренний обдув','wind',`День · ${blow('D')}<br>Ночь · ${blow('N')}`)}
 </div>`)}
 ${card('Полив и калибровка',`<div class="rows">
 ${block('open:water','Полив и ограничения','drop',c.dose+' мл · до '+c.count+' порций за цикл','blue')}
 ${block('open:cal','Подача насоса','flask',flow()?fmt(flow(),3)+' мл/с':'Не откалиброван')}
 ${block('open:soil','Датчик грунта','sprout',c.rawDry?`Сухо ${c.rawDry} · влажно ${c.rawWet} ADC`:'Не откалиброван','good')}</div>`)}
 </div><div class="stack">
 ${card('Подключение',`<div class="rows">
 ${block('open:wifi','Wi-Fi','wifi',S.ip?html(S.ssid)+' · '+S.ip:'GUZBOX_ONE · '+html(S.ap||'поиск сети'),'good')}
 ${block('open:clock','Часы и часовой пояс','clock',S.wall<0?'Синхронизировать':clock(S.wall,true)+' · '+zoneLabel())}
 ${block('open:test','Тест механизмов','lab','Один канал за раз')}
 </div>`)}
 ${card('Приложение',`<div class="rows">
 ${block('open:log','Журнал','log','События с момента запуска')}
 ${block('theme','Тёмная тема',dark?'sun':'moon','', '',`<span class="tag ${dark?'good':''}">${onoff(dark)}</span>`)}
 ${block('open:about','О системе','chip','Guzbox One · 1.1','',ico('info',18))}
 ${block('logout','Выйти из панели','reset','Режимы работы сохранятся')}</div>`)}
 </div></div>`;
}
function render(){
 if(!S)return;
 document.documentElement.classList.toggle('dark',dark);
 $('meta[name=theme-color]').content=dark?'#101915':'#f4f6f2';
 navigation();
 $('main').innerHTML=[overview,graphs,water,devices,settings][page]()+`<div class="foot">${ico('chip',15)}ESP32 · ${html(S.ip||'GUZBOX_ONE')} · ${timeLeft(S.t)} в работе</div>`;
 $('#runbar').innerHTML=`<div class="frame row"><span class="inline">${S.test>=0?`${names[S.test]} · ${S.testLeft} с`:S.phase?`Полив · ${timeLeft(S.wait)}`:S.on.some(Boolean)?`Активно · ${S.on.filter(Boolean).length} из 5`:'Все выходы выключены'}</span>${btn('stop',ico('stop',15)+'Стоп всё','kill')}</div>`;
}

