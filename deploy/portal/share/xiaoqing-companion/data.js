// 小晴語音伴侶教學頁資料模組（全套 6 支影片 + 28 張圖片 + 5 節點互動架構）
window.XIAOQING_DATA = {
  stageClips: [
    { id: "idle", label: "待機 idle", src: "media/videos/idle.mp4", phrase: "待命中，有需要隨時叫我喔。" },
    { id: "listening", label: "聆聽 listening", src: "media/videos/listening.mp4", phrase: "嗯嗯，我在專心聽你說。" },
    { id: "thinking", label: "思考 thinking", src: "media/videos/thinking.mp4", phrase: "等我一下，我馬上幫你查一下。" },
    { id: "talking", label: "回應 talking", src: "media/videos/talking.mp4", phrase: "好的 Frank，資料已經幫你整理好了。" },
    { id: "praise", label: "讚美 praise", src: "media/videos/praise.mp4", phrase: "你很棒喔！你真的很優秀喔！" },
    { id: "care", label: "關懷 care", src: "media/videos/care.mp4", phrase: "今天過得怎麼樣？辛苦了，記得休息一下喔。" }
  ],

  archNodes: [
    {
      id: "mic",
      step: "01 收音與防撞",
      title: "12x Soft AGC ＋ 藍牙路由",
      sub: "放大微小語音、阻斷 HFP/A2DP 靜音",
      file: "server/audio_io.py",
      io: "輸入：系統麥克風原始 PCM（藍牙常見 RMS 僅 8–20） → 輸出：平滑增益後 16kHz PCM 串流。",
      mechanism: "apply_soft_agc 以目標 RMS 2800、上限 12x 放大語音，並透過噪聲門檻避免底噪嘶嘶聲；同時比對藍牙型號 token，嚴禁 HFP 麥克風配對同機 A2DP 輸出。",
      pitfall: "踩雷解法：Windows 開啟藍牙麥克風時若同時走 Stereo 喇叭會直接無聲；改採成對 HFP 或獨立實體喇叭即可根治。"
    },
    {
      id: "live",
      step: "02 雙向串流",
      title: "Gemini 3.8 Live 繁中鎖定",
      sub: "cmn-Hant-TW 防外語幻覺＋Zephyr 聲線",
      file: "server/voice_engine.py + server/config.py",
      io: "輸入：16kHz 語音串流 → 輸出：24kHz 原生女聲語音（Zephyr）＋即時繁中字幕＋非同步工具呼叫。",
      mechanism: "連線 gemini-3.8-live（v1beta），於 API 與 System Prompt 雙重鎖定 cmn-Hant-TW 台灣繁體中文，嚴禁結尾反問句；遇到 HTTP 429 立刻熔斷切換免費 Edge-TTS。",
      pitfall: "踩雷解法：藍牙雜訊常誘發模型冒出西班牙文或英文長篇幻覺；鎖定語系＋單句 25–45 字上限即可徹底杜絕。"
    },
    {
      id: "router",
      step: "03 三路分流",
      title: "查詢 / 控制 / 固定派工",
      sub: "NON_BLOCKING 工具＋防殘留驗埠",
      file: "web_search.py / antigravity_relay.py / process_guard.py",
      io: "輸入：Live API 非同步 Tool Call → 輸出：1 句精煉真實數據或任務執行結論。",
      mechanism: "純問答走免費 web_search（Open-Meteo、Yahoo Finance、Google News RSS）；開啟 Chrome/YouTube 或作事指令走 delegate_to_antigravity 寫入固定 Session 並自動委派右側內建瀏覽器。",
      pitfall: "踩雷解法：重開面板最怕舊行程佔住 18765 埠；process_guard.py 先保護祖先與 MCP 行程，再清舊 Bridge 並用 SO_EXCLUSIVEADDRUSE 驗埠。"
    },
    {
      id: "lipsync",
      step: "04 嘴形同步",
      title: "33Hz 零露牙 Viseme 追蹤",
      sub: "每 30ms 更新唇形、句尾俐落閉唇",
      file: "audio_io.py (_MouthEnvelope) + ui/src/app.ts",
      io: "輸入：24kHz 播放音訊 RMS → 輸出：0.0–0.86 的 mouth_open 包絡值，映射至 v0–v7 WebP。",
      mechanism: "低於門檻 360 直接歸零閉嘴，上限鎖在 0.86 維持自然克制微張，不露牙齒避免恐怖谷；搭配 v0_blink 與 v3_blink 隨機眨眼。",
      pitfall: "踩雷解法：跨封包重採樣若未保留相位會產生波波爆音，改用 StatefulResampler 連續內插即可滑順無雜音。"
    },
    {
      id: "video",
      step: "05 情境演出",
      title: "雙槽 A/B 影片零閃爍切換",
      sub: "語意判斷 praise/care/thinking/talking",
      file: "voice_engine.py + ui/template.html",
      io: "輸入：小晴回覆語意與收音狀態 → 輸出：6 支 LivePortrait 預錄 MP4 交叉淡化播放。",
      mechanism: "infer_video_state_from_text 依關鍵字自動切換 care、praise、thinking、talking；前端用 Slot A/B 雙 <video> 預載到 readyState >= 2 後才淡入，並由 Bridge 支援 HTTP 206 Range 串流。",
      pitfall: "踩雷解法：單一 <video> 直接換 src 會黑閃 0.2 秒；改採雙槽交叉淡化後全程零閃爍。"
    }
  ],

  assets: [
    // 6 支預錄影片
    { rel: "videos/idle.mp4", name: "idle.mp4", cat: "videos", type: "video", dim: "MP4 循環", size: "125 KB", trigger: "待機安靜", usage: "無對話時的自然呼吸與微動待機畫面。" },
    { rel: "videos/listening.mp4", name: "listening.mp4", cat: "videos", type: "video", dim: "MP4 循環", size: "151 KB", trigger: "麥克風收音", usage: "偵測到 Frank 開口說話時，呈現專注傾聽姿態。" },
    { rel: "videos/thinking.mp4", name: "thinking.mp4", cat: "videos", type: "video", dim: "MP4 循環", size: "155 KB", trigger: "查詢／派工中", usage: "呼叫 web_search 或 delegate_to_antigravity 等待結果時播放。" },
    { rel: "videos/talking.mp4", name: "talking.mp4", cat: "videos", type: "video", dim: "MP4 循環", size: "151 KB", trigger: "一般語音回覆", usage: "口頭回報天氣、股價、新聞或任務進度的標準說話動作。" },
    { rel: "videos/praise.mp4", name: "praise.mp4", cat: "videos", type: "video", dim: "MP4 循環", size: "230 KB", trigger: "讚美／任務完成", usage: "回覆含「很棒、優秀、搞定、處理好了」時自動觸發鼓勵動作。" },
    { rel: "videos/care.mp4", name: "care.mp4", cat: "videos", type: "video", dim: "MP4 循環", size: "309 KB", trigger: "問候／關懷休息", usage: "早安晚安或提醒「辛苦了、休息一下、喝口水」時播放。" },

    // 9 張高解析人像（avatar/）
    { rel: "avatar/idle.png", name: "avatar/idle.png", cat: "avatar", type: "image", dim: "768×768 PNG", size: "481 KB", trigger: "待機基準圖", usage: "高解析去背基準正面像，所有預錄動作與表情的原始底圖。" },
    { rel: "avatar/idle.webp", name: "avatar/idle.webp", cat: "avatar", type: "image", dim: "768×768 WebP", size: "337 KB", trigger: "待機快速載入", usage: "與 idle.png 同解析度的 WebP 壓縮版，縮短頁面初次載入時間。" },
    { rel: "avatar/idle_blink.png", name: "avatar/idle_blink.png", cat: "avatar", type: "image", dim: "768×768 PNG", size: "483 KB", trigger: "定時自然眨眼", usage: "靜態模式每 3–5 秒交替切換 120ms，維持自然生命感。" },
    { rel: "avatar/talking.png", name: "avatar/talking.png", cat: "avatar", type: "image", dim: "768×768 PNG", size: "491 KB", trigger: "備援說話態", usage: "未啟用 33Hz 序列時的靜態說話備援人像。" },
    { rel: "avatar/talking.webp", name: "avatar/talking.webp", cat: "avatar", type: "image", dim: "768×768 WebP", size: "405 KB", trigger: "備援說話輕量版", usage: "talking.png 的 WebP 版本，供高解析快速顯示。" },
    { rel: "avatar/happy.png", name: "avatar/happy.png", cat: "avatar", type: "image", dim: "768×768 PNG", size: "491 KB", trigger: "set_emotion(happy)", usage: "任務成功或開心播報時的微笑高解析人像。" },
    { rel: "avatar/sad.png", name: "avatar/sad.png", cat: "avatar", type: "image", dim: "768×768 PNG", size: "491 KB", trigger: "set_emotion(sad)", usage: "遇到錯誤、額度用盡或安慰情境時的柔和關切表情。" },
    { rel: "avatar/surprised.png", name: "avatar/surprised.png", cat: "avatar", type: "image", dim: "768×768 PNG", size: "492 KB", trigger: "set_emotion(surprised)", usage: "收到突發重要通知或異常警報時的驚訝表情。" },
    { rel: "avatar/click.png", name: "avatar/click.png", cat: "avatar", type: "image", dim: "768×768 PNG", size: "489 KB", trigger: "點擊人像互動", usage: "滑鼠點擊面板中小晴人像時的即時俏皮回饋。" },

    // 7 張精簡側欄人像（avatar_compact/）
    { rel: "avatar_compact/idle.webp", name: "avatar_compact/idle.webp", cat: "compact", type: "image", dim: "560×560 WebP", size: "30 KB", trigger: "側欄內嵌待機", usage: "內嵌於單檔 companion.html 的 30KB 輕量待機人像。" },
    { rel: "avatar_compact/idle_blink.webp", name: "avatar_compact/idle_blink.webp", cat: "compact", type: "image", dim: "560×560 WebP", size: "30 KB", trigger: "側欄內嵌眨眼", usage: "側邊欄離線內嵌版的自然眨眼影格。" },
    { rel: "avatar_compact/talking.webp", name: "avatar_compact/talking.webp", cat: "compact", type: "image", dim: "560×560 WebP", size: "30 KB", trigger: "側欄內嵌說話", usage: "側邊欄離線內嵌版的說話備援圖。" },
    { rel: "avatar_compact/happy.webp", name: "avatar_compact/happy.webp", cat: "compact", type: "image", dim: "560×560 WebP", size: "30 KB", trigger: "側欄微笑表情", usage: "側邊欄離線內嵌版的開心微笑圖。" },
    { rel: "avatar_compact/sad.webp", name: "avatar_compact/sad.webp", cat: "compact", type: "image", dim: "560×560 WebP", size: "30 KB", trigger: "側欄關切表情", usage: "側邊欄離線內嵌版的柔和關切圖。" },
    { rel: "avatar_compact/surprised.webp", name: "avatar_compact/surprised.webp", cat: "compact", type: "image", dim: "560×560 WebP", size: "30 KB", trigger: "側欄驚訝表情", usage: "側邊欄離線內嵌版的驚訝提醒圖。" },
    { rel: "avatar_compact/click.webp", name: "avatar_compact/click.webp", cat: "compact", type: "image", dim: "560×560 WebP", size: "30 KB", trigger: "側欄點擊互動", usage: "側邊欄離線內嵌版的點擊回饋圖。" },

    // 11 張 33Hz 嘴形 Viseme + 原型總表 + Logo
    { rel: "lipsync/lipsync_visemes_v4_proto_sheet.png", name: "lipsync_visemes_v4_proto_sheet.png", cat: "lipsync", type: "image", dim: "1350×720 PNG", size: "176 KB", trigger: "嘴形調校總表", usage: "v4 零露牙 8 階嘴形檢視對照表，用於驗證全開度皆無恐怖谷破圖。" },
    { rel: "lipsync/v0.webp", name: "lipsync/v0.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "mouth_open = 0.00", usage: "完全閉唇影格（句尾停頓或 RMS < 360 立即切回）。" },
    { rel: "lipsync/v0_blink.webp", name: "lipsync/v0_blink.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "閉唇＋眨眼", usage: "閉唇狀態同步觸發自然眨眼的組合影格。" },
    { rel: "lipsync/v1.webp", name: "lipsync/v1.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "mouth_open ≈ 0.12", usage: "第 1 階微啟唇形，對應輕聲字首或氣音。" },
    { rel: "lipsync/v2.webp", name: "lipsync/v2.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "mouth_open ≈ 0.24", usage: "第 2 階輕開唇形，對應柔聲母音過渡。" },
    { rel: "lipsync/v3.webp", name: "lipsync/v3.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "mouth_open ≈ 0.36", usage: "第 3 階自然中開唇形，日常對話最常停駐區間。" },
    { rel: "lipsync/v3_blink.webp", name: "lipsync/v3_blink.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "說話中眨眼", usage: "講話中途自然眨眼不中斷對嘴節奏的專用影格。" },
    { rel: "lipsync/v4.webp", name: "lipsync/v4.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "mouth_open ≈ 0.48", usage: "第 4 階清晰發音唇形，對應重音字節。" },
    { rel: "lipsync/v5.webp", name: "lipsync/v5.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "mouth_open ≈ 0.60", usage: "第 5 階較大開度唇形，保持柔和不露牙。" },
    { rel: "lipsync/v6.webp", name: "lipsync/v6.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "mouth_open ≈ 0.72", usage: "第 6 階高音量母音唇形，銜接情緒高點。" },
    { rel: "lipsync/v7.webp", name: "lipsync/v7.webp", cat: "lipsync", type: "image", dim: "540×720 WebP", size: "12 KB", trigger: "mouth_open ≈ 0.86", usage: "第 7 階最大柔和開度上限，嚴格封頂避免誇張變形。" },
    { rel: "logo.png", name: "logo.png", cat: "other", type: "image", dim: "256×256 PNG", size: "45 KB", trigger: "Plugin 圖示", usage: "cyber-gf 外掛於 Antigravity 側邊欄與外掛清單的品牌圖示。" }
  ]
};
