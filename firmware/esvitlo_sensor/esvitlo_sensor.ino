#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include "config.h"

#ifndef POWER_SENSE_PIN
#define POWER_SENSE_PIN D5
#endif
#ifndef POWER_ON_LEVEL
#define POWER_ON_LEVEL HIGH
#endif
#ifndef DEBOUNCE_MS
#define DEBOUNCE_MS 2500
#endif

WiFiClientSecure client;
bool lastReportedOn = false;
bool debounceStableOn = false;
unsigned long debounceStartMs = 0;
bool debouncing = false;

bool readPowerOn() {
  return digitalRead(POWER_SENSE_PIN) == POWER_ON_LEVEL;
}

bool sendStatus(bool powerOn) {
  String path = String(API_PATH) + "?setpowerstatus=" +
                (powerOn ? "on" : "off") + "&key=" + String(SENSOR_API_KEY);

  Serial.print("GET https://");
  Serial.print(API_HOST);
  Serial.println(path);

  client.setFingerprint(TLS_FINGERPRINT);
  client.setTimeout(15000);

  if (!client.connect(API_HOST, 443)) {
    Serial.println("HTTPS connect failed");
    return false;
  }

  client.print(String("GET ") + path + " HTTP/1.1\r\n");
  client.print(String("Host: ") + API_HOST + "\r\n");
  client.print("Connection: close\r\n\r\n");

  unsigned long timeout = millis();
  while (client.connected() && !client.available()) {
    if (millis() - timeout > 15000) {
      Serial.println("Response timeout");
      client.stop();
      return false;
    }
    yield();
  }

  String statusLine = client.readStringUntil('\n');
  Serial.println(statusLine);
  while (client.available()) {
    client.read();
  }
  client.stop();

  return statusLine.indexOf(" 200 ") >= 0 || statusLine.startsWith("HTTP/1.1 200");
}

void setup() {
  Serial.begin(115200);
  delay(100);
  pinMode(POWER_SENSE_PIN, INPUT);

  Serial.println("\nesvitlo_sensor starting");

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("WiFi connecting");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("WiFi OK ");
  Serial.println(WiFi.localIP());

  debounceStableOn = readPowerOn();
  lastReportedOn = debounceStableOn;
}

void loop() {
  bool reading = readPowerOn();

  if (reading != debounceStableOn) {
    if (!debouncing) {
      debouncing = true;
      debounceStartMs = millis();
    } else if (millis() - debounceStartMs >= (unsigned long)DEBOUNCE_MS) {
      debounceStableOn = reading;
      debouncing = false;

      if (debounceStableOn != lastReportedOn) {
        if (sendStatus(debounceStableOn)) {
          lastReportedOn = debounceStableOn;
          Serial.println(debounceStableOn ? "Reported ON" : "Reported OFF");
        } else {
          Serial.println("Report failed");
        }
      }
    }
  } else {
    debouncing = false;
  }

  if (WiFi.status() != WL_CONNECTED) {
    WiFi.reconnect();
    delay(2000);
  }

  delay(50);
}
