// 第一部分：高一必修核心（15 條：數與式、直線與圓、多項式、數列級數、數據分析、排組機率、三角比）
window.GSAT_MATH_G1 = [
  {
    id: 'g1-d1', code: 'D1', kind: 'def', grade: 'g1', track: 'common', unit: '數與式',
    name: '絕對值幾何意義與三角不等式', en: 'Absolute Value & Distance',
    pre: '\\(a, b, x \\in \\mathbb{R},\\ r > 0\\)',
    conds: [
      { kw: 'iff', n: '1', text: '\\(|x - a| \\le r \\iff a - r \\le x \\le a + r\\)' },
      { kw: '&', n: '2', text: '\\(|x - a| + |x - b| \\ge |a - b|\\)（等號成立於 \\(x\\) 介於 \\(a, b\\) 之間）' }
    ],
    res: [{ kw: 'then', n: 'a', text: '把絕對值當成「數線上的距離」，直接畫數線求範圍最快' }],
    remark: '多段絕對值相加求最小值，必發生在各折點的中位數處。',
    example: '求 \\(|x-1|+|x-5| \\le 6\\) 的整數解個數：兩端距為 4，左右各可再向外延伸 1 單位，得 \\(0 \\le x \\le 6\\)，共 7 個。',
    trap: '解 \\(|x-2| > -3\\) 時直接照抄拆兩邊；其實絕對值恆大於負數，答案是全體實數。',
    uses: []
  },
  {
    id: 'g1-t1', code: 'T1', kind: 'thm', grade: 'g1', track: 'common', unit: '數與式',
    name: '算幾不等式', en: 'AM-GM Inequality',
    pre: '\\(a, b \\in \\mathbb{R}\\)',
    conds: [
      { kw: 'if', n: '1', text: '\\(a > 0\\) 且 \\(b > 0\\)（兩數皆須為正）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(\\dfrac{a+b}{2} \\ge \\sqrt{ab}\\)' },
      { kw: '&', n: 'b', text: '等號成立 \\(\\iff a = b\\)' }
    ],
    remark: '「和定求積最大，積定求和最小」；三項版為 \\(\\dfrac{a+b+c}{3} \\ge \\sqrt[3]{abc}\\)。',
    example: '用 20 公尺圍籬靠牆圍矩形（三邊合計 20），設寬 \\(x\\)、長 \\(20-2x\\)，由 \\(\\dfrac{2x+(20-2x)}{2} \\ge \\sqrt{2x(20-2x)}\\) 得最大面積 50。',
    trap: '沒檢查「等號成立時 \\(a=b\\) 是否落在題目允許範圍內」，或對負數直接套用。',
    uses: ['g1-d1']
  },
  {
    id: 'g1-d2', code: 'D2', kind: 'def', grade: 'g1', track: 'common', unit: '直線與圓',
    name: '直線斜率、點斜式與平行垂直', en: 'Slope & Line Equations',
    pre: '兩直線 \\(L_1: a_1 x + b_1 y = c_1,\\ L_2: a_2 x + b_2 y = c_2\\)，斜率為 \\(m_1, m_2\\)',
    conds: [
      { kw: 'if', n: '1', text: '過點 \\((x_0, y_0)\\) 且斜率為 \\(m\\)' },
      { kw: '&', n: '2', text: '非鉛直線兩斜率存在' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '點斜式：\\(y - y_0 = m(x - x_0)\\)' },
      { kw: '&', n: 'b', text: '\\(L_1 \\parallel L_2 \\iff m_1 = m_2\\)；\\(L_1 \\perp L_2 \\iff m_1 m_2 = -1\\)' }
    ],
    remark: '法向量寫法更安全：\\(L_1 \\perp L_2 \\iff a_1 a_2 + b_1 b_2 = 0\\)，不怕鉛直線沒斜率。',
    example: '111–115 數A 最高頻單元！給兩點求中垂線，先取中點再令斜率互為負倒數直接寫點斜式。',
    trap: '用斜率設切線 \\(y-y_0 = m(x-x_0)\\) 時只解出一個 \\(m\\)，忘記另一條切線是鉛直線 \\(x = x_0\\)。',
    uses: ['g1-d1']
  },
  {
    id: 'g1-t2', code: 'T2', kind: 'thm', grade: 'g1', track: 'common', unit: '直線與圓',
    name: '點到直線距離與圓切線判別', en: 'Point-Line Distance & Circle Tangent',
    pre: '點 \\(P(x_0, y_0)\\)、直線 \\(L: ax+by+c=0\\)、圓 \\(C: (x-h)^2+(y-k)^2=r^2\\)',
    conds: [
      { kw: 'if', n: '1', text: '圓心 \\(O(h,k)\\) 到直線 \\(L\\) 之距離為 \\(d(O,L)\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(d(P, L) = \\dfrac{|ax_0 + by_0 + c|}{\\sqrt{a^2+b^2}}\\)' },
      { kw: '&', n: 'b', text: '\\(d < r\\) 相交兩點（弦長 \\(2\\sqrt{r^2-d^2}\\)）；\\(d = r\\) 相切；\\(d > r\\) 相離' }
    ],
    remark: '兩平行線 \\(ax+by+c_1=0\\) 與 \\(ax+by+c_2=0\\) 距離為 \\(\\dfrac{|c_1-c_2|}{\\sqrt{a^2+b^2}}\\)，係數 \\(a,b\\) 必先調成一樣。',
    example: '數A 常考「圓上動點到直線的最短／最長距離」：直接算 \\(|d(O,L) - r|\\) 與 \\(d(O,L) + r\\)，不必微積分。',
    trap: '套兩平行線距離公式時沒把兩式 \\(x,y\\) 係數化為相同就直接相減常數項。',
    uses: ['g1-d2']
  },
  {
    id: 'g1-t3', code: 'T3', kind: 'thm', grade: 'g1', track: 'common', unit: '多項式',
    name: '多項式除法原理與餘式・因式定理', en: 'Division, Remainder & Factor Theorems',
    pre: '多項式 \\(f(x), g(x)\\)，且 \\(g(x) \\ne 0\\)',
    conds: [
      { kw: 'if', n: '1', text: '\\(f(x) = g(x)q(x) + r(x)\\) 且 \\(r(x) = 0\\) 或 \\(\\deg r < \\deg g\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '餘式定理：\\(f(x)\\) 除以 \\((ax-b)\\) 的餘式為 \\(f(\\tfrac{b}{a})\\)' },
      { kw: '&', n: 'b', text: '因式定理：\\((x-c) \\mid f(x) \\iff f(c) = 0\\)' }
    ],
    remark: '若除式為二次式 \\((x-a)(x-b)\\)，設餘式 \\(r(x) = px+q\\)；若除式含平方 \\((x-a)^2\\)，設 \\(r(x) = k(x-a)^2 + p(x-a) + q\\) 最省事。',
    example: '給 \\(f(1)=3, f(2)=5\\)，求除以 \\((x-1)(x-2)\\) 的餘式：設 \\(r(x)=px+q\\)，代入即得 \\(r(x)=2x+1\\)。',
    trap: '遇到除式為 \\((2x-1)\\) 時誤代 \\(f(1)\\)，或沒確認 \\(\\deg r < \\deg g\\) 就直接把中間式當餘式。',
    uses: []
  },
  {
    id: 'g1-c1', code: 'C1', kind: 'cor', grade: 'g1', track: 'common', unit: '多項式',
    name: '三次函數對稱中心與一次近似', en: 'Cubic Symmetry Center & Linear Approx.',
    pre: '三次多項式 \\(f(x) = ax^3 + bx^2 + cx + d\\ (a \\ne 0)\\)',
    conds: [
      { kw: 'if', n: '1', text: '令 \\(h = -\\dfrac{b}{3a}\\)，將 \\(f(x)\\) 改寫為 \\((x-h)\\) 的泰勒形式' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(f(x) = a(x-h)^3 + p(x-h) + k\\)，對稱中心必為 \\((h, k)\\)' },
      { kw: '&', n: 'b', text: '在 \\(x=h\\) 附近的一次近似直線為 \\(y = p(x-h) + k\\)' }
    ],
    remark: '108 課綱超愛考！當 \\(a, p\\) 同號時圖形嚴格遞增（無局部極值）；異號時才有局部極大與極小。',
    example: '112–114 學測多次考三次函數平移後消去二次項，直接用 \\(h = -\\dfrac{b}{3a}\\) 找對稱中心，反推原係數。',
    trap: '把二次函數頂點公式 \\(-\\dfrac{b}{2a}\\) 誤用在三次函數，忘記分母是 \\(3a\\)。',
    uses: ['g1-t3']
  },
  {
    id: 'g1-a1', code: 'A1', kind: 'axm', grade: 'g1', track: 'common', unit: '數列級數',
    name: '等差・等比數列與數學歸納法', en: 'AP / GP & Mathematical Induction',
    pre: '數列 \\(\\langle a_n \\rangle\\)，首項 \\(a_1\\)、公差 \\(d\\) 或公比 \\(r\\)',
    conds: [
      { kw: 'if', n: '1', text: '等差：\\(a_n = a_1 + (n-1)d\\)；等比：\\(a_n = a_1 r^{n-1}\\)' },
      { kw: '&', n: '2', text: '歸納法：\\(n=1\\) 成立，且「假設 \\(n=k\\) 成立 \\(\\Rightarrow n=k+1\\) 成立」' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '等差前 \\(n\\) 項和 \\(S_n = \\dfrac{n(a_1+a_n)}{2}\\)；等比 \\(S_n = \\dfrac{a_1(1-r^n)}{1-r}\\ (r \\ne 1)\\)' },
      { kw: '&', n: 'b', text: '命題對所有正整數 \\(n\\) 恆成立' }
    ],
    remark: '考場遇到 \\(a_n\\) 與 \\(S_n\\) 混在一起，立刻用 \\(a_n = S_n - S_{n-1}\\ (n \\ge 2)\\) 且單獨檢驗 \\(a_1 = S_1\\)。',
    example: '複利存款與分期付款是數B 必考等比級數應用，先列第 1 期、第 2 期看清公比與項數再套公式。',
    trap: '套用等比級數公式時忘記檢查 \\(r=1\\) 的特例，或把 \\(n\\) 項數算多／算少 1 項。',
    uses: []
  },
  {
    id: 'g1-l1', code: 'L1', kind: 'lem', grade: 'g1', track: 'common', unit: '數列級數',
    name: '遞迴數列求一般項與 Σ 拆項求和', en: 'Recurrence & Telescoping Sum',
    pre: '給定遞迴關係或和式 \\(\\sum_{k=1}^n a_k\\)',
    conds: [
      { kw: 'if', n: '1', text: '差型 \\(a_n - a_{n-1} = f(n)\\) 用累加法；比型 \\(\\dfrac{a_n}{a_{n-1}} = f(n)\\) 用累乘法' },
      { kw: '&', n: '2', text: '線性型 \\(a_n = p a_{n-1} + q\\) 先解特徵不動點 \\(\\alpha = p\\alpha + q\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(a_n - \\alpha = p(a_{n-1} - \\alpha)\\) 化為等比數列' },
      { kw: '&', n: 'b', text: '常用和式：\\(\\sum_{k=1}^n k = \\dfrac{n(n+1)}{2}\\)，\\(\\sum_{k=1}^n k^2 = \\dfrac{n(n+1)(2n+1)}{6}\\)' }
    ],
    remark: '分式級數 \\(\\dfrac{1}{k(k+1)} = \\dfrac{1}{k} - \\dfrac{1}{k+1}\\) 用裂項相消，只留頭尾兩項。',
    example: '給 \\(a_1=2,\\ a_n=3a_{n-1}-4\\)，解 \\(\\alpha=3\\alpha-4 \\Rightarrow \\alpha=2\\)，故 \\(a_n-2=3^{n-1}(a_1-2)=0\\)（常數列）。',
    trap: '用累加求 \\(a_n\\) 時上限錯寫成 \\(n\\) 而非 \\(n-1\\)；建議求出通式後代 \\(n=1, 2\\) 驗算。',
    uses: ['g1-a1']
  },
  {
    id: 'g1-d3', code: 'D3', kind: 'def', grade: 'g1', track: 'common', unit: '數據分析',
    name: '平均數、標準差與線性伸縮平移', en: 'Mean, Std. Dev. & Linear Scaling',
    pre: '一組數據 \\(x_1, \\dots, x_n\\)，平均 \\(\\mu_X\\)、標準差 \\(\\sigma_X\\)；令 \\(y_i = a x_i + b\\)',
    conds: [
      { kw: 'if', n: '1', text: '\\(\\sigma_X = \\sqrt{\\dfrac{1}{n}\\sum (x_i - \\mu_X)^2} = \\sqrt{\\dfrac{1}{n}\\sum x_i^2 - \\mu_X^2}\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(\\mu_Y = a\\mu_X + b\\)（平移伸縮都影響）' },
      { kw: '&', n: 'b', text: '\\(\\sigma_Y = |a|\\sigma_X\\)（平移 \\(+b\\) 不影響標準差，伸縮取絕對值）' }
    ],
    remark: '標準化數據 \\(z_i = \\dfrac{x_i - \\mu_X}{\\sigma_X}\\) 必滿足平均為 0、標準差為 1。',
    example: '學測常考全班分數「乘以 0.8 再加 15 分」，新標準差只乘 0.8，不必重算每個人的分數。',
    trap: '忘記 \\(\\sigma_Y = |a|\\sigma_X\\) 要加絕對值（當 \\(a < 0\\) 時標準差仍為正），或把 \\(+b\\) 加進標準差。',
    uses: []
  },
  {
    id: 'g1-t4', code: 'T4', kind: 'thm', grade: 'g1', track: 'common', unit: '數據分析',
    name: '相關係數與最小平方法迴歸直線', en: 'Correlation & Regression Line',
    pre: '二維數據 \\((x_i, y_i)\\)，標準差 \\(\\sigma_X, \\sigma_Y > 0\\)，相關係數 \\(r\\)',
    conds: [
      { kw: 'if', n: '1', text: '\\(r = \\dfrac{\\sum (x_i - \\mu_X)(y_i - \\mu_Y)}{\\sqrt{\\sum (x_i-\\mu_X)^2}\\sqrt{\\sum (y_i-\\mu_Y)^2}} \\in [-1, 1]\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '迴歸直線必過重心 \\((\\mu_X, \\mu_Y)\\)，斜率 \\(m = r \\dfrac{\\sigma_Y}{\\sigma_X}\\)' },
      { kw: '&', n: 'b', text: '線性變換 \\(x\' = ax+b,\\ y\' = cy+d\\) 後，\\(r\' = \\dfrac{ac}{|ac|} r\\)（只看 \\(a,c\\) 同異號）' }
    ],
    remark: '數B 特別愛考散布圖判讀：\\(r\\) 衡量「線性相關強度」，點全落在水平或鉛直線上時 \\(r\\) 無定義，落在拋物線上 \\(r\\) 可能接近 0。',
    example: '111–115 學測多選常考：將單位從公尺換成公分（\\(a=100\\)），相關係數 \\(r\\) 不變，但迴歸斜率會依比例改變。',
    trap: '把迴歸直線斜率 \\(m\\) 跟相關係數 \\(r\\) 搞混！斜率很大不代表 \\(r\\) 接近 1（可能是 \\(\\sigma_Y \\gg \\sigma_X\\)）。',
    uses: ['g1-d3', 'g1-d2']
  },
  {
    id: 'g1-a2', code: 'A2', kind: 'axm', grade: 'g1', track: 'common', unit: '排列組合',
    name: '加法・乘法原理與取捨原理', en: 'Counting & Inclusion-Exclusion',
    pre: '有限集合 \\(A, B, C\\)',
    conds: [
      { kw: 'if', n: '1', text: '分類互斥用加法；分步驟連續決策用乘法' },
      { kw: '&', n: '2', text: '各條件有重疊時使用取捨原理（排容原理）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(n(A \\cup B) = n(A) + n(B) - n(A \\cap B)\\)' },
      { kw: '&', n: 'b', text: '反面扣除：\\(n(\\text{至少一條件}) = n(U) - n(\\text{皆不滿足})\\)' }
    ],
    remark: '數B 排組最高頻技巧是「分類窮舉＋樹狀圖＋反面扣除」，不要硬套看不懂的公式。',
    example: '求 1 到 100 中不被 2 也不被 3 整除的個數：\\(100 - (50 + 33 - 16) = 33\\)。',
    trap: '用加法分類時「兩類有重疊卻沒扣掉」，或「漏掉其中一類」。',
    uses: []
  },
  {
    id: 'g1-t5', code: 'T5', kind: 'thm', grade: 'g1', track: 'common', unit: '排列組合',
    name: '排列、組合與二項式定理', en: 'Permutations, Combinations & Binomial',
    pre: '非負整數 \\(n \\ge k\\)',
    conds: [
      { kw: 'if', n: '1', text: '有順序取法用 \\(P^n_k = \\dfrac{n!}{(n-k)!}\\)；無順序選取用 \\(C^n_k = \\dfrac{n!}{k!(n-k)!}\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '巴斯卡恆等式：\\(C^n_k + C^n_{k-1} = C^{n+1}_k\\)' },
      { kw: '&', n: 'b', text: '二項式展開：\\((a+b)^n = \\sum_{k=0}^n C^n_k a^{n-k} b^k\\)' }
    ],
    remark: '重複組合（相同物分給不同人）：\\(x_1+\\dots+x_m = n\\) 非負整數解有 \\(H^m_n = C^{m+n-1}_n\\) 組。',
    example: '求 \\((2x - \\dfrac{1}{x})^6\\) 的常數項：一般項 \\(C^6_k (2x)^{6-k}(-x^{-1})^k\\)，令 \\(6-2k=0 \\Rightarrow k=3\\)，係數 \\(-160\\)。',
    trap: '分堆與分給人搞混！把 4 人平分兩組（無編號）要除以 \\(2!\\)，分進甲乙兩組則不除。',
    uses: ['g1-a2']
  },
  {
    id: 'g1-d4', code: 'D4', kind: 'def', grade: 'g1', track: 'common', unit: '機率',
    name: '古典機率與數學期望值', en: 'Classical Probability & Expected Value',
    pre: '樣本空間 \\(S\\) 各基本事件等機率；隨機變數 \\(X\\) 取值 \\(x_i\\) 對應機率 \\(p_i\\)',
    conds: [
      { kw: 'if', n: '1', text: '所有基本事件發生機會均等（同物須視為相異編號）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(P(A) = \\dfrac{n(A)}{n(S)}\\)，且 \\(0 \\le P(A) \\le 1\\)' },
      { kw: '&', n: 'b', text: '期望值 \\(E(X) = \\sum x_i p_i\\)，具線性性 \\(E(aX+b) = aE(X)+b\\)' }
    ],
    remark: '算機率時就算題目說「5 顆相同紅球」，分子分母都把它當作「編號 1–5 相異球」才不會破壞等機率！',
    example: '抽獎袋有 2 紅 3 白，抽 2 球中 1 紅給 100 元，直接用期望值線性性：單球抽紅機率 \\(\\tfrac{2}{5}\\)，抽 2 球期望紅球數 \\(2 \\times \\tfrac{2}{5} = 0.8\\)。',
    trap: '算「投兩顆相同骰子點數和為 7」時，誤以為樣本空間只有 21 種而破壞等機率（正確應視為相異 36 種）。',
    uses: ['g1-t5']
  },
  {
    id: 'g1-d5', code: 'D5', kind: 'def', grade: 'g1', track: 'common', unit: '三角比',
    name: '銳角與廣義角三角比', en: 'Trigonometric Ratios (General Angle)',
    pre: '標準位置角 \\(\\theta\\) 終邊上一點 \\(P(x, y)\\)，\\(r = \\sqrt{x^2+y^2} > 0\\)',
    conds: [
      { kw: 'iff', n: '1', text: '\\(\\sin\\theta = \\dfrac{y}{r},\\quad \\cos\\theta = \\dfrac{x}{r},\\quad \\tan\\theta = \\dfrac{y}{x}\\ (x \\ne 0)\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '平方關係：\\(\\sin^2\\theta + \\cos^2\\theta = 1\\)' },
      { kw: '&', n: 'b', text: '象限正負口訣「一全、二正弦、三正切、四餘弦」；化銳角「奇變偶不變，符號看象限」' }
    ],
    remark: '單位圓 \\(r=1\\) 上任一點即 \\((\\cos\\theta, \\sin\\theta)\\)，這也是後面極坐標與旋轉矩陣的起點。',
    example: '已知 \\(\\sin\\theta = \\dfrac{3}{5}\\) 且 \\(\\theta\\) 在第二象限，立刻畫直角三角形配第二象限負號得 \\(\\cos\\theta = -\\dfrac{4}{5}\\)。',
    trap: '算 \\(\\cos\\theta = \\pm\\sqrt{1-\\sin^2\\theta}\\) 時漏看象限條件，直接取正號導致全錯。',
    uses: ['g1-d2']
  },
  {
    id: 'g1-t6', code: 'T6', kind: 'thm', grade: 'g1', track: 'common', unit: '三角比',
    name: '正弦定理、餘弦定理與三角形面積', en: 'Laws of Sines, Cosines & Area',
    pre: '\\(\\triangle ABC\\) 三邊 \\(a, b, c\\)、對應角 \\(A, B, C\\)、外接圓半徑 \\(R\\)',
    conds: [
      { kw: 'if', n: '1', text: '已知對邊對角或外接圓半徑 \\(\\Rightarrow\\) 用正弦定理' },
      { kw: '&', n: '2', text: '已知兩邊夾角（SAS）或三邊（SSS）\\(\\Rightarrow\\) 用餘弦定理' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(\\dfrac{a}{\\sin A} = \\dfrac{b}{\\sin B} = \\dfrac{c}{\\sin C} = 2R\\)' },
      { kw: '&', n: 'b', text: '\\(c^2 = a^2 + b^2 - 2ab\\cos C\\)；面積 \\(\\Delta = \\dfrac{1}{2}ab\\sin C = \\sqrt{s(s-a)(s-b)(s-c)}\\)' }
    ],
    remark: '106–115 十年學測最受青睞的幾何定理！凡看到圓內接四邊形，對角互補（\\(\\cos C = -\\cos A\\)）立刻對兩邊各用一次餘弦定理。',
    example: '測量題給定兩觀測點距離與仰角／方位角，先找共用邊，用正弦定理求斜邊，再用餘弦求目標距。',
    trap: '用正弦定理反推角度 \\(\\sin B = \\tfrac{1}{2}\\) 時，忘記檢查 \\(B\\) 可能是鈍角 \\(150^\\circ\\)（SSA 兩解情形）。',
    uses: ['g1-d5']
  }
];
