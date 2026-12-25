/*
 * M5Stack AtomS3U (SKU: K125 / ESP32-S3FN8) 雲端遠端喚醒與桌面提醒器
 *
 * 官方硬體腳位（已查證 docs.m5stack.com）：
 *   - RGB LED (WS2812) : GPIO 35
 *   - 實體按鈕 (SW)    : GPIO 41 (Active Low)
 *   - 紅外線發射 (IR)  : GPIO 12
 *   - PDM 麥克風       : GPIO 38 (DATA), GPIO 39 (CLK)
 *   - Grove PORT.A     : GPIO 2 (Yellow), GPIO 1 (White)
 *   - USB Type-A (OTG) : GPIO 19 (D-), GPIO 20 (D+)
 *
 * Arduino IDE 編譯設定（Arduino-ESP32 v3.0+）：
 *   - Board       : M5AtomS3 (或 M5Stack-ATOMS3)
 *   - USB Mode    : USB-OTG (TinyUSB)
 *   - USB CDC On Boot : Enabled
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <math.h>

#include "USB.h"
#include "USBHIDKeyboard.h"
#include "tusb.h"

#if __has_include("secrets.h")
  #include "secrets.h"
#else
  #error "找不到 secrets.h！請將 secrets.example.h 複製為 secrets.h 並填入 Wi-Fi 與 Wake Token。"
#endif

// ---- 官方硬體腳位定義 ----
static constexpr uint8_t PIN_RGB_LED  = 35;
static constexpr uint8_t PIN_BUTTON   = 41;
static constexpr uint8_t PIN_IR_TX    = 12;
static constexpr uint8_t PIN_MIC_DATA = 38;
static constexpr uint8_t PIN_MIC_CLK  = 39;

static constexpr char FW_VERSION[] = "1.0.0";
static constexpr unsigned long POLL_INTERVAL_MS = 3000;
static constexpr unsigned long WIFI_RETRY_MS    = 10000;
static constexpr unsigned long LED_TICK_MS      = 35;

USBHIDKeyboard Keyboard;

// ---- 狀態變數 ----
unsigned long lastPollMs      = 0;
unsigned long lastWifiCheckMs = 0;
unsigned long lastLedTickMs   = 0;

int    reviewCount      = 0;
String activeLedMode    = "auto";   // "auto" | "purple" | "green" | "blue" | "off"
String reportedLedColor = "off";

bool          btnLastState   = HIGH;
unsigned long btnDownMs      = 0;
bool          btnLongHandled = false;

// ---- 跨版本 WS2812 RGB 寫入（護眼低亮度上限 48/255）----
void setRgbColor(uint8_t r, uint8_t g, uint8_t b) {
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
  rgbLedWrite(PIN_RGB_LED, r, g, b);
#else
  neopixelWrite(PIN_RGB_LED, r, g, b);
#endif
}

void applyStaticLed(const String& colorName) {
  if (colorName == "purple") {
    setRgbColor(34, 8, 48);
    reportedLedColor = "purple";
  } else if (colorName == "green") {
    setRgbColor(6, 40, 14);
    reportedLedColor = "green";
  } else if (colorName == "blue") {
    setRgbColor(6, 26, 46);
    reportedLedColor = "blue";
  } else if (colorName == "amber") {
    setRgbColor(42, 22, 0);
    reportedLedColor = "amber";
  } else {
    setRgbColor(0, 0, 0);
    reportedLedColor = "off";
  }
}

void updateLedAnimation(unsigned long nowMs) {
  if (nowMs - lastLedTickMs < LED_TICK_MS) return;
  lastLedTickMs = nowMs;

  if (WiFi.status() != WL_CONNECTED) {
    // Wi-Fi 斷線中：微弱青色慢閃
    bool on = ((nowMs / 450) % 2) == 0;
    setRgbColor(0, on ? 14 : 2, on ? 22 : 4);
    return;
  }

  if (activeLedMode == "auto") {
    if (reviewCount > 0) {
      // 有看板待審任務：柔和琥珀色呼吸燈
      float phase = (float)(nowMs % 2800) / 2800.0f * 2.0f * PI;
      float wave = 0.5f - 0.5f * cosf(phase);
      uint8_t r = (uint8_t)(6 + wave * 34);
      uint8_t g = (uint8_t)(2 + wave * 16);
      setRgbColor(r, g, 0);
      reportedLedColor = "amber";
    } else {
      setRgbColor(0, 0, 0);
      reportedLedColor = "off";
    }
    return;
  }

  applyStaticLed(activeLedMode);
}

// ---- 輕量 JSON 欄位抽取（免安裝第三方 Json 套件）----
String jsonEscape(const String& raw) {
  String out;
  out.reserve(raw.length() + 8);
  for (size_t i = 0; i < raw.length(); i++) {
    char c = raw[i];
    if (c == '"') out += "\\\"";
    else if (c == '\\') out += "\\\\";
    else if (c == '\n') out += "\\n";
    else if (c == '\r') out += "\\r";
    else out += c;
  }
  return out;
}

String extractJsonString(const String& json, const String& key) {
  String pattern = "\"" + key + "\"";
  int keyPos = json.indexOf(pattern);
  if (keyPos < 0) return "";
  int colonPos = json.indexOf(':', keyPos + pattern.length());
  if (colonPos < 0) return "";

  int i = colonPos + 1;
  while (i < (int)json.length() && (json[i] == ' ' || json[i] == '\t')) i++;
  if (i >= (int)json.length() || json[i] != '"') return "";

  int start = i + 1;
  int end = json.indexOf('"', start);
  while (end > 0 && json[end - 1] == '\\') {
    end = json.indexOf('"', end + 1);
  }
  if (end < 0) return "";
  return json.substring(start, end);
}

int extractJsonInt(const String& json, const String& key, int fallback) {
  String pattern = "\"" + key + "\"";
  int keyPos = json.indexOf(pattern);
  if (keyPos < 0) return fallback;
  int colonPos = json.indexOf(':', keyPos + pattern.length());
  if (colonPos < 0) return fallback;

  int i = colonPos + 1;
  while (i < (int)json.length() && (json[i] == ' ' || json[i] == '\t')) i++;
  int start = i;
  while (i < (int)json.length() && (isDigit(json[i]) || json[i] == '-')) i++;
  if (i == start) return fallback;
  return json.substring(start, i).toInt();
}

// ---- USB HID 動作 ----
bool performWakePc(String& outMessage) {
  bool wasSuspended = tud_suspended();
  if (wasSuspended) {
    tud_remote_wakeup();
    unsigned long waitStart = millis();
    while (tud_suspended() && (millis() - waitStart < 500)) {
      delay(15);
    }
  }

  // 送出左 Shift（喚醒螢幕且不誤觸文字輸入）
  Keyboard.press(KEY_LEFT_SHIFT);
  delay(65);
  Keyboard.releaseAll();

  if (wasSuspended) {
    outMessage = "已發送 USB Remote Wakeup ＋ Left Shift 喚醒 PC";
  } else {
    outMessage = "PC 未處於 USB 休眠，已送出 Left Shift 喚醒螢幕";
  }
  return true;
}

bool performLockPc(String& outMessage) {
  if (tud_suspended()) {
    outMessage = "PC 目前在睡眠狀態，略過鎖屏以免誤喚醒";
    return true;
  }
  Keyboard.press(KEY_LEFT_GUI);
  Keyboard.press('l');
  delay(90);
  Keyboard.releaseAll();
  outMessage = "已送出 Win + L 鎖定螢幕";
  return true;
}

// ---- HTTPS API 溝通 ----
bool postJson(const String& path, const String& payload, String& responseOut) {
  if (WiFi.status() != WL_CONNECTED) return false;

  WiFiClientSecure client;
  client.setInsecure();  // 使用 TLS 加密傳輸並以 X-Wake-Token 驗證身份

  HTTPClient http;
  String url = String(WAKE_API_BASE) + path;
  if (!http.begin(client, url)) {
    return false;
  }
  http.setTimeout(6000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Wake-Token", WAKE_API_TOKEN);

  int code = http.POST(payload);
  if (code > 0) {
    responseOut = http.getString();
  }
  http.end();
  return code >= 200 && code < 300;
}

void sendAck(const String& cmdId, bool ok, const String& message) {
  if (cmdId.length() == 0) return;
  String body = "{\"cmdId\":\"" + jsonEscape(cmdId) + "\","
                "\"ok\":" + String(ok ? "true" : "false") + ","
                "\"message\":\"" + jsonEscape(message) + "\","
                "\"deviceId\":\"" + jsonEscape(WAKE_DEVICE_ID) + "\","
                "\"usbSuspended\":" + String(tud_suspended() ? "true" : "false") + ","
                "\"ledColor\":\"" + jsonEscape(reportedLedColor) + "\"}";
  String resp;
  postJson("/device/ack", body, resp);
}

void handleCommand(const String& cmdId, const String& action, const String& color) {
  String msg;
  bool ok = true;

  if (action == "wake") {
    setRgbColor(0, 40, 34);
    ok = performWakePc(msg);
  } else if (action == "lock") {
    setRgbColor(42, 22, 0);
    ok = performLockPc(msg);
  } else if (action == "led_test") {
    if (color == "off" || color.length() == 0) {
      activeLedMode = "off";
      applyStaticLed("off");
      msg = "已關閉 RGB 桌燈";
    } else {
      activeLedMode = color;
      applyStaticLed(color);
      msg = "RGB 燈色已切換為 " + color;
    }
  } else if (action == "sync_led") {
    activeLedMode = "auto";
    msg = "已恢復為看板待審自動燈號";
  } else {
    ok = false;
    msg = "未知指令：" + action;
  }

  sendAck(cmdId, ok, msg);
  Serial.printf("[CMD] %s (%s) -> %s\n", cmdId.c_str(), action.c_str(), msg.c_str());
}

void pollCloud() {
  String body = "{\"deviceId\":\"" + jsonEscape(WAKE_DEVICE_ID) + "\","
                "\"firmwareVersion\":\"" + String(FW_VERSION) + "\","
                "\"rssi\":" + String(WiFi.RSSI()) + ","
                "\"usbSuspended\":" + String(tud_suspended() ? "true" : "false") + ","
                "\"ledColor\":\"" + jsonEscape(reportedLedColor) + "\","
                "\"uptimeSec\":" + String(millis() / 1000) + "}";

  String resp;
  if (!postJson("/device/poll", body, resp)) {
    return;
  }

  int nextReview = extractJsonInt(resp, "reviewCount", reviewCount);
  if (nextReview >= 0) {
    reviewCount = nextReview;
  }

  String cmdId = extractJsonString(resp, "cmdId");
  if (cmdId.length() > 0) {
    String action = extractJsonString(resp, "action");
    String color  = extractJsonString(resp, "color");
    handleCommand(cmdId, action, color);
  }
}

void ensureWifi(unsigned long nowMs) {
  if (WiFi.status() == WL_CONNECTED) return;
  if (nowMs - lastWifiCheckMs < WIFI_RETRY_MS && lastWifiCheckMs != 0) return;
  lastWifiCheckMs = nowMs;

  Serial.printf("[WiFi] Connecting to %s...\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

void handlePhysicalButton(unsigned long nowMs) {
  bool cur = digitalRead(PIN_BUTTON);
  if (btnLastState == HIGH && cur == LOW) {
    btnDownMs = nowMs;
    btnLongHandled = false;
  } else if (cur == LOW && !btnLongHandled && (nowMs - btnDownMs >= 1500)) {
    // 長按 1.5 秒：本機測試 Shift 喚醒鍵
    btnLongHandled = true;
    String dummy;
    performWakePc(dummy);
    Serial.println("[BTN] Long press -> Local Left Shift test");
  } else if (btnLastState == LOW && cur == HIGH && !btnLongHandled && (nowMs - btnDownMs >= 40)) {
    // 短按：切換燈色（auto -> purple -> green -> blue -> off -> auto）
    if (activeLedMode == "auto") activeLedMode = "purple";
    else if (activeLedMode == "purple") activeLedMode = "green";
    else if (activeLedMode == "green") activeLedMode = "blue";
    else if (activeLedMode == "blue") activeLedMode = "off";
    else activeLedMode = "auto";
    applyStaticLed(activeLedMode == "auto" ? (reviewCount > 0 ? "amber" : "off") : activeLedMode);
    Serial.printf("[BTN] Mode -> %s\n", activeLedMode.c_str());
  }
  btnLastState = cur;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BUTTON, INPUT_PULLUP);
  setRgbColor(0, 18, 22);

  // 必須在 USB.begin() 前宣告支援 Remote Wakeup
  USB.usbAttributes(TUSB_DESC_CONFIG_ATT_SELF_POWERED | TUSB_DESC_CONFIG_ATT_REMOTE_WAKEUP);
  Keyboard.begin();
  USB.begin();

  ensureWifi(millis());
  Serial.println("AtomS3U Remote Wake Ready.");
}

void loop() {
  unsigned long nowMs = millis();

  ensureWifi(nowMs);
  handlePhysicalButton(nowMs);
  updateLedAnimation(nowMs);

  if (WiFi.status() == WL_CONNECTED && (nowMs - lastPollMs >= POLL_INTERVAL_MS)) {
    lastPollMs = nowMs;
    pollCloud();
  }

  delay(10);
}
