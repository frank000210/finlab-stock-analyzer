// 第一部分：高二必修核心（16 條：三角函數、指對數、平面向量、空間向量與平面直線、條件機率、矩陣）
window.GSAT_MATH_G2 = [
  {
    id: 'g2-d6', code: 'D6', kind: 'def', grade: 'g2', track: 'common', unit: '三角函數',
    name: '弧度制、扇形公式與三角函數週期', en: 'Radians, Sector & Period',
    pre: '圓半徑 \\(r\\)、圓心角 \\(\\theta\\)（弧度）；函數 \\(y = A\\sin(\\omega x + \\phi) + k\\)',
    conds: [
      { kw: 'iff', n: '1', text: '\\(\\pi\\text{ rad} = 180^\\circ\\)，\\(1\\text{ rad} \\approx 57.3^\\circ\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '扇形弧長 \\(s = r\\theta\\)、扇形面積 \\(K = \\dfrac{1}{2}r^2\\theta = \\dfrac{1}{2}rs\\)' },
      { kw: '&', n: 'b', text: '振幅 \\(|A|\\)、週期 \\(T = \\dfrac{2\\pi}{|\\omega|}\\)、值域 \\([k-|A|,\\ k+|A|]\\)' }
    ],
    remark: '數B 必考潮汐、摩天輪、規律閃燈等週期波形圖判讀：先看波峰與波谷定 \\(k\\) 與 \\(A\\)，再看兩波峰間距定 \\(T\\)。',
    example: '摩天輪直徑 40 公尺、12 分鐘轉一圈、最低點離地 2 公尺，則 \\(k=22,\\ A=20,\\ \\omega=\\tfrac{2\\pi}{12}=\\tfrac{\\pi}{6}\\)。',
    trap: '把角度 \\(60^\\circ\\) 直接代入 \\(s=r\\theta\\)，忘記先換成弧度 \\(\\dfrac{\\pi}{3}\\)。',
    uses: ['g1-d5']
  },
  {
    id: 'g2-t7', code: 'T7', kind: 'thm', grade: 'g2', track: 'a', unit: '三角函數',
    name: '和差角、倍角與半角公式', en: 'Sum-Difference & Double-Angle',
    pre: '任意角 \\(\\alpha, \\beta\\)',
    conds: [
      { kw: 'if', n: '1', text: '求非特殊角（如 \\(15^\\circ, 75^\\circ\\)）或兩角和差之三角值' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(\\sin(\\alpha\\pm\\beta)=\\sin\\alpha\\cos\\beta\\pm\\cos\\alpha\\sin\\beta\\)；\\(\\cos(\\alpha\\pm\\beta)=\\cos\\alpha\\cos\\beta\\mp\\sin\\alpha\\sin\\beta\\)' },
      { kw: '&', n: 'b', text: '\\(\\sin 2\\theta = 2\\sin\\theta\\cos\\theta\\)；\\(\\cos 2\\theta = \\cos^2\\theta-\\sin^2\\theta = 2\\cos^2\\theta-1 = 1-2\\sin^2\\theta\\)' }
    ],
    remark: '降次公式 \\(\\sin^2\\theta = \\dfrac{1-\\cos 2\\theta}{2}\\)、\\(\\cos^2\\theta = \\dfrac{1+\\cos 2\\theta}{2}\\) 是把二次三角式轉線性求極值的鑰匙。',
    example: '數A 看到 \\(\\sin x + \\cos x = \\tfrac{1}{2}\\) 求 \\(\\sin 2x\\)，直接兩邊平方：\\(1 + \\sin 2x = \\tfrac{1}{4} \\Rightarrow \\sin 2x = -\\tfrac{3}{4}\\)。',
    trap: '\\(\\cos(\\alpha+\\beta)\\) 中間是「減號」而非加號；套半角開根號時忘記看 \\(\\dfrac{\\theta}{2}\\) 所在象限。',
    uses: ['g1-d5', 'g2-d6']
  },
  {
    id: 'g2-l2', code: 'L2', kind: 'lem', grade: 'g2', track: 'a', unit: '三角函數',
    name: '正餘弦函數疊合與區間極值', en: 'Harmonic Addition (Superposition)',
    pre: '\\(f(x) = a\\sin x + b\\cos x\\)，其中 \\(a, b \\in \\mathbb{R}\\) 不全為 0',
    conds: [
      { kw: 'if', n: '1', text: '提出 \\(R = \\sqrt{a^2+b^2}\\)，令 \\(\\cos\\phi = \\dfrac{a}{R},\\ \\sin\\phi = \\dfrac{b}{R}\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(a\\sin x + b\\cos x = \\sqrt{a^2+b^2}\\sin(x + \\phi)\\)' },
      { kw: '&', n: 'b', text: '若 \\(x\\) 無限制，最大值 \\(\\sqrt{a^2+b^2}\\)、最小值 \\(-\\sqrt{a^2+b^2}\\)' }
    ],
    remark: '若題目有限制 \\(x\\) 範圍（如 \\(0 \\le x \\le \\tfrac{\\pi}{2}\\)），必先畫出 \\(x+\\phi\\) 的角度扇形區間再讀出 \\(\\sin\\) 最大最小值！',
    example: '求 \\(\\sqrt{3}\\sin x + \\cos x\\) 在 \\(0 \\le x \\le \\tfrac{\\pi}{2}\\) 的極值：化為 \\(2\\sin(x+\\tfrac{\\pi}{6})\\)，角度落在 \\([\\tfrac{\\pi}{6}, \\tfrac{2\\pi}{3}]\\)，極值為 2 與 1。',
    trap: '題目明明限制了 \\(x\\) 範圍，卻直接把 \\(\\pm\\sqrt{a^2+b^2}\\) 當答案。',
    uses: ['g2-t7']
  },
  {
    id: 'g2-d7', code: 'D7', kind: 'def', grade: 'g2', track: 'common', unit: '指對數',
    name: '指數與對數函數定義及圖形對稱', en: 'Exponential & Logarithmic Functions',
    pre: '底數 \\(a > 0,\\ a \\ne 1\\)；真數 \\(x > 0\\)',
    conds: [
      { kw: 'iff', n: '1', text: '\\(y = \\log_a x \\iff a^y = x\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(a > 1\\) 嚴格遞增；\\(0 < a < 1\\) 嚴格遞減（解不等式要變號！）' },
      { kw: '&', n: 'b', text: '\\(y=a^x\\) 與 \\(y=\\log_a x\\) 圖形對稱於直線 \\(y = x\\)' }
    ],
    remark: '\\(y=a^x\\) 恆過 \\((0,1)\\) 且凹口向上；\\(y=\\log_a x\\) 恆過 \\((1,0)\\)。比大小常靠凹凸性與切線判別。',
    example: '解 \\(\\log_{0.5}(x-1) > -2\\)：底數小於 1 須變號，得 \\(0 < x-1 < (0.5)^{-2} = 4 \\Rightarrow 1 < x < 5\\)。',
    trap: '解對數方程式或不等式忘記補上「真數 \\(> 0\\)」的限制，多出增根！',
    uses: []
  },
  {
    id: 'g2-t8', code: 'T8', kind: 'thm', grade: 'g2', track: 'common', unit: '指對數',
    name: '對數律、換底公式與首尾數估算', en: 'Logarithm Laws & Digit Estimation',
    pre: '\\(a, b, c, x, y > 0\\) 且底數不為 1',
    conds: [
      { kw: 'if', n: '1', text: '常用近似值：\\(\\log 2 \\approx 0.3010,\\ \\log 3 \\approx 0.4771,\\ \\log 7 \\approx 0.8451\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(\\log_a(xy)=\\log_a x + \\log_a y\\)；\\(\\log_a x^k = k\\log_a x\\)；\\(\\log_a b = \\dfrac{\\log_c b}{\\log_c a}\\)' },
      { kw: '&', n: 'b', text: '若 \\(\\log N = n + \\alpha\\ (n\\in\\mathbb{Z},\\ 0\\le\\alpha<1)\\)，\\(n\\ge 0\\) 為 \\(n+1\\) 位數，首位數字由 \\(10^\\alpha\\) 定' }
    ],
    remark: '科學記號 \\(N = M \\times 10^n\\) 兩邊取 \\(\\log\\) 就是首數 \\(n\\) 加尾數 \\(\\log M\\)，不用死背口訣。',
    example: '估計 \\(3^{20}\\) 幾位數：\\(\\log 3^{20} = 20 \\times 0.4771 = 9.542\\)，首數 9 表 10 位數；尾數 0.542 介於 \\(\\log 3\\) 與 \\(\\log 4\\) 之間，首位為 3。',
    trap: '把 \\(\\log(x+y)\\) 誤拆成 \\(\\log x + \\log y\\)，或對負數 \\(\\log N = -2.3\\) 誤以為首數是 \\(-2\\)（正確應為 \\(-3 + 0.7\\)）。',
    uses: ['g2-d7']
  },
  {
    id: 'g2-c2', code: 'C2', kind: 'cor', grade: 'g2', track: 'common', unit: '指對數',
    name: '指數成長・衰減與半衰期模型', en: 'Exponential Growth & Decay',
    pre: '初始量 \\(P_0 > 0\\)、成長率 \\(r\\)、時間 \\(t\\)',
    conds: [
      { kw: 'if', n: '1', text: '每單位時間固定倍率成長／衰減，或對數刻度（如地震規模、分貝、pH 值）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(P(t) = P_0 (1+r)^t\\)；半衰期 \\(T\\) 模型 \\(P(t) = P_0 (\\tfrac{1}{2})^{t/T}\\)' },
      { kw: '&', n: 'b', text: '求時間 \\(t\\) 一律兩邊取常用對數 \\(\\log\\) 化為線性方程' }
    ],
    remark: '106–115 學測數A、數B 共考超過 10 題！常見情境：芮氏地震能量差 \\(10^{1.5\\Delta M}\\)、分貝 \\(10\\log(I/I_0)\\)、碳-14 測年。',
    example: '年報酬率 6% 複利翻倍要幾年？解 \\(1.06^t = 2 \\Rightarrow t = \\dfrac{\\log 2}{\\log 1.06} \\approx 11.9\\) 年（72 法則估 12 年）。',
    trap: '地震規模差 2 級誤以為能量差 2 倍或 100 倍（每差 1 級能量約差 \\(\\sqrt{1000} \\approx 31.6\\) 倍，差 2 級為 1000 倍）。',
    uses: ['g2-t8', 'g1-a1']
  },
  {
    id: 'g2-d8', code: 'D8', kind: 'def', grade: 'g2', track: 'common', unit: '平面向量',
    name: '平面向量線性組合與分點公式', en: 'Linear Combination & Section Formula',
    pre: '不共線向量 \\(\\vec{u}, \\vec{v}\\)；點 \\(P\\) 在線段 \\(AB\\) 上且 \\(\\overline{AP}:\\overline{PB} = m:n\\)',
    conds: [
      { kw: 'if', n: '1', text: '任一平面向量皆可唯一寫成 \\(\\vec{w} = x\\vec{u} + y\\vec{v}\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '分點公式：\\(\\overrightarrow{OP} = \\dfrac{n}{m+n}\\overrightarrow{OA} + \\dfrac{m}{m+n}\\overrightarrow{OB}\\)' },
      { kw: '&', n: 'b', text: '三點 \\(A, B, P\\) 共線 \\(\\iff \\overrightarrow{OP} = x\\overrightarrow{OA} + y\\overrightarrow{OB}\\) 且 \\(x + y = 1\\)' }
    ],
    remark: '係數和 \\(x+y\\) 是數A 黃金工具：\\(x\\ge 0, y\\ge 0, x+y \\le 1\\) 掃出 \\(\\triangle OAB\\) 內部；外分點公式仍是 \\(x+y=1\\) 但一正一負。',
    example: '給 \\(\\overrightarrow{AP} = \\tfrac{1}{3}\\overrightarrow{AB} + \\tfrac{1}{2}\\overrightarrow{AC}\\)，延長 \\(AP\\) 交 \\(BC\\) 於 \\(D\\)，把係數和 \\(\\tfrac{5}{6}\\) 縮放為 1 即得 \\(\\overrightarrow{AD} = \\tfrac{2}{5}\\overrightarrow{AB} + \\tfrac{3}{5}\\overrightarrow{AC}\\)。',
    trap: '分點公式分子把 \\(m, n\\) 寫反（口訣：交叉乘，離誰遠就乘誰的比例）。',
    uses: ['g1-d2']
  },
  {
    id: 'g2-t9', code: 'T9', kind: 'thm', grade: 'g2', track: 'common', unit: '平面向量',
    name: '平面向量內積、正射影與柯西不等式', en: 'Dot Product, Projection & Cauchy-Schwarz',
    pre: '向量 \\(\\vec{a}=(a_1,a_2),\\ \\vec{b}=(b_1,b_2)\\)，夾角 \\(\\theta\\)',
    conds: [
      { kw: 'if', n: '1', text: '\\(\\vec{a}\\cdot\\vec{b} = |\\vec{a}||\\vec{b}|\\cos\\theta = a_1 b_1 + a_2 b_2\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '垂直 \\(\\iff \\vec{a}\\cdot\\vec{b} = 0\\)；\\(\\vec{a}\\) 在 \\(\\vec{b}\\) 上正射影 \\(= \\dfrac{\\vec{a}\\cdot\\vec{b}}{|\\vec{b}|^2}\\vec{b}\\)' },
      { kw: '&', n: 'b', text: '柯西不等式：\\((a_1^2+a_2^2)(b_1^2+b_2^2) \\ge (a_1 b_1 + a_2 b_2)^2\\)，等號成立 \\(\\iff \\vec{a}\\parallel\\vec{b}\\)' }
    ],
    remark: '大考中心統計平面向量平均答對率僅約 29%！關鍵是把「長度平方」換成「自己點乘自己」：\\(|\\vec{a}+\\vec{b}|^2 = |\\vec{a}|^2 + 2\\vec{a}\\cdot\\vec{b} + |\\vec{b}|^2\\)。',
    example: '已知 \\(x^2+y^2=25\\)，求 \\(3x+4y\\) 最大值：由柯西 \\((x^2+y^2)(3^2+4^2) \\ge (3x+4y)^2\\)，得最大值 25。',
    trap: '算正射影時分母少寫平方（寫成 \\(|\\vec{b}|\\) 而非 \\(|\\vec{b}|^2\\)），或把正射影「向量」和正射影「長」搞混。',
    uses: ['g2-d8', 'g1-t6']
  }
];
// 第一部分：高二必修核心（下半 8 條：L3–T13）
window.GSAT_MATH_G2 = window.GSAT_MATH_G2.concat([
  {
    id: 'g2-l3', code: 'L3', kind: 'lem', grade: 'g2', track: 'a', unit: '平面向量',
    name: '二階行列式、面積公式與克拉瑪', en: '2x2 Determinant, Area & Cramer',
    pre: '向量 \\(\\vec{a}=(a_1,a_2),\\ \\vec{b}=(b_1,b_2)\\)；方程組 \\(a_1 x+b_1 y=c_1,\\ a_2 x+b_2 y=c_2\\)',
    conds: [
      { kw: 'if', n: '1', text: '定義 \\(\\Delta = a_1 b_2 - a_2 b_1\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '兩向量所張平行四邊形面積 \\(= |a_1 b_2 - a_2 b_1|\\)（三角形除以 2）' },
      { kw: '&', n: 'b', text: '\\(\\Delta \\ne 0\\) 恰有一解 \\(x=\\tfrac{\\Delta_x}{\\Delta},\\ y=\\tfrac{\\Delta_y}{\\Delta}\\)；\\(\\Delta=0\\) 須檢查 \\(\\Delta_x, \\Delta_y\\) 分辨重合或平行' }
    ],
    remark: '行列式把任一列乘倍數加到另一列，值不變；兩列互換變號。',
    example: '給三角形三頂點坐標求面積：任取兩邊向量做二階行列式取絕對值再除以 2，10 秒算完。',
    trap: '算三角形面積忘記除以 2，或忘記加絕對值算出負面積。',
    uses: ['g2-t9']
  },
  {
    id: 'g2-d9', code: 'D9', kind: 'def', grade: 'g2', track: 'a', unit: '空間向量',
    name: '空間向量坐標與外積定義', en: '3D Vectors & Cross Product',
    pre: '空間向量 \\(\\vec{a}=(a_1,a_2,a_3),\\ \\vec{b}=(b_1,b_2,b_3)\\)',
    conds: [
      { kw: 'iff', n: '1', text: '\\(\\vec{a}\\times\\vec{b} = (a_2 b_3 - a_3 b_2,\\ a_3 b_1 - a_1 b_3,\\ a_1 b_2 - a_2 b_1)\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(\\vec{a}\\times\\vec{b}\\) 同時垂直 \\(\\vec{a}\\) 與 \\(\\vec{b}\\)（方向依右手定則）' },
      { kw: '&', n: 'b', text: '\\(|\\vec{a}\\times\\vec{b}| = |\\vec{a}||\\vec{b}|\\sin\\theta =\\) 所張平行四邊形面積' }
    ],
    remark: '算完外積立刻做「驗算」：把結果與 \\(\\vec{a}, \\vec{b}\\) 各做一次內積，都等於 0 才繼續往下算！',
    example: '115 數A 混合題核心：已知平面上三點求法向量，直接取 \\(\\overrightarrow{AB}\\times\\overrightarrow{AC}\\) 並約成最簡整數比。',
    trap: '外積不符合交換律（\\(\\vec{b}\\times\\vec{a} = -\\vec{a}\\times\\vec{b}\\)），算中間分量時最容易少負號。',
    uses: ['g2-t9', 'g2-l3']
  },
  {
    id: 'g2-t10', code: 'T10', kind: 'thm', grade: 'g2', track: 'a', unit: '空間向量',
    name: '三階行列式與平行六面體體積', en: '3x3 Determinant & Volume',
    pre: '空間三向量 \\(\\vec{a}, \\vec{b}, \\vec{c}\\)',
    conds: [
      { kw: 'if', n: '1', text: '計算純量三重積 \\(\\vec{a}\\cdot(\\vec{b}\\times\\vec{c}) = \\det[\\vec{a},\\vec{b},\\vec{c}]\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '平行六面體體積 \\(V = |\\vec{a}\\cdot(\\vec{b}\\times\\vec{c})|\\)；四面體體積 \\(= \\dfrac{1}{6}V\\)' },
      { kw: '&', n: 'b', text: '三向量共平面 \\(\\iff \\det[\\vec{a},\\vec{b},\\vec{c}] = 0\\)' }
    ],
    remark: '若三向量有兩條互相垂直，優先先算那兩條的外積，計算量少一半。',
    example: '115 數A 空間向量題考四面體體積與高：先用三重積算體積，再除以底面 \\(\\tfrac{1}{2}|\\vec{b}\\times\\vec{c}|\\) 得高。',
    trap: '四面體體積忘記乘 \\(\\dfrac{1}{6}\\)（底面積 \\(\\tfrac{1}{2}\\) 乘錐體 \\(\\tfrac{1}{3}\\)）。',
    uses: ['g2-d9']
  },
  {
    id: 'g2-t11', code: 'T11', kind: 'thm', grade: 'g2', track: 'a', unit: '空間平面直線',
    name: '空間平面方程式、法向量與點面距', en: 'Planes, Normals & Distance',
    pre: '過點 \\(P_0(x_0,y_0,z_0)\\)、法向量 \\(\\vec{n}=(a,b,c)\\) 的平面 \\(E\\)；外部點 \\(P(x_1,y_1,z_1)\\)',
    conds: [
      { kw: 'iff', n: '1', text: '\\(E: a(x-x_0)+b(y-y_0)+c(z-z_0)=0\\)（即 \\(ax+by+cz=d\\)）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '點到平面距離：\\(d(P,E) = \\dfrac{|ax_1+by_1+cz_1-d|}{\\sqrt{a^2+b^2+c^2}}\\)' },
      { kw: '&', n: 'b', text: '兩平面夾角 \\(\\theta\\) 滿足 \\(\\cos\\theta = \\pm\\dfrac{\\vec{n}_1\\cdot\\vec{n}_2}{|\\vec{n}_1||\\vec{n}_2|}\\)（銳角取正）' }
    ],
    remark: '這條與二維點線距 T2 結構完全對稱！兩平面交線的方向向量必為 \\(\\vec{n}_1 \\times \\vec{n}_2\\)。',
    example: '求過三點平面：先用外積求 \\(\\vec{n}\\)，代入任一點求常數項 \\(d\\)，最後把另外兩點代入驗算。',
    trap: '把平面法向量 \\((a,b,c)\\) 誤當作平面上的方向向量，或忘記兩平面交角有銳角、鈍角兩解。',
    uses: ['g2-d9', 'g1-t2']
  },
  {
    id: 'g2-l4', code: 'L4', kind: 'lem', grade: 'g2', track: 'a', unit: '空間平面直線',
    name: '空間直線參數式與歪斜線距離', en: '3D Line Parametric Form & Skew Lines',
    pre: '過 \\(P_0(x_0,y_0,z_0)\\)、方向向量 \\(\\vec{v}=(l,m,n)\\) 的直線 \\(L\\)',
    conds: [
      { kw: 'iff', n: '1', text: '參數式 \\(x=x_0+lt,\\ y=y_0+mt,\\ z=z_0+nt\\ (t\\in\\mathbb{R})\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '求直線與平面交點：將參數式直接代入平面方程式解唯一 \\(t\\)' },
      { kw: '&', n: 'b', text: '兩歪斜線 \\(L_1, L_2\\) 距離 \\(= \\dfrac{|\\overrightarrow{P_1 P_2}\\cdot(\\vec{v}_1\\times\\vec{v}_2)|}{|\\vec{v}_1\\times\\vec{v}_2|}\\)（公垂方向上的投影長）' }
    ],
    remark: '空間直線只要轉成「參數式」，不管求交點、投影點、對稱點或公垂線段端點都能一次解出來。',
    example: '114–115 數A 常見：給兩條兩面式直線，先各找一點與方向向量，化為參數式再判別相交或歪斜。',
    trap: '設兩條不同直線參數式時都用同一個參數 \\(t\\)，導致聯立錯算（必須分設 \\(t\\) 與 \\(s\\)！）。',
    uses: ['g2-t11', 'g2-t10']
  },
  {
    id: 'g2-t12', code: 'T12', kind: 'thm', grade: 'g2', track: 'common', unit: '條件機率',
    name: '條件機率、獨立事件與貝氏定理', en: 'Conditional Prob., Independence & Bayes',
    pre: '事件 \\(A, B\\) 且 \\(P(B)>0\\)；分割事件 \\(H_1, \\dots, H_k\\)',
    conds: [
      { kw: 'if', n: '1', text: '\\(P(A\\mid B) = \\dfrac{P(A\\cap B)}{P(B)}\\)' },
      { kw: '&', n: '2', text: '\\(A, B\\) 獨立 \\(\\iff P(A\\cap B) = P(A)P(B)\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '乘法定理：\\(P(A\\cap B) = P(B)P(A\\mid B)\\)' },
      { kw: '&', n: 'b', text: '貝氏定理：\\(P(H_i\\mid E) = \\dfrac{P(H_i)P(E\\mid H_i)}{\\sum_j P(H_j)P(E\\mid H_j)}\\)' }
    ],
    remark: '考場遇到醫療快篩、工廠良率、抽箱問題，一律畫「2×2 列聯表」或「樹狀圖」，準確率比硬背公式高一倍。',
    example: '盛行率 1%、快篩靈敏度 90%、偽陽率 5%，呈陽性時真確診機率 \\(= \\dfrac{0.01\\times 0.9}{0.01\\times 0.9 + 0.99\\times 0.05} \\approx 15.4\\%\\)。',
    trap: '把「互斥事件（\\(P(A\\cap B)=0\\)）」與「獨立事件（\\(P(A\\cap B)=P(A)P(B)\\)）」混為一談！',
    uses: ['g1-d4']
  },
  {
    id: 'g2-d10', code: 'D10', kind: 'def', grade: 'g2', track: 'common', unit: '矩陣',
    name: '矩陣乘法、二階反矩陣與聯立方程', en: 'Matrix Multiplication & 2x2 Inverse',
    pre: '二階方陣 \\(A = \\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}\\)，行列式 \\(\\det(A) = ad - bc\\)',
    conds: [
      { kw: 'if', n: '1', text: '矩陣乘法 \\(AB\\) 須左矩陣行數＝右矩陣列數，且一般 \\(AB \\ne BA\\)' },
      { kw: '&', n: '2', text: '\\(\\det(A) = ad - bc \\ne 0\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(A^{-1} = \\dfrac{1}{ad-bc}\\begin{pmatrix} d & -b \\\\ -c & a \\end{pmatrix}\\)（主對角互換、副對角變號）' },
      { kw: '&', n: 'b', text: '\\(AX = B \\iff X = A^{-1}B\\)；且 \\((AB)^{-1} = B^{-1}A^{-1}\\)' }
    ],
    remark: '矩陣乘法沒有消去律（\\(AB=AC\\) 不能直接消 \\(A\\)，除非 \\(A\\) 可逆）；沒有交換律所以 \\((A+B)^2 = A^2+AB+BA+B^2\\)。',
    example: '解矩陣方程 \\(AX = B\\) 時，左乘 \\(A^{-1}\\) 得 \\(X=A^{-1}B\\)；若是 \\(XA=B\\) 則要右乘得 \\(X=BA^{-1}\\)。',
    trap: '求反矩陣忘記除以 \\(\\det(A)\\)，或把 \\(A^{-1}\\) 乘錯邊（左乘變右乘）。',
    uses: ['g2-l3']
  },
  {
    id: 'g2-t13', code: 'T13', kind: 'thm', grade: 'g2', track: 'a', unit: '矩陣',
    name: '二階線性變換（旋轉・鏡射・推移・伸縮）', en: '2D Linear Transformations',
    pre: '點 \\((x,y)\\) 經二階矩陣 \\(M\\) 映至 \\((x\',y\')^T = M(x,y)^T\\)',
    conds: [
      { kw: 'if', n: '1', text: '第一行是 \\((1,0)\\) 變換後的像，第二行是 \\((0,1)\\) 變換後的像' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '逆時針旋轉 \\(\\theta\\)：\\(R(\\theta)=\\begin{pmatrix} \\cos\\theta & -\\sin\\theta \\\\ \\sin\\theta & \\cos\\theta \\end{pmatrix}\\)' },
      { kw: '&', n: 'b', text: '對過原點傾角 \\(\\theta\\) 直線鏡射：\\(\\begin{pmatrix} \\cos 2\\theta & \\sin 2\\theta \\\\ \\sin 2\\theta & -\\cos 2\\theta \\end{pmatrix}\\)' }
    ],
    remark: '記不住矩陣就看「兩基底 \\((1,0)\\) 與 \\((0,1)\\) 被搬到哪裡」，直接當兩行寫出來，永不背錯！',
    example: '114 數A 考矩陣幾何變換：先伸縮再旋轉的複合矩陣是 \\(R(\\theta)S\\)（先做的寫在右邊！）。',
    trap: '鏡射矩陣寫成 \\(\\theta\\) 而非 \\(2\\theta\\)，或把旋轉與鏡射的行列式正負（\\(+1\\) vs \\(-1\\)）搞反。',
    uses: ['g2-d10', 'g2-t7']
  }
]);
