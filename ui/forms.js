
const titles={light:'Освещение',climate:'Температура воздуха',humidity:'Влажность воздуха',vent:'Проветривание',blow:'Внутренний обдув',water:'Правила полива',cal:'Калибровка насоса',soil:'Датчик грунта',log:'Журнал событий',about:'О системе',wifi:'Подключение по Wi-Fi',clock:'Часы бокса',test:'Тест механизмов'};
const zoneLabel=()=>`UTC${cfg().zone>=0?'+':'−'}${pad(Math.abs(cfg().zone)/60)}:${pad(Math.abs(cfg().zone)%60)}`;
function networkText(){
 const url=S.ip?`http://${S.ip}/`:'';
 return `${S.ap?datum('GUZBOX_ONE',S.ap):''}${S.ssid?datum('Роутер',html(S.ssid)):''}`+
 (url?`<div class="panel"><b>Роутер подключён · ${S.rssi} дБм</b><p>Переключи телефон на домашнюю сеть и открой</p><a href="${url}">${url}</a> ${btn('copy','Копировать','link')}${S.mdns?'<small>Второй адрес — http://guzbox.local/</small>':''}</div>`:S.ssid?note('Идёт подключение. Если через минуту адрес не появился, проверь имя и пароль роутера.'):'<p>Панель работает напрямую через сеть бокса. Подключать роутер необязательно.</p>');
}
function testInfo(){
 if(S.test>=0)return `<div class="panel row"><strong>${names[S.test]} · ${S.testLeft} с</strong>${btn('cancel','Стоп','action danger')}</div>`;
 return '';
}
function testList(){
 const active=S.mode.some(m=>m!==2)||S.auto||S.phase;
 return testInfo()+(active?note('Перед тестами выключи все каналы. «Стоп всё» сбросит автоматические режимы.')+run('stop','Стоп всё','danger gap'):'')+
 names.map((name,i)=>btn('test:'+i,tile(icons[i],S.test===i?'good':'')+`<div class="grow"><b>${name}</b><small>D${pins[i]} · ${testSec[i]} с</small></div>`+ico('play'),'device',(active||S.test!==-1)?'disabled':'')).join('');
}
function other(id){
 const c=cfg();
 switch(id){
 case 'log':return `<div class="sheetBody"><p>Последние 48 событий с момента включения.</p><div id="events" class="gap">${logs(48)}</div></div>`;
 case 'clock':return `<div class="sheetBody"><div id="timeLive"></div>
 <p class="gap">Без интернета время отсчитывает ESP32. После потери питания открой панель с телефона, чтобы снова запустить расписание. При доступе к интернету часы сверяются по NTP.</p>${note('При синхронизации копируется и часовой пояс телефона. Изменение времени может сразу переключить свет.')}</div>${buttons('Взять время с телефона','sync')}`;
 case 'wifi':return `<div class="sheetBody"><div id="network">${networkText()}</div>
 ${section('wifi','Домашняя сеть · 2,4 ГГц')}
 <form id="networkForm">
 <label class="line">Имя сети (SSID)<input type="text" name="ssid" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="32" required value="${html(S.ssid)}"></label>
 <label class="line">Пароль роутера<input type="password" id="pw" autocomplete="new-password" name="password" minlength="8" maxlength="63" required></label>
 ${btn('showpass','Показать пароль','link')}
 <button class="action wide">Сохранить и подключить</button>
 </form>
 <small class="gap">Соединение с телефоном может кратко прерваться. Если роутер недоступен, подключись к GUZBOX_ONE и открой 192.168.4.1. При работе через роутер точка доступа отключается после выхода клиентов и минимум 90 секунд связи.</small>
 ${run('forget','Забыть роутер','secondary gap')}</div>`;
 case 'test':return `<div class="sheetBody"><p>По одному каналу с автоотключением. Перед тестом насоса направь трубку в стакан, для тумана смочи фитиль.</p><div id="tests" class="gap">${testList()}</div>${note('Тест насоса и замеры в стакан не входят в лимит полива. После теста верни нужные режимы в разделе «Устройства».')}</div>`;
 case 'about':return `<div class="sheetBody"><h3>Guzbox One · 1.1</h3>${section('chip','ESP32 Dev Module')}
 ${names.map((n,i)=>datum(n,'D'+pins[i])).join('')}${datum('SHT3X · SDA / SCL','D21 / D22')}${datum('Грунт · ADC','D34')}${datum('Время работы',timeLeft(S.t))}
 ${section('shield','Повторный запуск')}<p>После перезагрузки туман и насос остаются выключенными. Свет и вентиляторы могут возобновить «Авто». До настройки часов действуют ночные интервалы, свет по таймеру выключен.</p>
 ${note('В боксе нет датчика уровня, протечки или расхода. Проверяй запас воды и поддон. Для полного отключения питания используй физический выключатель.')}
 ${note('Панель использует локальный HTTP. Работай только в своей доверенной сети. Не открывай доступ через интернет.')}</div>`;
 case 'soil':return form(`<p>Измерь сухой и влажный образцы того же грунта на одинаковой глубине. Дай лишней воде стечь, дождись стабильного показания. Электроника остаётся сухой.</p>
 <div class="panel" id="soilNow"></div>`+['rawDry','rawWet'].map((k,i)=>field(k,i?'Влажный грунт · 100 %':'Сухой грунт · 0 %',16,4080)+run('grab:'+k,'Взять текущее значение','secondary')).join('')+
 note('Разница между точками — минимум 100 ADC. Это относительная шкала для горшка. После изменения автополив отключается.'));
 case 'cal':return form(`<p>Поставь мерный стакан на высоте горшка. Выведи шланг из горшка. Прокачай трубку до ровной струи, слей воду.</p>
 <div id="measureBtns"></div>
 <p class="gap">Сделай три полных замера по 30 секунд. Каждый раз опорожняй стакан и вводи объём в мл. Прерванный замер повтори.</p>
 <div class="calcline gap">${['f1','f2','f3'].map((k,i)=>`<label><small>Замер ${i+1}</small><input type="number" step="0.1" inputmode="decimal" min="0.1" max="1000" required name="${k}" value="${c[k]||''}"></label>`).join('')}</div>
 <div class="panel" id="waterOut"></div>${note('Расход равен сумме трёх объёмов, делённой на 90 секунд. Замеры расходуют воду вне лимита. После калибровки верни шланг в горшок и проверь порцию.')}`);
 }
}
function formData(){
 const c={};
 for(const el of $('#edit').querySelectorAll('input')){
  c[el.name]=el.type==='checkbox'?+el.checked:el.type==='number'?el.valueAsNumber:el.value;
 }
 return c;
}
function preview(){
 if(!$('#edit'))return;
 const c={...cfg(),...formData()};
 if($('#lightOut')){
  let d=mod(parseTime(c.off)-parseTime(c.on),86400);
  $('#lightOut').innerHTML=d?`<strong>Свет · ${span(d)}</strong><small>Темнота · ${span(86400-d)}</small>`:'Задай разные часы.';
 }
 if($('#waterOut')){
  const dt=duration(c);
  $('#waterOut').innerHTML=flow(c)>0&&c.dose>0?`<strong>${fmt(flow(c),3)} мл/с · ${fmt(dt,2)} с на порцию</strong><small>${dt>c.timeout||dt<.3?'Вне интервала 0,3–'+c.timeout+' с. Проверь порцию.':`До ${Math.min(c.dose*c.count,Math.floor(c.cap/c.dose)*c.dose)} мл за цикл.`}</small>`:'Для расчёта нужны три замера насоса и объём порции.';
 }
}
function refreshSheet(){
 if(!sheet)return;
 $('#sheetStop').hidden=!(S.test>=0||S.phase||S.on.some(Boolean)||S.auto||S.mode.some(x=>x!==2));
 $('#sheetStop').classList.toggle('lost',!online);
 function put(q,s){const e=$(q);if(e&&e.innerHTML!==s)e.innerHTML=s}
 if(sheet==='wifi')put('#network',networkText());
 if(sheet==='clock')put('#timeLive',datum('На контроллере',S.wall<0?'Не задано':clock(tod(),true)+' · '+zoneLabel())+datum('На телефоне',new Date().toLocaleTimeString('ru-RU')));
 if(sheet==='soil')put('#soilNow',`<strong>D34 · RAW ${show(3)} ADC · фильтр по 50 замерам</strong><small>По текущей калибровке · ${show(2)} %</small>`);
 if(sheet==='test')put('#tests',testList());
 if(sheet==='log')put('#events',logs(48));
 if(sheet==='cal')put('#measureBtns',S.test>=0?testInfo():S.auto||S.phase?run('disarm','Остановить полив','danger gap'):run('prime','Прокачать 2 с','secondary gap')+run('measure','Запустить замер на 30 с','gap'));
}
function openSheet(id){
 sheet=id;rev=S.rev;
 modal.innerHTML=`<div class="sheetHead"><h2 id="sheetTitle">${titles[id]}</h2><button class="kill" type="button" id="sheetStop" data-do="stop" aria-label="Стоп всё">${ico('stop',15)}Стоп всё</button>${round('close','close','Закрыть')}</div><div class="formError" id="sheetError" hidden role="alert"></div>`+(editView(id)||other(id));
 if(id==='soil')for(const el of modal.querySelectorAll('input'))if(el.value==='0')el.value='';
 if(!modal.open)modal.showModal();
 document.body.classList.add('lock');modal.scrollTop=0;preview();refreshSheet();
 if(id==='log')refresh();
}

