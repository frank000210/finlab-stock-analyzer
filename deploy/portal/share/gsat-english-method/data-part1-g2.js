window.GSAT_PART1_G2 = [
  {
    id: 'G7', grade: 'g2', type: 'G', name: '副詞子句簡化為分詞構句', en: 'Participle Clauses',
    pre: '副詞子句與主句主詞為同一人／物',
    conds: [
      { kw: 'if', text: '省略連接詞（也可保留以保語意）與重複主詞' },
      { kw: '&', text: '判斷「主句主詞」對分詞動作是主動還是被動' }
    ],
    results: [
      { kw: 'then', text: '主動用 V-ing；被動用 p.p.（直接省去 being）' },
      { kw: '&', text: '若動作早於主句，用 Having + p.p.（被動 Having been + p.p.）' }
    ],
    remark: '若前後主詞不同，不可省主詞，須保留形成獨立分詞構句（如 Weather permitting, ...）。',
    example: 'Faced with peer pressure, teenagers often struggle to stick to their principles.',
    trap: '看到逗點前是人，卻沒確認是主動 facing 還是被動 faced with。',
    uses: ['G6', 'V3'], usedBy: ['G14', 'P1', 'W2', 'W4']
  },
  {
    id: 'G8', grade: 'g2', type: 'G', name: '關係子句簡化與 with 附帶狀況', en: 'Reduced Relative & With-Constructions',
    pre: '名詞後方省略關代 + be 動詞，或用 with 補述畫面細節',
    conds: [
      { kw: 'if', text: '名詞後方直接接分詞修飾（N + V-ing / p.p.）' },
      { kw: 'or', text: '描述伴隨狀態：with + O + OC（V-ing / p.p. / Adj / 介系詞片語）' }
    ],
    results: [
      { kw: 'then', text: 'N 與動作主動關係用 V-ing；被動關係用 p.p.' },
      { kw: '&', text: 'with + O + OC 可直接把兩句畫面濃縮成一句高分描寫句' }
    ],
    remark: '看圖寫作第一段描寫場景時，with + O + V-ing/p.p. 最能展現高階句型掌握度。',
    example: 'With crowds packing the theater, many people treated the typhoon day as a holiday.',
    trap: '把「出現於科幻電影的物件」寫成 objects appeared in movies（缺關代，正解 appearing 或 that appeared）。',
    uses: ['G5'], usedBy: ['G14', 'P1', 'W3']
  },
  {
    id: 'G9', grade: 'g2', type: 'G', name: '假設語氣與 if 倒裝省略', en: 'Conditionals & Subjunctive',
    pre: '表達「與現在／過去事實相反」或「建議／要求」語氣',
    conds: [
      { kw: 'if', text: '與現在相反：If S + were/V-ed, S + would/could + VR' },
      { kw: 'or', text: '與過去相反：If S + had + p.p., S + would/could + have + p.p.' }
    ],
    results: [
      { kw: 'then', text: '省略 if 須倒裝：Were S... / Had S + p.p.... / Should S + VR...' },
      { kw: '&', text: 'insist / suggest / demand + that + S + (should) + VR（原形）' }
    ],
    remark: '混合時間假設（過去條件影響現在結果）：If S + had + p.p., S + would + VR now。',
    example: 'Had the warning been issued earlier, fewer residents would have been stranded.',
    trap: '看到 Had / Were 開頭以為是疑問句，其實是省略 if 的假設倒裝。',
    uses: ['G3'], usedBy: ['P1', 'W4']
  },
  {
    id: 'G10', grade: 'g2', type: 'G', name: '否定副詞與 Only 置首倒裝', en: 'Negative & Restrictive Inversion',
    pre: '為了強調語氣，把否定詞或 Only 片語搬到句首',
    conds: [
      { kw: 'if', text: '句首出現 Never / Seldom / Rarely / Little / Not only / Hardly / No sooner' },
      { kw: 'or', text: '句首出現 Only + 副詞／介系詞片語／副詞子句' }
    ],
    results: [
      { kw: 'then', text: '主句須用「助動詞 / be + S + V」的倒裝語序' },
      { kw: '&', text: 'Only + 子句時，倒裝發生在「後面的主句」，不在子句裡' }
    ],
    remark: 'Not only does A..., but B also... 是作文第二段拉升句型分數的黃金武器。',
    example: 'Not only does exercise boost immunity, but it also relieves academic stress.',
    trap: 'Not only 後忘了加助動詞 does/did，直接寫 Not only exercise boosts...。',
    uses: ['G1'], usedBy: ['P1', 'W4']
  },
  {
    id: 'G11', grade: 'g2', type: 'G', name: '分裂強調句與 so...that 結構', en: 'Cleft Sentences & Result Clauses',
    pre: '想在翻譯或作文裡凸顯「正是這個原因／人／時間」',
    conds: [
      { kw: 'if', text: '強調主詞、受詞或副詞片語：It is/was + [焦點] + that/who + 剩餘部分' },
      { kw: 'or', text: '如此…以致於：so + Adj/Adv + that vs such + (a/an) + Adj + N + that' }
    ],
    results: [
      { kw: 'then', text: '把 It is/was 與 that 拿掉後，剩下文字必能還原成完整句子' },
      { kw: '&', text: 'Not until... 放進分裂句：It was not until... that...（不倒裝）' }
    ],
    remark: '分裂句可避免一直用 I think... 開頭，讓論點更有力道。',
    example: 'It is human imagination and creativity that drive technological advancement.',
    trap: '混淆 so many/much + N（用 so）與 such a great idea（用 such）。',
    uses: ['G4'], usedBy: ['W2', 'W4']
  },
  {
    id: 'G12', grade: 'g2', type: 'G', name: '使役動詞、感官動詞與被動補語', en: 'Causative, Perception & Passive OC',
    pre: 'make / have / let / get 與 see / hear / watch 後方的受詞補語',
    conds: [
      { kw: 'if', text: '主動語態：make/have/let + O + VR；get + O + to VR；感官 + O + VR/V-ing' },
      { kw: '&', text: '當 O 是「被動作承受者」或主句改為被動語態（be made / be seen）' }
    ],
    results: [
      { kw: 'then', text: '受詞為被動承受者一律用 p.p.（have my phone repaired）' },
      { kw: '&', text: 'make / 感官動詞改被動時，後方須補回 to（be made to VR）' }
    ],
    remark: '學測常考 have + 物 + p.p. 與 be seen + V-ing/to VR 的轉換。',
    example: 'Students are often encouraged to make their voices heard in class discussions.',
    trap: '寫成 be made do homework（少 to）或 have the car fix（應為 fixed）。',
    uses: ['G1'], usedBy: ['P1', 'W2']
  },
  {
    id: 'G13', grade: 'g2', type: 'G', name: '比較級、倍數與 the more...the more', en: 'Comparatives & Correlative Structures',
    pre: '進行兩者對比、最高級或「越…越…」因果遞增',
    conds: [
      { kw: 'if', text: '兩者比較須確保比較對象「詞性與層級對等」（that / those 代替前名詞）' },
      { kw: 'or', text: '表達「越…越…」：The + 比較級 (+ S + V), the + 比較級 (+ S + V)' }
    ],
    results: [
      { kw: 'then', text: '修飾比較級用 much / far / even / a lot（禁用 very）' },
      { kw: '&', text: 'no more than（僅僅）vs not more than（至多）；superior / prior 後接 to（非 than）' }
    ],
    remark: '雙圖對比作文（如 111 公園、114 颱風假）必用比較結構與 whereas。',
    example: 'The more we rely on short videos, the shorter our attention span becomes.',
    trap: '寫出 The weather in Taipei is wetter than Kaohsiung（漏掉 that of）。',
    uses: ['G1'], usedBy: ['P1', 'W3', 'W4']
  },
  {
    id: 'V5', grade: 'g2', type: 'V', name: '高頻字根字首拆字公設', en: 'High-Frequency Roots & Prefixes',
    pre: '閱讀測驗遇到 Level 5–6 陌生長字，不跳過也不死猜',
    conds: [
      { kw: 'if', text: '先切前綴方向：pre-(前)/re-(再)/sub-(下)/trans-(跨)/counter-(反)/out-(超越)' },
      { kw: '&', text: '再辨核心字根：vis/spect(看)、dict(說)、duc/duct(引導)、vert(轉)、struct(建)' }
    ],
    results: [
      { kw: 'then', text: '拼出 70% 大致方向，再配上下文正負態度鎖定精準語意' },
      { kw: '&', text: '同字根打包記憶（如 predict / contradict / verdict）效率翻倍' }
    ],
    remark: 'out- 加動詞幾乎都表「勝過／超越」，例如 outweigh（重於）、outperform（表現勝過）。',
    example: 'The benefits of renewable energy far outweigh its initial costs.',
    trap: '只看前半段亂猜，沒對照前後句轉折訊號（S1）驗證正負態度。',
    uses: [], usedBy: ['P4', 'P5', 'V8']
  },
  {
    id: 'V6', grade: 'g2', type: 'V', name: '熟詞僻義（一字多義破題）', en: 'Polysemy & Secondary Meanings',
    pre: '認識的簡單單字放進句子卻完全讀不通，99% 是考第二義',
    conds: [
      { kw: 'if', text: 'address / observe / discipline / reserve / subject / project / novel 出現在學術文本' }
    ],
    results: [
      { kw: 'then', text: '立刻切換學術義：address（處理/演說）、observe（遵守/觀察）、novel（新穎的）' },
      { kw: '&', text: '以詞性確認意義：動詞 book（預訂）、chair（主持）、weather（度過難關）' }
    ],
    remark: '詳見第三部分「20 組高頻熟詞僻義速查表」，考前必掃兩遍。',
    example: 'The government must address the issue of declining birthrates immediately.',
    trap: '把 address 翻成地址、把 observe the rules 翻成觀察規則，整句誤判。',
    uses: [], usedBy: ['P1', 'P2', 'P4']
  },
  {
    id: 'V7', grade: 'g2', type: 'V', name: '易混形似字與近義詞辨析', en: 'Confusable Words & Nuances',
    pre: '學測詞彙題與克漏字常把長相極像的 4 個字塞進同一題',
    conds: [
      { kw: 'if', text: '遇到 adapt/adopt、affect/effect、complement/compliment、principal/principle' },
      { kw: 'or', text: '遇到 economic/economical、sensitive/sensible、respectable/respective' }
    ],
    results: [
      { kw: 'then', text: '用 1 個關鍵字母記憶差異：ad-a-pt（適應 adjust）、ad-o-pt（領養/採納）' },
      { kw: '&', text: '詞性與搭配同步綁定：affect（v.）vs have an effect on（n.）' }
    ],
    remark: '詳見第三部分「15 組易混形似字速查表」，每組附簡短例句。',
    example: 'Students need time to adapt to new rules after the school adopts a phone-free policy.',
    trap: '把 economical（省錢的）當成 economic（經濟的）用。',
    uses: [], usedBy: ['P1', 'P2', 'W2']
  },
  {
    id: 'P1', grade: 'g2', type: 'P', name: '克漏字（綜合測驗）三步驟定理', en: 'Cloze Test 3-Step Theorem',
    pre: '綜合測驗 10 題，混考文法（35%）、詞彙搭配（40%）、轉折語意（25%）',
    conds: [
      { kw: 'if', text: '先掃四個選項長相，立刻分類是「文法題」「搭配題」還是「語意轉折題」' },
      { kw: '&', text: '文法題看該句骨架；轉折與語意題必讀「前一句＋後一句」完整邏輯' }
    ],
    results: [
      { kw: 'then', text: '搭配題直接配對介系詞與慣用語（V1/V2），3 秒鎖答案' },
      { kw: '&', text: '刪去法淘汰詞性或時態違規選項，絕不憑單字翻譯硬塞' }
    ],
    remark: '克漏字最忌諱「只看空格前面三個字」，轉折題一定要往後讀到句點。',
    example: '看到四選項為 However / Therefore / Moreover / Otherwise → 立刻對照前後句正反關係。',
    trap: '看到熟詞就選，沒檢查後方介系詞是否合法（如 result in vs lead to）。',
    uses: ['G2', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'G12', 'G13', 'V1', 'V2', 'V6', 'V7', 'S1'],
    usedBy: ['P4']
  },
  {
    id: 'P2', grade: 'g2', type: 'P', name: '文意選填詞性分堆定理', en: 'Fill-in-the-Blank POS Theorem',
    pre: '10 格 10 選項（111 年後為 10 選 10，各用一次）',
    conds: [
      { kw: 'if', text: '作答前花 40 秒，把 10 個選項標上詞性（n / v / adj / adv / V-ing / p.p.）' },
      { kw: '&', text: '逐格看前後文法結構（冠詞、介系詞、be 動詞、助動詞）鎖定該格詞性' }
    ],
    results: [
      { kw: 'then', text: '每格候選字從 10 個縮減為 2–3 個，再用語意與搭配秒選' },
      { kw: '&', text: '填完一格就劃掉一個選項，最後剩下的 2 格交叉回驗零失誤' }
    ],
    remark: '注意一字多詞性（如 process 可當名詞也可當動詞），分堆時標註雙詞性以免誤刪。',
    example: 'the + [ ? ] + of → 必為名詞；be + [ ? ] + to → 可能是形容詞或 p.p.。',
    uses: ['V3', 'V6', 'V7', 'S2'], usedBy: ['P7']
  },
  {
    id: 'P3', grade: 'g2', type: 'P', name: '篇章結構鎖鏈定理（5 選 4）', en: 'Discourse Structure Chain Theorem',
    pre: '4 格 5 選項（多 1 個干擾項），關鍵在「前後句銜接鎖鏈」',
    conds: [
      { kw: 'if', text: '圈出每個選項開頭與結尾的「代名詞（this/these/such/they）與重複關鍵字」' },
      { kw: '&', text: '核對空格「上一句尾端」與「下一句開頭」是否形成無縫接軌' }
    ],
    results: [
      { kw: 'then', text: '出現 this/these + N，前一句必先提過具體對象（S4）' },
      { kw: '&', text: '出現轉折詞或時間順序（First / Later / However），必與前後句方向一致' }
    ],
    remark: '先把最明顯有代名詞鎖鏈的 2 格填完，剩下 2 格用「排除多餘干擾項」收尾。',
    example: '空格後句寫 "These concerns..." → 該格選項必在句尾提出「擔憂或問題」。',
    uses: ['S1', 'S4'], usedBy: ['P4']
  },
  {
    id: 'S4', grade: 'g2', type: 'S', name: '代名詞與同義回指追蹤', en: 'Reference & Lexical Cohesion',
    pre: '英文討厭重複同一個字，會用代名詞或上位詞回指前文',
    conds: [
      { kw: 'if', text: '看到 it / they / this / such / the former / the latter / this phenomenon' }
    ],
    results: [
      { kw: 'then', text: '往回找最近且單複數一致的名詞或整句事件' },
      { kw: '&', text: '同義換字（如 smartphone → the device → this gadget）即為同一主線' }
    ],
    remark: '篇章結構與閱讀指代題（What does "it" refer to?）全靠這條規則拿分。',
    example: 'Plant-based meat saves water. Yet this alternative still faces taste hurdles.',
    trap: '忽略單複數（they 不可指代不可數名詞），選錯回指對象。',
    uses: [], usedBy: ['P3', 'P4', 'P7']
  },
  {
    id: 'S5', grade: 'g2', type: 'S', name: '長難句括號切分法（去枝葉留主幹）', en: 'Long Sentence Chunking',
    pre: '遇到 25–40 字的超長句，一眼找不到動詞在哪',
    conds: [
      { kw: 'if', text: '先用括號框起所有「介系詞片語」「分詞片語」「關係子句」「插入語」' },
      { kw: '&', text: '找出沒被包在任何從屬連接詞裡的「唯一主句動詞」' }
    ],
    results: [
      { kw: 'then', text: '先讀懂「主詞 + 主動詞 + 受詞」核心骨架（5 秒抓出句意）' },
      { kw: '&', text: '再把括號裡的修飾細節放回對應名詞，完全不迷路' }
    ],
    remark: '這招專治閱讀測驗與混合題的科普長文，避免讀到句尾忘了開頭在講誰。',
    example: 'The study [conducted by researchers (in Taipei)] reveals [that sleep directly affects memory].',
    trap: '把分詞片語裡的 conducted 當成主句過去式動詞，造成整句理解崩壞。',
    uses: ['S3'], usedBy: ['G14', 'G15', 'P4', 'P5']
  }
];
