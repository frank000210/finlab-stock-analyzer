window.GSAT_PART2 = {
  history10y: [
    { year: '115 (2026)', essayType: '雙圖社會趨勢＋原因影響', essayTopic: '毛小孩與寵物角色轉變（寵物推車 vs 嬰兒車、少子化／寵物經濟）', transTopic: '高中英文老師增加課堂英語比例＆依能力分組進行聽說活動', hybridTopic: '村落地圖與店家特色（Wonder Village）：高密度資訊對應＋同義轉換＋字形變化（innovation / blended）' },
    { year: '114 (2025)', essayType: '雙圖對比＋立場經驗', essayTopic: '颱風假兩極情景（電影院人潮 vs 風雨外出）與個人看法經驗', transTopic: '人類想像創意驅動科技進步＆科幻電影神奇物件正逐一成真', hybridTopic: '論壇貼文（Forum posts）：比對不同網友立場態度＋取字並改詞性' },
    { year: '113 (2024)', essayType: '三圖擇一＋科技合作', essayTopic: '青少年生活困擾與機器人小幫手（擇一解決＋能力與分工）', transTopic: '選舉季節政治人物造訪著名廟宇＆展現對在地文化習俗的尊重', hybridTopic: '動物群居與集體智慧（寒鴉、烏龜蟻）：雙欄表格摘要填空＋字形變化' },
    { year: '112 (2023)', essayType: '圖示功能＋溝通誤會', essayTopic: '社群媒體表情符號（Emoji）功能、誤會經驗與化解方式', transTopic: '歷史證明戰爭造成可怕災難＆避免衝突、確保和平是人類目標', hybridTopic: '植物性肉品（Plant-based meat）聊天室留言：歸納面向＋字形變化（healthy→health）＋片語替換' },
    { year: '111 (2022)', essayType: '雙圖比較＋理想規劃', essayTopic: '公園 A / B 特色比較與心目中理想公園的樣貌及理由', transTopic: '飼養寵物是對動物的終生承諾＆不該忽略善盡照顧的責任', hybridTopic: '動物收容所（Animal Shelters）跨文本比較＋字形變化（新型學測混合題元年）' },
    { year: '110 (2021)', essayType: '新聞照描述＋立場評論', essayTopic: '遊客到訪花海／景點新聞畫面描述＋以遊客或主人立場表達看法', transTopic: '全球每年逾百萬人死於道路事故＆交通法規必須嚴格執行', hybridTopic: '（110 年前為舊制，尚未設混合題；閱讀以 4 篇單選為主）' },
    { year: '109 (2020)', essayType: '雙圖新聞照說故事', essayTopic: '大賣場週年慶搶購人潮（兩張新聞照場景＋想像後續發展結果）', transTopic: '違背意願取悅朋友＆面對同儕壓力應學習堅持自己的原則', hybridTopic: '（舊制無混合題；閱讀涵蓋科普、文化與生活素養）' },
    { year: '108 (2019)', essayType: '引導式論說文', essayTopic: '臺灣最讓你感到驕傲的二個面向或事物（人、事、物、文化、制度）', transTopic: '高鐵自 2007 營運以來成最便利交通工具＆商務旅行首選', hybridTopic: '（舊制無混合題）' },
    { year: '107 (2018)', essayType: '引導式社會現象申論', essayTopic: '一窩蜂「排隊現象」（個人／親友／報導經驗＋心得感想）', transTopic: '近年超級颱風增多造成嚴重災害＆防災準備與迅速移往安全處', hybridTopic: '（舊制無混合題）' },
    { year: '106 (2017)', essayType: '四格漫畫看圖寫作', essayTopic: '一家開車出遊→塞車→景點人山人海→第四格空白想像完整結局', transTopic: '玉山冬季覆蓋厚雪閃耀如玉＆征服玉山是國內外登山者挑戰', hybridTopic: '（舊制無混合題）' }
  ],
  patterns: [
    { title: '規律 1｜作文全面轉向「圖文情境＋台灣生活思辨」', text: '111–115 連續五年都給圖片或圖示，第一段考「精準觀察與對比」，第二段考「原因、影響、個人經驗或解方」，單純四格漫畫敘事已退居配角。' },
    { title: '規律 2｜中譯英必綁「台灣日常＋時代關鍵字」', text: '從高鐵、選舉廟宇、寵物承諾、科幻成真到雙語分組課堂，句型幾乎鎖定現在完成式、被動語態、分詞後置與動名詞主詞。' },
    { title: '規律 3｜混合題 100% 必考「取字＋字形變化」', text: '111–115 年年考從原文找核心字並改詞性／單複數／分詞，並搭配論壇、地圖、聊天室或雙欄表格等真實非連續文本。' },
    { title: '規律 4｜素養題材高度聚焦「AI、永續、高齡少子、心智韌性」', text: '閱讀測驗與克漏字越來越常結合跨領域科普與社會現象，熟練 V8–V10 主題詞群可直接省下 30% 閱讀耗時。' }
  ],
  essayGuesses: [
    {
      rank: '高機率 #1', title: '生成式 AI 與學習／作業的界線（輔助 vs 依賴）', badge: 'hot',
      prompt: '雙圖情境：圖 A 學生用 AI 整理筆記、練口說；圖 B 學生直接複製 AI 答案交作業。P1 描述兩種使用方式；P2 分享個人使用經驗與如何善用 AI 而不失去思考力。',
      blueprint: 'P1（Topic→Support→Example→Wrap-up）：開頭點出 AI 普及 → 對比兩圖（While Picture A depicts..., Picture B shows...）→ 小結工具本身中立，取決於使用心態。P2：自述曾用 AI 查英文作文錯誤的實例 → 提出「先獨立思考、再請 AI 檢核」的界線。',
      chips: ['W3', 'W4', 'W5', 'V8', 'G13']
    },
    {
      rank: '高機率 #2', title: '短影音／手機成癮與「數位排毒（Digital Detox）」', badge: 'hot',
      prompt: '雙圖情境：圖 A 聚餐時每人低頭滑手機；圖 B 親友放下手機聊天／戶外活動。P1 描寫現代人手機依賴現象；P2 談原因、對專注力或人際的影響與改善做法。',
      blueprint: 'P1：點出低頭族已成日常（an increasingly common sight）→ 運用 with + O + V-ing 描寫兩圖反差。P2：剖析演算法推播與怕錯過（FOMO）心理 → 分享「睡前一小時開飛航／設螢幕時間」的具體改變。',
      chips: ['W3', 'W4', 'G8', 'G10', 'V10']
    },
    {
      rank: '高機率 #3', title: '超高齡社會與跨世代共融（銀髮科技／青銀共居）', badge: 'green',
      prompt: '情境圖：長輩獨自面對數位點餐／線上掛號的困擾，或年輕人教長輩使用手機。P1 描述圖片現象；P2 說明台灣高齡化背景下的挑戰與年輕世代能扮演的角色。',
      blueprint: 'P1：描寫數位落差（digital divide）下的長輩困境或青銀互動溫度。P2：扣合 aging population 趨勢 → 舉自己教阿公／阿嬤防詐騙或用 LINE 的真實故事 → 呼籲科技應兼具溫度與無障礙設計。',
      chips: ['W3', 'W5', 'V10', 'G7', 'G11']
    },
    {
      rank: '高機率 #4', title: '減塑外送／綠色消費的便利與環保兩難', badge: 'green',
      prompt: '雙圖對比：圖 A 滿桌外送一次性餐盒；圖 B 自備環保杯與循環容器。P1 描述兩張圖呈現的消費習慣差異；P2 討論造成便利優先的原因，並提出可行的綠色日常行動。',
      blueprint: 'P1：對比外送便利與垃圾量激增。P2：不唱高調，務實寫出「自備環保杯享折價、減少不必要餐具」如何兼顧便利與永續（mitigate plastic waste）。',
      chips: ['W3', 'W4', 'V9', 'G6', 'G13']
    },
    {
      rank: '高機率 #5', title: '高中生多元學習／壓力調適（三選一解方題型）', badge: 'normal',
      prompt: '三圖擇一：課業焦慮、睡眠不足、人際／升學迷惘。P1 選一個自己最有感的困境並說明原因；P2 說明打算用什麼具體方法或校園資源來克服。',
      blueprint: 'P1：鎖定「睡眠不足或考前焦慮」，用具體生活細節（熬夜滑手機＋段考壓力）帶出共鳴。P2：提出 2 個具體行動（時間分段＋運動／找輔導老師或同學互助）與預期成長。',
      chips: ['W3', 'W5', 'V10', 'G9', 'G15']
    }
  ]
};

