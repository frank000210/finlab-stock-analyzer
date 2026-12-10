window.GSAT_PART1_G3 = [
  {
    id: 'G14', grade: 'g3', type: 'G', name: '多層複合長難句拆解', en: 'Multi-Layered Complex Sentences',
    pre: '一句同時混用「名詞子句＋關係子句＋分詞後置修飾」',
    conds: [
      { kw: 'if', text: '句中出現多個動詞，先依「連接詞數 = 動詞數 - 1」核對合法性' },
      { kw: '&', text: '用 S5 括號法由外而內剝洋蔥，先定主句，再解子句' }
    ],
    results: [
      { kw: 'then', text: '快速辨識出哪個動詞是真主句動詞，哪個是簡化分詞' },
      { kw: '&', text: '長難句克漏字與細節閱讀題不再被冗長修飾語誤導' }
    ],
    remark: '公式「限定動詞數 = 連接詞數 + 1」是檢查自己作文有沒有寫出重複動詞的終極試紙。',
    example: 'What surprised scientists studying deep-sea vents was that bacteria thrived without sunlight.',
    trap: '看到 studying 與 thrived 就漏掉真正主句動詞 was。',
    uses: ['G2', 'G4', 'G5', 'G7', 'G8', 'S3', 'S5'], usedBy: ['P4', 'P5', 'W4']
  },
  {
    id: 'G15', grade: 'g3', type: 'G', name: '平行對稱與進階省略結構', en: 'Parallelism & Ellipsis',
    pre: 'and / but / or / than / not only...but also 連接多個成分',
    conds: [
      { kw: 'if', text: '對等連接詞前後連接 2–3 個動作、名詞或子句' },
      { kw: 'or', text: 'when / while / if / though 後直接接 Adj / p.p. / V-ing（省略主詞+be）' }
    ],
    results: [
      { kw: 'then', text: '對等連接詞前後詞性與形態須完全一致（to A and (to) B / V-ing and V-ing）' },
      { kw: '&', text: 'When (it is) exposed to heat... 屬合法省略，不是缺動詞' }
    ],
    remark: '平行結構用在作文排比論點（如 lowers costs, saves time, and reduces errors）極具說服力。',
    example: 'If properly managed, AI tools can personalize learning and lighten teachers’ workloads.',
    trap: '寫出 I like reading, swimming, and to hike（應統一為 hiking）。',
    uses: ['S5'], usedBy: ['P4', 'W2', 'W4']
  },
  {
    id: 'V8', grade: 'g3', type: 'V', name: 'AI 與科技倫理核心詞群', en: 'AI & Tech Ethics Lexicon',
    pre: '2025–2027 學測閱讀、翻譯與作文第一熱門素養主題',
    conds: [
      { kw: 'if', text: '討論生成式 AI、演算法、假訊息、隱私與學習輔助' }
    ],
    results: [
      { kw: 'then', text: '必背核心詞：algorithm / generative / misinformation / authenticity / privacy' },
      { kw: '&', text: '必背動作搭配：verify sources / streamline workflows / raise ethical concerns' }
    ],
    remark: '寫 AI 題材作文別只會寫 convenient，改用 streamline tasks、enhance efficiency 立刻升級。',
    example: 'While generative AI streamlines research, users must verify the authenticity of its output.',
    trap: '把「假訊息」直譯成 fake news（偏口語），學術素養文多用 misinformation / disinformation。',
    uses: ['V5'], usedBy: ['P4', 'P7', 'W3', 'W5']
  },
  {
    id: 'V9', grade: 'g3', type: 'V', name: '環境永續與氣候韌性詞群', en: 'Sustainability & Climate Lexicon',
    pre: '學測歷年最穩定的科普與社會議題來源',
    conds: [
      { kw: 'if', text: '討論極端氣候、淨零減碳、再生能源、生物多樣性或減塑' }
    ],
    results: [
      { kw: 'then', text: '必背核心詞：sustainability / carbon footprint / renewable / biodiversity / resilience' },
      { kw: '&', text: '必背動作搭配：mitigate climate change / curb emissions / conserve resources' }
    ],
    remark: 'mitigate（減緩）與 curb（抑制）在閱讀測驗與中譯英出現頻率極高。',
    example: 'Cities are investing in green roofs to mitigate urban heat and boost climate resilience.',
    trap: '把「永續的」拼錯或誤用 continuous（正解 sustainable）。',
    uses: ['V5'], usedBy: ['P4', 'P7', 'W2', 'W5']
  },
  {
    id: 'V10', grade: 'g3', type: 'V', name: '高齡少子、心理韌性與跨文化詞群', en: 'Society, Mental Health & Culture Lexicon',
    pre: '115 學測毛小孩／少子化與近年青少年心理、飲食文化熱門領域',
    conds: [
      { kw: 'if', text: '討論高齡化、少子化、心理壓力、同理心、文化傳承或社群焦慮' }
    ],
    results: [
      { kw: 'then', text: '必背核心詞：aging population / declining birthrate / well-being / empathy / heritage' },
      { kw: '&', text: '必背動作搭配：alleviate stress / foster a sense of belonging / preserve traditions' }
    ],
    remark: '描述青少年心理壓力時，well-being（身心健康）與 mental resilience（心理韌性）萬用百搭。',
    example: 'Community spaces foster a sense of belonging and support seniors’ mental well-being.',
    trap: '把「少子化」硬翻成 few children（正解 declining birthrate / low fertility rate）。',
    uses: ['V5'], usedBy: ['P4', 'P6', 'W3', 'W5']
  },
  {
    id: 'P4', grade: 'g3', type: 'P', name: '閱讀測驗定位與同義換字定理', en: 'Reading Comprehension Paraphrase Theorem',
    pre: '學測閱讀 3 篇 12 題，答題關鍵永遠是「同義換字（Paraphrase）」',
    conds: [
      { kw: 'if', text: '先讀題幹抓專有名詞／年份／關鍵動作，回原文定位該段' },
      { kw: '&', text: '比對四選項與原文，篩掉「無中生有」「以偏概全」「偷換因果」' }
    ],
    results: [
      { kw: 'then', text: '正確選項 90% 用同義字改寫原文（例：one of a kind → uniqueness）' },
      { kw: '&', text: '原文原字照抄卻偷改限定詞（always / only / never）多半是陷阱' }
    ],
    remark: '題目順序幾乎與文章段落順序一致，邊讀題邊順著段落找最省時間。',
    example: '原文寫 "rarely fails to attract visitors" → 選項同義改寫為 "consistently draws crowds"。',
    trap: '憑自己的背景常識選答案，沒回到原文找白紙黑字證據。',
    uses: ['G14', 'G15', 'V5', 'V6', 'V8', 'V9', 'V10', 'S1', 'S3', 'S4', 'S5', 'P1', 'P3'],
    usedBy: ['P5', 'P6', 'P7']
  },
  {
    id: 'P5', grade: 'g3', type: 'P', name: '主旨題與合理推論題定理', en: 'Main Idea & Inference Theorem',
    pre: '遇到 What is the passage mainly about? 或 What can be inferred?',
    conds: [
      { kw: 'if', text: '主旨題：只看「第一段尾句＋各段首句＋末段結論」拼出全篇主軸' },
      { kw: 'or', text: '推論題：只跨出原文「一步邏輯」，絕不腦補超過兩步' }
    ],
    results: [
      { kw: 'then', text: '主旨選項不可太窄（只講某一段例子）也不可太寬（超出文章範圍）' },
      { kw: '&', text: '推論題必能指回原文某 1–2 句作為直接證據' }
    ],
    remark: '如果四個選項有兩個都很像，比對「哪個能涵蓋最後一段的轉折或結論」。',
    example: '前兩段講傳統做法、後兩段講新技術突破 → 主旨必含「演變／比較」而非單講舊法。',
    trap: '把文章裡最生動的單一舉例誤當成整篇文章主旨。',
    uses: ['G14', 'S5', 'P4'], usedBy: ['P6']
  },
  {
    id: 'P6', grade: 'g3', type: 'P', name: '作者態度與語氣判別定理', en: 'Tone & Attitude Theorem',
    pre: '考作者或論壇網友對某議題的立場（114 混合題與長篇閱讀高頻題）',
    conds: [
      { kw: 'if', text: '抓形容詞、副詞與轉折詞後的評價字眼（promising / flawed / skeptical / cautious）' }
    ],
    results: [
      { kw: 'then', text: '先分三大象限：正向（supportive/optimistic）、中立（objective）、負向（critical/skeptical）' },
      { kw: '&', text: '兩面並陳（優點 + but 隱憂）通常選 cautious / balanced / ambivalent' }
    ],
    remark: '必背 8 個態度形容詞：objective、skeptical、cautious、enthusiastic、indifferent、critical、ironic、sympathetic。',
    example: '文章先肯定 AI 效率，末段以 "Yet serious risks remain..." 作結 → 態度為 cautious。',
    trap: '只看開頭讚美就選 enthusiastic，忽略後半段的重大轉折。',
    uses: ['V10', 'P4', 'P5'], usedBy: ['P7']
  },
  {
    id: 'P7', grade: 'g3', type: 'P', name: '混合題滿分四步 SOP（字形變化＋跨文本）', en: 'Hybrid Section 4-Step SOP',
    pre: '111–115 學年度連續必考：論壇／地圖／表格／雙文對照＋填空字形變化',
    conds: [
      { kw: 'if', text: '先看題目字數與詞性限制（如「限填一字」「須依文法做字形變化」）' },
      { kw: '&', text: '鎖定對應段落或貼文作者，找出原文關鍵詞' }
    ],
    results: [
      { kw: 'then', text: '依空格前後文法做必要字形變化（S2：名詞/形容詞/V-ing/p.p./單複數）' },
      { kw: '&', text: '多選或表格配對逐項回文核對「限定條件」（如僅適用 A、或 Both）' }
    ],
    remark: '112–115 連續四年都考「從文中取字並改詞性」（如 healthy→health、blend→blended），照抄原字必扣分！',
    example: '115 混合題：原文為動詞 blend，空格在 be 動詞後表混合狀態 → 須改為 blended。',
    trap: '找到原文單字太開心直接照抄，沒檢查空格要求名詞、被動分詞或複數。',
    uses: ['S2', 'S4', 'V8', 'V9', 'P2', 'P4', 'P6'], usedBy: []
  },
  {
    id: 'W2', grade: 'g3', type: 'W', name: '中譯英零扣分轉換推論', en: 'Error-Free Translation Rules',
    pre: '兩題共 8 分，題材緊扣台灣時事、科技、教育與社會價值',
    conds: [
      { kw: 'if', text: '遇到無主詞中文句（如「越來越多…」「應該重視…」）或複雜修飾語' }
    ],
    results: [
      { kw: 'then', text: '無主詞改用 There is/are、虛主詞 It is... 或被動語態' },
      { kw: '&', text: '長修飾語往後放（關代／分詞片語／介系詞片語），避免頭重腳輕' }
    ],
    remark: '不會拼的高級字立刻換成「百分百確定拼對的同義字」，拼錯一個字就扣 0.5 分。',
    example: '115 真題：將學生依英語能力分組 → divide students into different groups based on their English proficiency.',
    trap: '直譯「越來越多老師增加百分比」漏用現在完成式（have increased）或複數動詞。',
    uses: ['G2', 'G3', 'G4', 'G7', 'G11', 'G12', 'G15', 'V1', 'V2', 'V4', 'V7', 'V9', 'W1'],
    usedBy: ['W3']
  },
  {
    id: 'W3', grade: 'g3', type: 'W', name: '兩段式作文審題與結構推論', en: 'Two-Paragraph Essay Blueprint',
    pre: '學測作文 20 分，100% 要求「文分兩段、至少 120 字」（高分安全區 180–220 字）',
    conds: [
      { kw: 'if', text: '動筆前花 3 分鐘圈出題目給的「每一個寫作要求」（缺一項內容分重扣）' },
      { kw: '&', text: '每段嚴守 4 層骨架：Topic（主題句）→ Support（2 個支撐）→ Example（具體細節）→ Wrap-up（小結）' }
    ],
    results: [
      { kw: 'then', text: '第一段緊扣圖片／現象描述（雙圖必兼顧兩張圖並點出對比）' },
      { kw: '&', text: '第二段回應原因／影響／經驗／解方，用具體個人故事取代空泛口號' }
    ],
    remark: '寫完至少留 3 分鐘專查「時態一致、單複數、冠詞與標點」，這 3 分鐘值 2–3 分。',
    example: '115 毛小孩題：P1 描寫公園寵物推車與抱寵現象 → P2 寫生活成本原因＋情感慰藉與責任感影響。',
    trap: '只顧著寫第一段超過 150 字，第二段草草寫 3 句收尾（頭重腳輕必掉分）。',
    uses: ['G5', 'G8', 'G13', 'V8', 'V10', 'W1', 'W2'], usedBy: ['W4', 'W5']
  },
  {
    id: 'W4', grade: 'g3', type: 'W', name: '作文句型升級推論（12→17 分關鍵）', en: 'Sentence Variety Upgrade',
    pre: '全篇都是 I think... / Many people... / It is... 最多拿 12–13 分',
    conds: [
      { kw: 'if', text: '每段至少刻意置入 2 種進階句型＋2 組升級轉折詞' }
    ],
    results: [
      { kw: 'then', text: '輪替使用：分詞構句（G7）、Not only 倒裝（G10）、分裂句（G11）、非限定 which（G5）' },
      { kw: '&', text: '用具體動詞取代萬用 be / have / make（如 spark concern / foster empathy）' }
    ],
    remark: '進階句型「夠準就好，不必每句都炫技」，兩段共塞 4–5 個穩健亮點句就足以衝 16–18 分。',
    example: 'Not only does this trend reshape family life, but it also fuels the booming pet economy.',
    trap: '為了炫技硬寫超長假設倒裝卻拼錯動詞三態，反而失分。',
    uses: ['G7', 'G9', 'G10', 'G11', 'G13', 'G14', 'G15', 'S1', 'W3'], usedBy: ['W5']
  },
  {
    id: 'W5', grade: 'g3', type: 'W', name: '四大主流題型萬用破題庫', en: '4 Essay Archetypes Playbook',
    pre: '近 10 年學測作文歸納為 4 種主流型態：雙圖對比、社會現象、三選一解方、經驗評論',
    conds: [
      { kw: 'if', text: '雙圖對比（111/114）→ 開頭用 By contrast / While Picture A shows..., Picture B depicts...' },
      { kw: 'or', text: '社會現象（112/115）→ 開頭用 In recent years, ... has become an increasingly common sight.' }
    ],
    results: [
      { kw: 'then', text: '三選一解方（113）→ 第一段定目標與理由，第二段寫具體功能與人機／人際分工' },
      { kw: '&', text: '經驗評論（107/110）→ 第二段採「個人具體事件 → 情緒轉折 → 反思建議」三拍' }
    ],
    remark: '考前針對這 4 種題型各練過 1 篇並訂正，上場看到任何新題目都能 2 分鐘套出骨架。',
    example: 'While the first image captures bustling crowds at a cinema, the second portrays workers braving fierce winds.',
    trap: '沒有把題目給的圖片細節寫出來，變成套模板的罐頭文章（離題重扣）。',
    uses: ['V8', 'V9', 'V10', 'W3', 'W4'], usedBy: []
  }
];
