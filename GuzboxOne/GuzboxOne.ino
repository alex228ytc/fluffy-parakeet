// Guzbox One 1.1   |   ESP32 Dev Module   |   Arduino-ESP32 4.0.0
// Перед загрузкой выключи питание нагрузок. Подключи саму ESP32 по USB.
// После загрузки выбери Wi-Fi GUZBOX_ONE и открой http://192.168.4.1/
// Copy secrets.h.example to secrets.h and set your own key.
#include "secrets.h"

// Реле и MOSFET включаются уровнем HIGH.
// D18 лампа, D25 вытяжка, D26 обдув, D32 увлажнитель, D27 насос.
// D21 SDA / D22 SCL датчик SHT3X. D34 аналоговый сигнал грунта.
// Команды монитора порта 115200 бод — 0 выключить всё, A открыть Wi-Fi, ? показать IP.
// Сначала откалибруй грунт и насос. Для пробных пусков насоса выведи трубку в стакан.
#include "src/Box.h"

void setup() {
  box::start();
}
void loop() {
  box::service();
}
