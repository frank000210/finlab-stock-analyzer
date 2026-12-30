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
 * Arduino IDE / arduino-cli 編譯設定（Arduino-ESP32 v3.0+）：
 *   - Board            : esp32:esp32:m5stack_atoms3 (8MB QIO) 或 ESP32S3 Dev Module
 *   - USB Mode         : USB-OTG (TinyUSB, USBMode=default)
 *   - USB CDC On Boot  : Disabled (CDCOnBoot=default，由程式內 USBSerial 啟動並確保 Remote Wakeup 生效)
 *
 * 燈號定義（護眼低亮度上限 <= 48/255）：
 *   - 藍燈     : Wi-Fi 掃描 / 連線中
 *   - 綠燈呼吸 : 已連上線且正常待機（無待審任務）
 *   - 琥珀呼吸 : 已連上線且看板有待審核任務
 *   - 紫燈快閃 : 收到「喚醒 PC」指令並送出 USB HID 訊號
 *   - 黃燈快閃 : 收到「遠端鎖屏」指令
 *   - 藍紫快閃 : 收到「遠端睡眠」指令並送出 HID System Sleep 鍵
 *   - 紅燈閃爍 : Wi-Fi 斷線或雲端連線失敗重試中
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiMulti.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <math.h>
#include <string.h>

#include "USB.h"
#include "USBHID.h"
#include "USBHIDKeyboard.h"
#include "tusb.h"

#if !ARDUINO_USB_MODE && !ARDUINO_USB_CDC_ON_BOOT
  #include "USBCDC.h"
  USBCDC USBSerial;
  #define WAKE_SERIAL USBSerial
#else
  #define WAKE_SERIAL Serial
#endif

#if __has_include("secrets.h")
  #include "secrets.h"
#else
  #error "找不到 secrets.h！請將 secrets.example.h 複製為 secrets.h 並填入 Wi-Fi 與 Wake Token。"
#endif

#ifndef WIFI_SSID_2
  #define WIFI_SSID_2 ""
#endif
#if !defined(WIFI_PASSWORD_2)
  #if defined(WIFI_PASS_2)
    #define WIFI_PASSWORD_2 WIFI_PASS_2
  #else
    #define WIFI_PASSWORD_2 WIFI_PASSWORD
  #endif
#endif

// ---- 官方硬體腳位定義 ----
static constexpr uint8_t ATOM_PIN_RGB_LED  = 35;
static constexpr uint8_t ATOM_PIN_BUTTON   = 41;
static constexpr uint8_t ATOM_PIN_IR_TX    = 12;
static constexpr uint8_t ATOM_PIN_MIC_DATA = 38;
static constexpr uint8_t ATOM_PIN_MIC_CLK  = 39;

static constexpr char FW_VERSION[] = "1.2.1";
static constexpr unsigned long POLL_INTERVAL_MS = 3000;
static constexpr unsigned long WIFI_RETRY_MS    = 8000;
static constexpr unsigned long LED_TICK_MS      = 35;

static const uint8_t kWinSystemControlDesc[] = {
  0x05, 0x01,       // Usage Page (Generic Desktop)
  0x09, 0x80,       // Usage (System Control)
  0xA1, 0x01,       // Collection (Application)
  0x85, HID_REPORT_ID_SYSTEM_CONTROL,
  0x15, 0x00,       // Logical Minimum (0)
  0x25, 0x01,       // Logical Maximum (1)
  0x75, 0x01,       // Report Size (1 bit)
  0x95, 0x03,       // Report Count (3)
  0x09, 0x81,       // Usage (System Power Down) -> bit 0 (0x01)
  0x09, 0x82,       // Usage (System Sleep)      -> bit 1 (0x02)
  0x09, 0x83,       // Usage (System Wake Up)    -> bit 2 (0x04)
  0x81, 0x02,       // Input (Data, Variable, Absolute)
  0x75, 0x05,       // Report Size (5 bits padding)
  0x95, 0x01,       // Report Count (1)
  0x81, 0x01,       // Input (Constant)
  0xC0              // End Collection
};

class WindowsSleepHID : public USBHIDDevice {
private:
  USBHID hid;

public:
  WindowsSleepHID() : hid() {
    static bool initialized = false;
    if (!initialized) {
      initialized = true;
      hid.addDevice(this, sizeof(kWinSystemControlDesc));
    }
  }
  void begin() { hid.begin(); }
  uint16_t _onGetDescriptor(uint8_t *dst) override {
    memcpy(dst, kWinSystemControlDesc, sizeof(kWinSystemControlDesc));
    return sizeof(kWinSystemControlDesc);
  }
  void sendSleep() {
    uint8_t pressVal = 0x02;
    hid.SendReport(HID_REPORT_ID_SYSTEM_CONTROL, &pressVal, 1);
    delay(80);
    uint8_t relVal = 0x00;
    hid.SendReport(HID_REPORT_ID_SYSTEM_CONTROL, &relVal, 1);
  }
};

