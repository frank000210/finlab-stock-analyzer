window.CHEM_DATA = window.CHEM_DATA || {};
window.CHEM_DATA.g2 = [
  {
    id: 'c-r1', code: 'R1', cls: 'thm', tag: '計量 Reaction R1', name: '莫耳數、亞佛加厥數與氣體莫耳體積', en: 'Mole Conversions & Molar Volume',
    pre: '1 莫耳任何物質皆含 \\(N_A = 6.02\\times 10^{23}\\) 個粒子，是連通質量、粒子數與體積的橋樑',
    conds: ['\\(\\text{if}\\) 已知質量 \\(m\\)（g）與莫耳質量 \\(M\\)（g/mol），或粒子數 \\(N\\)', '\\(\\&\\) 已知標準狀態 STP（\\(0^\\circ\\text{C},\\ 1\\,\\text{atm}\\)）或常溫常壓 NTP（\\(25^\\circ\\text{C},\\ 1\\,\\text{atm}\\)）氣體體積'],
    thens: ['\\(n = \\dfrac{m}{M} = \\dfrac{N}{N_A} = C_M \\cdot V(\\text{L})\\)', 'STP 下 1 mol 理想氣體占 \\(22.4\\,\\text{L}\\)；NTP（\\(25^\\circ\\text{C},\\ 1\\,\\text{atm}\\)）下占 \\(24.5\\,\\text{L}\\)'],
    remark: '題目若問「原子總數」，別忘了把分子莫耳數再乘上每個分子含有的原子數！',
    detail: '【實戰例題】STP 下 \\(11.2\\,\\text{L}\\) 的 \\(\\text{CH}_4\\) 為 \\(0.5\\,\\text{mol}\\) 分子，含 \\(0.5\\times 5 = 2.5\\,\\text{mol}\\) 原子（\\(1.505\\times 10^{24}\\) 個原子）。',
    trap: '常見陷阱：把液態水（如 \\(22.4\\,\\text{L}\\) 水）誤除以 22.4 當成 1 mol（22.4 L/mol 僅限 STP 氣體！）。',
    uses: ['c-p2', 'c-d3'], usedBy: ['c-r2', 'c-r3', 'c-d8']
  },
  {
    id: 'c-r2', code: 'R2', cls: 'thm', tag: '計量 Reaction R2', name: '實驗式、分子式與元素燃燒分析法', en: 'Empirical Formula & Combustion Analysis',
    pre: '碳氫氧化合物 \\(\\text{C}_x\\text{H}_y\\text{O}_z\\) 完全燃燒後，先過高氯酸鎂吸收 \\(\\text{H}_2\\text{O}\\)，再過氫氧化鈉吸收 \\(\\text{CO}_2\\)',
    conds: ['\\(\\text{if}\\) 測得各元素質量比（或重量百分組成）除以各自原子量，化為最簡整數比→得實驗式', '\\(\\&\\) 已知分子量 \\(M\\)，計算倍數 \\(k = \\dfrac{M}{\\text{實驗式量}}\\)'],
    thens: ['碳質量 \\(= m_{\\text{CO}_2}\\times \\dfrac{12}{44}\\)；氫質量 \\(= m_{\\text{H}_2\\text{O}}\\times \\dfrac{2}{18}\\)；氧質量 \\(= m_{\\text{樣品}} - m_C - m_H\\)', '分子式 \\(= (\\text{實驗式})_k\\)；吸收順序必先吸水再吸 \\(\\text{CO}_2\\)，顛倒會讓 \\(\\text{NaOH}\\) 同時吸水導致誤判'],
    remark: '相同實驗式的化合物（如 \\(\\text{CH}_2\\text{O}\\)：甲醛、醋酸、葡萄糖），其各元素重量百分組成完全相同！',
    detail: '【實戰例題】某烴類含碳 80%、氫 20%，莫耳比 \\(\\text{C}:\\text{H} = \\frac{80}{12}:\\frac{20}{1} = 1:3\\)（實驗式 \\(\\text{CH}_3\\)）；若分子量 30，則分子式為 \\(\\text{C}_2\\text{H}_6\\)。',
    trap: '常見陷阱：用 \\(\\text{CO}_2\\) 和 \\(\\text{H}_2\\text{O}\\) 中的氧總和直接當成原樣品的氧（錯！燃燒時有外加氧氣 \\(\\text{O}_2\\)，樣品氧必須用總重扣碳氫！）。',
    uses: ['c-r1'], usedBy: ['c-r3', 'c-e1']
  },
  {
    id: 'c-r3', code: 'R3', cls: 'thm', tag: '計量 Reaction R3', name: '化學反應式平衡、限量試劑與產率', en: 'Stoichiometry, Limiting Reagent & Yield',
    pre: '已平衡化學反應式 \\(a\\text{A} + b\\text{B} \\to c\\text{C} + d\\text{D}\\)（原子種類數目與總電荷左右守恆）',
    conds: ['\\(\\text{if}\\) 同時給定兩種以上反應物的量→各算 \\(\\dfrac{\\text{莫耳數}}{\\text{係數}}\\)', '\\(\\&\\) 實際產量小於理論產量'],
    thens: ['\\(\\dfrac{n}{\\text{係數}}\\) 最小者為「限量試劑」，產物理論量一律由限量試劑決定', '反應百分產率 \\(= \\dfrac{\\text{實際產量}}{\\text{理論產量}} \\times 100\\%\\)'],
    remark: '學測手寫反應式時，係數務必化為「最簡整數比」並標清物理狀態（題幹要求時），以免被大考中心扣分。',
    detail: '【實戰例題】\\(\\text{N}_2 + 3\\text{H}_2 \\to 2\\text{NH}_3\\)，給 2 mol \\(\\text{N}_2\\) 與 3 mol \\(\\text{H}_2\\)。比值：\\(\\text{N}_2: 2/1=2\\)，\\(\\text{H}_2: 3/3=1\\)，故 \\(\\text{H}_2\\) 為限量試劑，最多產 2 mol \\(\\text{NH}_3\\)。',
    trap: '常見陷阱：直接拿「質量較小」的反應物當限量試劑（必須換算成莫耳數再除以係數比較！）。',
    uses: ['c-p1', 'c-p2', 'c-r1', 'c-r2'], usedBy: ['c-r6', 'c-r7', 'c-p9', 'c-e5']
  },
  {
    id: 'c-d8', code: 'D8', cls: 'def', tag: '定義 Definition D8', name: '溶液濃度表示法（M、m、%、ppm）與稀釋', en: 'Solution Concentration & Dilution',
    pre: '溶液＝溶質＋溶劑；依量測物理量不同有體積莫耳濃度、重量百分率、百萬分點等表示法',
    conds: ['\\(\\text{if}\\) 體積莫耳濃度 \\(C_M = \\dfrac{n_{\\text{溶質}}}{V_{\\text{溶液}}(\\text{L})}\\)；重量百分率 \\(P\\% = \\dfrac{m_{\\text{溶質}}}{m_{\\text{溶液}}}\\times 100\\%\\)', '\\(\\&\\) 稀釋或同溶質混合前後，溶質總莫耳數守恆'],
    thens: ['稀釋公式 \\(C_1 V_1 = C_2 V_2\\)；水溶液中 \\(1\\,\\text{ppm} \\approx 1\\,\\text{mg/L} = 1\\,\\text{mg/kg}\\)', '重量換算體積莫耳濃度速算：\\(C_M = \\dfrac{10 \\cdot d \\cdot P\\%}{M}\\)（\\(d\\) 為溶液密度 \\(\\text{g/cm}^3\\)，\\(P\\) 取百分數數值）'],
    remark: '配製精確體積莫耳濃度溶液必用「容量瓶」，不可用燒杯或量筒直接定容；稀釋濃硫酸必「酸沿玻棒慢入水」。',
    detail: '【實戰例題】將 2 M 鹽酸 50 mL 加水稀釋至 200 mL，新濃度 \\(C_2 = \\frac{2\\times 50}{200} = 0.5\\,\\text{M}\\)。',
    trap: '常見陷阱：把 \\(C_M\\) 的分母誤當成「溶劑體積」（其實是整個溶液體積）；或忘記溫度變化會影響 \\(C_M\\)（因體積熱脹冷縮）。',
    uses: ['c-r1'], usedBy: ['c-p6', 'c-r4', 'c-r5', 'c-r6', 'c-s5']
  },
  {
    id: 'c-p6', code: 'P6', cls: 'axm', tag: '原理 Principle P6', name: '溶解度曲線、飽和溶液與再結晶', en: 'Solubility Curve & Recrystallization',
    pre: '溶解度 \\(S\\) 定義為定溫下每 100 g 溶劑（通常為水）最多可溶解的溶質克數',
    conds: ['\\(\\text{if}\\) 溶質溶解為吸熱（如 \\(\\text{KNO}_3\\)）→升溫溶解度大增；放熱或氣體→升溫溶解度下降', '\\(\\&\\) 高溫飽和溶液冷卻降溫時，超過低溫溶解度的溶質會析出結晶'],
    thens: ['飽和溶液重量百分率 \\(P\\% = \\dfrac{S}{100 + S}\\times 100\\%\\)（切記分母要加 \\(S\\)！）', '利用 \\(\\text{KNO}_3\\)（陡升）與 \\(\\text{NaCl}\\)（平緩）溶解度受溫度影響差異，可用「降溫再結晶」純化 \\(\\text{KNO}_3\\)'],
    remark: '氣體溶解度遵守亨利定律：低溫、高壓下氣體在水中溶解度越大（所以冰汽水開瓶前氣泡多）。',
    detail: '【實戰例題】某鹽 60 °C 溶解度為 60 g/100 g 水，20 °C 為 20 g/100 g 水。取 60 °C 飽和溶液 160 g（含水 100 g、鹽 60 g）冷卻至 20 °C，析出結晶 \\(60 - 20 = 40\\,\\text{g}\\)。',
    trap: '常見陷阱：題目給「飽和溶液 100 g」而非「水 100 g」時，未先依比例換算含水量就直接相減。',
    uses: ['c-s1', 'c-s2', 'c-d8'], usedBy: ['c-s6']
  },
  {
    id: 'c-r4', code: 'R4', cls: 'thm', tag: '計量 Reaction R4', name: '電解質解離與沉澱反應（淨離子式）', en: 'Electrolytes & Precipitation Reactions',
    pre: '兩種可溶離子化合物水溶液混合時，若陽離子與陰離子結合成難溶鹽即產生沉澱',
    conds: ['\\(\\text{if}\\) 必溶離子：\\(\\text{1A 族（Li}^+,\\text{Na}^+,\\text{K}^+\\text{）},\\ \\text{NH}_4^+,\\ \\text{NO}_3^-,\\ \\text{CH}_3\\text{COO}^-\\) 幾乎全溶', '\\(\\&\\) 必沉澱例外：鹵素（\\(\\text{Cl}^-,\\text{Br}^-,\\text{I}^-\\)）遇 \\(\\text{Ag}^+,\\text{Pb}^{2+}\\text{（亞銀鉛）}\\) 沉澱；\\(\\text{SO}_4^{2-}\\) 遇 \\(\\text{Ca}^{2+},\\text{Sr}^{2+},\\text{Ba}^{2+},\\text{Pb}^{2+}\\) 沉澱；\\(\\text{CO}_3^{2-},\\text{PO}_4^{3-},\\text{OH}^-,\\text{S}^{2-}\\) 除 1A 與 \\(\\text{NH}_4^+\\) 外多沉澱'],
    thens: ['消去左右兩側未參與反應的旁觀離子，保留實際反應物種即得「淨離子反應式」', '沉澱反應前後各原子氧化數不變，屬於非氧化還原的複分解反應'],
    remark: '強電解質（強酸、強鹼、可溶鹽）在水中幾乎 100% 解離；蔗糖、酒精溶於水不解離，為非電解質。',
    detail: '【實戰例題】\\(\\text{AgNO}_3(aq) + \\text{NaCl}(aq) \\to \\text{AgCl}(s)\\downarrow + \\text{NaNO}_3(aq)\\)，淨離子式為 \\(\\text{Ag}^+(aq) + \\text{Cl}^-(aq) \\to \\text{AgCl}(s)\\)。',
    trap: '常見陷阱：以為難溶鹽（如 \\(\\text{BaSO}_4\\)）是非電解質（錯！它熔融態可導電，且溶在水中的極微量部分完全解離，屬強電解質）。',
    uses: ['c-d5', 'c-d8'], usedBy: ['c-s3', 'c-e4']
  },
  {
    id: 'c-s3', code: 'S3', cls: 'lem', tag: '技術 Technique S3', name: '常見離子檢驗、沉澱顏色與焰色反應', en: 'Ion Identification & Flame Tests',
    pre: '利用特徵沉澱顏色、氣體產生或金屬離子受熱電子躍遷發出的特徵焰色鑑定未知離子',
    conds: ['\\(\\text{if}\\) 觀察沉澱色：\\(\\text{AgCl}\\) 白、\\(\\text{AgBr}\\) 淡黃、\\(\\text{AgI}\\) 黃、\\(\\text{Cu(OH)}_2\\) 藍、\\(\\text{Fe(OH)}_3\\) 紅褐、\\(\\text{BaSO}_4/\\text{CaCO}_3\\) 白', '\\(\\&\\) 進行焰色反應（本質為原子發射光譜）：\\(\\text{Na}^+\\) 黃、\\(\\text{K}^+\\) 紫、\\(\\text{Ca}^{2+}\\) 磚紅、\\(\\text{Cu}^{2+}\\) 藍綠、\\(\\text{Ba}^{2+}\\) 黃綠'],
    thens: ['加稀酸冒泡且使澄清石灰水變混濁→含 \\(\\text{CO}_3^{2-}\\) 或 \\(\\text{HCO}_3^-\\)', '\\(\\text{Fe}^{3+}\\) 遇 \\(\\text{SCN}^-\\) 呈血紅色（極靈敏檢驗）；\\(\\text{Cu}^{2+}\\) 水溶液呈藍色，\\(\\text{MnO}_4^-\\) 呈深紫色'],
    remark: '焰色反應中鉀離子紫光易被鈉的強黃光遮蓋，實務上常透過「藍色鈷玻璃」濾掉黃光觀察鉀的紫色焰。',
    detail: '【實戰例題】未知液加 \\(\\text{BaCl}_2\\) 生白色沉澱，再加稀 \\(\\text{HCl}\\) 沉澱不溶→確定含 \\(\\text{SO}_4^{2-}\\)（若溶解並冒泡則是 \\(\\text{CO}_3^{2-}\\)）。',
    trap: '常見陷阱：檢驗 \\(\\text{SO}_4^{2-}\\) 時沒先加酸排除 \\(\\text{CO}_3^{2-}\\) 干擾，或誤把焰色反應當作化學變化（其實是電子能階躍遷的物理發光）。',
    uses: ['c-p3', 'c-r4'], usedBy: ['c-s5', 'c-s6']
  },
  {
    id: 'c-p7', code: 'P7', cls: 'axm', tag: '原理 Principle P7', name: '阿瑞尼斯與布羅酸鹼理論、強弱酸鹼', en: 'Acid-Base Theories & Strength',
    pre: '依適用溶劑範圍分為阿瑞尼斯（限水溶液）與布忍斯特－洛瑞（質子轉移）兩大理論',
    conds: ['\\(\\text{if}\\) 水中解離出 \\(\\text{H}^+\\) 為酸、\\(\\text{OH}^-\\) 為鹼（阿瑞尼斯）；凡能提供質子 \\(\\text{H}^+\\) 為酸、接受 \\(\\text{H}^+\\) 為鹼（布羅）', '\\(\\&\\) 必背六大強酸：\\(\\text{HCl, HBr, HI, HNO}_3, \\text{H}_2\\text{SO}_4, \\text{HClO}_4\\)；強鹼：1A 族氫氧化物及 \\(\\text{Ca(OH)}_2, \\text{Sr(OH)}_2, \\text{Ba(OH)}_2\\)'],
    thens: ['\\(\\text{NH}_3\\) 不含 \\(\\text{OH}\\text{ 基}\\) 卻能接受水之 \\(\\text{H}^+\\) 成 \\(\\text{NH}_4^+ + \\text{OH}^-\\)，可用布羅理論完美解釋', '弱酸（如 \\(\\text{CH}_3\\text{COOH}, \\text{H}_2\\text{CO}_3\\)）僅部分解離，同濃度下導電度與 \\([\\text{H}^+]\\) 皆小於強酸'],
    remark: '酸的「強弱」看解離度（本質），「濃稀」看莫耳濃度，兩者無直接關聯（極稀的鹽酸仍是強酸！）。',
    detail: '【實戰例題】反應 \\(\\text{NH}_3 + \\text{H}_2\\text{O} \\rightleftharpoons \\text{NH}_4^+ + \\text{OH}^-\\) 中，\\(\\text{H}_2\\text{O}\\) 提供質子當酸，\\(\\text{NH}_3\\) 接受質子當鹼。',
    trap: '常見陷阱：把 \\(\\text{HF}\\) 誤背成強酸（\\(\\text{HF}\\) 是弱酸，但可腐蝕玻璃 \\(\\text{SiO}_2\\)！）。',
    uses: ['c-d8'], usedBy: ['c-r5', 'c-r6', 'c-e6']
  },
  {
    id: 'c-r5', code: 'R5', cls: 'thm', tag: '計量 Reaction R5', name: '水的離子積 Kw、pH 值與稀釋效應', en: 'Water Ion Product Kw & pH Scale',
    pre: '純水微弱自解離 \\(\\text{H}_2\\text{O} \\rightleftharpoons \\text{H}^+ + \\text{OH}^-\\)（吸熱），\\(25^\\circ\\text{C}\\) 下 \\(K_w = [\\text{H}^+][\\text{OH}^-] = 1.0\\times 10^{-14}\\)',
    conds: ['\\(\\text{if}\\) 定義 \\(\\text{pH} = -\\log[\\text{H}^+]\\)、\\(\\text{pOH} = -\\log[\\text{OH}^-]\\)', '\\(\\&\\) 強酸每稀釋 10 倍，\\(\\text{pH}\\) 增大 1；弱酸稀釋 10 倍因解離度增加，\\(\\text{pH}\\) 增幅小於 1'],
    thens: ['\\(25^\\circ\\text{C}\\) 下 \\(\\text{pH} + \\text{pOH} = 14\\)；中性判據永遠是 \\([\\text{H}^+] = [\\text{OH}^-]\\)（而非死背 \\(\\text{pH}=7\\)）', '無論酸液稀釋多少倍，常溫下 \\(\\text{pH}\\) 永遠小於 7（必計入水自解離的 \\(10^{-7}\\,\\text{M}\\)）'],
    remark: '高溫時純水自解離加劇，\\(K_w > 10^{-14}\\)，純水仍呈中性但 \\(\\text{pH} < 7\\)（例如 100 °C 純水 \\(\\text{pH} \\approx 6.1\\)）。',
    detail: '【實戰例題】\\(25^\\circ\\text{C}\\) 下 \\(0.005\\,\\text{M}\\) 硫酸（完全解離）之 \\([\\text{H}^+] = 0.01 = 10^{-2}\\,\\text{M}\\)，故 \\(\\text{pH} = 2\\)。',
    trap: '常見陷阱：把 \\(10^{-8}\\,\\text{M}\\) 鹽酸直接算成 \\(\\text{pH}=8\\)（變成鹼性！正確應接近 \\(6.98\\)）。',
    uses: ['c-d8', 'c-p7'], usedBy: ['c-r6', 'c-s4', 'c-e6']
  },
  {
    id: 'c-r6', code: 'R6', cls: 'thm', tag: '計量 Reaction R6', name: '酸鹼中和反應與滴定當量計算', en: 'Neutralization & Titration Equivalence',
    pre: '酸提供 \\(\\text{H}^+\\) 與鹼提供 \\(\\text{OH}^-\\) 結合生成水並放熱（\\(\\text{H}^+ + \\text{OH}^- \\to \\text{H}_2\\text{O},\\ \\Delta H \\approx -57\\,\\text{kJ/mol}\\)）',
    conds: ['\\(\\text{if}\\) 酸鹼恰達當量點→酸提供的 \\(\\text{H}^+\\) 總莫耳數等於鹼提供的 \\(\\text{OH}^-\\) 總莫耳數', '\\(\\&\\) 酸為 \\(a\\) 質子酸（\\(C_a, V_a\\)）、鹼為 \\(b\\) 價鹼（\\(C_b, V_b\\)）'],
    thens: ['當量關係：\\(a \\cdot C_a V_a = b \\cdot C_b V_b\\)（與酸鹼強弱無關！）', '當量點 pH：強酸＋強鹼＝7；弱酸＋強鹼＞7（選酚酞）；強酸＋弱鹼＜7（選甲基橙／甲基紅）'],
    remark: '等濃度等體積的醋酸與鹽酸，完全中和所需 \\(\\text{NaOH}\\) 的量「完全一樣」，因為反應會拉動弱酸持續解離！',
    detail: '【實戰例題】20 mL 未知濃度 \\(\\text{H}_2\\text{SO}_4\\) 需 40 mL 0.1 M \\(\\text{NaOH}\\) 達當量點，則 \\(2\\cdot C_a \\cdot 20 = 1\\cdot 0.1\\cdot 40 \\implies C_a = 0.1\\,\\text{M}\\)。',
    trap: '常見陷阱：以為「達當量點就一定 \\(\\text{pH}=7\\)」（醋酸＋氫氧化鈉生成的醋酸鈉水解呈鹼性，當量點 \\(\\text{pH}>7\\)！）。',
    uses: ['c-r3', 'c-d8', 'c-p7', 'c-r5'], usedBy: ['c-s4', 'c-e6']
  },
  {
    id: 'c-r7', code: 'R7', cls: 'thm', tag: '計量 Reaction R7', name: '氧化數判斷與氧化還原反應平衡', en: 'Oxidation Numbers & Redox Balancing',
    pre: '凡反應前後有元素氧化數改變（電子轉移）即為氧化還原反應',
    conds: ['\\(\\text{if}\\) 氧化數上升＝失電子＝被氧化（本身為還原劑）；氧化數下降＝得電子＝被還原（本身為氧化劑）', '\\(\\&\\) 常見規則：元素態 0；1A 恆 +1、2A 恆 +2、F 恆 −1；H 多 +1（金屬氫化物 −1）；O 多 −2（過氧化物如 \\(\\text{H}_2\\text{O}_2\\) 為 −1）'],
    thens: ['氧化還原平衡核心：還原劑「失去總電子數」＝氧化劑「獲得總電子數」（升降法）', '口訣：「升失氧（還原劑）、降得還（氧化劑）」；有單質參與或生成的反應必為氧化還原'],
    remark: '雙氧水（\\(\\text{H}_2\\text{O}_2\\)）氧為 −1 價，既可升到 0（\\(\\text{O}_2\\)）當還原劑，也可降到 −2（\\(\\text{H}_2\\text{O}\\)）當氧化劑，常考自身氧化還原。',
    detail: '【實戰例題】\\(\\text{MnO}_4^-\\) 中 O 為 −2，故 \\(\\text{Mn} + 4(-2) = -1 \\implies \\text{Mn} = +7\\)。酸性中變 \\(\\text{Mn}^{2+}\\) 降 5 價（得 5 個電子）。',
    trap: '常見陷阱：把「被氧化」和「氧化劑」搞反（被氧化的是還原劑，因為它把電子送給別人讓別人還原！）。',
    uses: ['c-r3'], usedBy: ['c-p8', 'c-r8', 'c-r9', 'c-s4']
  },
  {
    id: 'c-p8', code: 'P8', cls: 'axm', tag: '原理 Principle P8', name: '金屬活性順序與置換反應趨勢', en: 'Metal Activity Series & Displacement',
    pre: '金屬活性大小代表其「失去電子（被氧化）」的傾向強弱',
    conds: ['\\(\\text{if}\\) 熟記常見活性順序：\\(\\text{K} > \\text{Na} > \\text{Ca} > \\text{Mg} > \\text{Al} > \\text{Zn} > \\text{Fe} > \\text{Pb} > (\\text{H}) > \\text{Cu} > \\text{Ag} > \\text{Au}\\)', '\\(\\&\\) 金屬 A 放入金屬 B 離子水溶液（\\(\\text{B}^{n+}\\)）中'],
    thens: ['活性 \\(\\text{A} > \\text{B}\\) 時可自發置換（\\(\\text{A}\\) 溶解被氧化，\\(\\text{B}\\) 析出被還原）；反之不反應', '活性大於 \\(\\text{H}\\) 的金屬可與稀酸反應產生 \\(\\text{H}_2\\)；\\(\\text{Cu, Ag, Au}\\) 不與稀鹽酸反應（但銅可與硝酸反應生 \\(\\text{NO}/\\text{NO}_2\\)）'],
    remark: '鋁（\\(\\text{Al}\\)）活性大於鐵，卻不易鏽蝕，是因為表面迅速形成緻密 \\(\\text{Al}_2\\text{O}_3\\) 保護膜阻隔氧氣與水。',
    detail: '【實戰例題】將鐵釘放入藍色 \\(\\text{CuSO}_4\\) 溶液：因活性 \\(\\text{Fe} > \\text{Cu}\\)，鐵釘表面析出紅褐色銅，溶液由藍漸轉淡綠（\\(\\text{Fe}^{2+}\\)）。',
    trap: '常見陷阱：以為金屬活性越大，其陽離子的氧化力就越強（相反！活性越小的金屬離子如 \\(\\text{Ag}^+, \\text{Cu}^{2+}\\) 越容易搶電子，氧化力越強！）。',
    uses: ['c-p4', 'c-r7'], usedBy: ['c-r8', 'c-e7']
  },
  {
    id: 'c-r8', code: 'R8', cls: 'thm', tag: '計量 Reaction R8', name: '化學電池（鋅銅、鉛蓄、鋰離子與燃料電池）', en: 'Galvanic Cells, Lithium-Ion & Fuel Cells',
    pre: '利用自發氧化還原反應將化學能轉為電能；負極（陽極）氧化失電子，正極（陰極）還原得電子',
    conds: ['\\(\\text{if}\\) 鋅銅電池：\\(\\text{Zn}\\) 為負極（\\(\\text{Zn}\\to\\text{Zn}^{2+}+2e^-\\)），\\(\\text{Cu}\\) 為正極（\\(\\text{Cu}^{2+}+2e^-\\to\\text{Cu}\\)），電子外電路負→正', '\\(\\&\\) 鉛蓄電池放電：負極 \\(\\text{Pb}\\)、正極 \\(\\text{PbO}_2\\) 皆轉為白色 \\(\\text{PbSO}_4\\)，硫酸濃度下降；氫氧燃料電池產物僅為 \\(\\text{H}_2\\text{O}\\)'],
    thens: ['鹽橋維持兩半電池電中性：陰離子移向負極（陽極）、陽離子移向正極（陰極）', '鋰離子電池放電時，\\(\\text{Li}^+\\) 由負極（石墨層間）經電解質移向正極（鋰金屬氧化物），充電則反向嵌入'],
    remark: '二次電池充電時為「電解」，外電源正極接電池正極、負極接負極，兩極反應恰為放電之逆反應。',
    detail: '【實戰例題】鉛蓄電池放電 \\(\\text{Pb} + \\text{PbO}_2 + 2\\text{H}_2\\text{SO}_4 \\to 2\\text{PbSO}_4 + 2\\text{H}_2\\text{O}\\)，放電越久電解液密度越低、pH 越上升。',
    trap: '常見陷阱：把鹽橋離子流向與外電路電子流向搞混（電子走導線，離子走鹽橋，電子絕不游進水溶液！）。',
    uses: ['c-r7', 'c-p8'], usedBy: ['c-r9', 'c-e7']
  },
  {
    id: 'c-r9', code: 'R9', cls: 'thm', tag: '計量 Reaction R9', name: '電解反應原理與法拉第定量關係', en: 'Electrolysis & Faraday Quantitative Law',
    pre: '以外加直流電源強迫非自發氧化還原反應進行（電能轉化學能），接正極者為陽極（氧化）、接負極者為陰極（還原）',
    conds: ['\\(\\text{if}\\) 電解水（加少量 \\(\\text{Na}_2\\text{SO}_4\\) 助導電）：陰極產 \\(\\text{H}_2\\)、陽極產 \\(\\text{O}_2\\)，體積比 \\(2:1\\)', '\\(\\&\\) 通入電量 \\(Q = I \\cdot t\\)（庫侖），每 \\(1\\,\\text{mol}\\) 電子帶電量 \\(1\\,\\text{F} \\approx 96500\\,\\text{C}\\)'],
    thens: ['總電子莫耳數 \\(n_e = \\dfrac{I \\cdot t}{96500}\\)，析出物質莫耳數 \\(n = \\dfrac{n_e}{z}\\)（\\(z\\) 為單一微粒轉移電子數）', '電鍍時：欲鍍物放陰極、鍍層金屬放陽極、電解液含鍍層金屬離子（如鍍銀用 \\(\\text{AgNO}_3\\)）'],
    remark: '不論電池或電解，記憶鐵律永遠成立：「陽極必氧化、陰極必還原」！',
    detail: '【實戰例題】以 9.65 A 電流電解 \\(\\text{CuSO}_4(aq)\\) 1000 秒，\\(n_e = \\frac{9.65\\times 1000}{96500} = 0.1\\,\\text{mol}\\)，因 \\(\\text{Cu}^{2+}+2e^-\\to\\text{Cu}\\)，析出銅 \\(0.05\\,\\text{mol}\\)（3.175 g）。',
    trap: '常見陷阱：電解水時把正負極氣體搞反（口訣：「正氧負氫、氫二氧一」）。',
    uses: ['c-r7', 'c-r8'], usedBy: ['c-e6', 'c-e7']
  },
  {
    id: 'c-p9', code: 'P9', cls: 'axm', tag: '原理 Principle P9', name: '反應熱（ΔH）、赫斯定律與反應速率', en: 'Enthalpy, Hess Law & Reaction Rate',
    pre: '定壓下反應熱 \\(\\Delta H = H_{\\text{產物}} - H_{\\text{反應物}}\\)；\\(\\Delta H < 0\\) 放熱（系統溫度升）、\\(\\Delta H > 0\\) 吸熱',
    conds: ['\\(\\text{if}\\) 反應熱僅與初態、末態有關，與途徑無關（赫斯定律）', '\\(\\&\\) 改變反應物濃度、溫度、接觸面積或加入催化劑'],
    thens: ['反應式係數乘 \\(k\\) 倍則 \\(\\Delta H\\) 乘 \\(k\\) 倍；反應逆寫則 \\(\\Delta H\\) 變號；兩式相加則 \\(\\Delta H\\) 相加', '催化劑僅提供「低活化能」新途徑加快正逆速率，不改變 \\(\\Delta H\\) 與最終平衡產量'],
    remark: '升溫、加濃度、磨粉（增表面積）、加催化劑皆可加快反應速率；且催化劑反應前後質量與化學性質不變。',
    detail: '【實戰例題】已知 \\(\\text{C}+\\text{O}_2\\to\\text{CO}_2\\ (\\Delta H_1=-394\\,\\text{kJ})\\) 與 \\(\\text{CO}+\\frac{1}{2}\\text{O}_2\\to\\text{CO}_2\\ (\\Delta H_2=-283\\,\\text{kJ})\\)，兩式相減得 \\(\\text{C}+\\frac{1}{2}\\text{O}_2\\to\\text{CO}\\) 之 \\(\\Delta H = -394 - (-283) = -111\\,\\text{kJ}\\)。',
    trap: '常見陷阱：以為催化劑可以讓放熱反應變更放熱，或提高總產率（錯！它只縮短達平衡的時間！）。',
    uses: ['c-r3'], usedBy: ['c-e5', 'c-e6']
  }
];
