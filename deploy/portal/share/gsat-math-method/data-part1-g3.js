// 第一部分：高三衝刺與數A／數B分流整合（11 條）
window.GSAT_MATH_G3 = [
  {
    id: 'g3-c3', code: 'C3', kind: 'cor', grade: 'g3', track: 'common', unit: '跨單元整合',
    name: '馬可夫鏈與轉移矩陣穩定態', en: 'Markov Chain & Steady State',
    pre: '轉移矩陣 \\(P\\)（每行元素皆非負且每行總和為 1）、狀態向量 \\(X_n\\)',
    conds: [
      { kw: 'if', n: '1', text: '\\(X_{n+1} = P X_n\\)，且 \\(P\\) 或其某次方全為正數（正規）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '長期趨近唯一穩定態 \\(X^*\\)，滿足 \\(P X^* = X^*\\) 與各分量和為 1' },
      { kw: '&', n: 'b', text: '二階特例 \\(P=\\begin{pmatrix} 1-a & b \\\\ a & 1-b \\end{pmatrix}\\) 穩定態直接為 \\((\\dfrac{b}{a+b},\\ \\dfrac{a}{a+b})^T\\)' }
    ],
    remark: '學測常把品牌市占率、天氣變化、學生選課轉移包成素養題；先畫狀態轉移箭頭圖再填每行（切記「由上欄轉到左列」）。',
    example: '甲品牌續購率 0.7、乙轉甲 0.2，則 \\(a=0.3, b=0.2\\)，長期市占率甲占 \\(\\dfrac{0.2}{0.5}=40\\%\\)、乙占 \\(60\\%\\)。',
    trap: '把「列和為 1」當成轉移矩陣（台灣課綱統一採「行向量右乘」，故必是「每行和為 1」）。',
    uses: ['g2-d10', 'g2-t12']
  },
  {
    id: 'g3-t14', code: 'T14', kind: 'thm', grade: 'g3', track: 'a', unit: '數A空間幾何',
    name: '空間點對平面投影・對稱點與最短折線', en: '3D Projection, Reflection & Shortest Path',
    pre: '點 \\(P(x_0,y_0,z_0)\\) 與平面 \\(E: ax+by+cz=d\\)（法向量 \\(\\vec{n}=(a,b,c)\\)）',
    conds: [
      { kw: 'if', n: '1', text: '令參數 \\(t = -\\dfrac{ax_0+by_0+cz_0-d}{a^2+b^2+c^2}\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '投影點 \\(H = P + t\\vec{n}\\)；對稱點 \\(P\' = P + 2t\\vec{n}\\)' },
      { kw: '&', n: 'b', text: '同側兩點 \\(A, B\\) 經平面 \\(E\\) 反射最短折線長 \\(= \\overline{A\' B}\\)' }
    ],
    remark: '記法超簡單：把點代入平面除以法向量長平方加負號就是 \\(t\\)，投影走 \\(1t\\)、對稱走 \\(2t\\)！',
    example: '求 \\(P(1,2,3)\\) 對平面 \\(x+2y+2z=2\\) 的投影點：\\(t = -\\dfrac{1+4+6-2}{1+4+4} = -1\\)，故 \\(H=(0,0,1)\\)、\\(P\'=(-1,-2,-1)\\)。',
    trap: '忘記公式裡的負號，或把兩點已在平面「異側」的題目誤做對稱（異側直接連直線即可）。',
    uses: ['g2-t11', 'g2-l4']
  },
  {
    id: 'g3-c4', code: 'C4', kind: 'cor', grade: 'g3', track: 'a', unit: '數A空間幾何',
    name: '三垂線定理與兩面角快速求法', en: 'Three Perpendiculars & Dihedral Angle',
    pre: '點 \\(A\\) 在平面 \\(E\\) 外，\\(AB \\perp E\\) 於 \\(B\\)，直線 \\(L \\subset E\\)',
    conds: [
      { kw: 'if', n: '1', text: '過 \\(B\\) 作 \\(BC \\perp L\\) 於 \\(C\\)（平面內垂直）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '必有 \\(AC \\perp L\\)（空間斜線亦垂直 \\(L\\)）' },
      { kw: '&', n: 'b', text: '\\(\\angle ACB\\) 即為斜面與底面 \\(E\\) 的兩面角，\\(\\cos\\theta = \\dfrac{\\overline{BC}}{\\overline{AC}}\\)（面積投影 \\(\\Delta_{\\text{影}} = \\Delta_{\\text{原}}\\cos\\theta\\)）' }
    ],
    remark: '遇到正四面體、金字塔或摺紙立體題，三垂線與面積投影法比硬建坐標快三倍。',
    example: '正四面體相鄰兩面夾角 \\(\\theta\\)：高落於底面重心，中線 2:1 分割，故 \\(\\cos\\theta = \\dfrac{1}{3}\\)。',
    trap: '沒有從「垂足 \\(B\\)」作垂直交線 \\(L\\) 就隨便找一角當兩面角。',
    uses: ['g2-t11', 'g1-t6']
  },
  {
    id: 'g3-l5', code: 'L5', kind: 'lem', grade: 'g3', track: 'a', unit: '數A矩陣幾何',
    name: '線性變換面積倍率與複合順序', en: 'Area Scaling & Composite Order',
    pre: '二階線性變換矩陣 \\(A, B\\) 作用於平面區域 \\(\\Omega\\)',
    conds: [
      { kw: 'if', n: '1', text: '先施以 \\(A\\) 再施以 \\(B\\)，對應複合矩陣 \\(M = BA\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '變換後面積 \\(= |\\det(M)| \\times \\text{原面積} = |\\det(B)||\\det(A)|\\text{原面積}\\)' },
      { kw: '&', n: 'b', text: '線性變換保持原點不變、直線仍映成直線、平行線仍平行、線段比例不變' }
    ],
    remark: '推移矩陣 \\(\\begin{pmatrix} 1 & k \\\\ 0 & 1 \\end{pmatrix}\\) 的行列式為 1，所以面積不變；旋轉與鏡射面積也不變！',
    example: '單位圓經矩陣 \\(A\\) 變換成橢圓，不必硬求橢圓方程，面積直接是 \\(\\pi |\\det(A)|\\)。',
    trap: '先做 \\(A\\) 再做 \\(B\\) 寫成 \\(AB\\)（順序寫反！應該由右往左作用，即 \\(BA\\vec{x}\\)）。',
    uses: ['g2-t13', 'g2-l3']
  },
  {
    id: 'g3-d11', code: 'D11', kind: 'def', grade: 'g3', track: 'b', unit: '數B專屬',
    name: '圓錐截痕四類曲線判別', en: 'Conic Sections Classification',
    pre: '直圓錐面母線與軸夾角為 \\(\\alpha\\)；不過頂點的截平面與軸夾角為 \\(\\beta\\)',
    conds: [
      { kw: 'if', n: '1', text: '比較平面傾角與母線傾角（或與底面夾角）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '\\(\\beta = 90^\\circ\\)（垂直軸）\\(\\Rightarrow\\) 圓；\\(\\alpha < \\beta < 90^\\circ\\) \\(\\Rightarrow\\) 橢圓' },
      { kw: '&', n: 'b', text: '\\(\\beta = \\alpha\\)（平行母線）\\(\\Rightarrow\\) 拋物線；\\(0 \\le \\beta < \\alpha\\)（切兩錐）\\(\\Rightarrow\\) 雙曲線' }
    ],
    remark: '114 數B 單選 5 與 115 數B 多選 11（立燈燈罩光影）連兩年必考！只要記住「平行母線＝拋物線」當分界點就不會搞混。',
    example: '斜放的手電筒光束（直圓錐面）照在水平地面：若有一條邊緣光線剛好平行地面，地面光影邊緣就是拋物線；光束全落地面則為橢圓。',
    trap: '把「與軸夾角」和「與底面夾角」看反！建議直接畫剖面直角三角形比斜度。',
    uses: ['g1-d5']
  },
  {
    id: 'g3-t15', code: 'T15', kind: 'thm', grade: 'g3', track: 'b', unit: '數B專屬',
    name: '球面經緯度、緯度圈半徑與大圓弧長', en: 'Spherical Coordinates & Great Circle',
    pre: '地球視為半徑 \\(R\\) 的球體；點 \\(P\\) 位於緯度 \\(\\theta\\)（北緯／南緯）、經度 \\(\\phi\\)',
    conds: [
      { kw: 'if', n: '1', text: '同經線兩點或同大圓兩點，球心夾角為 \\(\\Delta\\)（弧度）' },
      { kw: '&', n: '2', text: '同緯線兩點（緯度 \\(\\theta\\)），經度差為 \\(\\Delta\\phi\\)' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '大圓弧長（球面最短航線）\\(= R \\Delta\\)；緯度 \\(\\theta\\) 圈半徑 \\(r = R\\cos\\theta\\)' },
      { kw: '&', n: 'b', text: '沿同緯線航行距離 \\(= (R\\cos\\theta)\\Delta\\phi\\)，必大於兩點間大圓最短距' }
    ],
    remark: '113–114 數B 經典跨地理素養題！北緯 \\(60^\\circ\\) 緯線圈半徑剛好是赤道的一半（\\(\\cos 60^\\circ = \\tfrac{1}{2}\\)）。',
    example: '在北緯 \\(60^\\circ\\) 上由東經 \\(0^\\circ\\) 飛到東經 \\(180^\\circ\\)：沿緯線長 \\(\\tfrac{1}{2}\\pi R\\)，但穿過北極點大圓（夾角 \\(60^\\circ\\)）只要 \\(\\tfrac{1}{3}\\pi R\\) 更短！',
    trap: '算同緯線距離時直接乘地球半徑 \\(R\\)，忘記先乘 \\(\\cos\\theta\\) 縮成緯度圈半徑。',
    uses: ['g2-d6', 'g1-t6']
  },
  {
    id: 'g3-t16', code: 'T16', kind: 'thm', grade: 'g3', track: 'b', unit: '數B專屬',
    name: '單點透視法、消失點與畫面投影', en: 'One-Point Perspective & Vanishing Point',
    pre: '視點（眼睛）在畫布前方，空間中一組互相平行且不平行畫布的直線',
    conds: [
      { kw: 'if', n: '1', text: '空間直線垂直於畫布（如前後延伸的鐵軌、走廊）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '所有該方向平行線在畫布上必交於同一個「消失點 \\(V\\)」' },
      { kw: '&', n: 'b', text: '平行於畫布的線段投影後仍平行，長度與「視點到物件深度」成反比（相似三角形比例）' }
    ],
    remark: '114 數B 單選 7、115 數B 選填高鑑別度魔王題！解法就是「畫側視圖＋找消失點＋用相似三角形列比例」。',
    example: '走廊地面等距地磚在畫布上的投影會越遠越密：連向消失點 \\(V\\) 並利用對角線交點可作圖定位下一塊磚。',
    trap: '以為空間等距的兩點投影到畫布上還是等距（近大遠小，必須用相似比或直線參數算）。',
    uses: ['g1-d2', 'g2-d8']
  },
  {
    id: 'g3-c5', code: 'C5', kind: 'cor', grade: 'g3', track: 'b', unit: '數B專屬',
    name: '按比例成長、週期規律與生活圖表建模', en: 'Proportional Growth & Data Modeling',
    pre: '題目給出實測數據表、折線圖、長條圖或生活規則（分期、費率、燈號週期）',
    conds: [
      { kw: 'if', n: '1', text: '相鄰項差近似定值 \\(\\Rightarrow\\) 線性／等差；相鄰項比近似定值 \\(\\Rightarrow\\) 指數／等比' },
      { kw: '&', n: '2', text: '取對數後呈直線（半對數圖）\\(\\Rightarrow\\) 必為指數成長模型' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '用 2–3 組乾淨端點反推係數，再帶回中間值驗證誤差' },
      { kw: '&', n: 'b', text: '估計類選項善用「上下界夾擠」與單位換算，不必精算到小數第四位' }
    ],
    remark: '數B 的核心精神是「用直觀建模與合理估算解題」，看清圖表座標軸單位（是否取過 \\(\\log\\) 或單位為千元）就贏一半。',
    example: '題目給定「縱軸為 \\(\\log y\\)、橫軸為 \\(t\\)」的直線斜率 0.3，代表每過 1 單位 \\(y\\) 變成 \\(10^{0.3} \\approx 2\\) 倍。',
    trap: '沒看清座標軸起點不是 0 或縱軸是對數刻度，直接拿直尺量視覺高度比較倍數。',
    uses: ['g2-c2', 'g1-t4', 'g2-d6']
  },
  {
    id: 'g3-l6', code: 'L6', kind: 'lem', grade: 'g3', track: 'common', unit: '跨單元整合',
    name: '跨單元轉譯法：幾何坐標化與代數幾何化', en: 'Algebra-Geometry Translation',
    pre: '遇到卡關的綜合幾何題或高次代數極值題',
    conds: [
      { kw: 'if', n: '1', text: '純幾何條件多直角／對稱軸 \\(\\Rightarrow\\) 建直角坐標系（幾何坐標化）' },
      { kw: '&', n: '2', text: '代數出現 \\(\\sqrt{(x-a)^2+(y-b)^2}\\) 或 \\(\\dfrac{y-b}{x-a}\\) \\(\\Rightarrow\\) 轉距離或斜率（代數幾何化）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '幾何題可改用向量內積、點線距或行列式暴力破關' },
      { kw: '&', n: 'b', text: '方程式實根個數問題一律轉成「兩函數圖形交點個數」' }
    ],
    remark: '114–115 數A 幾何占比逾五成，卡關超過 90 秒立刻「坐標化」是最穩的保命開關。',
    example: '問 \\(\\sin x = \\dfrac{x}{10}\\) 有幾個實根：不必解方程，畫 \\(y=\\sin x\\) 與直線 \\(y=\\dfrac{x}{10}\\)（過 \\((10,1)\\)）數交點即可。',
    trap: '畫圖數交點時漏畫負半軸 \\(x < 0\\) 的對稱交點，或沒標出 \\(x=\\pi \\approx 3.14\\) 的刻度位置。',
    uses: ['g1-t2', 'g2-t9', 'g2-t11']
  },
  {
    id: 'g3-c6', code: 'C6', kind: 'cor', grade: 'g3', track: 'common', unit: '考場推論',
    name: '多選題「反例舉證」與極端值檢驗法', en: 'Counterexample & Boundary Test',
    pre: '學測多選題（每題 5 分，錯 1 選項扣 2 分、錯 2 選項扣 4 分）',
    conds: [
      { kw: 'if', n: '1', text: '選項出現「必」「恆」「所有」「任意」等全稱字眼' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '先代特殊值（\\(0, 1, -1\\)、單位矩陣、零向量、等腰直角三角形）找反例，找到一個即刪' },
      { kw: '&', n: 'b', text: '選項間常有互斥或因果關係（如選了 (2) 就推得 (4)），互相驗證防漏選' }
    ],
    remark: '多選題最怕「想太多以為對」，用最簡單的特例測 10 秒往往直接秒殺錯誤選項。',
    example: '判斷「若 \\(AB=O\\) 則 \\(A=O\\) 或 \\(B=O\\)」：立刻代 \\(A=\\begin{pmatrix}1&0\\\\0&0\\end{pmatrix}, B=\\begin{pmatrix}0&0\\\\0&1\\end{pmatrix}\\) 得反例，秒刪。',
    trap: '代入特例成立就以為「恆成立」；特例只能「推翻」全稱命題，不能「證明」它恆成立。',
    uses: ['g2-d10', 'g3-l6']
  },
  {
    id: 'g3-c7', code: 'C7', kind: 'cor', grade: 'g3', track: 'common', unit: '混合非選',
    name: '混合非選題「條件列點 → 引理 → 結論」規範', en: 'Constructed-Response Writing Spec',
    pre: '學測第 18–20 題混合題組（含手寫計算／說明／證明題）',
    conds: [
      { kw: 'if', n: '1', text: '閱卷老師採「步驟給分制」（列對關鍵式與定理即拿部分分）' }
    ],
    res: [
      { kw: 'then', n: 'a', text: '固定三段格式：① 寫出題給條件與符號假設 → ② 指明所用定理並代入 → ③ 明確標示最終答案與單位' },
      { kw: '&', n: 'b', text: '第 (1) 小題通常是第 (2)(3) 小題的引導鋪路，卡關時回頭看前一小題結論' }
    ],
    remark: '114、115 學測混合題皆採「由淺入深」設計；就算最後算錯數字，只要前面定理列式清楚也能拿到 60% 以上步驟分！',
    example: '證明空間兩線垂直：寫出「令 \\(\\vec{v}_1=(...),\\ \\vec{v}_2=(...)\\)，計算 \\(\\vec{v}_1\\cdot\\vec{v}_2 = 0\\)，故兩線垂直」即滿分。',
    trap: '只在計算紙算完把最後數字抄上答題卷，若數字算錯直接 0 分；或字寫超出格線掃描被裁切。',
    uses: ['g3-l6', 'g3-t14', 'g3-t15']
  }
];
