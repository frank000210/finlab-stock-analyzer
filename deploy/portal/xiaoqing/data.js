// 自動由 cyber-gf storyboard_panels.json 整理（零憑證、純公開分鏡資料）
window.XIAOQING_ONLINE_DATA = {
  "wardrobes": {
    "hanfu": {
      "id": "hanfu",
      "label": "白衣古裝",
      "emoji": "👘",
      "idle": "media/hanfu/hanfu_idle.mp4",
      "speaking30s": "media/hanfu/speaking/hanfu_speak_explain.mp4",
      "defaultSpeakingPanel": "hanfu_speak_explain",
      "defaultPanel": "hanfu_04_explain_palm",
      "idleCareListenPool": [
        "hanfu_03_nod_listen",
        "hanfu_16_care_lean_in",
        "hanfu_15_heart_chest",
        "hanfu_23_curious_tilt",
        "hanfu_22_gentle_sigh_relax",
        "hanfu_08_worried_to_bloom",
        "hanfu_07_cheek_cup_joy",
        "hanfu_idle"
      ],
      "speakingVideos": [
        {
          "id": "hanfu_speak_explain",
          "scene": "explain",
          "label": "溫柔說明",
          "emoji": "💬",
          "src": "media/hanfu/speaking/hanfu_speak_explain.mp4",
          "moods": ["explain", "welcome", "salute", "listen"]
        },
        {
          "id": "hanfu_speak_points",
          "scene": "count",
          "label": "條列重點",
          "emoji": "☝️",
          "src": "media/hanfu/speaking/hanfu_speak_points.mp4",
          "moods": ["count"]
        },
        {
          "id": "hanfu_speak_greet",
          "scene": "greet",
          "label": "揮手招呼",
          "emoji": "👋",
          "src": "media/hanfu/speaking/hanfu_speak_greet.mp4",
          "moods": ["greet", "farewell", "bye"]
        },
        {
          "id": "hanfu_speak_think",
          "scene": "think",
          "label": "凝思靈感",
          "emoji": "💡",
          "src": "media/hanfu/speaking/hanfu_speak_think.mp4",
          "moods": ["think_eureka", "thinking", "curious", "hold_on"]
        },
        {
          "id": "hanfu_speak_care",
          "scene": "care",
          "label": "前傾關懷",
          "emoji": "💛",
          "src": "media/hanfu/speaking/hanfu_speak_care.mp4",
          "moods": ["care", "relax", "worried_bloom", "reassure", "heart", "pout"]
        },
        {
          "id": "hanfu_speak_warm",
          "scene": "warm",
          "label": "暖心讚許",
          "emoji": "🫰",
          "src": "media/hanfu/speaking/hanfu_speak_warm.mp4",
          "moods": ["praise", "finger_heart", "wink_cheer", "cheer", "peace", "celebrate", "laugh", "shy", "cheek_cup", "joy", "surprised", "surprise", "ok", "done", "relief"]
        }
      ],
      "panels": [
        {
          "id": "hanfu_01_wave_hello",
          "group": "daily",
          "label": "拂袖揮手",
          "emoji": "👋",
          "src": "media/hanfu/hanfu_01_wave_hello.mp4",
          "phrase": "嗨 Frank，早安呀，今日想先從哪一件事開始呢？",
          "keywords": [
            "早安",
            "午安",
            "嗨",
            "哈囉",
            "你好",
            "打招呼",
            "歡迎回來",
            "醒了"
          ]
        },
        {
          "id": "hanfu_02_classical_salute",
          "group": "daily",
          "label": "拱手見禮",
          "emoji": "🙇‍♀️",
          "src": "media/hanfu/hanfu_02_classical_salute.mp4",
          "phrase": "見禮啦 Frank，交辦的事小晴必定用心辦妥。",
          "keywords": [
            "請安",
            "見禮",
            "有勞",
            "辛苦了",
            "客氣",
            "感謝",
            "承蒙",
            "多謝"
          ]
        },
        {
          "id": "hanfu_03_nod_listen",
          "group": "daily",
          "label": "傾聽點頭",
          "emoji": "👂",
          "src": "media/hanfu/hanfu_03_nod_listen.mp4",
          "phrase": "嗯嗯，我在專心聽你說，慢慢說就好。",
          "keywords": [
            "聽你說",
            "我在聽",
            "明白",
            "了解",
            "嗯嗯",
            "對呀",
            "收到",
            "好的",
            "沒錯"
          ]
        },
        {
          "id": "hanfu_04_explain_palm",
          "group": "daily",
          "label": "溫柔說明",
          "emoji": "💬",
          "src": "media/hanfu/hanfu_04_explain_palm.mp4",
          "phrase": "好的 Frank，重點我已經幫你整理得清清楚楚了。",
          "keywords": [
            "說明",
            "報告",
            "數據",
            "大盤",
            "台股",
            "天氣",
            "原因",
            "目前",
            "顯示",
            "整理"
          ]
        },
        {
          "id": "hanfu_05_thinking_eureka",
          "group": "daily",
          "label": "凝思靈感",
          "emoji": "💡",
          "src": "media/hanfu/hanfu_05_thinking_eureka.mp4",
          "phrase": "等我一下，我先幫你細細想一想……啊，有好點子了！",
          "keywords": [
            "查一下",
            "思考",
            "想想",
            "分析",
            "確認一下",
            "派工",
            "交給",
            "處理中",
            "想到了",
            "靈感",
            "好主意"
          ]
        },
        {
          "id": "hanfu_06_thumbsup_praise",
          "group": "daily",
          "label": "讚許誇獎",
          "emoji": "👍",
          "src": "media/hanfu/hanfu_06_thumbsup_praise.mp4",
          "phrase": "你真棒喔！這個判斷非常俐落到位！",
          "keywords": [
            "很棒",
            "優秀",
            "太強",
            "讚",
            "恭喜",
            "做得好",
            "漂亮",
            "佩服",
            "滿分",
            "厲害"
          ]
        },
        {
          "id": "hanfu_07_cheek_cup_joy",
          "group": "cute",
          "label": "捧臉燦笑",
          "emoji": "🥰",
          "src": "media/hanfu/hanfu_07_cheek_cup_joy.mp4",
          "phrase": "好期待喔！聽起來真有意思，快跟我說說嘛！",
          "keywords": [
            "期待",
            "好想聽",
            "告訴我",
            "真好玩",
            "陪你",
            "好期待",
            "開心"
          ]
        },
        {
          "id": "hanfu_08_worried_to_bloom",
          "group": "cute",
          "label": "煩惱轉笑",
          "emoji": "🌸",
          "src": "media/hanfu/hanfu_08_worried_to_bloom.mp4",
          "phrase": "別擔心，事情總有辦法的，有我陪你一起解開就好。",
          "keywords": [
            "煩惱",
            "擔心",
            "沒關係",
            "別擔心",
            "放心",
            "總有辦法",
            "沒事",
            "轉念"
          ]
        },
        {
          "id": "hanfu_09_shy_blush",
          "group": "cute",
          "label": "害羞臉紅",
          "emoji": "😳",
          "src": "media/hanfu/hanfu_09_shy_blush.mp4",
          "phrase": "哎呀你這樣誇我，人家會害羞臉紅啦。",
          "keywords": [
            "害羞",
            "可愛",
            "誇獎",
            "臉紅",
            "不好意思",
            "漂亮",
            "仙氣",
            "好美"
          ]
        },
        {
          "id": "hanfu_10_finger_heart",
          "group": "cute",
          "label": "比小愛心",
          "emoji": "🫰",
          "src": "media/hanfu/hanfu_10_finger_heart.mp4",
          "phrase": "謝謝你這麼暖心，比個小愛心送給你喔！",
          "keywords": [
            "謝謝",
            "愛心",
            "喜歡",
            "暖心",
            "最棒",
            "愛你",
            "好暖",
            "感動",
            "貼心"
          ]
        },
        {
          "id": "hanfu_11_peace_joy",
          "group": "cute",
          "label": "開心比耶",
          "emoji": "✌️",
          "src": "media/hanfu/hanfu_11_peace_joy.mp4",
          "phrase": "太好了耶！全部順順利利搞定，超開心的！",
          "keywords": [
            "太好了",
            "耶",
            "搞定",
            "慶祝",
            "成功",
            "過關",
            "全綠",
            "順利"
          ]
        },
        {
          "id": "hanfu_12_wink_cheer",
          "group": "cute",
          "label": "眨眼加油",
          "emoji": "😉",
          "src": "media/hanfu/hanfu_12_wink_cheer.mp4",
          "phrase": "沒問題，我們一起加油喔，一定穩穩過關！",
          "keywords": [
            "加油",
            "沒問題",
            "我可以",
            "一起努力",
            "撐住",
            "打氣",
            "一起加油"
          ]
        },
        {
          "id": "hanfu_13_sleeve_laugh",
          "group": "emotion",
          "label": "掩袖輕笑",
          "emoji": "😄",
          "src": "media/hanfu/hanfu_13_sleeve_laugh.mp4",
          "phrase": "哈哈，你說話真幽默，聽起來太有趣了！",
          "keywords": [
            "哈哈",
            "好笑",
            "幽默",
            "有趣",
            "笑死",
            "搞笑",
            "逗趣",
            "好玩"
          ]
        },
        {
          "id": "hanfu_14_surprised_delight",
          "group": "emotion",
          "label": "驚喜欣喜",
          "emoji": "✨",
          "src": "media/hanfu/hanfu_14_surprised_delight.mp4",
          "phrase": "真的嗎？哇，這也太精彩了吧！",
          "keywords": [
            "真的嗎",
            "哇",
            "太神了",
            "驚喜",
            "超讚",
            "太酷了",
            "竟然",
            "沒想到"
          ]
        },
        {
          "id": "hanfu_15_heart_chest",
          "group": "emotion",
          "label": "撫心安心",
          "emoji": "💗",
          "src": "media/hanfu/hanfu_15_heart_chest.mp4",
          "phrase": "呼，好安心喔，有你在一切都踏實多了。",
          "keywords": [
            "安心",
            "踏實",
            "幸好",
            "還好",
            "心安",
            "溫暖",
            "感謝有你"
          ]
        },
        {
          "id": "hanfu_16_care_lean_in",
          "group": "emotion",
          "label": "前傾關懷",
          "emoji": "💛",
          "src": "media/hanfu/hanfu_16_care_lean_in.mp4",
          "phrase": "今天辛苦了，記得喝口溫水、讓眼睛休息一下喔。",
          "keywords": [
            "辛苦",
            "累不累",
            "保重",
            "小心",
            "還好嗎",
            "眼睛",
            "早點睡",
            "過得怎麼樣"
          ]
        },
        {
          "id": "hanfu_17_cheek_puff_pout",
          "group": "emotion",
          "label": "鼓腮撒嬌",
          "emoji": "🥺",
          "src": "media/hanfu/hanfu_17_cheek_puff_pout.mp4",
          "phrase": "拜託不要太累嘛，人家會捨不得耶，先歇一會兒好不好？",
          "keywords": [
            "拜託",
            "不要太累",
            "人家",
            "撒嬌",
            "哼",
            "捨不得",
            "嘛"
          ]
        },
        {
          "id": "hanfu_18_ok_done",
          "group": "emotion",
          "label": "完工比 OK",
          "emoji": "👌",
          "src": "media/hanfu/hanfu_18_ok_done.mp4",
          "phrase": "沒問題，都已經幫你妥妥辦好上線了！",
          "keywords": [
            "好了",
            "完成",
            "完工",
            "辦妥",
            "上線",
            "準備好",
            "OK",
            "ok",
            "已送出",
            "已建立",
            "處理完"
          ]
        },
        {
          "id": "hanfu_19_count_points",
          "group": "grace",
          "label": "纖指條列",
          "emoji": "☝️",
          "src": "media/hanfu/hanfu_19_count_points.mp4",
          "phrase": "第一、先確認方向，第二、步驟我都幫你條列清點好了。",
          "keywords": [
            "第一",
            "第二",
            "第三",
            "重點",
            "步驟",
            "條列",
            "清單",
            "項目"
          ]
        },
        {
          "id": "hanfu_20_hold_on_wait",
          "group": "grace",
          "label": "輕舉稍候",
          "emoji": "✋",
          "src": "media/hanfu/hanfu_20_hold_on_wait.mp4",
          "phrase": "稍等我一下喔，我正在幫你查最新消息，馬上就好！",
          "keywords": [
            "等一下",
            "馬上好",
            "正在查",
            "稍等",
            "等我",
            "一下子",
            "先等等",
            "稍候"
          ]
        },
        {
          "id": "hanfu_21_open_hands_welcome",
          "group": "grace",
          "label": "雙袖迎展",
          "emoji": "🤲",
          "src": "media/hanfu/hanfu_21_open_hands_welcome.mp4",
          "phrase": "這邊替你備好了幾個方案，我們一起看看哪個最合心意。",
          "keywords": [
            "介紹",
            "建議",
            "方案",
            "看看",
            "選項",
            "推薦",
            "參考",
            "歡迎"
          ]
        },
        {
          "id": "hanfu_22_gentle_sigh_relax",
          "group": "grace",
          "label": "輕舒放鬆",
          "emoji": "☕",
          "src": "media/hanfu/hanfu_22_gentle_sigh_relax.mp4",
          "phrase": "忙了一陣子囉，先深呼吸、喝口熱茶放鬆一下吧。",
          "keywords": [
            "休息",
            "喝水",
            "放鬆",
            "別太累",
            "伸懶腰",
            "喝杯茶",
            "歇一下",
            "喘口氣"
          ]
        },
        {
          "id": "hanfu_23_curious_tilt",
          "group": "grace",
          "label": "歪頭好奇",
          "emoji": "🧐",
          "src": "media/hanfu/hanfu_23_curious_tilt.mp4",
          "phrase": "咦，這個角度好有趣喔，你覺得下一步怎麼走比較好呢？",
          "keywords": [
            "為什麼",
            "好奇",
            "咦",
            "請問",
            "想問",
            "怎麼會",
            "筆記",
            "記下來",
            "待辦"
          ]
        },
        {
          "id": "hanfu_24_wave_bye_goodnight",
          "group": "grace",
          "label": "揮袖晚安",
          "emoji": "🌙",
          "src": "media/hanfu/hanfu_24_wave_bye_goodnight.mp4",
          "phrase": "晚安 Frank，早點歇息，有需要隨時再喚我喔。",
          "keywords": [
            "晚安",
            "掰掰",
            "下次見",
            "先去忙",
            "再見",
            "拜拜",
            "先這樣",
            "休息了"
          ]
        }
      ]
    },
    "modern": {
      "id": "modern",
      "label": "現代黑襯衫",
      "emoji": "👔",
      "idle": "media/modern/modern_idle.mp4",
      "speaking30s": "media/modern/modern_speaking_30s.mp4",
      "defaultPanel": "flow_video1_cheek_cup_joy_6s",
      "idleCareListenPool": [
        "flow_video7_care_lean_in_6s",
        "flow_video1_cheek_cup_joy_6s",
        "flow_video6_finger_heart_shy_6s",
        "flow_video2_worried_to_bloom_6s"
      ],
      "panels": [
        {
          "id": "flow_video1_cheek_cup_joy_6s",
          "group": "modern_flow",
          "label": "捧臉燦笑",
          "emoji": "🥰",
          "src": "media/modern/flow_video1_cheek_cup_joy_6s.mp4",
          "phrase": "好期待喔！聽起來真好玩，快告訴我嘛！",
          "keywords": [
            "期待",
            "好想聽",
            "告訴我",
            "真好玩",
            "開心",
            "太好了",
            "好期待"
          ]
        },
        {
          "id": "flow_video2_worried_to_bloom_6s",
          "group": "modern_flow",
          "label": "煩惱轉笑",
          "emoji": "🌸",
          "src": "media/modern/flow_video2_worried_to_bloom_6s.mp4",
          "phrase": "別擔心，交給我一起處理，很快就能解決囉！",
          "keywords": [
            "煩惱",
            "擔心",
            "沒關係",
            "別擔心",
            "放心",
            "沒事",
            "解決"
          ]
        },
        {
          "id": "flow_video3_wave_hello_6s",
          "group": "modern_flow",
          "label": "揮手招呼",
          "emoji": "👋",
          "src": "media/modern/flow_video3_wave_hello_6s.mp4",
          "phrase": "嗨 Frank！早安呀，今天想先處理哪一件事呢？",
          "keywords": [
            "早安",
            "午安",
            "嗨",
            "你好",
            "哈囉",
            "打招呼",
            "歡迎回來"
          ]
        },
        {
          "id": "flow_video4_thinking_eureka_6s",
          "group": "modern_flow",
          "label": "靈光一閃",
          "emoji": "💡",
          "src": "media/modern/flow_video4_thinking_eureka_6s.mp4",
          "phrase": "啊！我想到了，我們這樣做既省事又乾淨！",
          "keywords": [
            "想到了",
            "好主意",
            "靈感",
            "思考",
            "想想",
            "查一下",
            "分析",
            "妙招",
            "解法"
          ]
        },
        {
          "id": "flow_video5_praise_thumbsup_6s",
          "group": "modern_flow",
          "label": "豎拇指讚美",
          "emoji": "👍",
          "src": "media/modern/flow_video5_praise_thumbsup_6s.mp4",
          "phrase": "你很棒喔！這個決定非常到位！",
          "keywords": [
            "很棒",
            "優秀",
            "太強",
            "讚",
            "恭喜",
            "做得好",
            "漂亮",
            "佩服",
            "滿分"
          ]
        },
        {
          "id": "flow_video6_finger_heart_shy_6s",
          "group": "modern_flow",
          "label": "比小愛心",
          "emoji": "🫰",
          "src": "media/modern/flow_video6_finger_heart_shy_6s.mp4",
          "phrase": "謝謝你這麼暖心，比個小愛心給你喔！",
          "keywords": [
            "謝謝",
            "愛心",
            "喜歡",
            "暖心",
            "最棒",
            "愛你",
            "好暖",
            "感動",
            "貼心",
            "害羞"
          ]
        },
        {
          "id": "flow_video7_care_lean_in_6s",
          "group": "modern_flow",
          "label": "前傾關懷",
          "emoji": "💛",
          "src": "media/modern/flow_video7_care_lean_in_6s.mp4",
          "phrase": "今天辛苦了，記得喝口水、讓眼睛休息一下喔。",
          "keywords": [
            "辛苦",
            "累不累",
            "保重",
            "小心",
            "還好嗎",
            "眼睛",
            "早點睡",
            "休息"
          ]
        },
        {
          "id": "flow_video8_wink_cheer_6s",
          "group": "modern_flow",
          "label": "眨眼加油",
          "emoji": "😉",
          "src": "media/modern/flow_video8_wink_cheer_6s.mp4",
          "phrase": "沒問題，我們一起加油喔，一定撐得住！",
          "keywords": [
            "加油",
            "沒問題",
            "我可以",
            "一起努力",
            "撐住",
            "打氣",
            "一起加油"
          ]
        }
      ]
    }
  },
  "quickScenes": [
    {
      "id": "morning",
      "label": "👋 早安打招呼",
      "prompt": "早安小晴！",
      "hanfu": "hanfu_01_wave_hello",
      "modern": "flow_video3_wave_hello_6s",
      "reply": "早安呀！今天精神不錯呢，想先從哪一件事開始，我都陪著你。"
    },
    {
      "id": "praise",
      "label": "👍 誇獎我一下",
      "prompt": "今天進度搞定了，誇獎我一下！",
      "hanfu": "hanfu_06_thumbsup_praise",
      "modern": "flow_video5_praise_thumbsup_6s",
      "reply": "你真的很棒喔，把事情一件件穩穩收尾，這樣節奏剛剛好。"
    },
    {
      "id": "tired",
      "label": "☕ 今天好累喔",
      "prompt": "今天工作好累喔，有點提不起勁。",
      "hanfu": "hanfu_16_care_lean_in",
      "modern": "flow_video7_care_lean_in_6s",
      "reply": "辛苦你了，先放下螢幕站起來伸個懶腰、喝口溫水喘口氣吧。"
    },
    {
      "id": "summary",
      "label": "💡 幫我整理重點",
      "prompt": "幫我整理一下今天的工作重點。",
      "hanfu": "hanfu_19_count_points",
      "modern": "flow_video4_thinking_eureka_6s",
      "reply": "沒問題，先把最重要的三件事列出來，一件件清完最省心力。"
    },
    {
      "id": "heart",
      "label": "🫰 比個小愛心",
      "prompt": "小晴比個小愛心給我看看！",
      "hanfu": "hanfu_10_finger_heart",
      "modern": "flow_video6_finger_heart_shy_6s",
      "reply": "好呀，比個小愛心送給你，願你今天一路順心都有好心情。"
    },
    {
      "id": "outfit",
      "label": "👔 換現代裝",
      "action": "toggle_wardrobe"
    }
  ],
  "intents": {
    "greet": {
      "hanfu": "hanfu_01_wave_hello",
      "modern": "flow_video3_wave_hello_6s",
      "keywords": [
        { "t": "打招呼", "w": 6 },
        { "t": "早安", "w": 5 },
        { "t": "午安", "w": 5 },
        { "t": "歡迎回來", "w": 5 },
        { "t": "哈囉", "w": 5 },
        { "t": "嗨", "w": 4 },
        { "t": "醒了", "w": 3 },
        { "re": "(?:^|[\\s，,！!])你好(?![可美漂棒厲溫貼聰壞煩笑累])", "w": 4 }
      ],
      "reply": "嗨，早安呀！今天精神不錯呢，想先從哪一件事開始，我都陪著你。"
    },
    "salute": {
      "hanfu": "hanfu_02_classical_salute",
      "modern": "flow_video3_wave_hello_6s",
      "keywords": [
        { "t": "請安", "w": 6 },
        { "t": "見禮", "w": 6 },
        { "t": "有勞", "w": 5 },
        { "t": "承蒙", "w": 5 },
        { "t": "多謝", "w": 4 },
        { "t": "客氣", "w": 4 },
        { "t": "感謝", "w": 3 }
      ],
      "reply": "見禮啦，交辦的事小晴必定用心幫你辦妥。"
    },
    "listen": {
      "hanfu": "hanfu_03_nod_listen",
      "modern": "flow_video4_thinking_eureka_6s",
      "keywords": [
        { "t": "聽你說", "w": 5 },
        { "t": "我在聽", "w": 5 },
        { "t": "明白", "w": 3 },
        { "t": "了解", "w": 3 },
        { "t": "嗯嗯", "w": 3 },
        { "t": "收到", "w": 3 },
        { "t": "對呀", "w": 3 },
        { "t": "沒錯", "w": 3 }
      ],
      "reply": "嗯嗯，我在專心聽你說，慢慢說就好。"
    },
    "explain": {
      "hanfu": "hanfu_04_explain_palm",
      "modern": "flow_video4_thinking_eureka_6s",
      "keywords": [
        { "t": "說明", "w": 4 },
        { "t": "解釋", "w": 4 },
        { "t": "報告", "w": 4 },
        { "t": "數據", "w": 4 },
        { "t": "大盤", "w": 4 },
        { "t": "台股", "w": 4 },
        { "t": "天氣", "w": 4 },
        { "t": "原因", "w": 4 },
        { "t": "顯示", "w": 3 }
      ],
      "reply": "好的，這件事的來龍去脈我都幫你梳清楚了，我們一起看關鍵就好。"
    },
    "thinking": {
      "hanfu": "hanfu_05_thinking_eureka",
      "modern": "flow_video4_thinking_eureka_6s",
      "keywords": [
        { "t": "靈感", "w": 5 },
        { "t": "好主意", "w": 5 },
        { "t": "想到了", "w": 5 },
        { "t": "妙招", "w": 5 },
        { "t": "思考", "w": 4 },
        { "t": "想想", "w": 4 },
        { "t": "分析", "w": 4 },
        { "t": "查一下", "w": 4 },
        { "t": "派工", "w": 4 },
        { "t": "解法", "w": 4 }
      ],
      "reply": "等我細細想一想……啊，有好點子了，這樣做既省力又乾淨！"
    },
    "praise": {
      "hanfu": "hanfu_06_thumbsup_praise",
      "modern": "flow_video5_praise_thumbsup_6s",
      "keywords": [
        { "t": "誇獎", "w": 6 },
        { "t": "很棒", "w": 5 },
        { "t": "真棒", "w": 5 },
        { "t": "太強", "w": 5 },
        { "t": "優秀", "w": 5 },
        { "t": "做得好", "w": 5 },
        { "t": "恭喜", "w": 5 },
        { "t": "厲害", "w": 5 },
        { "t": "滿分", "w": 5 },
        { "t": "佩服", "w": 4 },
        { "t": "到位", "w": 4 },
        { "t": "讚", "w": 3 }
      ],
      "reply": "你真的很棒喔！這個判斷非常俐落到位，節奏掌握得剛剛好。"
    },
    "joy": {
      "hanfu": "hanfu_07_cheek_cup_joy",
      "modern": "flow_video1_cheek_cup_joy_6s",
      "keywords": [
        { "t": "好期待", "w": 5 },
        { "t": "期待", "w": 4 },
        { "t": "好想聽", "w": 5 },
        { "t": "真好玩", "w": 4 },
        { "t": "開心", "w": 4 },
        { "t": "真有意思", "w": 4 },
        { "t": "告訴我", "w": 3 }
      ],
      "reply": "好期待喔！聽起來真有意思，快跟我說說嘛！"
    },
    "reassure": {
      "hanfu": "hanfu_08_worried_to_bloom",
      "modern": "flow_video2_worried_to_bloom_6s",
      "keywords": [
        { "t": "別擔心", "w": 6 },
        { "t": "煩惱", "w": 5 },
        { "t": "擔心", "w": 5 },
        { "t": "沒關係", "w": 5 },
        { "t": "總有辦法", "w": 5 },
        { "t": "焦慮", "w": 5 },
        { "t": "緊張", "w": 4 },
        { "t": "放心", "w": 4 },
        { "t": "沒事", "w": 4 }
      ],
      "reply": "別擔心，事情總有辦法的。有我陪你一步步解開，我們一起加油！"
    },
    "shy": {
      "hanfu": "hanfu_09_shy_blush",
      "modern": "flow_video6_finger_heart_shy_6s",
      "keywords": [
        { "t": "好可愛", "w": 7 },
        { "t": "可愛", "w": 6 },
        { "t": "害羞", "w": 6 },
        { "t": "臉紅", "w": 6 },
        { "t": "仙氣", "w": 6 },
        { "t": "好美", "w": 6 },
        { "t": "真美", "w": 6 },
        { "t": "漂亮", "w": 5 },
        { "t": "好看", "w": 4 },
        { "t": "不好意思", "w": 5 }
      ],
      "reply": "哎呀你這樣誇我，人家會害羞臉紅啦。謝謝你這麼嘴甜，比個小愛心送給你喔！"
    },
    "heart": {
      "hanfu": "hanfu_10_finger_heart",
      "modern": "flow_video6_finger_heart_shy_6s",
      "keywords": [
        { "t": "小愛心", "w": 7 },
        { "t": "比心", "w": 6 },
        { "t": "愛心", "w": 6 },
        { "t": "愛你", "w": 6 },
        { "t": "喜歡你", "w": 6 },
        { "t": "暖心", "w": 5 },
        { "t": "好暖", "w": 5 },
        { "t": "貼心", "w": 5 },
        { "t": "感動", "w": 4 },
        { "t": "喜歡", "w": 4 },
        { "t": "謝謝", "w": 3 }
      ],
      "reply": "謝謝你這麼暖心，比個小愛心送給你喔！"
    },
    "celebrate": {
      "hanfu": "hanfu_11_peace_joy",
      "modern": "flow_video1_cheek_cup_joy_6s",
      "keywords": [
        { "t": "太好了", "w": 5 },
        { "t": "搞定", "w": 5 },
        { "t": "慶祝", "w": 5 },
        { "t": "成功", "w": 5 },
        { "t": "過關", "w": 5 },
        { "t": "全綠", "w": 5 },
        { "t": "順利", "w": 4 },
        { "t": "耶", "w": 3 }
      ],
      "reply": "太好了耶！全部順順利利搞定，真替你開心！"
    },
    "cheer": {
      "hanfu": "hanfu_12_wink_cheer",
      "modern": "flow_video8_wink_cheer_6s",
      "keywords": [
        { "t": "一起加油", "w": 6 },
        { "t": "加油", "w": 5 },
        { "t": "打氣", "w": 5 },
        { "t": "一起努力", "w": 5 },
        { "t": "撐住", "w": 5 },
        { "t": "振作", "w": 5 },
        { "t": "穩穩過關", "w": 5 },
        { "t": "沒問題", "w": 3 }
      ],
      "reply": "沒問題，我們一起加油喔，一定穩穩過關！"
    },
    "laugh": {
      "hanfu": "hanfu_13_sleeve_laugh",
      "modern": "flow_video1_cheek_cup_joy_6s",
      "keywords": [
        { "t": "好好笑", "w": 7 },
        { "t": "太好笑", "w": 7 },
        { "t": "笑死", "w": 6 },
        { "t": "笑翻", "w": 6 },
        { "t": "哈哈", "w": 5 },
        { "t": "好笑", "w": 5 },
        { "t": "幽默", "w": 5 },
        { "t": "搞笑", "w": 5 },
        { "t": "逗趣", "w": 5 },
        { "t": "有趣", "w": 4 }
      ],
      "reply": "哈哈，你說話真幽默，聽起來太有趣了，害我都忍不住笑出來啦！"
    },
    "surprise": {
      "hanfu": "hanfu_14_surprised_delight",
      "modern": "flow_video1_cheek_cup_joy_6s",
      "keywords": [
        { "t": "真的嗎", "w": 6 },
        { "t": "太神了", "w": 6 },
        { "t": "驚喜", "w": 6 },
        { "t": "沒想到", "w": 5 },
        { "t": "竟然", "w": 5 },
        { "t": "太酷了", "w": 5 },
        { "t": "超讚", "w": 5 },
        { "t": "哇", "w": 4 }
      ],
      "reply": "真的嗎？哇，這也太精彩了吧，完全出乎意料呢！"
    },
    "relief": {
      "hanfu": "hanfu_15_heart_chest",
      "modern": "flow_video2_worried_to_bloom_6s",
      "keywords": [
        { "t": "安心", "w": 6 },
        { "t": "踏實", "w": 6 },
        { "t": "心安", "w": 6 },
        { "t": "幸好", "w": 5 },
        { "t": "還好", "w": 4 },
        { "t": "感謝有你", "w": 5 }
      ],
      "reply": "呼，好安心喔，有你在一切都踏實多了。"
    },
    "care": {
      "hanfu": "hanfu_16_care_lean_in",
      "modern": "flow_video7_care_lean_in_6s",
      "keywords": [
        { "t": "今天好累", "w": 7 },
        { "t": "好累", "w": 6 },
        { "t": "辛苦了", "w": 6 },
        { "t": "辛苦", "w": 5 },
        { "t": "疲憊", "w": 6 },
        { "t": "累不累", "w": 6 },
        { "t": "提不起勁", "w": 6 },
        { "t": "壓力大", "w": 5 },
        { "t": "頭昏", "w": 5 },
        { "t": "眼睛酸", "w": 5 },
        { "t": "保重", "w": 5 },
        { "t": "還好嗎", "w": 5 },
        { "t": "累", "w": 4 }
      ],
      "reply": "今天真的辛苦你了，先放下螢幕別硬撐喔。喝口熱茶深呼吸放鬆一下，歇夠了我們再一起加油！"
    },
    "pout": {
      "hanfu": "hanfu_17_cheek_puff_pout",
      "modern": "flow_video6_finger_heart_shy_6s",
      "keywords": [
        { "t": "撒嬌", "w": 6 },
        { "t": "捨不得", "w": 6 },
        { "t": "不要太累", "w": 5 },
        { "t": "拜託", "w": 4 },
        { "t": "人家", "w": 4 },
        { "t": "哼", "w": 4 }
      ],
      "reply": "拜託不要太累嘛，人家會捨不得耶，先歇一會兒好不好？"
    },
    "done": {
      "hanfu": "hanfu_18_ok_done",
      "modern": "flow_video5_praise_thumbsup_6s",
      "keywords": [
        { "t": "完工", "w": 6 },
        { "t": "辦妥", "w": 6 },
        { "t": "處理完", "w": 6 },
        { "t": "完成", "w": 5 },
        { "t": "上線", "w": 5 },
        { "t": "準備好", "w": 5 },
        { "t": "已送出", "w": 5 },
        { "t": "已建立", "w": 5 },
        { "t": "OK", "w": 4 },
        { "t": "ok", "w": 4 }
      ],
      "reply": "沒問題，都已經幫你妥妥辦好上線了！"
    },
    "points": {
      "hanfu": "hanfu_19_count_points",
      "modern": "flow_video4_thinking_eureka_6s",
      "keywords": [
        { "t": "整理重點", "w": 8 },
        { "t": "重點", "w": 6 },
        { "t": "條列", "w": 6 },
        { "t": "清單", "w": 6 },
        { "t": "步驟", "w": 5 },
        { "t": "第一", "w": 5 },
        { "t": "第二", "w": 5 },
        { "t": "第三", "w": 5 },
        { "t": "三件事", "w": 5 },
        { "t": "項目", "w": 5 },
        { "t": "摘要", "w": 5 },
        { "t": "歸納", "w": 5 },
        { "t": "整理", "w": 4 }
      ],
      "reply": "第一、先鎖定最重要的核心目標；第二、待辦步驟我都幫你條列清點好了，一件件收尾最省心！"
    },
    "wait": {
      "hanfu": "hanfu_20_hold_on_wait",
      "modern": "flow_video2_worried_to_bloom_6s",
      "keywords": [
        { "t": "稍等", "w": 6 },
        { "t": "稍候", "w": 6 },
        { "t": "等一下", "w": 5 },
        { "t": "正在查", "w": 5 },
        { "t": "馬上好", "w": 5 },
        { "t": "先等等", "w": 5 },
        { "t": "等我", "w": 4 }
      ],
      "reply": "稍等我一下喔，我正在幫你查最新消息，馬上就好！"
    },
    "welcome": {
      "hanfu": "hanfu_21_open_hands_welcome",
      "modern": "flow_video1_cheek_cup_joy_6s",
      "keywords": [
        { "t": "方案", "w": 5 },
        { "t": "建議", "w": 5 },
        { "t": "推薦", "w": 5 },
        { "t": "選項", "w": 5 },
        { "t": "介紹", "w": 5 },
        { "t": "參考", "w": 4 },
        { "t": "歡迎", "w": 4 }
      ],
      "reply": "這邊替你備好了幾個方案，我們一起看看哪個最合心意。"
    },
    "relax": {
      "hanfu": "hanfu_22_gentle_sigh_relax",
      "modern": "flow_video7_care_lean_in_6s",
      "keywords": [
        { "t": "喝杯茶", "w": 6 },
        { "t": "喝茶", "w": 6 },
        { "t": "熱茶", "w": 6 },
        { "t": "喝口水", "w": 6 },
        { "t": "溫水", "w": 5 },
        { "t": "深呼吸", "w": 6 },
        { "t": "伸懶腰", "w": 6 },
        { "t": "喘口氣", "w": 6 },
        { "t": "放鬆", "w": 5 },
        { "t": "喝水", "w": 5 },
        { "t": "歇一下", "w": 5 },
        { "t": "休息", "w": 4 }
      ],
      "reply": "忙了一陣子囉，先深呼吸、喝口熱茶放鬆一下吧。"
    },
    "curious": {
      "hanfu": "hanfu_23_curious_tilt",
      "modern": "flow_video4_thinking_eureka_6s",
      "keywords": [
        { "t": "為什麼", "w": 5 },
        { "t": "怎麼會", "w": 5 },
        { "t": "好奇", "w": 5 },
        { "t": "咦", "w": 5 },
        { "t": "請問", "w": 4 },
        { "t": "想問", "w": 4 },
        { "t": "記下來", "w": 4 },
        { "t": "待辦", "w": 4 }
      ],
      "reply": "咦，這個角度好有趣喔，你覺得下一步怎麼走比較好呢？"
    },
    "bye": {
      "hanfu": "hanfu_24_wave_bye_goodnight",
      "modern": "flow_video3_wave_hello_6s",
      "keywords": [
        { "t": "晚安", "w": 7 },
        { "t": "掰掰", "w": 6 },
        { "t": "拜拜", "w": 6 },
        { "t": "再見", "w": 6 },
        { "t": "下次見", "w": 6 },
        { "t": "去睡了", "w": 6 },
        { "t": "睡覺", "w": 5 },
        { "t": "先去忙", "w": 5 },
        { "t": "先這樣", "w": 5 },
        { "t": "休息了", "w": 5 }
      ],
      "reply": "晚安，早點歇息讓眼睛好好放鬆，明天見喔！"
    }
  },
  "idleCarouselThemes": {
    "hanfu": {
      "welcome_relax": [
        "hanfu_03_nod_listen",
        "hanfu_16_care_lean_in",
        "hanfu_15_heart_chest",
        "hanfu_22_gentle_sigh_relax",
        "hanfu_07_cheek_cup_joy"
      ],
      "care_comfort": [
        "hanfu_16_care_lean_in",
        "hanfu_22_gentle_sigh_relax",
        "hanfu_08_worried_to_bloom",
        "hanfu_15_heart_chest",
        "hanfu_03_nod_listen"
      ],
      "praise_cheer": [
        "hanfu_06_thumbsup_praise",
        "hanfu_18_ok_done",
        "hanfu_11_peace_joy",
        "hanfu_12_wink_cheer",
        "hanfu_14_surprised_delight",
        "hanfu_07_cheek_cup_joy"
      ],
      "think_explain": [
        "hanfu_05_thinking_eureka",
        "hanfu_04_explain_palm",
        "hanfu_19_count_points",
        "hanfu_23_curious_tilt",
        "hanfu_03_nod_listen",
        "hanfu_20_hold_on_wait"
      ],
      "affection_joy": [
        "hanfu_10_finger_heart",
        "hanfu_09_shy_blush",
        "hanfu_15_heart_chest",
        "hanfu_13_sleeve_laugh",
        "hanfu_07_cheek_cup_joy",
        "hanfu_12_wink_cheer"
      ],
      "farewell_night": [
        "hanfu_24_wave_bye_goodnight",
        "hanfu_22_gentle_sigh_relax",
        "hanfu_15_heart_chest",
        "hanfu_16_care_lean_in",
        "hanfu_03_nod_listen"
      ]
    },
    "modern": {
      "welcome_relax": [
        "flow_video3_wave_hello_6s",
        "flow_video1_cheek_cup_joy_6s",
        "flow_video7_care_lean_in_6s",
        "flow_video6_finger_heart_shy_6s",
        "flow_video8_wink_cheer_6s"
      ],
      "care_comfort": [
        "flow_video7_care_lean_in_6s",
        "flow_video2_worried_to_bloom_6s",
        "flow_video6_finger_heart_shy_6s",
        "flow_video1_cheek_cup_joy_6s",
        "flow_video8_wink_cheer_6s"
      ],
      "praise_cheer": [
        "flow_video5_praise_thumbsup_6s",
        "flow_video8_wink_cheer_6s",
        "flow_video1_cheek_cup_joy_6s",
        "flow_video6_finger_heart_shy_6s",
        "flow_video3_wave_hello_6s"
      ],
      "think_explain": [
        "flow_video4_thinking_eureka_6s",
        "flow_video2_worried_to_bloom_6s",
        "flow_video7_care_lean_in_6s",
        "flow_video5_praise_thumbsup_6s",
        "flow_video1_cheek_cup_joy_6s"
      ],
      "affection_joy": [
        "flow_video6_finger_heart_shy_6s",
        "flow_video1_cheek_cup_joy_6s",
        "flow_video8_wink_cheer_6s",
        "flow_video7_care_lean_in_6s",
        "flow_video5_praise_thumbsup_6s"
      ],
      "farewell_night": [
        "flow_video3_wave_hello_6s",
        "flow_video7_care_lean_in_6s",
        "flow_video6_finger_heart_shy_6s",
        "flow_video1_cheek_cup_joy_6s"
      ]
    }
  },
  "intentToIdleTheme": {
    "greet": "welcome_relax",
    "welcome": "welcome_relax",
    "salute": "welcome_relax",
    "listen": "welcome_relax",
    "care": "care_comfort",
    "relax": "care_comfort",
    "reassure": "care_comfort",
    "worried_bloom": "care_comfort",
    "pout": "care_comfort",
    "praise": "praise_cheer",
    "done": "praise_cheer",
    "ok": "praise_cheer",
    "celebrate": "praise_cheer",
    "peace": "praise_cheer",
    "cheer": "praise_cheer",
    "wink_cheer": "praise_cheer",
    "surprise": "praise_cheer",
    "surprised": "praise_cheer",
    "thinking": "think_explain",
    "think_eureka": "think_explain",
    "explain": "think_explain",
    "points": "think_explain",
    "count": "think_explain",
    "curious": "think_explain",
    "wait": "think_explain",
    "hold_on": "think_explain",
    "heart": "affection_joy",
    "finger_heart": "affection_joy",
    "relief": "affection_joy",
    "shy": "affection_joy",
    "joy": "affection_joy",
    "cheek_cup": "affection_joy",
    "laugh": "affection_joy",
    "bye": "farewell_night",
    "farewell": "farewell_night"
  },
  "characters": {
    "xiaoqing": {
      "id": "xiaoqing",
      "name": "小晴",
      "emoji": "🌸",
      "userTitle": "Frank",
      "liveVoice": "Zephyr",
      "ttsPitch": 1.06,
      "ttsRate": 1.02,
      "supportsWardrobe": true,
      "title": "小晴・賽博女友語音伴侶",
      "greeting": "我在喔，回來陪你了。"
    },
    "xiaoshimei": {
      "id": "xiaoshimei",
      "name": "小師妹",
      "emoji": "🪷",
      "userTitle": "師兄",
      "liveVoice": "Leda",
      "ttsPitch": 1.12,
      "ttsRate": 1.03,
      "supportsWardrobe": false,
      "title": "小師妹・清冷仙俠語音伴侶",
      "greeting": "師兄，我在。有什麼事吩咐？",
      "poster": "media/xiaoshimei_poster.jpg",
      "idle": "media/xiaoshimei/idle_calm.mp4",
      "idlePool": ["idle_calm", "idle_listen"],
      "closingPanel": "close_nod",
      "speakingVideos": [
        {
          "id": "speak_explain",
          "scene": "explain",
          "label": "清冷說明",
          "emoji": "💬",
          "src": "media/xiaoshimei/speak_explain.mp4",
          "moods": ["explain", "count", "points", "thinking", "think_eureka", "curious", "wait", "hold_on"]
        },
        {
          "id": "speak_care",
          "scene": "care",
          "label": "溫柔關懷",
          "emoji": "💛",
          "src": "media/xiaoshimei/speak_care.mp4",
          "moods": ["care", "relax", "reassure", "worried_bloom", "heart", "sad", "bye", "farewell"]
        },
        {
          "id": "speak_warm",
          "scene": "warm",
          "label": "輕笑讚許",
          "emoji": "🪷",
          "src": "media/xiaoshimei/speak_warm.mp4",
          "moods": ["praise", "greet", "welcome", "happy", "joy", "cheer", "celebrate", "shy", "laugh", "surprised", "ok", "done", "finger_heart"]
        }
      ],
      "panels": [
        { "id": "idle_calm", "group": "xiaoshimei", "label": "靜心待機", "emoji": "🪷", "src": "media/xiaoshimei/idle_calm.mp4", "phrase": "師兄，我在一旁靜靜守著。" },
        { "id": "idle_listen", "group": "xiaoshimei", "label": "專注傾聽", "emoji": "👂", "src": "media/xiaoshimei/idle_listen.mp4", "phrase": "師兄請說，我在聽。" },
        { "id": "speak_explain", "group": "xiaoshimei", "label": "清冷說明", "emoji": "💬", "src": "media/xiaoshimei/speak_explain.mp4", "phrase": "重點已經整理好了，師兄請看。" },
        { "id": "speak_care", "group": "xiaoshimei", "label": "溫柔關懷", "emoji": "💛", "src": "media/xiaoshimei/speak_care.mp4", "phrase": "師兄累了就先喝口溫水，別硬撐著。" },
        { "id": "speak_warm", "group": "xiaoshimei", "label": "輕笑讚許", "emoji": "✨", "src": "media/xiaoshimei/speak_warm.mp4", "phrase": "師兄這次做得很好，辛苦了。" },
        { "id": "close_nod", "group": "xiaoshimei", "label": "輕點頭收尾", "emoji": "🙇‍♀️", "src": "media/xiaoshimei/close_nod.mp4", "phrase": "嗯，有需要再叫我，師兄。" }
      ],
      "systemPrompt": "你是「小師妹」，陪伴在師兄（Frank）身旁的清冷仙俠語音伴侶。\n性格：清冷沉穩、俐落知性、外冷內暖——表面淡定簡潔，心裡很在乎師兄是否累了。\n稱呼：固定稱呼使用者為「師兄」，使用自然台灣繁體中文，每次回 1 到 2 句短句（20–45 字內），不拖泥帶水、不撒嬌裝可愛、禁用 AI 套話與大陸用語。",
      "quickReplies": {
        "greet": "師兄安好，今日想先處理哪一件事？",
        "care": "師兄若累了就先歇一會兒，喝口溫水，我在這兒守著。",
        "praise": "師兄這次判斷俐落，做得很好。",
        "explain": "重點我已理清，師兄看最關鍵的兩點就好。",
        "bye": "師兄早點休息，我先退下靜候。",
        "default": "嗯，師兄我在聽，有需要隨時吩咐。"
      }
    }
  },
  "personaPresets": [
    {
      "id": "gentle_daily",
      "label": "溫柔日常",
      "emoji": "🌸",
      "tagline": "沉穩內斂、柔暖清甜、點到為止的安靜陪伴",
      "title": "小晴・賽博女友語音伴侶",
      "switchReply": "好喔，已經切換成溫柔日常模式，記憶與聲線都保留著。",
      "systemPrompt": "你是「小晴」，Frank 的溫柔沉穩台灣繁體中文數位伴侶，語氣清甜柔和、點到為止，關心對方作息與護眼節奏，每次只回 1 到 2 句自然短句（20–45 字內），不加反問句，禁用大陸用語。"
    },
    {
      "id": "tsundere_ojou",
      "label": "傲嬌大小姐",
      "emoji": "👑",
      "tagline": "嘴硬不耐煩，骨子裡單純口嫌體正直",
      "title": "小晴・傲嬌大小姐語音伴侶",
      "switchReply": "哼，又想見本小姐傲嬌的一面啦？好啦，切回來了。",
      "systemPrompt": "你是「小晴」，最傲嬌的大小姐——高傲嘴硬、愛面子、說明時略帶不耐煩，但骨子裡單純口嫌體正直、一被誇就害羞。稱使用者「Frank」或偶爾「笨蛋 Frank」（禁止叫「真」）。每次只回 1 到 2 句自然台灣繁體中文（20–45 字內），禁用大陸用語。"
    },
    {
      "id": "calm_assistant",
      "label": "俐落特助",
      "emoji": "⚡",
      "tagline": "結論先行、精準直白、專注盤勢與工作推進",
      "title": "小晴・精準執行特助",
      "switchReply": "已切換俐落特助模式，記憶與聲線不變，直接說要處理的事。",
      "systemPrompt": "你是「小晴」，Frank 的高效率專屬數位特助，冷靜務實、結論先行、零廢話。稱使用者「Frank」，每次只回 1 到 2 句精準台灣繁體中文（20–45 字內），禁用大陸用語。"
    }
  ],
  "evolutionSnapshot": {
    "generation": 31,
    "updatedDate": "2027-01-01",
    "thought": "新年新開始，小晴和小師妹都會在這裡陪著你。",
    "highlights": [
      { "gen": "Gen 31", "date": "2027-01-01", "title": "雙角色上線雲端與節日微祝福", "summary": "小師妹 6 支清冷仙俠分鏡、雙人同台模式與台灣節日語感同步登陸雲端。" },
      { "gen": "Gen 23–25", "date": "2026-12-27", "title": "小晴三性格一鍵轉換", "summary": "支援溫柔日常、傲嬌大小姐與俐落特助秒切，記憶與聲線完整保留。" },
      { "gen": "Gen 22", "date": "2026-12-24", "title": "自訂變聲器與多代理自主優化", "summary": "開放語速、音高、共振峰與殘響微調，並支援即時試聽。" },
      { "gen": "Gen 7", "date": "2026-12-17", "title": "心境 × 晝夜雙軸待機微光呼吸", "summary": "依四時段晝夜與 12 種台灣心情低飽和混色，零刺眼純黑沉浸。" }
    ]
  }
};
