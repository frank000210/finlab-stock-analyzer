#pragma once

// ============================================================================
// M5Stack AtomS3U 遠端喚醒器設定檔範本
// 請複製本檔案並重新命名為「secrets.h」（同一個資料夾內），再填入你的真實設定。
// 注意：secrets.h 已被加入 .gitignore，絕不會被提交進 Git。
// ============================================================================

// 主要 2.4GHz Wi-Fi 名稱與密碼（ESP32-S3 僅支援 2.4GHz，不支援 5GHz）
#define WIFI_SSID       "YOUR_PRIMARY_24GHZ_WIFI_SSID"
#define WIFI_PASSWORD   "YOUR_PRIMARY_WIFI_PASSWORD"

// 備援 2.4GHz Wi-Fi（例如延伸器 / 另一台 AP；韌體會自動選訊號最強者連線）
// 若無第二組 Wi-Fi 可維持空字串 ""
#define WIFI_SSID_2     "YOUR_BACKUP_24GHZ_WIFI_SSID"
#define WIFI_PASSWORD_2 "YOUR_BACKUP_WIFI_PASSWORD"

// 雲端中繼 API 網址（不需結尾斜線）
#define WAKE_API_BASE "https://43-133-44-216.sslip.io/wake/api"

// 雲端喚醒密碼（須與伺服器 WAKE_API_TOKEN 或 AGENT_DASHBOARD_WRITE_TOKEN 一致）
// 這組密碼也同時輸入在手機 https://43-133-44-216.sslip.io/wake/ 的設定區
#define WAKE_API_TOKEN "YOUR_WAKE_API_TOKEN"

// 裝置識別名稱（預設 atoms3u-main）
#define WAKE_DEVICE_ID "atoms3u-main"