Object.assign(window.GSAT_PART2, {
  transGuesses: [
    { topic: '主題 1｜AI 與資訊查核', zh: '1. 生成式人工智慧不僅提升工作效率，也大幅改變了高中生的學習方式。', en: 'Generative artificial intelligence not only enhances work efficiency but also dramatically changes the way senior high school students learn.', tip: '考點：not only...but also 平行（G15）、the way + S + V。注意 efficiency 拼字。', chips: ['G15', 'V8', 'W2'] },
    { topic: '主題 1｜AI 與資訊查核', zh: '2. 然而，在使用這些數位工具時，我們必須具備查核資訊真偽的能力。', en: 'However, when using these digital tools, we must possess the ability to verify the authenticity of information.', tip: '考點：when + V-ing 省略（G15）、verify authenticity（V8）、information 不可數（V4）。', chips: ['G15', 'V4', 'V8'] },
    { topic: '主題 2｜氣候變遷與淨零減碳', zh: '3. 近年來，極端氣候事件頻繁發生，對全球農業造成嚴重的損害。', en: 'In recent years, extreme weather events have occurred frequently, causing severe damage to global agriculture.', tip: '考點：In recent years + 現在完成式（G3）、分詞構句表結果（G7）、damage 不可數（V4）。', chips: ['G3', 'G7', 'V9'] },
    { topic: '主題 2｜氣候變遷與淨零減碳', zh: '4. 為了減緩暖化，政府與民眾都應致力於減少日常的碳足跡。', en: 'To mitigate global warming, both the government and the public should be committed to reducing their daily carbon footprints.', tip: '考點：be committed to + V-ing（V2）、mitigate（V9）。', chips: ['V2', 'V9', 'W1'] },
    { topic: '主題 3｜高齡化與銀髮照護', zh: '5. 隨著台灣步入超高齡社會，長輩的居家安全與健康已成為迫切的議題。', en: 'As Taiwan enters a super-aged society, the home safety and health of senior citizens have become an urgent issue.', tip: '考點：主詞為 A and B 複數動詞 have become（G2）、urgent issue。', chips: ['G2', 'V10', 'W2'] },
    { topic: '主題 3｜高齡化與銀髮照護', zh: '6. 善用智慧科技協助長者處理日常需求，有助於減輕家庭照護者的負擔。', en: 'Making good use of smart technology to assist the elderly with daily needs helps lighten the burden on family caregivers.', tip: '考點：動名詞片語作主詞配單數動詞 helps（G2）、assist sb with sth（V1）。', chips: ['G2', 'V1', 'V10'] },
    { topic: '主題 4｜數位隱私與網路詐騙', zh: '7. 網路詐騙手法日益翻新，使越來越多人落入精心設計的陷阱。', en: 'Online scam tactics have become increasingly sophisticated, causing more and more people to fall into well-designed traps.', tip: '考點：分詞構句（G7）、cause sb to VR、well-designed 複合形容詞。', chips: ['G7', 'V8', 'W2'] },
    { topic: '主題 4｜數位隱私與網路詐騙', zh: '8. 除了保護個人隱私外，我們絕不該輕易點開來源不明的連結。', en: 'In addition to protecting personal privacy, we should never easily click on links from unknown sources.', tip: '考點：In addition to + V-ing（V2）、click on（V1）。', chips: ['V1', 'V2', 'W1'] },
    { topic: '主題 5｜青少年心理健康與睡眠', zh: '9. 熬夜滑手機不僅損害視力，還會導致隔天上課無法專心。', en: 'Staying up late scrolling on smartphones not only harms eyesight but also leads to an inability to concentrate in class the next day.', tip: '考點：動名詞作主詞單數動詞（G2）、lead to + N/V-ing（V2）。', chips: ['G2', 'V2', 'V10'] },
    { topic: '主題 5｜青少年心理健康與睡眠', zh: '10. 面對沉重的課業壓力時，適度運動被認為是抒壓最有效的方法之一。', en: 'When faced with heavy academic pressure, moderate exercise is considered one of the most effective ways to relieve stress.', tip: '考點：When faced with 省略（G7/G15）、one of the + 最高級 + 複數名詞。', chips: ['G7', 'G15', 'V10'] },
    { topic: '主題 6｜在地文化與永續觀光', zh: '11. 結合在地美食與歷史故事的深度旅遊，近年來深受國內外旅客喜愛。', en: 'In-depth travel combining local cuisine with historical stories has been deeply loved by domestic and international tourists in recent years.', tip: '考點：分詞後置修飾（G8）、現在完成被動 has been loved（G3）。', chips: ['G3', 'G8', 'V10'] },
    { topic: '主題 6｜在地文化與永續觀光', zh: '12. 唯有在觀光發展與環境保護之間取得平衡，這些美景才能永續保存。', en: 'Only when we strike a balance between tourism development and environmental protection can these scenic spots be preserved sustainably.', tip: '考點：Only + 子句置首，後方主句倒裝 can...be preserved（G10）。', chips: ['G10', 'V9', 'W2'] }
  ],
  readingThemes: [
    { name: 'AI 與學習倫理', desc: '生成式 AI 輔助教學、學術誠信、演算法偏見與人機協作分工。', chips: ['V8', 'P4', 'P6'] },
    { name: '氣候韌性與綠能', desc: '城市熱島降溫、再生能源儲電、循環包裝與極端氣候防災科技。', chips: ['V9', 'P4', 'P5'] },
    { name: '高齡科技與健康', desc: '銀髮輔具、睡眠科學、運動與大腦認知、預防醫學與照護機器人。', chips: ['V10', 'P4', 'P7'] },
    { name: '跨文化飲食與心理韌性', desc: '永續飲食（植物肉／在地食材）、社群焦慮、正念減壓與同理心教育。', chips: ['V10', 'P5', 'P6'] },
    { name: '數位隱私與假訊息', desc: '深偽影音（Deepfake）辨識、媒體識讀、論壇正反立場與個資保護。', chips: ['V8', 'P6', 'P7'] }
  ],
  hybridSop: [
    'Step 1｜先讀題目規格：圈出「限填一字」「可填片語」「須做字形變化」與「多選題幾項」。',
    'Step 2｜看空格前後詞性（S2）：先在空格旁寫上 n. / adj. / V-ing / p.p.，防止照抄原文原形。',
    'Step 3｜定位文本與同義轉換（P4）：用專有名詞或貼文人名回文抓句，注意題幹常做同義換字。',
    'Step 4｜多選／表格回文雙檢：核對「僅限 A」「僅限 B」「Both」「特定條件下才成立」等細節陷阱。'
  ],
  clozeHotspots: [
    { title: '1. 分詞主動 V-ing vs 被動 p.p.', desc: '句首分詞構句與名詞後置修飾，先抓「真正主詞」判斷主動或被動。', chips: ['G7', 'G8', 'P1'] },
    { title: '2. 介系詞 to + V-ing 固定組', desc: 'devote to / contribute to / be used to / when it comes to 必接 V-ing。', chips: ['V1', 'V2', 'P1'] },
    { title: '3. 連接詞 vs 介系詞辨析', desc: 'although vs despite、because vs due to、while vs during，看後方有無動詞。', chips: ['G6', 'P1'] },
    { title: '4. 關代 which/that 與關副 where/when', desc: '逗點後禁 that；後方缺主受詞用關代，完整才用關副。', chips: ['G5', 'G14', 'P1'] },
    { title: '5. 轉折副詞與邏輯承接', desc: 'however / nevertheless / otherwise / consequently，必讀前後完整兩句。', chips: ['S1', 'P1', 'P3'] },
    { title: '6. 文意選填「詞性分堆＋雙詞性警戒」', desc: '先標 10 選項詞性再配空格，遇到可當名詞也可當動詞的字要雙標。', chips: ['S2', 'P2'] },
    { title: '7. 篇章結構「this/these/such 代名詞鎖鏈」', desc: '選項開頭有指示代名詞，必緊接在出現該具體名詞的句子後面。', chips: ['S4', 'P3'] },
    { title: '8. 熟詞僻義與形似字干擾項', desc: 'address / observe / novel / adapt vs adopt，別被第一直覺中文騙走。', chips: ['V6', 'V7', 'P1', 'P2'] }
  ]
});
