#pragma once
#include <stdint.h>
#include <math.h>
#include <string.h>

// The controller has no dependencies on Wi-Fi, browser requests or Arduino.
// All deadlines use 64-bit monotonic milliseconds. Wall time is only for day/night.
namespace guz {
using Ms = int64_t;
constexpr Ms SEC=1000, MINUTE=60000, DAY=86400000;
enum Channel {LAMP, EXHAUST, BLOWER, MIST, PUMP};
enum Mode {AUTO_MODE, MANUAL_ON, MANUAL_OFF};
enum Phase {IDLE, FEED, SOAK};
enum Fault {CLEAR, NO_SOIL, NO_GAIN, INTERRUPTED, STORAGE};
constexpr int PINS[]={18,25,26,32,27};
constexpr int TEST_SECONDS[]={5,10,10,10,2};
constexpr int MAX_RECORDS=48;
// Key, default, min, max. Temperatures and pump measurements are stored in tenths.
#define GUZ_FIELDS(X) \
 X(on,420,0,1439) X(off,1260,0,1439) X(zone,180,-720,840) \
 X(hot,270,50,340) X(cool,260,40,330) X(cold,200,0,320) \
 X(wet,85,3,95) X(dry,80,2,94) X(low,70,1,92) X(high,75,2,94) \
 X(periodicD,1,0,1) X(everyD,30,1,720) X(durationD,10,1,600) \
 X(periodicN,1,0,1) X(everyN,30,1,720) X(durationN,10,1,600) \
 X(blowD,0,0,1) X(freqD,30,1,720) X(spanD,5,1,720) \
 X(blowN,0,0,1) X(freqN,30,1,720) X(spanN,5,1,720) \
 X(start,35,1,98) X(goal,50,2,100) X(dose,30,1,300) X(soak,15,1,180) \
 X(count,3,1,10) X(rest,180,5,1440) X(cap,300,1,3000) X(timeout,30,1,60) \
 X(f1,0,0,10000) X(f2,0,0,10000) X(f3,0,0,10000) \
 X(rawDry,0,0,4080) X(rawWet,0,0,4080)
struct Params {
#define DECL(k,d,lo,hi) int k=d;
 GUZ_FIELDS(DECL)
#undef DECL
 bool soilReady() const {return rawDry>=16 && rawWet>=16 && abs(rawWet-rawDry)>=100;}
 bool pumpReady() const {return f1>0 && f2>0 && f3>0;}
 int durationMs() const {
   if(!pumpReady())return 0;
   int sum=f1+f2+f3;
   return (dose*900000+sum-1)/sum;
 }
 bool dayAt(int m) const {return on<off ? (m>=on && m<off) : (m>=on || m<off);}
 const char *validate() const {
#define RANGE(k,d,lo,hi) if(k<lo||k>hi)return "Недопустимое значение " #k;
 GUZ_FIELDS(RANGE)
#undef RANGE
  if(on==off)return "Нужны разные часы включения и выключения";
  if(!(cold<cool && cool<hot))return "Проверь порядок температур";
  if(!(low<high && high<=dry && dry<wet))return "Проверь порядок порогов влажности";
  if(spanD>freqD||spanN>freqN)return "Работа обдува дольше цикла";
  if(start>=goal||dose>cap)return "Проверь цель и суточный лимит";
  if((rawDry||rawWet)&&!soilReady())return "Между точками грунта нужно хотя бы 100 ADC";
  if((f1||f2||f3)&&!pumpReady())return "Введи три замера";
  if(pumpReady()){
    int hi=f1,lo=f1;
    if(f2>hi)hi=f2;
    if(f3>hi)hi=f3;
    if(f2<lo)lo=f2;
    if(f3<lo)lo=f3;
    if((hi-lo)*300>(f1+f2+f3)*20)return "Разброс больше 20 %. Прокачай трубку и повтори";
  }
  return nullptr;
 }
};
struct Entry { Ms stamp; int ml; };
struct Memory {
 uint32_t version=0x475A0101;
 Params c;
 Ms mark=0, restUntil=0;
 int lock=CLEAR;
 bool pending=false;
 bool resume[3]={}; // Only light and fans in automatic mode can resume
 Entry used[MAX_RECORDS]={};
};
struct Event {Ms t; const char *text; int ch;};
struct Sample {uint32_t seconds; int16_t heat,hum,soil,adc;};
constexpr int LOGS=48, POINTS=289;
// Median-centred mean: tolerate up to five isolated outliers per burst.
inline int soilReading(int (&v)[50],bool &steady){
 for(int i=1;i<50;i++){
  int x=v[i],j=i;
  while(j>0&&v[j-1]>x){v[j]=v[j-1];--j;}
  v[j]=x;
 }
 int mid=(v[24]+v[25])/2,sum=0,n=0;
 for(int x:v)if(x>=16&&x<=4080&&abs(x-mid)<=150){sum+=x;++n;}
 steady=n>=45;
 return steady?(sum+n/2)/n:mid;
}
struct Control {
 int reserveHours=0;
 Ms reserveDue=-1;
 bool backupDose=false;
 void resetReserve(){reserveHours=0;reserveDue=-1;backupDose=false;}
 const char *reserve(int hours){
  if(!irrigate||phase!=IDLE||p.lock||storeFailed)return "Сначала включи автополив и дождись конца цикла";
  if(hours!=0&&hours!=12&&hours!=24&&hours!=48)return "Проверь интервал";
  if(!readySoil())return "Меняй резерв при исправном датчике или отключи автополив";
  reserveHours=hours;reserveDue=-1;
  log(hours?"Резерв настроен":"Резерв выключен",PUMP);
  return nullptr;
 }
 Memory p;
 bool (*writeMemory)(const Memory&)=nullptr;
 Ms t=0,lastSample=-1,boot=0,holdTill[4]={},lastFan=0,ventEnd=0,mistAllow=0,
    mistStart=0,blowStart=0,nextPoint=0,deadline=0,testEnd=0,drySince=-1;
 float temp=0,rh=0;
 int adc=0,soil=-1,mode[4]={2,2,2,2},test=-1,part=0,base=0,phase=IDLE,minute=-1;
 bool air=false,probe=false,heat=false,damp=false,fog=false,day=false,
      irrigate=false,manual=false,overheat=false,outputs[5]={},storeFailed=false;
 int logN=0,historyN=0,logIndex=0,historyIndex=0;
 Event events[LOGS]={};
 Sample samples[POINTS]={};
 uint32_t revision=1;
 void log(const char *text,int ch=-1){
  events[logIndex]={t,text,ch};logIndex=(logIndex+1)%LOGS;if(logN<LOGS)logN++;
 }
 void disable(){
  resetReserve();
  test=-1;irrigate=false;phase=IDLE;ventEnd=0;
  for(int &m:mode)m=MANUAL_OFF;
  for(bool &r:p.resume)r=false;
  for(bool &o:outputs)o=false;
 }
 bool save(){
  p.mark=t;
  for(Entry &e:p.used)if(e.ml&&t-e.stamp>=DAY)e={};
  if(storeFailed||!writeMemory||!writeMemory(p)){
   disable();p.lock=STORAGE;storeFailed=true;log("Ошибка памяти. Все выходы отключены");return false;
  }
  return true;
 }
 void init(const Memory &old, bool (*callback)(const Memory&)){
  writeMemory=callback;p=old;
  boot=t=p.mark;lastFan=blowStart=t;nextPoint=t;
  for(int i=0;i<3;i++)mode[i]=p.resume[i]?AUTO_MODE:MANUAL_OFF;
  log("Контроллер запущен");
  if(p.pending){
   p.pending=false;p.lock=INTERRUPTED;p.restUntil=t+p.c.rest*MINUTE;
   log("Питание пропало во время полива");save();
  }
 }
 int amount() const {
  int n=0;
  for(const Entry &e:p.used)if(e.ml && t-e.stamp<DAY)n+=e.ml;
  return n;
 }
 int slot() const {
  for(int i=0;i<MAX_RECORDS;i++)if(!p.used[i].ml||t-p.used[i].stamp>=DAY)return i;
  return -1;
 }
 bool coldNow() const {return air && temp*10<=p.c.cold;}
 bool readySoil() const {return probe&&p.c.soilReady()&&soil>=0;}
 void scale(){
  soil=-1;
  if(!probe||!p.c.soilReady())return;
  float n=100.f*(adc-p.c.rawDry)/(p.c.rawWet-p.c.rawDry);
  // A large excursion outside the calibrated range may mean a loose cable.
  if(n < -12 || n > 112)return;
  soil=n<0?0:(n>100?100:(int)lroundf(n));
 }
 void sensor(bool crcOK,float a,float h,int raw,bool steady=true){
  bool was=air,wp=probe;
  air=crcOK&&isfinite(a)&&isfinite(h)&&a>=-40&&a<=125&&h>=0&&h<=100;
  if(air){temp=a;rh=h;}
  adc=raw;probe=steady&&raw>=16&&raw<=4080;scale();
  if(was!=air||lastSample<0)log(air?"SHT3X на связи":"Нет ответа SHT3X");
  if(wp!=probe||lastSample<0)log(probe?"Есть сигнал D34":"Проверь D34");
  if(readySoil()&&soil<p.c.start){if(drySince<0)drySince=t;}
  else drySince=-1;
  lastSample=t;
  if(t>=nextPoint){
   samples[historyIndex]={(uint32_t)((t-boot)/SEC),int16_t(air?lroundf(a*10):-30000),
     int16_t(air?lroundf(h*10):-1),int16_t(soil),int16_t(probe?adc:-1)};
   historyIndex=(historyIndex+1)%POINTS;if(historyN<POINTS)historyN++;
   nextPoint=t+5*MINUTE;
  }
 }
 const char *config(const Params &c){
  if(storeFailed)return "Ошибка записи";
  const char *e=c.validate(); if(e)return e;
  auto &b=p.c;
  bool waterChanged=c.rawDry!=b.rawDry||c.rawWet!=b.rawWet||c.f1!=b.f1||c.f2!=b.f2||c.f3!=b.f3
    ||c.start!=b.start||c.goal!=b.goal||c.dose!=b.dose||c.rest!=b.rest||c.count!=b.count
    ||c.cap!=b.cap||c.timeout!=b.timeout||c.soak!=b.soak;
  if(waterChanged&&(phase!=IDLE||test==PUMP))return "Дождись остановки полива или теста";
  if(waterChanged){resetReserve();irrigate=false;drySince=-1;}
  if(c.freqD!=b.freqD||c.freqN!=b.freqN||c.spanD!=b.spanD||c.spanN!=b.spanN||c.blowD!=b.blowD||c.blowN!=b.blowN)blowStart=t;
  if(c.periodicD!=b.periodicD||c.periodicN!=b.periodicN||c.everyD!=b.everyD||c.everyN!=b.everyN||
     c.durationD!=b.durationD||c.durationN!=b.durationN){lastFan=t;ventEnd=0;}
  if(c.low!=b.low||c.high!=b.high)fog=false;
  if(c.cool!=b.cool||c.hot!=b.hot)heat=false;
  if(c.wet!=b.wet||c.dry!=b.dry)damp=false;
  p.c=c;scale();revision++;
  if(!save())return "Сбой сохранения";
  log(waterChanged?"Полив настроен. Автопуск отключён":"Настройки сохранены");return nullptr;
 }
 const char *waterBlock(bool startCycle=true,bool backup=false) const {
  auto &c=p.c;
  if(storeFailed || p.lock)return "Насос заблокирован";
  if(test>=0)return "Идёт тест";
  if(!c.soilReady())return "Нужны две точки грунта";
  if(!backup&&!readySoil())return "Проверь датчик и калибровку грунта";
  if(!c.pumpReady())return "Откалибруй насос";
  if(c.durationMs()<300)return "Порция короче 0,3 с. Увеличь объём";
  if(c.durationMs()>c.timeout*SEC)return "Порция дольше отсечки. Уменьши объём";
  if(startCycle&&phase!=IDLE)return "Идёт цикл";
  if(p.restUntil>t)return "Пауза между циклами";
  if(amount()+c.dose>c.cap||slot()<0)return "Лимит за 24 часа";
  if(!backup&&soil>=c.goal)return "Грунт уже достиг цели";
  return nullptr;
 }
 void finish(const char *reason,int fault=CLEAR){
  if(phase!=IDLE){p.restUntil=t+p.c.rest*MINUTE;phase=IDLE;}
  p.pending=false;
  backupDose=false;
  if(fault){resetReserve();p.lock=fault;irrigate=false;}
  drySince=-1;log(reason,PUMP);save();
 }
 const char *beginDose(bool hand,bool first,bool backup=false){
  if(backup&&(hand||!first||!irrigate||!reserveHours||readySoil()||reserveDue<0||t<reserveDue))return "Резерв недоступен";
  const char *why=waterBlock(first,backup);if(why)return why;
  p.used[slot()]={t,p.c.dose};p.pending=true;
  // Charge the full portion and persist the in-flight marker BEFORE switching on.
  if(!save())return "Не удалось записать расход";
  backupDose=backup;phase=FEED;manual=hand;part=first?1:part+1;base=soil;
  deadline=t+p.c.durationMs();log(backup?"Резервная порция":hand?"Ручная порция":"Автополив",PUMP);
  return nullptr;
 }
 void water(){
  auto &c=p.c;
  if(backupDose){
   if(readySoil()||t>=deadline){
    if(readySoil())reserveDue=-1;
    finish("Резерв завершён");
   }
   return;
  }
  if(readySoil()&&reserveDue>=0){
   reserveDue=-1;drySince=-1;log("Датчик восстановлен",PUMP);
  }
  if(!readySoil()){
   if(irrigate&&reserveHours){
    if(phase!=IDLE)finish("Нет сигнала. Подача остановлена");
    if(!irrigate)return;
    const Ms interval=reserveHours*60*MINUTE;
    if(reserveDue<0){reserveDue=t+interval;log("Нет сигнала. Ожидание резерва",PUMP);}
    if(t>=reserveDue&&lastSample>=0&&t-lastSample<=6500&&!beginDose(false,true,true))
     reserveDue=t+interval;
    return;
   }
   if(irrigate||phase!=IDLE)finish("Нет достоверного сигнала",NO_SOIL);
   return;
  }
  if(phase==IDLE){
   if(irrigate&&drySince>=0&&t-drySince>=30*SEC&&soil<c.start&&!waterBlock())beginDose(false,true);
   return;
  }
  if(phase==FEED){
   if(soil>=c.goal)finish("Цель достигнута");
   else if(t>=deadline){phase=SOAK;deadline=t+c.soak*MINUTE;log("Пауза на впитывание",PUMP);}
  }else if(t>=deadline){
   if(soil<=base)finish("Влажность не выросла",NO_GAIN);
   else if(soil>=c.goal||manual||!irrigate||part>=c.count)finish("Цикл завершён");
   else if(beginDose(false,false))finish("Предел подачи");
  }
 }
 void endTest(){if(test>=0){log("Тест окончен",test);test=-1;}}
 void stop(){
  if(phase!=IDLE){p.restUntil=t+p.c.rest*MINUTE;p.pending=false;}
  disable();lastFan=t;mistAllow=t+120*SEC;log("Все каналы выключены");save();
 }
 const char* normal(){
  if(storeFailed||test>=0)return "Режим недоступен. Проверь журнал или заверши тест";
  for(int j=0;j<3;j++){p.resume[j]=true;mode[j]=AUTO_MODE;}
  ventEnd=0;lastFan=blowStart=t;
  if(!save())return "Ошибка записи";
  log("Свет и вентиляторы в авто");return nullptr;
 }
 const char* setMode(int i,int m){
  if(i<0||i>3||m<0||m>2||storeFailed)return "Режим недоступен";
  if(test>=0)return "Сначала заверши тест";
  if(m==MANUAL_ON){
   if(i==LAMP&&(!air||overheat))return "Свет заблокирован по температуре";
   if(i!=LAMP&&coldNow())return "Пауза из-за холода";
   if(i==MIST&&(!air||outputs[EXHAUST]||rh>=p.c.wet||mistAllow>t))return "Туман на паузе. Проверь климат";
   holdTill[i]=t+(i==MIST?30*SEC:15*MINUTE);
  }
  if(i==EXHAUST){ventEnd=0;lastFan=t;}
  if(i==BLOWER)blowStart=t;
  if(i<3)p.resume[i]=(m==AUTO_MODE);
  mode[i]=m;
  if(!save())return "Ошибка записи";
  log(m==0?"Авто":m==1?"Включено вручную":"Выключено вручную",i);
  return nullptr;
 }
 const char *startTest(int i,bool measure,bool prime=false){
  if(storeFailed||i<0||i>4||test>=0||phase!=IDLE||irrigate)return "Останови текущий тест или полив";
  if((measure||prime)&&i!=PUMP)return "Неверная команда";
  if(!measure&&!prime){
   for(int m:mode)if(m!=MANUAL_OFF)return "Сначала нажми «Стоп всё»";
  }
  if(i==LAMP&&(!air||overheat))return "Проверь температуру";
  if(i==MIST&&(!air||rh>=p.c.wet||coldNow()||outputs[EXHAUST]))return "Проверь климат";
  if(i==PUMP&&p.lock)return "Сначала проверь насос и сними блокировку";
  test=i;testEnd=t+(measure?30:TEST_SECONDS[i])*SEC;
  log(measure?"Замер 30 с":"Начало теста",i);return nullptr;
 }
 const char *autoWater(bool yes){
  if(!yes){
   resetReserve();
   irrigate=false;if(phase!=IDLE)finish("Остановлено вручную");
   log("Автополив отключён");return nullptr;
  }
  if(test>=0||phase!=IDLE||p.lock||!readySoil()||!p.c.pumpReady()||storeFailed)return "Проверь калибровки и блокировку";
  if(p.c.durationMs()>p.c.timeout*SEC||p.c.durationMs()<300)return "Проверь длительность порции";
  drySince=-1;irrigate=true;log("Автополив включён");return nullptr;
 }
 const char *unlock(){
  if(storeFailed||!probe||phase!=IDLE||test>=0)return "Проверь питание и датчик";
  if(!p.lock)return "Блокировки нет";
  irrigate=false;p.lock=CLEAR;log("Насос разблокирован вручную");return save()?nullptr:"Ошибка записи";
 }
 void tick(Ms now,int wallMinute){
  t=now;minute=wallMinute;
  if(storeFailed){disable();return;}
  auto &c=p.c;
  if(lastSample>=0&&t-lastSample>6500){air=probe=false;soil=-1;drySince=-1;}
  bool daylight=minute>=0&&c.dayAt(minute);
  if(day!=daylight){day=daylight;blowStart=t;}
  if(air){
   if(temp>=35)overheat=true;
   else if(temp<=32)overheat=false;
   if(temp*10>=c.hot)heat=true;
   else if(temp*10<=c.cool)heat=false;
   if(rh>=c.wet)damp=true;
   else if(rh<=c.dry)damp=false;
   if(rh<=c.low)fog=true;
   else if(rh>=c.high)fog=false;
  }else heat=damp=fog=false;
  if(test>=0&&(t>=testEnd||(test==MIST&&(!air||rh>=c.wet||coldNow()))||
                (test==LAMP&&(!air||overheat))))endTest();
  for(int i=0;i<4;i++)if(mode[i]==MANUAL_ON&&t>=holdTill[i])mode[i]=MANUAL_OFF;
  bool cold=coldNow();
  bool timer=day?c.periodicD:c.periodicN;
  if(cold||mode[EXHAUST]!=AUTO_MODE||heat||damp||!timer)ventEnd=0;
  else if(!outputs[EXHAUST]&&t-lastFan>=(day?c.everyD:c.everyN)*MINUTE)
   ventEnd=t+(day?c.durationD:c.durationN)*SEC;
  bool f=test==EXHAUST||(!cold&&(mode[EXHAUST]==MANUAL_ON||
    (mode[EXHAUST]==AUTO_MODE&&(heat||damp||t<ventEnd))));
  if(outputs[EXHAUST]&&!f){lastFan=t;mistAllow=t+120*SEC;ventEnd=0;}
  int cycle=day?c.freqD:c.freqN;
  bool blow=(day?c.blowD:c.blowN)&&((t-blowStart)%(cycle*MINUTE)<(day?c.spanD:c.spanN)*MINUTE);
  bool m=air&&!cold&&!f&&rh<c.wet&&
   (test==MIST||(t>=mistAllow&&(mode[MIST]==MANUAL_ON||(mode[MIST]==AUTO_MODE&&fog))));
  if(m&&!outputs[MIST])mistStart=t;
  if(m&&t-mistStart>=60*SEC){mistAllow=t+MINUTE;m=false;}
  water();
  if(storeFailed)return;
  const bool want[5]={
   air&&!overheat&&(test==LAMP||mode[LAMP]==MANUAL_ON||(mode[LAMP]==AUTO_MODE&&day)),
   f, test==BLOWER||(!cold&&(mode[BLOWER]==MANUAL_ON||(mode[BLOWER]==AUTO_MODE&&blow))),
   m,phase==FEED||test==PUMP};
  for(int i=0;i<5;i++)if(outputs[i]!=want[i]){
   outputs[i]=want[i];log(want[i]?"Вкл":"Выкл",i);
  }
 }
};
}
