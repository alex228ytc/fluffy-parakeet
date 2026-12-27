#include "../GuzboxOne/src/Controller.h"
#include <cassert>
#include <cstdio>
using namespace guz;
Memory saved;
bool good=true;
bool commit(const Memory &m){if(!good)return false;saved=m;return true;}
struct Machine: Control {
 Machine(Memory m=Memory{}){init(m,commit);}
 void at(Ms delta,int min=720,float a=24,float h=66,int v=2300,bool airOK=true,bool ok=true){
  t+=delta;sensor(airOK,a,h,v,ok);tick(t,min);
 }
 void cal(){
  auto c=p.c;c.f1=590;c.f2=610;c.f3=600;c.rawDry=2600;c.rawWet=1100;
  assert(!config(c));assert(p.c.durationMs()==15000);
 }
 void checkOff(){for(bool b:outputs)assert(!b);}
};
void tests(){
 for(int i=0;i<5;i++){
  Machine c;c.at(100);c.checkOff();assert(!c.startTest(i,false));
  c.tick(c.t,720);assert(c.outputs[i]);assert(c.startTest((i+1)%5,false));
  c.at(TEST_SECONDS[i]*SEC-1);assert(c.outputs[i]);c.at(1);c.checkOff();assert(c.test==-1);
 }
 Machine c;c.at(500);assert(!c.setMode(LAMP,AUTO_MODE));c.at(1);assert(c.outputs[LAMP]);
 assert(c.startTest(PUMP,false));assert(!c.startTest(PUMP,false,true));c.at(5);assert(c.outputs[PUMP]);c.at(1995);
 assert(!c.outputs[PUMP]);assert(!c.startTest(PUMP,true));c.at(29999);assert(c.outputs[PUMP]);c.at(1);
 assert(!c.outputs[PUMP]&&c.amount()==0);c.stop();c.at(1);c.checkOff();
}
void climate(){
 Machine c;auto a=c.p.c;
 a.on=1200;a.off=360;assert(!c.config(a));
 for(int i=0;i<3;i++)assert(!c.setMode(i,AUTO_MODE));
 c.at(30,-1);assert(!c.outputs[LAMP]);c.at(5,1200);assert(c.outputs[LAMP]);
 c.at(5,359);assert(c.outputs[LAMP]);c.at(5,360);assert(!c.outputs[LAMP]);
 c.at(5,0,35);assert(!c.outputs[LAMP]&&c.outputs[EXHAUST]&&c.overheat);
 c.at(5,0,33);assert(!c.outputs[LAMP]&&c.outputs[EXHAUST]);
 c.at(5,0,32);assert(c.outputs[LAMP]&&c.outputs[EXHAUST]);
 c.at(5,0,26,85);assert(!c.heat&&c.damp&&c.outputs[EXHAUST]);
 c.at(5,0,26,80);assert(!c.damp&&!c.outputs[EXHAUST]);
 assert(!c.setMode(MIST,AUTO_MODE));c.at(119999,0);assert(!c.outputs[MIST]);
 c.at(1,0);assert(c.outputs[MIST]);c.at(60000,0);assert(!c.outputs[MIST]);
 c.at(60000,0);assert(c.outputs[MIST]);
 c.at(5,0,28);assert(!c.outputs[MIST]&&c.outputs[EXHAUST]);
 c.at(5,0,19,90);assert(!c.outputs[EXHAUST]&&!c.outputs[MIST]);
 c.at(5,0,22,65,2300,false);assert(!c.outputs[LAMP]&&!c.outputs[MIST]);
 c.at(5,0);assert(c.outputs[LAMP]);c.tick(c.t+6501,60);assert(!c.outputs[LAMP]&&!c.probe);
 Machine d(saved);d.at(1,0);assert(d.outputs[LAMP]&&d.mode[1]==0&&d.mode[3]==2&&!d.irrigate);
 d.stop();Machine e(saved);e.at(1,0);e.checkOff();
}
void airflow(){
 Machine c;auto a=c.p.c;a.blowD=1;a.freqD=5;a.spanD=1;a.everyD=3;a.durationD=15;
 a.everyN=6;a.durationN=7;assert(!c.config(a));assert(!c.setMode(1,0));assert(!c.setMode(2,0));c.at(0);assert(c.outputs[2]);
 c.at(60000);assert(!c.outputs[2]);c.at(120000);assert(c.outputs[1]);c.at(15000);assert(!c.outputs[1]);
 c.at(105000);assert(c.outputs[2]);c.at(60000,0);assert(!c.outputs[1]&&!c.outputs[2]);
 c.at(195000,0);assert(c.outputs[1]);c.at(7000,0);assert(!c.outputs[1]);
 c.at(100,0,24,90);assert(c.outputs[1]);c.at(1,0,25,84);assert(c.outputs[1]);c.at(1,0,25,80);assert(!c.outputs[1]);
 assert(!c.setMode(0,1));c.at(1);assert(c.outputs[0]);c.at(15*MINUTE);assert(!c.outputs[0]);
}
void irrigation(){
 Machine c;c.at(0);assert(c.autoWater(true));assert(c.beginDose(true,true));c.cal();
 assert(c.soil==20&&c.readySoil());assert(!c.autoWater(true));c.at(100);c.at(29999);assert(!c.outputs[PUMP]);
 c.at(1);assert(c.outputs[PUMP]&&c.amount()==30&&saved.pending&&c.part==1);
 c.at(14999);assert(c.outputs[PUMP]);c.at(1);assert(!c.outputs[PUMP]&&c.phase==SOAK);
 c.at(15*MINUTE,720,24,65,2120);assert(c.phase==FEED&&c.part==2&&c.amount()==60&&c.outputs[PUMP]);
 c.at(15000,720,24,65,2060);assert(c.phase==SOAK);
 c.at(15*MINUTE,720,24,65,1700);assert(c.phase==IDLE&&!saved.pending&&!c.outputs[PUMP]&&!c.p.lock);
 assert(c.waterBlock());c.at(MINUTE*179);assert(c.waterBlock());
 c.at(MINUTE);assert(c.outputs[PUMP]&&c.amount()==90);c.at(15*SEC);c.at(15*MINUTE);
 assert(!c.irrigate&&!c.outputs[PUMP]&&c.p.lock==NO_GAIN&&saved.lock==NO_GAIN);
 assert(!c.unlock());c.at(180*MINUTE);assert(!c.beginDose(true,true));c.at(1);assert(c.manual&&c.outputs[PUMP]);
 Machine restart(saved);restart.at(1);assert(restart.p.lock==INTERRUPTED&&!restart.irrigate&&!restart.outputs[PUMP]&&restart.amount()==120);
 assert(!restart.unlock());restart.at(DAY+1);assert(restart.amount()==0);restart.save();assert(!saved.used[0].ml);
}
void protection(){
 Machine c;c.cal();auto cfg=c.p.c;cfg.start=cfg.goal;assert(c.config(cfg));cfg=c.p.c;cfg.f2=200;assert(c.config(cfg));
 cfg=c.p.c;cfg.cap=30;assert(!c.config(cfg));c.at(1);assert(!c.beginDose(true,true));c.at(1);
 c.at(1,0,23,55,4095);assert(!c.outputs[4]&&c.p.lock==NO_SOIL&&!c.p.pending);
 c.at(1);assert(!c.unlock());c.at(180*MINUTE);assert(c.beginDose(true,true));c.at(DAY);assert(!c.beginDose(true,true));c.at(5);
 c.tick(c.t+6501,0);assert(!c.outputs[4]&&c.p.lock==NO_SOIL);
 c.at(100);assert(!c.unlock());c.at(DAY);assert(!c.beginDose(true,true));c.at(500);c.stop();c.at(1);c.checkOff();assert(!saved.pending&&c.p.restUntil>c.t);
 c.at(DAY);good=false;assert(c.beginDose(true,true));c.at(1);assert(c.p.lock==STORAGE);c.checkOff();good=true;
}
void longrun(){
 Machine c;c.cal();c.at(0);assert(!c.setMode(1,0));assert(!c.setMode(3,0));assert(!c.autoWater(true));
 for(int i=0;i<12000;i++){
  c.at(30000,i%1440,18+(i/20)%16,40+i%55,2400-(i%10)*85);
  assert(!(c.outputs[MIST]&&c.outputs[EXHAUST]));assert(c.amount()<=300);
  if(c.p.lock)assert(!c.outputs[PUMP]);
 }
 assert(c.historyN==POINTS&&c.logN==LOGS);
 c.at(5000000000LL);assert(c.t>4294967295LL);
}
int main(){tests();climate();airflow();irrigation();protection();longrun();puts("PASS: timed tests, climate, airflow, watering, limits, reboot, faults and long run.");return 0;}
