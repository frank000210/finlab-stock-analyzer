window.GSAT_PART1_G1 = [
  {
    id: 'G1', grade: 'g1', type: 'G', name: '五大基本句型與補語判別', en: 'Five Basic Sentence Patterns',
    pre: '任何英文簡單句，核心必有 1 個主詞 S 與 1 個限定動詞 V',
    conds: [
      { kw: 'if', text: '動詞為連綴動詞（be / seem / become / look / remain）' },
      { kw: 'or', text: '動詞為授與（give / offer）或受詞補語動詞（make / keep / find）' }
    ],
    results: [
      { kw: 'then', text: '連綴動詞後接形容詞 SC（不可用副詞修飾）' },
      { kw: '&', text: '受詞補語看「O 與動作關係」：主動 V-ing/原形，被動 p.p.' }
    ],
    remark: '學測常考 find / keep / leave + O + Adj/p.p.，切忌受中文影響多塞 be 動詞。',
    example: 'Many students find the new curriculum challenging. （find + O + Adj）',
    trap: '誤寫成 remain calmly（正解 remain calm）或 make the problem solve（正解 solved）。',
    uses: [], usedBy: ['G4', 'G12', 'W1']
  },
  {
    id: 'G2', grade: 'g1', type: 'G', name: '主詞與動詞一致性', en: 'Subject-Verb Agreement',
    pre: '句子主詞較長，中間夾有介系詞片語或關係子句',
    conds: [
      { kw: 'if', text: '主詞為「A of B / A with B / A as well as B」結構' },
      { kw: 'or', text: '主詞為動名詞片語、不定詞或名詞子句（That... / What...）' }
    ],
    results: [
      { kw: 'then', text: '刪去介系詞片語，動詞只對齊核心主詞 A' },
      { kw: '&', text: '單一事件子句／動名詞作主詞，動詞一律單數' }
    ],
    remark: '例外：A number of + 複數名詞 → 複數動詞；The number of + 複數名詞 → 單數動詞。',
    example: 'The number of people adopting pets has risen sharply in Taiwan.',
    trap: '看到複數名詞 pets 就選 have，忽略真正主詞是單數 The number。',
    uses: ['G1'], usedBy: ['G14', 'P1', 'W2']
  },
  {
    id: 'G3', grade: 'g1', type: 'G', name: '核心時態與時間軸鎖定', en: 'Tense & Aspect Timeline',
    pre: '時間副詞或前後句時態決定動詞形態',
    conds: [
      { kw: 'if', text: '出現 since + 過去時間點 / over the past decade / so far' },
      { kw: 'or', text: '條件／時間副詞子句（when / if / once / until）表未來' }
    ],
    results: [
      { kw: 'then', text: '持續至今一律用現在完成式（have/has + p.p.）' },
      { kw: '&', text: '副詞子句以現在簡單式代替未來式（不可寫 will）' }
    ],
    remark: '過去某點「之前」已發生的動作用 had + p.p.；單純敘述過去事實用過去簡單式即可。',
    example: 'Since the High Speed Rail began operating in 2007, it has become a top choice.',
    trap: 'since 子句內用過去式，主句才用現在完成式；兩邊都寫過去式必扣分。',
    uses: ['G1'], usedBy: ['G6', 'G9', 'W1', 'W2']
  },
  {
    id: 'G4', grade: 'g1', type: 'G', name: '名詞子句三大來源', en: 'Noun Clauses (that / whether / wh-)',
    pre: '整句話塞進主詞、受詞或補語的位置',
    conds: [
      { kw: 'if', text: '子句本身語意完整（不缺主詞也不缺受詞）' },
      { kw: 'or', text: '子句缺少主詞／受詞，或含「是否／疑問」語意' }
    ],
    results: [
      { kw: 'then', text: '完整用 that（作主詞不可省，可改虛主詞 It...that）' },
      { kw: '&', text: '缺名詞成分用 what；表是否用 whether；疑問句須改直述語序' }
    ],
    remark: '學測極愛考 what（= the thing that）與 that 的二選一：看後方子句缺不缺名詞。',
    example: 'What matters most is that every student develops independent thinking.',
    trap: '受詞位置寫 I wonder where does he live（正解 where he lives）。',
    uses: ['G1'], usedBy: ['G14', 'P1', 'W2']
  },
  {
    id: 'G5', grade: 'g1', type: 'G', name: '形容詞子句（關係代名詞與關係副詞）', en: 'Relative Clauses',
    pre: '名詞後方緊接修飾子句，先看先行詞是人、物、時間或地點',
    conds: [
      { kw: 'if', text: '後方子句缺主詞或受詞（不完整）' },
      { kw: 'or', text: '後方子句已完整，缺的是時間／地點／原因／所有格' }
    ],
    results: [
      { kw: 'then', text: '不完整用關代 who / which / that；逗點後非限定禁用 that' },
      { kw: '&', text: '完整用關副 where / when / why（= 介系詞 + which）；所有格用 whose' }
    ],
    remark: '逗點 + which 可指代「前面整件事」，是中譯英與作文拉高句型複雜度的神器。',
    example: 'Super typhoons strike more often, which causes severe damage to coastal towns.',
    trap: '看到地點名詞就反射填 where，沒檢查後方是否缺受詞（如 the city which I visited）。',
    uses: ['G1'], usedBy: ['G8', 'G14', 'P1', 'W3']
  },
  {
    id: 'G6', grade: 'g1', type: 'G', name: '副詞子句與連接詞 vs 介系詞', en: 'Adverbial Clauses vs. Prepositions',
    pre: '空格後方決定要放連接詞（接完整子句 S+V）或介系詞（接名詞片語）',
    conds: [
      { kw: 'if', text: '空格後為完整子句 S + V' },
      { kw: 'or', text: '空格後僅有名詞、動名詞或 the fact that...' }
    ],
    results: [
      { kw: 'then', text: '選連接詞：although / because / while / unless / once' },
      { kw: '&', text: '選介系詞：despite / in spite of / because of / due to / during' }
    ],
    remark: '英文「不可同時出現」although + but 或 because + so，中譯英寫出來直接扣分。',
    example: 'Despite the heavy rain, the outdoor concert went on as scheduled.',
    trap: 'Although it rained heavily, but they still went out.（刪去 but）。',
    uses: ['G3'], usedBy: ['G7', 'S1', 'P1', 'W1']
  },
  {
    id: 'V1', grade: 'g1', type: 'V', name: '動詞固定搭配與介系詞綁定', en: 'Verb-Preposition Collocations',
    pre: '學測克漏字與中譯英高頻考「動詞＋特定介系詞」綁定組',
    conds: [
      { kw: 'if', text: '空格緊接在動詞後，選項為不同介系詞（to / with / from / on）' },
      { kw: '&', text: '或中譯英出現「導致／依賴／專注／區分／組成」等動詞' }
    ],
    results: [
      { kw: 'then', text: '直接套固定組：lead to / rely on / focus on / distinguish A from B' },
      { kw: '&', text: '被動組成組：be composed of / consist of（無被動）/ be made up of' }
    ],
    remark: '背單字時連介系詞一起唸，例如 result in（導致）vs result from（起因於）。',
    example: 'Lack of sleep often results in poor concentration during exams.',
    trap: '把 consist of 誤寫成 is consisted of，或把 be devoted to + V-ing 誤接原形。',
    uses: [], usedBy: ['P1', 'W1', 'W2']
  },
  {
    id: 'V2', grade: 'g1', type: 'V', name: 'to 為介系詞必接 V-ing 清單', en: 'Preposition "to" + V-ing',
    pre: '看到 to 別反射接原形動詞，先確認它是不是介系詞片語的尾巴',
    conds: [
      { kw: 'if', text: '出現 look forward to / be used to / be addicted to / object to' },
      { kw: 'or', text: '出現 contribute to / be committed to / lead to / when it comes to' }
    ],
    results: [
      { kw: 'then', text: '後方一律接名詞或動名詞 V-ing' },
      { kw: '&', text: '比較 used to + VR（過去習慣）vs be used to + V-ing（習慣於）' }
    ],
    remark: '這組是高一到高三模擬考與學測克漏字的萬年必考題。',
    example: 'When it comes to learning English, consistent practice makes all the difference.',
    trap: '作文寫 look forward to see you 或 contribute to reduce pollution（皆須改 V-ing）。',
    uses: ['V1'], usedBy: ['P1', 'W2']
  },
  {
    id: 'V3', grade: 'g1', type: 'V', name: '情緒分詞與動詞三態易錯組', en: 'Participial Adjectives & Irregular Verbs',
    pre: '形容詞化的 V-ing 與 p.p. 區分，以及常混淆的不規則變化',
    conds: [
      { kw: 'if', text: '修飾「使人產生情緒的事物」vs「感到情緒的人／表情」' },
      { kw: 'or', text: '遇到 lie/lay、rise/raise、hang、strike 等高頻易錯動詞' }
    ],
    results: [
      { kw: 'then', text: '令人…用 V-ing（fascinating）；感到…用 p.p.（fascinated）' },
      { kw: '&', text: 'rise 自動詞（無受詞）；raise 他動詞（必接受詞）' }
    ],
    remark: 'lie（躺）lay-lain；lie（說謊）lied-lied；lay（放置/下蛋）laid-laid。',
    example: 'The audience looked amazed at the astonishing stage design.',
    trap: '把「房價上漲」寫成 housing prices have raised（正解 have risen）。',
    uses: ['G1'], usedBy: ['G7', 'P2', 'W1']
  },
  {
    id: 'V4', grade: 'g1', type: 'V', name: '可數與不可數名詞高頻陷阱', en: 'Countable vs. Uncountable Traps',
    pre: '中譯英與作文最容易因少加 s 或誤加 a/s 被扣細節分',
    conds: [
      { kw: 'if', text: '遇到 information / advice / equipment / furniture / research / progress' },
      { kw: 'or', text: '表達「大量」須區分 many/a number of 與 much/a great deal of' }
    ],
    results: [
      { kw: 'then', text: '不可數名詞絕不加 a/an 或 -s，計量須用 a piece of / a great deal of' },
      { kw: '&', text: '抽象泛指複數可數名詞（students / smartphones）優先用複數裸名詞' }
    ],
    remark: '作文寫「很多資訊」用 a wealth of information，絕不可寫 many informations。',
    example: 'The team made remarkable progress after upgrading its lab equipment.',
    trap: '寫出 an advice、equipments、researches，直接暴露基本功漏洞。',
    uses: [], usedBy: ['G2', 'W1', 'W2']
  },
  {
    id: 'S1', grade: 'g1', type: 'S', name: '轉折與因果訊號字掃描', en: 'Transition & Logic Signal Words',
    pre: '閱讀與克漏字遇到邏輯轉彎處，答案 80% 藏在訊號字後面',
    conds: [
      { kw: 'if', text: '出現轉折：however / nevertheless / yet / whereas / on the contrary' },
      { kw: 'or', text: '出現因果遞進：therefore / consequently / furthermore / in addition' }
    ],
    results: [
      { kw: 'then', text: '轉折詞前後語意必反轉（正↔負、舊觀點↔作者真觀點）' },
      { kw: '&', text: '副詞型轉折詞（however / therefore）不可直接當連接詞接兩句' }
    ],
    remark: '寫作時 ; however, 或 . However, 才是合法標點，不可寫逗點夾 however。',
    example: 'The policy sounded promising; however, it failed to address the root cause.',
    trap: '兩句之間只用逗點接 however（run-on sentence 必扣分）。',
    uses: ['G6'], usedBy: ['P1', 'P3', 'P4', 'W4']
  },
  {
    id: 'S2', grade: 'g1', type: 'S', name: '詞性後綴秒判（文意選填神器）', en: 'Part-of-Speech Suffix Signals',
    pre: '文意選填 10 格先不硬讀，先用詞性把 10 個選項分堆',
    conds: [
      { kw: 'if', text: '看到 -tion/-ment/-ity/-ness/-ance → 名詞；-al/-ive/-ous/-able → 形容詞' },
      { kw: '&', text: '看到 -ize/-ify/-ate → 動詞；-ly（多數）→ 副詞（注意 friendly/costly 為形容詞）' }
    ],
    results: [
      { kw: 'then', text: '先看空格前後冠詞、介系詞、助動詞，直接鎖定唯一詞性' },
      { kw: '&', text: '10 選 1 瞬間縮小成 2 選 1，答對率與速度同步倍增' }
    ],
    remark: '混合題「字形變化」同樣靠這套後綴表：先定空格詞性，再把原文核心字換尾碼。',
    example: 'a + [形容詞] + innovation（名詞）；be + [副詞] + blended（p.p.）。',
    trap: '沒注意單複數或被動語態，導致詞性對了卻漏加 -s / -ed。',
    uses: [], usedBy: ['P2', 'P7']
  },
  {
    id: 'S3', grade: 'g1', type: 'S', name: '標點與插入語快速略讀法', en: 'Punctuation & Appositive Skipping',
    pre: '遇到兩逗點、雙破折號（— ... —）或括號夾住的補充說明',
    conds: [
      { kw: 'if', text: '主詞與動詞之間被 , ..., 或 — ... — 拉開超過 8 個字' }
    ],
    results: [
      { kw: 'then', text: '先用括號劃掉插入語，直接把主詞與真正動詞連起來讀' },
      { kw: '&', text: '同位語（名詞 , 解釋名詞 ,）常是閱讀細節題與單字猜義線索' }
    ],
    remark: '破折號與冒號後面常直接給「難字的定義或舉例」，遇到生字先往後看 5 個字。',
    example: 'Bioluminescence—the emission of light by living organisms—helps deep-sea fish survive.',
    trap: '被插入語裡的動詞騙到，以為主句已經有動詞而選錯分詞。',
    uses: ['G1'], usedBy: ['G14', 'S5', 'P4']
  },
  {
    id: 'W1', grade: 'g1', type: 'W', name: '單句中譯英三步骨架法', en: '3-Step Single-Sentence Translation',
    pre: '拿到中文題目，禁止照字面從左到右逐字硬翻',
    conds: [
      { kw: 'if', text: '第一步抓出核心「誰（S）＋做什麼（V）＋對象（O）」' },
      { kw: '&', text: '第二步鎖定時態與主動／被動，第三步再掛上時間／地點／目的片語' }
    ],
    results: [
      { kw: 'then', text: '寫出文法零錯誤的主幹句，再補精準動詞搭配（V1）' },
      { kw: '&', text: '最後逐字檢查三單 -s、複數 -s、冠詞與拼字' }
    ],
    remark: '學測中譯英評分採扣分制：每錯一處扣 0.5 分，寫對核心骨架比炫技更重要。',
    example: '「為了確保安全，交通法規必須被嚴格執行。」→ To ensure safety, traffic laws must be strictly enforced.',
    trap: '中式英文常見錯誤：寫出 There are many people like...（多餘動詞）。',
    uses: ['G1', 'G3', 'G6', 'V1', 'V4'], usedBy: ['W2', 'W3']
  }
];
