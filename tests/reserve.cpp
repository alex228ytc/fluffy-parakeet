#define main baseline
#include "controller_test.cpp"
#undef main
int main(){
 bool ok;int v[50];for(int &x:v)x=2100;
 v[0]=0;v[1]=4095;assert(soilReading(v,ok)==2100&&ok);
 for(int j=0;j<12;j++)v[j]=1400;
 soilReading(v,ok);assert(!ok);
 Machine h;h.at(0,720,24,72);assert(!h.setMode(MIST,AUTO_MODE));
 auto mist=[&](float rh,bool on){h.at(100,720,24,rh);assert(h.outputs[MIST]==on);};
 mist(72,false);mist(70,true);mist(72,true);mist(75,false);mist(72,false);
 Machine c;c.cal();auto cfg=c.p.c;cfg.cap=30;assert(!c.config(cfg));
 c.at(0);assert(!c.autoWater(true));assert(c.reserve(1));assert(!c.reserve(12));
 auto lost=[&](Ms dt){c.at(dt,720,24,72,4095,false,false);};
 const Ms half=DAY/2;
 lost(1);lost(half-1);assert(!c.outputs[PUMP]);c.at(1);assert(c.reserveDue<0);
 lost(1);lost(half);assert(c.outputs[PUMP]&&c.backupDose&&saved.pending);
 Machine reboot(saved);assert(reboot.p.lock==INTERRUPTED&&!reboot.irrigate);
 lost(15000);assert(!c.outputs[PUMP]&&!saved.pending&&c.amount()==30);
 lost(half);assert(!c.outputs[PUMP]);lost(half);assert(c.outputs[PUMP]);
 c.at(1);assert(!c.outputs[PUMP]&&c.reserveDue<0&&c.irrigate);
 c.stop();lost(DAY);assert(!c.reserveHours&&!c.outputs[PUMP]);
 puts("PASS: filtering, humidity, fallback interval, recovery, cap, restart and stop");
}
