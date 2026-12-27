#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <ESPmDNS.h>
#include <Wire.h>
#include <sys/time.h>
#include <esp_timer.h>
#include "Controller.h"
#include "Panel.h"

namespace box {
using namespace guz;
static_assert(sizeof(GUZ_ACCESS)>=13 && sizeof(GUZ_ACCESS)<=33,"Use a key of 12 to 32 ASCII characters");
static Control g;
Preferences nv;
SemaphoreHandle_t mutex;
struct Guard {
 Guard(){xSemaphoreTake(mutex,portMAX_DELAY);}
 ~Guard(){xSemaphoreGive(mutex);}
};
WebServer web(80);
const char *apName="GUZBOX_ONE";
const char *hdr[]={"X-Guz"};
struct Home {char name[33]; char key[64];};
Home home={};
bool ap=false,joined=false,mdns=false,storage=false,ntpStarted=false;
Ms retry=0,lost=0,stable=0,changeAt=0;
String address;
Ms ms(){return esp_timer_get_time()/1000;}
// One-shot cutoff on a separate ESP timer task. Never re-enables the pump.
esp_timer_handle_t pumpLimit=nullptr;
void pumpOff(void*){digitalWrite(PINS[PUMP],LOW);}
bool persist(const Memory &p){
 if(!p.pending && g.test!=PUMP)pumpOff(nullptr);
 return storage&&nv.putBytes("state",&p,sizeof p)==sizeof p;
}
int nowSeconds(){
 time_t stamp=time(nullptr);
 if(stamp<1704067200LL)return -1;
 return int((stamp+g.p.c.zone*60)%86400);
}
void step(){
 int s=nowSeconds();g.tick(g.boot+ms(),s<0?-1:s/60);
 // Turn OFF before ON; e.g., no overlap between exhaust and humidifier.
 static bool previous[5]={};
 for(int desired=0;desired<2;++desired)for(int i=0;i<5;i++){
  if(g.outputs[i]==bool(desired)&&previous[i]!=g.outputs[i]){
   if(i==PUMP){
    esp_timer_stop(pumpLimit);
    if(desired){
     // Start the calibrated interval after the NVS transaction is complete.
     Ms now=g.boot+ms();
     Ms duration=g.test==PUMP?g.testEnd-g.t:g.p.c.durationMs();
     if(g.test==PUMP)g.testEnd=now+duration;
     else g.deadline=now+duration;
     if(duration<1||duration>60*SEC||esp_timer_start_once(pumpLimit,duration*1000)!=ESP_OK){
      pumpOff(nullptr);
      g.outputs[PUMP]=false;
      g.endTest();
      g.finish("Сбой таймера насоса",INTERRUPTED);
      continue;
     }
    }
   }
   digitalWrite(PINS[i],desired?HIGH:LOW);
   previous[i]=g.outputs[i];
  }
 }
}
void driver(void*){
 Ms check=ms();
 for(;;){
  {
   Guard guard;
   step();
   if(ms()-check>=60*MINUTE&&!g.outputs[PUMP]){
    check=ms();
    bool hasRecords = g.p.restUntil>g.p.mark;
    for(const auto &e:g.p.used)if(e.ml)hasRecords=true;
    if(hasRecords)g.save();
   }
  }
  vTaskDelay(pdMS_TO_TICKS(10));
 }
}
uint8_t crc(const uint8_t *b){
 uint8_t v=255;
 for(int k=0;k<2;k++){
  v^=b[k];for(int j=0;j<8;j++)v=uint8_t(v&128?(v*2)^0x31:v*2);
 }
 return v;
}
bool readAir(uint8_t addr,float &temp,float &hum){
 Wire.beginTransmission(addr);Wire.write(0x24);Wire.write(0x00);
 if(Wire.endTransmission()!=0)return false;
 delay(25);
 if(Wire.requestFrom(addr,(uint8_t)6)!=6)return false;
 uint8_t b[6];for(auto &v:b)v=Wire.read();
 if(crc(b)!=b[2]||crc(b+3)!=b[5])return false;
 temp=-45.f+175.f*(b[0]*256+b[1])/65535.f;
 hum=100.f*(b[3]*256+b[4])/65535.f;return true;
}
void sample(void*){
 bool wireOK=Wire.begin(21,22,100000);
 if(wireOK)Wire.setTimeOut(45);
 analogReadResolution(12);pinMode(34,INPUT);
 for(;;){
  float a=0,h=0;
  bool good=wireOK&&(readAir(0x44,a,h)||readAir(0x45,a,h));
  int readings[50];
  for(int &v:readings){v=analogRead(34);delay(4);}
  bool steady=false;
  int filtered=soilReading(readings,steady);
  {Guard guard;g.sensor(good,a,h,filtered,steady);}
  delay(1780);
 }
}
void event(const char *msg){Guard guard;g.log(msg);}
void startAP(){
 if(ap)return;
 ap=WiFi.softAP(apName,GUZ_ACCESS,1,false,3);
 if(ap){Serial.print("GUZBOX_ONE  http://");Serial.println(WiFi.softAPIP());event("Открыта сеть GUZBOX_ONE");}
}
void associate(){
 retry=ms()+30000;
 if(home.name[0])WiFi.begin(home.name,home.key);
}
void network(){
 const Ms n=ms();
 if(changeAt&&n>=changeAt){
  changeAt=0;
  if(mdns){MDNS.end();mdns=false;}
  joined=false;address="";lost=n;
  WiFi.disconnect(false,true); startAP();associate();return;
 }
 if(changeAt)return;
 const bool online=home.name[0]&&WiFi.status()==WL_CONNECTED&&WiFi.localIP()!=IPAddress(0,0,0,0);
 if(online){
  if(!joined||address!=WiFi.localIP().toString()){
   stable=n;joined=true;address=WiFi.localIP().toString();
   if(mdns)MDNS.end();
   mdns=MDNS.begin("guzbox");
   if(mdns)MDNS.addService("http","tcp",80);
   Serial.printf("LAN  http://%s/  http://guzbox.local/\n",address.c_str());
   event("Домашняя сеть подключена");
   if(!ntpStarted){configTime(0,0,"pool.ntp.org","time.google.com");ntpStarted=true;}
  }
  if(ap&&n-stable>90000&&WiFi.softAPgetStationNum()==0){
   if(WiFi.softAPdisconnect(true)){ap=false;event("Точка доступа выключена");}
  }
 }else{
  if(joined){
   joined=false;address="";lost=n;retry=n+3000;
   if(mdns){MDNS.end();mdns=false;}event("Роутер недоступен");
  }
  if(!ap&&(!home.name[0]||n-lost>15000))startAP();
  if(home.name[0]&&n>=retry)associate();
 }
}
String esc(const char *raw){
 String s;
 while(*raw){
  unsigned char ch=*raw++;
  if(ch=='"'||ch=='\\')s+='\\';
  if(ch>=32)s+=char(ch);
 }
 return s;
}
void textResponse(int code,const char *r){
 web.sendHeader("Cache-Control","no-store");web.send(code,"text/plain; charset=utf-8",r);
}
bool auth(){
 if(web.header("X-Guz")!=GUZ_ACCESS){textResponse(401,"Неверный ключ панели");return false;}
 return true;
}
int left(Ms d){return d<=g.t?0:int((d-g.t+999)/SEC);}
void status(){
 if(!auth())return;
 String s;s.reserve(5000);
 s=R"({"ip":")";s+=address;s+="\",\"ssid\":\"";s+=esc(home.name);s+="\",\"ap\":\"";
 if(ap)s+=WiFi.softAPIP().toString();
 s+="\",\"rssi\":";s+=joined?WiFi.RSSI():0;
 s+=",\"mdns\":";s+=int(mdns);
 {
  Guard guard;
  const auto &c=g.p.c;
  s+=",\"cfg\":{";
#define ADD_FIELD(k,d,low,high) s+="\"" #k "\":";s+=c.k;s+=',';
  GUZ_FIELDS(ADD_FIELD)
#undef ADD_FIELD
  s.remove(s.length()-1);
  s+="},\"rev\":";s+=g.revision;
  s+=",\"t\":";s+=(uint32_t)((g.t-g.boot)/SEC);
  s+=",\"wall\":";s+=nowSeconds();
  s+=",\"v\":[";s+=g.air?String(g.temp,1):String("null");s+=',';
  s+=g.air?String(g.rh,1):String("null");s+=',';
  s+=g.soil>=0?String(g.soil):String("null");s+=',';
  s+=g.probe?String(g.adc):String("null");
  s+="],\"on\":[";
  for(int i=0;i<5;i++){if(i)s+=',';s+=int(g.outputs[i]);}
  s+="],\"mode\":[";
  for(int i=0;i<4;i++){if(i)s+=',';s+=g.mode[i];}
  s+="],\"hold\":[";
  for(int i=0;i<4;i++){if(i)s+=',';s+=left(g.holdTill[i]);}
  s+="],\"auto\":";s+=int(g.irrigate);
  s+=",\"reserve\":";s+=g.reserveHours;
  s+=",\"backup\":";s+=int(g.backupDose);
  s+=",\"reserveWait\":";s+=g.reserveDue<0?-1:int(g.reserveDue>g.t?(g.reserveDue-g.t+999)/SEC:0);
  s+=",\"heat\":";s+=int(g.heat);s+=",\"damp\":";s+=int(g.damp);
  s+=",\"over\":";s+=int(g.overheat);s+=",\"cold\":";s+=int(g.coldNow());
  s+=",\"fan\":";s+=left(g.ventEnd);
  s+=",\"due\":";s+=left(g.lastFan+MINUTE*(g.day?c.everyD:c.everyN));
  s+=",\"fog\":";s+=left(g.mistAllow);
  s+=",\"blow\":";s+=(int)((g.t-g.blowStart)/SEC);
  s+=",\"test\":";s+=g.test;s+=",\"testLeft\":";s+=left(g.testEnd);
  s+=",\"lock\":";s+=g.p.lock;s+=",\"used\":";s+=g.amount();s+=",\"phase\":";s+=g.phase;
  s+=",\"part\":";s+=g.part;s+=",\"base\":";s+=g.base;s+=",\"hand\":";s+=int(g.manual);
  s+=",\"wait\":";s+=left(g.deadline);s+=",\"pause\":";s+=left(g.p.restUntil);
  const char* why=g.waterBlock();
  s+=",\"reason\":\"";if(why)s+=why;
  s+="\",\"log\":[";
  int count=web.arg("log")=="1"?g.logN:(g.logN<4?g.logN:4);
  for(int i=0;i<count;i++){
   const auto &e=g.events[(g.logIndex+LOGS-1-i)%LOGS];
   if(i)s+=',';
   s+='[';s+=(uint32_t)((g.t-e.t)/SEC);s+=',';s+=e.ch;s+=",\"";s+=e.text;s+="\"]";
  }
  s+="]}";
 }
 web.sendHeader("Cache-Control","no-store");web.send(200,"application/json",s);
}
void history(){
 if(!auth())return;
 String s;s.reserve(12500);s="[";
 {
  Guard guard;
  for(int i=0;i<g.historyN;i++){
   const auto &e=g.samples[(g.historyIndex+POINTS-g.historyN+i)%POINTS];
   if(i)s+=',';
   s+='[';s+=e.seconds;s+=',';s+=int(e.heat);s+=',';s+=int(e.hum);s+=',';s+=int(e.soil);s+=',';s+=int(e.adc);s+=']';
  }
 }
 s+=']';web.sendHeader("Cache-Control","no-store");web.send(200,"application/json",s);
}
bool number(const String &v,int &x){
 if(!v.length()||v.length()>9)return false;
 char *end=nullptr;
 long y=strtol(v.c_str(),&end,10);if(!end||*end||end==v.c_str())return false;
 x=int(y);return true;
}
const char* command(const String &op){
 if(op=="stop"){g.stop();return g.storeFailed?"Выходы отключены. Сбой памяти":nullptr;}
 if(op=="cancel"){g.endTest();return nullptr;}
 if(g.storeFailed)return "Ошибка памяти ESP32";
 if(op=="clock"){
  int zone;
  if(!number(web.arg("zone"),zone)||zone< -720||zone>840)return "Проверь часовой пояс";
  String sec=web.arg("epoch");char *end;
  long long epoch=strtoll(sec.c_str(),&end,10);
  if(*end||epoch<1704067200LL||epoch>=4102444800LL)return "Проверь дату телефона";
  timeval val={};val.tv_sec=epoch;
  if(settimeofday(&val,nullptr))return "Не удалось выставить часы";
  if(g.p.c.zone!=zone){g.p.c.zone=zone;g.revision++;if(!g.save())return "Сбой памяти";}
  g.log("Часы синхронизированы");return nullptr;
 }
 if(op=="wifi"||op=="forget"){
  if(g.phase!=IDLE||g.test>=0)return "Сначала заверши тест или полив";
  Home updated={};
  if(op=="wifi"){
   String name=web.arg("ssid"),key=web.arg("password");
   if(!name.length()||name.length()>32||key.length()<8||key.length()>63)return "Имя 1–32 байта, пароль 8–63 байта";
   name.toCharArray(updated.name,sizeof updated.name);key.toCharArray(updated.key,sizeof updated.key);
  }
  if(nv.putBytes("home",&updated,sizeof updated)!=sizeof updated)return "Ошибка записи сети";
  home=updated;changeAt=ms()+1300;return nullptr;
 }
 if(op=="set"){
  int rev;
  if(!number(web.arg("rev"),rev)||rev!=int(g.revision))return "Настройки изменились. Открой раздел заново";
  Params c=g.p.c;
#define GET_FIELD(k,d,low,high) if(web.hasArg(#k)&&!number(web.arg(#k),c.k))return "Проверь поле " #k;
  GUZ_FIELDS(GET_FIELD)
#undef GET_FIELD
  return g.config(c);
 }
 if(op=="unlock")return g.unlock();
 if(op=="manual"){if(g.irrigate)return "Выключи автополив";return g.beginDose(true,true);}
 if(op=="arm"||op=="disarm")return g.autoWater(op=="arm");
 if(op=="prime")return g.startTest(PUMP,false,true);
 if(op=="measure")return g.startTest(PUMP,true);
 if(op=="normal")return g.normal();
 int i,m;
 if(!number(web.arg("i"),i))return "Не указан канал";
 if(op=="reserve")return g.reserve(i);
 if(op=="test")return g.startTest(i,false);
 if(op=="mode"&&number(web.arg("m"),m))return g.setMode(i,m);
 return "Неверная команда";
}
void post(){
 if(!auth())return;
 String op=web.arg("op");const char *err;
 {
  Guard guard;
  step();err=command(op);step();
  if(!err&&(op=="measure"||op=="prime"||op=="manual"||(op=="test"&&web.arg("i")=="4"))&&!g.outputs[PUMP])
   err="Насос не запустился. Проверь журнал";
 }
 textResponse(err?409:200,err?err:"OK");
}
void panelPage(){
 web.sendHeader("Content-Encoding","gzip");web.sendHeader("Cache-Control","no-store");
 web.sendHeader("X-Frame-Options","DENY");web.sendHeader("X-Content-Type-Options","nosniff");
 web.send_P(200,"text/html; charset=utf-8",(const char*)panel,sizeof(panel));
}
void start(){
 for(int i:PINS){pinMode(i,OUTPUT);digitalWrite(i,LOW);}
 esp_timer_create_args_t limits={};
 limits.callback=&pumpOff;limits.name="pump-off";
 if(esp_timer_create(&limits,&pumpLimit)!=ESP_OK)abort();
 Serial.begin(115200);delay(200);
 mutex=xSemaphoreCreateMutex();
 if(!mutex)abort();
 storage=nv.begin("guzbox1",false);
 Memory old;
 if(storage&&nv.isKey("state")){
  if(nv.getBytesLength("state")!=sizeof old||nv.getBytes("state",&old,sizeof old)!=sizeof old||
     old.version!=Memory{}.version||old.c.validate()||old.lock<0||old.lock>STORAGE){
   old=Memory{};storage=false;
  }
 }
 g.init(old,persist);
 if(!storage){g.disable();g.storeFailed=true;g.p.lock=STORAGE;}
 if(storage&&nv.isKey("home")&&nv.getBytesLength("home")==sizeof home)nv.getBytes("home",&home,sizeof home);
 home.name[32]=0;home.key[63]=0;
 if(xTaskCreatePinnedToCore(driver,"Outputs",6144,nullptr,3,nullptr,1)!=pdPASS)abort();
 if(xTaskCreatePinnedToCore(sample,"Sensors",4096,nullptr,1,nullptr,1)!=pdPASS)abort();
 Serial.println("\nGUZBOX ONE / ESP32 / 1.0");
 WiFi.persistent(false);WiFi.mode(WIFI_STA);WiFi.setHostname("guzbox");WiFi.setAutoReconnect(false);
 if(!home.name[0])startAP();else associate();
 web.collectHeaders(hdr,1);
 web.on("/",HTTP_GET,panelPage);web.on("/api",HTTP_GET,status);
 web.on("/history",HTTP_GET,history);web.on("/cmd",HTTP_POST,post);
 web.onNotFound([](){textResponse(404,"Not found");});web.begin();
}
void service(){
 network();web.handleClient();
 if(Serial.available()){
  int k=Serial.read();
  if(k=='0'){Guard guard;g.stop();step();Serial.println("STOP");}
  if(k=='?'){Serial.print("LAN: ");Serial.println(address);Serial.print("AP: ");Serial.println(WiFi.softAPIP());}
  if(k=='A'){startAP();stable=ms();}
 }
 delay(2);
}
}
