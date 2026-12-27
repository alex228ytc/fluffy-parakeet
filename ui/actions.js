
const scales=['hot','cool','cold','f1','f2','f3'];
let seq=0,refreshAt,historyAt=-1,clockSent=false,pointer=false,cmdId=0;
function flag(message=''){
 const e=modal.open?$('#sheetError'):$('#message');
 if(e){e.classList.remove('ok');e.textContent=message;e.hidden=!message}
 if(message&&S&&!modal.open)toast(message);
}
function showPanel(visible){
 $('#login').hidden=visible;
 for(const el of document.querySelectorAll('header,main,#runbar'))el.hidden=!visible;
 if(!visible){$('#offline').hidden=true;$('#code').value=''}
}
function logout(message=''){
 ++seq;clearTimeout(refreshAt);
 closeSheet();S=null;key='';online=false;historyAt=-1;clockSent=false;offline=false;
 try{sessionStorage.removeItem('guzkey')}catch{}
 page=0;showPanel(false);flag(message);
}
function disconnected(){
 online=false;offline=true;document.body.classList.add('disconnected');
 $('#offline').hidden=!S;
 if(!S)flag('Нет связи. Проверь подключение к Wi-Fi бокса.');
 else if(modal.open)flag('Нет связи с боксом. Данные не обновляются.');
}
async function request(path,data){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
 try{
  const args={signal:controller.signal,headers:{'X-Guz':key},cache:'no-store'};
  if(data){args.method='POST';args.body=new URLSearchParams(data)}
  const r=await fetch(path,args);
  if(!r.ok)throw Object.assign(new Error(await r.text()),{http:r.status});
  if(data){if((await r.text())!=='OK')throw Error('response');return}
  return await r.json();
 }finally{clearTimeout(timeout)}
}
function draw(){
 if(!S)return;
 if(modal.open&&!pointer)refreshSheet();
 if(!pointer&&document.activeElement?.id!=='selectMetric'&&document.activeElement?.id!=='plotSlide')render();
}
function later(){
 clearTimeout(refreshAt);
 if(key&&!document.hidden)refreshAt=setTimeout(refresh,!online?3300:S&&(S.test>=0||S.phase===1)?800:2200);
}
function phoneTime(){return {zone:-new Date().getTimezoneOffset(),epoch:Math.floor(Date.now()/1000)}}
async function refresh(){
 if(!key||busy)return;
 clearTimeout(refreshAt);
 const n=++seq;
 try{
  const s=await request('/api'+(sheet==='log'?'?log=1':''));
  if(n!==seq)return;
  if(!s||!Array.isArray(s.on)||!s.cfg)throw Error('bad data');
  if(S&&s.t<S.t){historyAt=-1;clockSent=false;focusTime=null;closeSheet();toast('ESP32 перезапущена')}
  const c=s.cfg;
  for(const a of ['on','off'])c[a]=clock(c[a]*60);
  for(const a of scales)c[a]/=10;
  s.offset=s.wall-s.t;s.latch=s.lock;
  s.hist=historyAt<0?[]:S.hist;
  if(offline){flag();toast('Связь восстановлена')}
  online=true;offline=false;document.body.classList.remove('disconnected');$('#offline').hidden=true;
  if(!S){try{sessionStorage.setItem('guzkey',key)}catch{}showPanel(true);$('#code').value=''}
  S=s;draw();
  if(s.wall<0&&!clockSent){
   clockSent=true;
   return send('clock',phoneTime());
  }
  if(historyAt<0||s.t-historyAt>=300){
   let rows=await request('/history');
   if(n!==seq)return;
   s.hist=rows.map(([t,a,h,soil,raw])=>[t,a===-30000?null:a/10,h<0?null:h/10,soil<0?null:soil,raw<0?null:raw]);
   historyAt=s.t;draw();
  }
 }catch(e){
  if(n!==seq)return;
  if(e.http===401)logout('Проверь ключ панели.');
  else {console.warn(e);disconnected()}
 }finally{if(n===seq)later()}
}
async function send(op,args={},msg='',dismiss=false){
 const stop=['stop','disarm','cancel'].includes(op);
 if(!key||!S)return;
 if(!stop&&(busy||!online)){flag(busy?'Дождись ответа контроллера':'Дождись восстановления связи');return}
 const id=++cmdId,previous=sheet;
 busy=true;++seq;clearTimeout(refreshAt);flag();
 try{
  await request('/cmd',{op,...args});
  if(id!==cmdId||!S)return;
  if(dismiss&&sheet===previous)closeSheet();
  if(op==='wifi'&&$('#pw')){$('#pw').value='';$('#pw').type='password';$('[data-do="showpass"]').textContent='Показать пароль'}
  if(op==='forget'&&$('#networkForm'))$('#networkForm').elements.ssid.value='';
  if(msg){
   if(modal.open){
    const e=$('#sheetError');e.classList.add('ok');e.textContent=msg;e.hidden=false;
    setTimeout(()=>{if(e.textContent===msg){e.hidden=true;e.classList.remove('ok')}},3400);
   }else toast(msg);
  }
 }catch(e){
  if(id!==cmdId||!S)return;
  if(e.http===401){logout('Ключ отклонён');return}
  if(e.http===409)flag(e.message);
  else{disconnected();flag('Нет подтверждения. Проверь состояние бокса перед повтором.')}
 }finally{
  if(id===cmdId){
   busy=false;
   if(key)refresh();
  }
 }
}
async function copyAddress(){
 const url=`http://${S.ip}/`;
 try{await navigator.clipboard.writeText(url)}
 catch{
  const el=document.createElement('textarea');el.value=url;modal.append(el);el.select();
  const ok=document.execCommand('copy');el.remove();if(!ok){prompt('Адрес панели',url);return}
 }
 flag('Адрес скопирован');
}
document.addEventListener('submit',e=>{
 e.preventDefault();const formEl=e.target;
 if(formEl.id==='auth'){
  key=$('#code').value.trim();if(!key)return;
  flag('Подключение…');refresh();return;
 }
 if(formEl.id==='networkForm'){
  if(confirm('Сохранить домашнюю сеть в ESP32 и подключиться?'))send('wifi',Object.fromEntries(new FormData(formEl)),'Сеть сохранена. Дождись адреса роутера.');
  return;
 }
 if(formEl.id!=='edit')return;
 const obj=formData();
 for(const a of Object.keys(obj)){
  if(scales.includes(a))obj[a]=Math.round(obj[a]*10);
  if(a==='on'||a==='off')obj[a]=Math.round(parseTime(obj[a])/60);
 }
 send('set',{rev,...obj},'Настройки сохранены',true);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');
 if(!b||b.disabled)return;
 const [a,k,l]=b.dataset.do.split(':'),i=+k,m=+l;
 if(a==='close'){closeSheet();draw();return}
 if(!S)return;
 switch(a){
 case 'go':go(i);return;
 case 'device':go(3);$('#dev'+i).scrollIntoView({block:'center'});return;
 case 'open':openSheet(k);return;
 case 'graph':metric=i;go(1);return;
 case 'range':range=[1,6,24][i];focusTime=null;render();return;
 case 'theme':dark=!dark;try{localStorage.setItem('guztheme',dark?'night':'light')}catch{}render();return;
 case 'logout':logout();return;
 case 'copy':copyAddress();return;
 case 'showpass':{
  const el=$('#pw');el.type=el.type==='password'?'text':'password';
  b.textContent=el.type==='password'?'Показать пароль':'Скрыть пароль';return;
 }
 case 'altvent':for(const [n,v] of Object.entries({everyD:15,durationD:20,everyN:30,durationN:15}))$('#edit').elements[n].value=v;return;
 case 'grab':if(!online||S.v[3]==null){flag('Нет свежего сигнала от датчика');return}
  $('#edit').elements[k].value=S.v[3];flag();return;
 case 'sync':send('clock',phoneTime(),'Время установлено',true);return;
 case 'normal':if(confirm('Включить автоматику света и вентиляторов по заданным правилам?'))send('normal',{},'Авто для света и вентиляторов включено');return;
 case 'test':if(confirm(`${names[i]} · запустить на ${testSec[i]} с?${i===4?' Шланг должен быть в стакане.':i===3?' Проверь воду.':''}`))send('test',{i});return;
 case 'prime':case 'measure':if(confirm(`Шланг выведен в стакан? Запустить насос на ${a==='prime'?2:30} с вне лимита полива?`))send(a);return;
 case 'cancel':send('cancel',{},'Тест остановлен');return;
 case 'stop':send('stop',{},'Все каналы выключены');return;
 case 'mode':if(S.mode[i]===m)return;
  if(m===2||confirm(`${names[i]} · ${m===0?'включить автоматический режим':i===3?'включить на 30 секунд':'включить на 15 минут'}?${i===3?' Проверь уровень воды.':''}`))send('mode',{i,m});return;
 case 'reserve':if(i!==S.reserve&&(!i||confirm('При потере сигнала подавать '+cfg().dose+' мл каждые '+i+' ч без контроля влажности?')))send('reserve',{i});return;
 case 'waterMode':if(i===S.auto)return;
  if(i===0)send('disarm');else if(confirm(`Шланг в горшке, вода есть? Автоматически подавать по ${cfg().dose} мл при сухом грунте?`))send('arm');return;
 case 'dose':if(confirm(`Подать одну порцию до ${cfg().dose} мл в горшок?`))send('manual');return;
 case 'disarm':send('disarm',{},'Полив отключён');return;
 case 'unlock':if(confirm('Насос, вода, шланг и датчик проверены? Автополив останется выключенным.'))send('unlock');return;
 case 'forget':if(confirm('Удалить домашнюю сеть из ESP32? Подключись затем к GUZBOX_ONE.'))send('forget',{},'Подключись к GUZBOX_ONE');return;
 }
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.closest('#edit')){preview();flag();return}
 if(el.id==='plotSlide'&&graphData){
  focusTime=+el.value;
  const {a,X,Y}=graphData,[t,value]=a[focusTime];
  $('#atTime').textContent=S.wall<0?timeLeft(S.t-t)+' назад':clock(t+S.offset);$('#atValue').textContent=graphValue(value);
  $('#cross').setAttribute('transform','translate('+X(t)+' 0)');
  $('#point').setAttribute('cx',X(t));$('#point').setAttribute('cy',Y(value));$('#point').setAttribute('opacity',value===null?0:1);
 }
});
document.addEventListener('change',e=>{
 if(e.target.id==='selectMetric'){metric=+e.target.value;focusTime=null;render()}
 if(e.target.id==='plotSlide')e.target.blur();
});
document.addEventListener('pointerdown',()=>pointer=true);
for(const event of ['pointerup','pointercancel'])document.addEventListener(event,()=>pointer=false);
modal.addEventListener('cancel',e=>{e.preventDefault();closeSheet();draw()});
document.addEventListener('visibilitychange',()=>{pointer=false;if(!document.hidden)refresh();else clearTimeout(refreshAt)});
window.addEventListener('online',refresh);
window.addEventListener('offline',()=>{if(S)disconnected()});
document.documentElement.classList.toggle('dark',dark);
$('#brand').innerHTML=ico('sprout',29);
if(key){flag('Подключение…');refresh()}