USBHIDKeyboard Keyboard;
WindowsSleepHID WinSleepHid;
WiFiMulti wifiMulti;

// ---- 狀態變數 ----
unsigned long lastPollMs         = 0;
unsigned long lastWifiCheckMs    = 0;
unsigned long lastLedTickMs      = 0;
unsigned long actionFlashUntilMs = 0;

int     reviewCount           = 0;
String  activeLedMode         = "auto";   // "auto" | "purple" | "green" | "blue" | "off"
String  reportedLedColor      = "off";
String  actionFlashType       = "";       // "wake" | "lock" | "sleep"
String  connectedSsid         = "";
bool    isWifiConnecting      = false;
uint8_t consecutiveCloudFails = 0;

bool          btnLastState   = HIGH;
unsigned long btnDownMs      = 0;
bool          btnLongHandled = false;

// ---- 跨版本 WS2812 RGB 寫入（護眼低亮度上限 48/255）----
void setRgbColor(uint8_t r, uint8_t g, uint8_t b) {
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
  rgbLedWrite(ATOM_PIN_RGB_LED, r, g, b);
#else
  neopixelWrite(ATOM_PIN_RGB_LED, r, g, b);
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

  if ((long)(actionFlashUntilMs - nowMs) > 0) {
    bool pulse = ((nowMs / 110) % 2) == 0;
    if (actionFlashType == "wake") {
      setRgbColor(pulse ? 40 : 10, pulse ? 6 : 2, pulse ? 48 : 14);
    } else if (actionFlashType == "sleep") {
      setRgbColor(pulse ? 18 : 4, pulse ? 10 : 2, pulse ? 48 : 14);
    } else {
      setRgbColor(pulse ? 44 : 10, pulse ? 28 : 6, 0);
    }
    return;
  }

  if (isWifiConnecting) {
    // 連線中：藍燈脈動
    bool pulse = ((nowMs / 250) % 2) == 0;
    setRgbColor(4, pulse ? 24 : 12, pulse ? 46 : 26);
    return;
  }

  if (WiFi.status() != WL_CONNECTED || consecutiveCloudFails >= 3) {
    // Wi-Fi 斷線或雲端無法連線：紅燈閃爍
    bool on = ((nowMs / 350) % 2) == 0;
    setRgbColor(on ? 42 : 4, 2, 2);
    return;
  }

  if (activeLedMode == "auto") {
    float phase = (float)(nowMs % 2800) / 2800.0f * 2.0f * PI;
    float wave = 0.5f - 0.5f * cosf(phase);
    if (reviewCount > 0) {
      // 有看板待審任務：柔和琥珀色呼吸燈
      uint8_t r = (uint8_t)(6 + wave * 34);
      uint8_t g = (uint8_t)(2 + wave * 16);
      setRgbColor(r, g, 0);
      reportedLedColor = "amber";
    } else {
      // 在線待機正常：柔和綠燈呼吸
      uint8_t r = (uint8_t)(2 + wave * 4);
      uint8_t g = (uint8_t)(8 + wave * 28);
      uint8_t b = (uint8_t)(4 + wave * 8);
      setRgbColor(r, g, b);
      reportedLedColor = "green";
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

  // 送出左 Shift（喚醒螢幕且不影響一般文字輸入）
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
  if (code < 200 || code >= 300) {
    WAKE_SERIAL.printf("[HTTP] POST %s failed: %d\n", path.c_str(), code);
  }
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
    actionFlashType = "wake";
    actionFlashUntilMs = millis() + 900;
    setRgbColor(40, 6, 48);
    ok = performWakePc(msg);
  } else if (action == "lock") {
    actionFlashType = "lock";
    actionFlashUntilMs = millis() + 900;
    setRgbColor(44, 28, 0);
    ok = performLockPc(msg);
  } else if (action == "sleep") {
    actionFlashType = "sleep";
    actionFlashUntilMs = millis() + 900;
    setRgbColor(18, 10, 48);
    msg = "已送出硬體系統睡眠鍵，PC 即將進入睡眠";
    // 先回報雲端成功再送出 HID 睡眠鍵，確保手機端立即收到執行紀錄
    sendAck(cmdId, true, msg);
    WAKE_SERIAL.printf("[CMD] %s (%s) -> %s\n", cmdId.c_str(), action.c_str(), msg.c_str());
    delay(150);
    // 使用自訂 HID_VARIABLE (bit1=0x02) 取代 TinyUSB HID_ARRAY，確保 Windows 驅動觸發系統睡眠
    WinSleepHid.sendSleep();
    return;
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
    msg = "已恢復為看板待審／在線自動燈號";
  } else {
    ok = false;
    msg = "未知指令：" + action;
  }

  sendAck(cmdId, ok, msg);
  WAKE_SERIAL.printf("[CMD] %s (%s) -> %s\n", cmdId.c_str(), action.c_str(), msg.c_str());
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
    consecutiveCloudFails++;
    if (consecutiveCloudFails >= 5) {
      WAKE_SERIAL.println("[WiFi] 連續 5 次雲端輪詢失敗，重掃並切換最強 Wi-Fi...");
      WiFi.disconnect(false);
      connectedSsid = "";
      consecutiveCloudFails = 0;
      lastWifiCheckMs = 0;
    }
    return;
  }

  consecutiveCloudFails = 0;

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

void initWifiMulti() {
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.setAutoReconnect(false);
  wifiMulti.addAP(WIFI_SSID, WIFI_PASSWORD);
  if (strlen(WIFI_SSID_2) > 0) {
    wifiMulti.addAP(WIFI_SSID_2, WIFI_PASSWORD_2);
  }
}

void ensureWifi(unsigned long nowMs) {
  if (WiFi.status() == WL_CONNECTED) {
    String curSsid = WiFi.SSID();
    if (curSsid.length() > 0 && connectedSsid != curSsid) {
      connectedSsid = curSsid;
      WAKE_SERIAL.printf("[WiFi] Connected SSID=%s RSSI=%d dBm IP=%s\n",
                    connectedSsid.c_str(), WiFi.RSSI(), WiFi.localIP().toString().c_str());
    }
    return;
  }

  if (connectedSsid.length() > 0) {
    WAKE_SERIAL.println("[WiFi] Connection lost, will rescan strongest AP...");
    connectedSsid = "";
  }

  if (nowMs - lastWifiCheckMs < WIFI_RETRY_MS && lastWifiCheckMs != 0) return;
  lastWifiCheckMs = nowMs;

  isWifiConnecting = true;
  setRgbColor(6, 26, 46);  // 連線中：藍燈
  WAKE_SERIAL.println("[WiFi] Scanning primary & backup APs via WiFiMulti...");

  uint8_t status = wifiMulti.run(8000);
  isWifiConnecting = false;

  if (status == WL_CONNECTED || WiFi.status() == WL_CONNECTED) {
    connectedSsid = WiFi.SSID();
    consecutiveCloudFails = 0;
    WAKE_SERIAL.printf("[WiFi] Connected SSID=%s RSSI=%d dBm IP=%s\n",
                  connectedSsid.c_str(), WiFi.RSSI(), WiFi.localIP().toString().c_str());
  } else {
    connectedSsid = "";
    setRgbColor(42, 4, 4);  // 斷線：紅燈
    WAKE_SERIAL.printf("[WiFi] Connect attempt failed (status=%d), retry in %lus\n",
                  (int)WiFi.status(), WIFI_RETRY_MS / 1000);
  }
}

void handlePhysicalButton(unsigned long nowMs) {
  bool cur = digitalRead(ATOM_PIN_BUTTON);
  if (btnLastState == HIGH && cur == LOW) {
    btnDownMs = nowMs;
    btnLongHandled = false;
  } else if (cur == LOW && !btnLongHandled && (nowMs - btnDownMs >= 1500)) {
    // 長按 1.5 秒：本機測試 Shift 喚醒鍵
    btnLongHandled = true;
    actionFlashType = "wake";
    actionFlashUntilMs = nowMs + 700;
    String dummy;
    performWakePc(dummy);
    WAKE_SERIAL.println("[BTN] Long press -> Local Left Shift test");
  } else if (btnLastState == LOW && cur == HIGH && !btnLongHandled && (nowMs - btnDownMs >= 40)) {
    // 短按：切換燈色（auto -> purple -> green -> blue -> off -> auto）
    if (activeLedMode == "auto") activeLedMode = "purple";
    else if (activeLedMode == "purple") activeLedMode = "green";
    else if (activeLedMode == "green") activeLedMode = "blue";
    else if (activeLedMode == "blue") activeLedMode = "off";
    else activeLedMode = "auto";
    if (activeLedMode != "auto") {
      applyStaticLed(activeLedMode);
    }
    WAKE_SERIAL.printf("[BTN] Mode -> %s\n", activeLedMode.c_str());
  }
  btnLastState = cur;
}

void setup() {
  pinMode(ATOM_PIN_BUTTON, INPUT_PULLUP);
  setRgbColor(6, 26, 46);  // 開機連線中：藍燈

  // 必須在 USB.begin() 前宣告支援 Remote Wakeup（需搭配 CDCOnBoot=default 避免 app_main 搶先啟動 USB）
  USB.usbAttributes(TUSB_DESC_CONFIG_ATT_REMOTE_WAKEUP);
  WAKE_SERIAL.begin(115200);
  Keyboard.begin();
  WinSleepHid.begin();
  USB.begin();

  initWifiMulti();
  ensureWifi(millis());
  WAKE_SERIAL.println("AtomS3U Remote Wake Ready (Dual-WiFi WiFiMulti v1.2.1).");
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
