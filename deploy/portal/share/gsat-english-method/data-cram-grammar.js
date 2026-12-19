window.GSAT_CRAM_GRAMMAR = [
  {
    id: 'CG1',
    title: '一、假設語氣 5 大時態與省略 if 倒裝全表',
    chips: ['G9', 'G3', 'W4'],
    mantra: '秒殺口訣：「假設往過去退一格；現在用 were、過去用 had p.p.；省 if 就把 Were / Had / Should 踢到句首！」',
    headers: ['假設類型', 'If 條件子句公式', '主要子句公式', '實戰例句 / 省略 if 倒裝'],
    rows: [
      ['與現在事實相反', 'If + S + V-ed / were', 'S + would/could/might + VR', 'If I were you, I would verify the data. → Were I you, I would verify the data.'],
      ['與過去事實相反', 'If + S + had + p.p.', 'S + would/could/might + have p.p.', 'If he had studied harder, he would have passed. → Had he studied harder, ...'],
      ['與未來事實相反（萬一）', 'If + S + should + VR / were to VR', 'S + would/should/will + VR', 'If it should rain tomorrow, we will cancel it. → Should it rain tomorrow, ...'],
      ['混合假設（過去因→現在果）', 'If + S + had + p.p. (過去)', 'S + would/could + VR (now/today)', 'If she had taken the advice then, she would be much happier now.'],
      ['含蓄條件（若非…）', 'But for / Without + N（= If it were not / had not been for）', '依時間配 would VR 或 would have p.p.', 'But for your timely support, I could not have finished the project.'],
      ['wish / as if / It is time', 'wish/as if + V-ed(現在) / had p.p.(過去)；It is high time + S + V-ed', '無須搭配 would have', 'I wish I had listened to her. / It is high time we took action on climate change.']
    ],
    trap: '扣分陷阱：① 混合假設一定要看主句尾有沒有 now / today；② 省 if 倒裝只能提 Were / Had / Should，絕不能把一般動詞（如 Studied he...）往前搬；③ wish 後面絕不配 will/can。'
  },
  {
    id: 'CG2',
    title: '二、倒裝句 6 大必考觸發型態全表',
    chips: ['G10', 'G11', 'W4'],
    mantra: '秒殺口訣：「否定、Only、So/Such 放句首 → 半倒裝（助動詞提前）；地方副詞放句首 → 完全倒裝（主詞是代名詞絕不倒裝）！」',
    headers: ['觸發型態', '常見開頭字詞', '倒裝公式', '實戰例句'],
    rows: [
      ['1. 否定副詞置首', 'Never / Seldom / Rarely / Little / Hardly / Scarcely / Nowhere', '否定副詞 + 助動/be + S + V', 'Seldom have I seen such a compelling documentary about AI ethics.'],
      ['2. Only + 副詞/子句', 'Only then / Only by V-ing / Only when S+V', 'Only + 副詞(子句) + 助動/be + S + V（主句倒裝）', 'Only when we lose our health do we realize how precious it is.'],
      ['3. So / Such...that', 'So + Adj/Adv... / Such + (a) Adj N...', 'So Adj + be/助動 + S + (V) + that...', 'So rapidly has generative AI evolved that schools must revise their rules.'],
      ['4. Not only...but also', 'Not only 置首連接兩子句', 'Not only + 助動/be + S + V, but S also V（前倒後不倒）', 'Not only does exercise boost immunity, but it also relieves anxiety.'],
      ['5. 地方副詞完全倒裝', 'Here / There / On the hill / In the corner / Away / Out', '地方副詞 + V + 名詞主詞（代名詞主詞不倒）', 'On top of the hill stands an ancient temple. / Here it comes.（不倒）'],
      ['6. 讓步倒裝（as/though）', 'Adj / Adv / 無冠詞 N + as/though', 'Adj/Adv/N(去a) + as/though + S + V', 'Smart as he is, he still makes careless mistakes. / Child as she is, she is brave.']
    ],
    trap: '扣分陷阱：① Only + 主詞（如 Only Tom knows the truth）絕對不倒裝；② Not until + 子句置首時，倒裝在「主要子句」而非 until 子句內；③ Hardly had S p.p. when S V-ed 固定配 when，No sooner 固定配 than。'
  },
  {
    id: 'CG3',
    title: '三、關係代名詞／關係副詞／複合關代完整辨析表',
    chips: ['G5', 'G4', 'G8'],
    mantra: '秒殺口訣：「先看後方子句完不完整！缺主受詞選關代（which/who）；結構完整選關副（where/when = 介詞+which）；逗點後永不用 that！」',
    headers: ['關代／關副類型', '使用條件與公式', '必考對比與禁忌', '實戰例句'],
    rows: [
      ['which vs where vs in which', '缺主/受詞用 which；不缺主受詞用 where = in/at/on which', '看到「地點名詞」別直接選 where，必檢後方缺不缺受詞', 'The city which I visited is clean. / The city where(=in which) I live is clean.'],
      ['限定用法 that 專屬', '先行詞含最高級、序數、the only/very/same、all/anything 或人+物', '介系詞後、逗點後（非限定）絕對禁用 that', 'This is the most practical advice that I have ever received.'],
      ['非限定用法「, which」', '逗點 + which 可指代「特定先行詞」或「前面整件事」', '指代整件事時，後方動詞一律用單數', 'He stayed up gaming all night, which made him fail the exam.'],
      ['複合關代 what', 'what = the thing(s) which（已內含先行詞）', '前面「絕不可」再出現名詞先行詞', 'What matters most in learning is consistent daily practice.'],
      ['數量詞 + of whom/which', '主句, all/most/some/two/half + of + whom(人)/which(物)', '逗點後不可用 of them（除非前面有連接詞 and）', 'She wrote five novels, two of which were adapted into films.'],
      ['所有格 whose', '先行詞（人或物）+ whose + 名詞（不可加 the/a）', '物體所有格也可用 whose（= the N of which）', 'We stayed at a hotel whose roof was covered with solar panels.']
    ],
    trap: '扣分陷阱：① 逗點陷阱「There are 30 students, most of ____ are...」沒 and 必選 whom，有 and 才選 them；②「the reason why」不可寫成 the reason because；③「先行詞+介詞+whom/which」介詞須依後方動詞搭配（如 depend on → on which）。'
  },
  {
    id: 'CG4',
    title: '四、分詞構句與獨立分詞構句 4 大陷阱全表',
    chips: ['G7', 'G8', 'G15'],
    mantra: '秒殺口訣：「主詞相同刪主詞、主動 V-ing 被動 p.p.；動作先發生改 Having (been) p.p.；主詞不同必保留！」',
    headers: ['分詞構句類型', '轉換公式', '判斷關鍵', '實戰例句'],
    rows: [
      ['1. 基本主動／被動', '主動：V-ing ... , S + V；被動：(Being) p.p. ... , S + V', '以「主要子句主詞」判斷主動或被動', 'Faced with fierce competition, the firm adopted AI tools.'],
      ['2. 完成式分詞構句', '主動：Having + p.p.；被動：Having been + p.p.', '副詞子句動作「明顯早於」主句動作（如 after/since）', 'Having lived in Taipei for ten years, he knows every corner of it.'],
      ['3. 獨立分詞構句', 'S1 + V-ing / p.p. , S2 + V（S1 ≠ S2）', '兩子句主詞不同，絕不可省略副詞子句主詞（防懸垂分詞）', 'Weather permitting, we will hold the graduation ceremony outdoors.'],
      ['4. With 附帶狀況', 'With + O + V-ing(主動) / p.p.(被動) / Adj / 介詞片語', '描寫畫面細節與同時發生的背景狀態（作文必殺技）', 'With his arms crossed, the coach watched the players silently.'],
      ['5. 否定與保留連接詞', 'Not / Never + V-ing / p.p.；When/While/Once + V-ing/p.p.', '否定字必放分詞最前面；時間/條件連接詞常保留以明語意', 'Not knowing what to say, she remained silent. / Once damaged, ecosystems recover slowly.']
    ],
    trap: '扣分陷阱：① 懸垂分詞錯句「Walking in the park, a dog bit me.」（狗在散步？）須改為「While I was walking..., a dog bit me.」；② 慣用獨立分詞如 Generally speaking / Judging from / Strictly speaking 不受主詞限制。'
  },
  {
    id: 'CG5',
    title: '五、易混動詞句型總表（使役／感官／建議／V-ing vs to V）',
    chips: ['G12', 'G1', 'V2'],
    mantra: '秒殺口訣：「使役感官改被動，to 要跳出來；堅持建議要求命令，that 子句藏 should 配原形！」',
    headers: ['動詞類別', '句型公式', '必背代表動詞 / 對比清單', '實戰例句'],
    rows: [
      ['使役動詞主動 vs 被動', 'make/have/let + O + VR(主動)/p.p.(被動)；被動：be made to VR', 'get + O + to VR（特例加 to）；let 無被動改 be allowed to', 'I had my bike repaired. / Students were made to submit reports early.'],
      ['感官動詞主動 vs 被動', 'see/hear/watch/notice + O + VR/V-ing/p.p.；被動：be seen to VR / V-ing', '主動省 to，改被動時原形 VR 必須還原 to', 'She was seen to enter the lab. / We heard the crowd cheering loudly.'],
      ['建議／堅持／要求命令', 'V + that + S + (should) + VR（否定：(should) not + VR）', 'suggest / insist / demand / recommend / require / urge / propose', 'The committee insisted that every applicant (should) be interviewed.'],
      ['意義不同 1–5（V-ing vs to V）', 'V-ing 表「已發生／習慣」；to VR 表「未做／目的」', '① remember（記得做過/要去做）② forget ③ regret（後悔/遺憾通知）④ stop（停止做/停下來去做）⑤ try（試試看/努力）', 'I regret telling him the secret. / We regret to inform you of the delay.'],
      ['意義不同 6–10（高頻陷阱）', '依語意鎖定受詞型態', '⑥ mean（意味著 V-ing / 打算 to V）⑦ go on（繼續同一事 V-ing / 接著做另一事 to V）⑧ need/require（物+V-ing = to be p.p.）⑨ used to VR(過去常) vs be used to V-ing(習慣) ⑩ can\'t help V-ing(忍不住) vs can\'t help but VR', 'The machine needs repairing(=to be repaired). / Success means working consistently.']
    ],
    trap: '扣分陷阱：① insist 若指「堅持某事實（非要求）」、suggest 若指「暗示」，後面不用原形，須照正常時態（如 He insisted that he was innocent.）；② remember/forget/regret 後面接 V-ing 還是 to VR，務必看動作是否已經做完。'
  },
  {
    id: 'CG6',
    title: '六、比較級與倍數／否定比較句型全表',
    chips: ['G13', 'G15', 'W4'],
    mantra: '秒殺口訣：「no more...than 是兩者皆不；not more...than 只是沒那麼；cannot...too 是再怎麼也不為過！」',
    headers: ['比較句型', '完整公式', '精準中文語意', '實戰例句'],
    rows: [
      ['no more...than', 'A + be + no more + Adj + than + B', 'A 和 B 一樣都不…（兩者皆否定）', 'A whale is no more a fish than a horse is.（鯨魚和馬一樣都不是魚）'],
      ['not more...than', 'A + be + not more + Adj + than + B', 'A 不比 B 更…（至多一樣）', 'This task is not more difficult than the previous one.'],
      ['no less...than', 'A + be + no less + Adj + than + B', 'A 和 B 一樣都…（兩者皆肯定）', 'Reading is no less vital than writing in language learning.'],
      ['cannot...too（雙重否定）', 'S + cannot + V + ... + too + Adj/Adv（= cannot over-V）', '再怎麼…也不為過（極度強調）', 'We cannot emphasize the importance of cybersecurity too much.'],
      ['越…越…', 'The + 比較級 (+ S + V), the + 比較級 (+ S + V)', '越…就越…', 'The more critically you think, the less likely you are to be misled.'],
      ['倍數與對等比較', '倍數 + as + 原級 + as / 倍數 + 比較級 + than / that(單) or those(複) of', '…是…的 N 倍；比較對象必對等', 'The population of Tokyo is much larger than that of Taipei.']
    ],
    trap: '扣分陷阱：① 修飾比較級用 much / far / even / a lot / still，絕對不可用 very；② 比較對象必須同類對等，單數不可數名詞用 that，複數用 those（如 The climate here is milder than that in Canada.）。'
  }
];
