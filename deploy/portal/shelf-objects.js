/* STAGE 03 數位書房：17 件專屬微立體 SVG 書房實體物件（溫暖建築手繪／現代材質微立體風格） */
(function initStudyShelfObjects() {
  'use strict';

  function wrapSvg(body) {
    return (
      '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      body +
      '</svg>'
    );
  }

  var OBJECTS = {
    // 預設書房總覽圖示（暖光書房陳列櫃）
    __default: wrapSvg(
      '<rect x="10" y="10" width="44" height="44" rx="5" fill="#5c381c" stroke="#1f140d" stroke-width="2"/>' +
      '<rect x="14" y="14" width="36" height="36" rx="2.5" fill="#2c1a0e"/>' +
      '<rect x="13" y="25" width="38" height="3.5" rx="1" fill="#c98e4e"/>' +
      '<rect x="13" y="38" width="38" height="3.5" rx="1" fill="#c98e4e"/>' +
      '<rect x="17" y="16" width="12" height="9" rx="1.5" fill="#143a52" stroke="#5eead4" stroke-width="1.2"/>' +
      '<polyline points="19,23 21.5,20 24,21.5 27,18" stroke="#34d399" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M35 25 L45 25 L43 18 L37 18 Z" fill="#f59e0b" stroke="#1f140d" stroke-width="1.2"/>' +
      '<rect x="18" y="29" width="8" height="9" rx="1.2" fill="#2d6a4f" stroke="#fde68a" stroke-width="1"/>' +
      '<rect x="29" y="30" width="10" height="8" rx="1.5" fill="#d49b5a" stroke="#1f140d" stroke-width="1.2"/>' +
      '<circle cx="44" cy="34" r="3.5" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2"/>' +
      '<rect x="18" y="42" width="14" height="7" rx="1.2" fill="#9a5519" stroke="#fde68a" stroke-width="1"/>' +
      '<rect x="35" y="43" width="11" height="6" rx="1.2" fill="#e2e8f0" stroke="#1f140d" stroke-width="1.2"/>'
    ),

    // 1. FinLab 選股分析：迷你看盤螢幕（深藍螢幕＋亮青綠 K 線走勢）
    'FinLab 選股分析': wrapSvg(
      '<path d="M25 50 L39 50 L42 56 L22 56 Z" fill="#475569" stroke="#18202c" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<rect x="18" y="55" width="28" height="3.5" rx="1.7" fill="#64748b" stroke="#18202c" stroke-width="1.6"/>' +
      '<rect x="7" y="11" width="50" height="38" rx="5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>' +
      '<rect x="10.5" y="14.5" width="43" height="30.5" rx="2.5" fill="#0b2239"/>' +
      '<path d="M10.5 14.5 L34 14.5 L18 45 L10.5 45 Z" fill="#38bdf8" fill-opacity="0.10"/>' +
      '<line x1="13" y1="24" x2="51" y2="24" stroke="#1e3a5f" stroke-width="1"/>' +
      '<line x1="13" y1="34" x2="51" y2="34" stroke="#1e3a5f" stroke-width="1"/>' +
      '<rect x="15" y="31" width="4" height="8" rx="0.8" fill="#f87171"/>' +
      '<rect x="23" y="26" width="4" height="10" rx="0.8" fill="#34d399"/>' +
      '<rect x="31" y="28" width="4" height="7" rx="0.8" fill="#34d399"/>' +
      '<rect x="39" y="21" width="4" height="11" rx="0.8" fill="#2dd4bf"/>' +
      '<polyline points="14,38 24,29 33,31 41,21 49,18" stroke="#5eead4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="49" cy="18" r="2.5" fill="#34d399"/>'
    ),

    // 2. FinLab 後台：伺服器控制台機箱（金屬面板＋指示燈）
    'FinLab 後台': wrapSvg(
      '<polygon points="10,16 17,10 53,10 47,16" fill="#94a3b8" stroke="#1e293b" stroke-width="1.7" stroke-linejoin="round"/>' +
      '<polygon points="47,16 53,10 53,50 47,56" fill="#334155" stroke="#1e293b" stroke-width="1.7" stroke-linejoin="round"/>' +
      '<rect x="10" y="16" width="37" height="40" rx="2.5" fill="#475569" stroke="#1e293b" stroke-width="2"/>' +
      '<rect x="14" y="20" width="29" height="10" rx="2" fill="#1e293b"/>' +
      '<circle cx="19" cy="25" r="2" fill="#34d399"/>' +
      '<circle cx="25" cy="25" r="2" fill="#fbbf24"/>' +
      '<rect x="31" y="23.5" width="9" height="3" rx="1" fill="#64748b"/>' +
      '<rect x="14" y="33" width="29" height="10" rx="2" fill="#1e293b"/>' +
      '<circle cx="19" cy="38" r="2" fill="#34d399"/>' +
      '<circle cx="25" cy="38" r="2" fill="#38bdf8"/>' +
      '<rect x="31" y="36.5" width="9" height="3" rx="1" fill="#64748b"/>' +
      '<line x1="15" y1="48" x2="32" y2="48" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>' +
      '<line x1="15" y1="52" x2="28" y2="52" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="39" cy="50" r="3" fill="#e2e8f0" stroke="#1e293b" stroke-width="1.4"/>'
    ),

    // 2.5 小晴語音伴侶（線上體驗版）：純黑劇院青色聲波光球座
    '小晴語音伴侶（線上體驗版）': wrapSvg(
      '<rect x="18" y="49" width="28" height="6" rx="3" fill="#334155" stroke="#0f172a" stroke-width="1.8"/>' +
      '<rect x="27" y="42" width="10" height="8" rx="2" fill="#475569" stroke="#0f172a" stroke-width="1.6"/>' +
      '<circle cx="32" cy="27" r="18" fill="#0b1320" stroke="#22d3ee" stroke-width="2.2"/>' +
      '<circle cx="32" cy="27" r="12" fill="#0891b2" fill-opacity="0.38" stroke="#67e8f9" stroke-width="1.6"/>' +
      '<circle cx="32" cy="27" r="6.5" fill="#22d3ee"/>' +
      '<circle cx="29.5" cy="24.5" r="2" fill="#ecfeff"/>'
    ),

    // 3. Frank 個人作品集（公開版）：精裝展示畫框／作品立架（燙金框）
    'Frank 個人作品集（公開版）': wrapSvg(
      '<path d="M21 48 L15 58 M43 48 L49 58 M18 54 L46 54" stroke="#8b5a2b" stroke-width="3.2" stroke-linecap="round"/>' +
      '<rect x="11" y="10" width="42" height="38" rx="3.5" fill="#d99b38" stroke="#3b2310" stroke-width="2"/>' +
      '<rect x="14" y="13" width="36" height="32" rx="1.8" fill="#f7d07a"/>' +
      '<rect x="16.5" y="15.5" width="31" height="27" rx="1" fill="#fffaf0" stroke="#925e1e" stroke-width="1.2"/>' +
      '<polygon points="18,40 28,26 35,34 40,29 46,40" fill="#1e4e5f"/>' +
      '<polygon points="28,26 35,34 31,40 18,40" fill="#2dd4bf" fill-opacity="0.45"/>' +
      '<circle cx="40" cy="22" r="3.5" fill="#f59e0b"/>' +
      '<path d="M13 12 L24 12 L13 23 Z" fill="#fff7d6" fill-opacity="0.45"/>'
    ),

    // 4. 企業顧問宣傳短片（3 風格試看）：電影場記板／膠捲盒（暖琥珀高光）
    '企業顧問宣傳短片（3 風格試看）': wrapSvg(
      '<g transform="rotate(-10 12 22)">' +
        '<rect x="10" y="12" width="44" height="10" rx="2" fill="#1e242b" stroke="#0f1419" stroke-width="1.8"/>' +
        '<polygon points="15,12 22,12 18,22 11,22" fill="#f8fafc"/>' +
        '<polygon points="27,12 34,12 30,22 23,22" fill="#fbbf24"/>' +
        '<polygon points="39,12 46,12 42,22 35,22" fill="#f8fafc"/>' +
      '</g>' +
      '<rect x="10" y="23" width="44" height="32" rx="3.5" fill="#232a34" stroke="#0f1419" stroke-width="2"/>' +
      '<rect x="10" y="23" width="44" height="6" fill="#d97706"/>' +
      '<circle cx="15" cy="26" r="1.4" fill="#fef3c7"/>' +
      '<circle cx="49" cy="26" r="1.4" fill="#fef3c7"/>' +
      '<line x1="15" y1="36" x2="49" y2="36" stroke="#475569" stroke-width="1.6"/>' +
      '<line x1="15" y1="43" x2="36" y2="43" stroke="#475569" stroke-width="1.6"/>' +
      '<polygon points="40,39 49,44 40,49" fill="#fbbf24" stroke="#fef3c7" stroke-width="1"/>'
    ),

    // 5. 電信系統 AI 重構實戰：建築藍圖捲軸筒（青藍藍圖）
    '電信系統 AI 重構實戰': wrapSvg(
      '<path d="M12 20 L46 12 C51 12 54 18 53 26 L49 48 C48 53 43 55 38 54 L14 48 Z" fill="#1d6fa5" stroke="#0f2942" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M15 24 L44 17 M15 32 L43 25 M15 40 L42 33" stroke="#bae6fd" stroke-width="1.1" stroke-opacity="0.55"/>' +
      '<rect x="24" y="24" width="12" height="10" rx="1.5" stroke="#e0f2fe" stroke-width="1.5"/>' +
      '<circle cx="30" cy="29" r="2.2" fill="#38bdf8"/>' +
      '<ellipse cx="14" cy="34" rx="5.5" ry="15" fill="#0ea5e9" stroke="#0f2942" stroke-width="2"/>' +
      '<ellipse cx="14" cy="34" rx="2.6" ry="9" fill="#e0f2fe" stroke="#0369a1" stroke-width="1.3"/>' +
      '<path d="M29 15 L36 14 L34 53 L27 52 Z" fill="#b45309" stroke="#3b1d07" stroke-width="1.5"/>' +
      '<rect x="27" y="30" width="9" height="6" rx="1.5" fill="#fbbf24" stroke="#3b1d07" stroke-width="1.3"/>'
    ),

    // 6. AI Agent 18 堂課筆記：線圈精裝筆記本（書籤帶）
    'AI Agent 18 堂課筆記': wrapSvg(
      '<rect x="16" y="10" width="37" height="44" rx="4" fill="#1e3a8a" stroke="#0f172a" stroke-width="2"/>' +
      '<rect x="19" y="10" width="32" height="41" rx="3" fill="#2563eb"/>' +
      '<rect x="49" y="13" width="4" height="39" rx="1" fill="#fef3c7" stroke="#0f172a" stroke-width="1.2"/>' +
      '<polygon points="39,51 46,51 46,60 42.5,56.5 39,60" fill="#e11d48" stroke="#4c0519" stroke-width="1.3"/>' +
      '<circle cx="35" cy="26" r="5" fill="#93c5fd" fill-opacity="0.28" stroke="#dbeafe" stroke-width="1.6"/>' +
      '<circle cx="35" cy="26" r="2" fill="#fde047"/>' +
      '<line x1="25" y1="38" x2="44" y2="38" stroke="#bfdbfe" stroke-width="2" stroke-linecap="round"/>' +
      '<line x1="27" y1="43" x2="41" y2="43" stroke="#93c5fd" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M12 17 H20 M12 24 H20 M12 31 H20 M12 38 H20 M12 45 H20" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/>'
    ),

    // 7. 學習中心：黃銅暖光書房桌燈（開啟微暖燈暈）
    '學習中心': wrapSvg(
      '<polygon points="20,30 44,30 54,54 10,54" fill="#fde68a" fill-opacity="0.24"/>' +
      '<path d="M29 52 L29 29 C29 19 36 16 40 20" stroke="#d99b38" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M19 54 C19 49 41 49 41 54 L43 57 L17 57 Z" fill="#b7791f" stroke="#2c1908" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<ellipse cx="30" cy="53" rx="8" ry="2.2" fill="#f6d58e"/>' +
      '<path d="M24 27 C25 18 33 14 43 16 L49 29 L21 29 Z" fill="#1e6b52" stroke="#122e24" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M26 24 C28 19 33 17 39 18" stroke="#6ee7b7" stroke-width="1.8" stroke-linecap="round"/>' +
      '<ellipse cx="35" cy="29.5" rx="13" ry="3" fill="#fef08a" stroke="#92400e" stroke-width="1.4"/>' +
      '<circle cx="35" cy="31" r="3" fill="#fffbeb"/>'
    ),

    // 8. 建站教學：精密建站工具箱（深青綠手提箱）
    '建站教學': wrapSvg(
      '<path d="M23 19 V14 C23 12 25 11 27 11 H37 C39 11 41 12 41 14 V19" stroke="#cbd5e1" stroke-width="3.2" stroke-linecap="round"/>' +
      '<rect x="9" y="19" width="46" height="35" rx="5" fill="#0f766e" stroke="#0b2d2a" stroke-width="2"/>' +
      '<path d="M9 28 H55" stroke="#0b2d2a" stroke-width="2"/>' +
      '<rect x="11" y="21" width="42" height="5.5" rx="2" fill="#2dd4bf" fill-opacity="0.34"/>' +
      '<rect x="17" y="25" width="7" height="7" rx="1.5" fill="#fbbf24" stroke="#3b2310" stroke-width="1.4"/>' +
      '<rect x="40" y="25" width="7" height="7" rx="1.5" fill="#fbbf24" stroke="#3b2310" stroke-width="1.4"/>' +
      '<circle cx="32" cy="41" r="7.5" fill="#115e59" stroke="#5eead4" stroke-width="1.4"/>' +
      '<path d="M28.5 44.5 L35.5 37.5 M33 36.5 L36.5 40" stroke="#fef3c7" stroke-width="2.2" stroke-linecap="round"/>'
    ),

    // 9. 知識分享：牛皮紙標籤資料夾（分頁索引片）
    '知識分享': wrapSvg(
      '<path d="M9 19 C9 16.5 11 15 13.5 15 H27 L31 20 H51.5 C53.5 20 55 21.5 55 23.5 V50 C55 52.5 53 54 50.5 54 H13.5 C11 54 9 52.5 9 50 Z" fill="#b7793a" stroke="#3b2310" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="14" y="12" width="32" height="15" rx="2" fill="#fffbeb" stroke="#78350f" stroke-width="1.4"/>' +
      '<line x1="19" y1="17" x2="38" y2="17" stroke="#b45309" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M8 25 H56 L53 53 C52.8 54.5 51.5 55 49.5 55 H14.5 C12.5 55 11.2 54.5 11 53 Z" fill="#d99b52" stroke="#3b2310" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="13" y="27" width="38" height="3.5" rx="1.5" fill="#fde68a" fill-opacity="0.42"/>' +
      '<rect x="21" y="36" width="22" height="10" rx="2" fill="#fffbeb" stroke="#78350f" stroke-width="1.3"/>' +
      '<line x1="25" y1="41" x2="39" y2="41" stroke="#92400e" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M18 11 V19 C18 21 21 21 21 19 V13" stroke="#e11d48" stroke-width="2" stroke-linecap="round"/>'
    ),

    // 10. 晨興聖言：精裝書籤聖言書（典雅深綠封面＋金色書籤）
    '晨興聖言': wrapSvg(
      '<path d="M16 11 H47 C49 11 51 13 51 15 V49 C51 51 49 53 47 53 H16 C13 53 11 51 11 48 V16 C11 13 13 11 16 11 Z" fill="#14532d" stroke="#0b2917" stroke-width="2"/>' +
      '<path d="M17 11 V53" stroke="#0a2e1a" stroke-width="2.2"/>' +
      '<rect x="19" y="14" width="29" height="34" rx="2" fill="#166534"/>' +
      '<rect x="15" y="47" width="35" height="5.5" rx="2" fill="#fef3c7" stroke="#0b2917" stroke-width="1.4"/>' +
      '<rect x="22" y="18" width="23" height="24" rx="1.5" stroke="#fbbf24" stroke-width="1.4"/>' +
      '<circle cx="33.5" cy="27" r="4.2" fill="#fde68a"/>' +
      '<path d="M33.5 19 V21 M26 27 H28 M39 27 H41 M28.5 22 L30 23.5 M38.5 22 L37 23.5" stroke="#fbbf24" stroke-width="1.5" stroke-linecap="round"/>' +
      '<line x1="26" y1="36" x2="41" y2="36" stroke="#fde68a" stroke-width="1.6" stroke-linecap="round"/>' +
      '<polygon points="36,52 43,52 43,61 39.5,57.5 36,61" fill="#f59e0b" stroke="#451a03" stroke-width="1.3"/>'
    ),

    // 11. JARVIS 自主進化與技能：發光 AI 核心玻璃方塊（青光神經節點）
    'JARVIS 自主進化與技能': wrapSvg(
      '<polygon points="32,8 54,19 32,30 10,19" fill="#38bdf8" fill-opacity="0.38" stroke="#bae6fd" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<polygon points="10,19 32,30 32,55 10,44" fill="#0284c7" fill-opacity="0.58" stroke="#7dd3fc" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<polygon points="54,19 32,30 32,55 54,44" fill="#0369a1" fill-opacity="0.72" stroke="#7dd3fc" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<line x1="32" y1="31" x2="21" y2="25" stroke="#67e8f9" stroke-width="1.6"/>' +
      '<line x1="32" y1="31" x2="43" y2="25" stroke="#67e8f9" stroke-width="1.6"/>' +
      '<line x1="32" y1="31" x2="32" y2="44" stroke="#67e8f9" stroke-width="1.6"/>' +
      '<circle cx="32" cy="31" r="6.5" fill="#fbbf24" fill-opacity="0.35"/>' +
      '<circle cx="32" cy="31" r="4" fill="#fef08a" stroke="#f59e0b" stroke-width="1.5"/>' +
      '<circle cx="21" cy="25" r="2.3" fill="#67e8f9"/>' +
      '<circle cx="43" cy="25" r="2.3" fill="#67e8f9"/>' +
      '<circle cx="32" cy="44" r="2.3" fill="#34d399"/>'
    ),

    // 12. 非工程師的 AI 實作筆記：木質手寫夾板＋鋼筆
    '非工程師的 AI 實作筆記': wrapSvg(
      '<rect x="10" y="13" width="38" height="44" rx="4" fill="#8b5a2b" stroke="#2c1908" stroke-width="2"/>' +
      '<rect x="14" y="18" width="30" height="35" rx="2" fill="#fffbeb" stroke="#5c381c" stroke-width="1.3"/>' +
      '<rect x="21" y="9" width="16" height="8" rx="2.5" fill="#94a3b8" stroke="#1e293b" stroke-width="1.7"/>' +
      '<circle cx="29" cy="13" r="1.6" fill="#1e293b"/>' +
      '<line x1="19" y1="26" x2="39" y2="26" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>' +
      '<line x1="19" y1="33" x2="37" y2="33" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>' +
      '<line x1="19" y1="40" x2="33" y2="40" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>' +
      '<g transform="rotate(24 48 36)">' +
        '<rect x="45" y="15" width="7" height="32" rx="3" fill="#1e3a8a" stroke="#0f172a" stroke-width="1.6"/>' +
        '<rect x="45" y="24" width="7" height="3" fill="#fbbf24"/>' +
        '<polygon points="45.5,47 51.5,47 48.5,56" fill="#fbbf24" stroke="#0f172a" stroke-width="1.4"/>' +
      '</g>'
    ),

    // 13. 知識庫 kb-web：圖書館索引抽屜櫃（雙層金屬拉把）
    '知識庫 kb-web': wrapSvg(
      '<polygon points="10,17 17,11 53,11 47,17" fill="#b7793a" stroke="#2c1908" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<polygon points="47,17 53,11 53,49 47,55" fill="#5c381c" stroke="#2c1908" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<rect x="10" y="17" width="37" height="38" rx="2.5" fill="#8b5a2b" stroke="#2c1908" stroke-width="2"/>' +
      '<rect x="15" y="13" width="27" height="6" rx="1" fill="#fef3c7" stroke="#5c381c" stroke-width="1.2"/>' +
      '<rect x="14" y="21" width="29" height="14" rx="2" fill="#a86d35" stroke="#2c1908" stroke-width="1.6"/>' +
      '<rect x="23" y="24" width="11" height="4.5" rx="1" fill="#fffbeb" stroke="#5c381c" stroke-width="1"/>' +
      '<path d="M24 31 C24 34 33 34 33 31" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>' +
      '<rect x="14" y="38" width="29" height="14" rx="2" fill="#9a612c" stroke="#2c1908" stroke-width="1.6"/>' +
      '<rect x="23" y="41" width="11" height="4.5" rx="1" fill="#fffbeb" stroke="#5c381c" stroke-width="1"/>' +
      '<path d="M24 48 C24 51 33 51 33 48" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>'
    ),

    // 14. Agent 工作儀表板：戰情雙儀表監視器（進度條＋狀態燈）
    'Agent 工作儀表板': wrapSvg(
      '<path d="M26 49 H38 L41 55 H23 Z" fill="#475569" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<rect x="18" y="54" width="28" height="3.5" rx="1.7" fill="#64748b" stroke="#0f172a" stroke-width="1.5"/>' +
      '<rect x="6" y="12" width="52" height="37" rx="4.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>' +
      '<rect x="9.5" y="15.5" width="23" height="30" rx="2" fill="#0f2537"/>' +
      '<rect x="34.5" y="15.5" width="20" height="30" rx="2" fill="#172033"/>' +
      '<rect x="12" y="20" width="18" height="3.5" rx="1.5" fill="#334155"/>' +
      '<rect x="12" y="20" width="14" height="3.5" rx="1.5" fill="#34d399"/>' +
      '<rect x="12" y="28" width="18" height="3.5" rx="1.5" fill="#334155"/>' +
      '<rect x="12" y="28" width="11" height="3.5" rx="1.5" fill="#38bdf8"/>' +
      '<rect x="12" y="36" width="18" height="3.5" rx="1.5" fill="#334155"/>' +
      '<rect x="12" y="36" width="16" height="3.5" rx="1.5" fill="#fbbf24"/>' +
      '<circle cx="40.5" cy="23" r="2.6" fill="#34d399"/>' +
      '<circle cx="48.5" cy="23" r="2.6" fill="#34d399"/>' +
      '<circle cx="40.5" cy="31.5" r="2.6" fill="#fbbf24"/>' +
      '<circle cx="48.5" cy="31.5" r="2.6" fill="#38bdf8"/>' +
      '<rect x="38" y="38" width="13" height="3.5" rx="1.5" fill="#5eead4"/>'
    ),

    // 15. Sprint 駕駛艙：領航羅盤／計時儀表盤
    'Sprint 駕駛艙': wrapSvg(
      '<circle cx="32" cy="11" r="4.5" stroke="#fbbf24" stroke-width="2.4"/>' +
      '<rect x="29" y="13" width="6" height="4" rx="1" fill="#d97706" stroke="#3b1d07" stroke-width="1.3"/>' +
      '<circle cx="32" cy="36" r="21" fill="#d99b38" stroke="#3b2310" stroke-width="2"/>' +
      '<circle cx="32" cy="36" r="17.2" fill="#0f2537" stroke="#fde68a" stroke-width="1.5"/>' +
      '<path d="M32 21 V24 M32 48 V51 M17 36 H20 M44 36 H47" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>' +
      '<polygon points="32,23 36,36 32,39 28,36" fill="#ef4444" stroke="#7f1d1d" stroke-width="1"/>' +
      '<polygon points="32,49 36,36 32,33 28,36" fill="#f8fafc" stroke="#475569" stroke-width="1"/>' +
      '<circle cx="32" cy="36" r="3.2" fill="#fbbf24" stroke="#3b2310" stroke-width="1.3"/>'
    ),

    // 16. 訂餐前台：溫熱陶瓷咖啡杯＋餐盒
    '訂餐前台': wrapSvg(
      '<rect x="26" y="21" width="28" height="29" rx="4" fill="#c27a38" stroke="#3b2310" stroke-width="2"/>' +
      '<rect x="26" y="21" width="28" height="10" rx="3.5" fill="#df9b56" stroke="#3b2310" stroke-width="1.8"/>' +
      '<rect x="37" y="21" width="6" height="29" fill="#dc2626" stroke="#450a0a" stroke-width="1.2"/>' +
      '<path d="M16 18 C14 14 18 12 16 9 M22 18 C20 14 24 12 22 9" stroke="#fde68a" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M27 33 H31 C34 33 34 43 31 43 H27" stroke="#fff7ed" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M9 28 H28 L26 48 C25.7 50.5 23.8 52 21.3 52 H15.7 C13.2 52 11.3 50.5 11 48 Z" fill="#fffbeb" stroke="#3b2310" stroke-width="2" stroke-linejoin="round"/>' +
      '<ellipse cx="18.5" cy="28" rx="9.5" ry="2.8" fill="#78350f" stroke="#3b2310" stroke-width="1.5"/>' +
      '<rect x="11" y="36" width="15" height="6" rx="1.5" fill="#f59e0b" fill-opacity="0.82"/>'
    ),

    // 17. 訂餐後台：餐廳出單板／點單收銀機
    '訂餐後台': wrapSvg(
      '<path d="M20 9 H41 V26 H20 Z" fill="#fffbeb" stroke="#334155" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<line x1="24" y1="14" x2="37" y2="14" stroke="#64748b" stroke-width="1.8" stroke-linecap="round"/>' +
      '<line x1="24" y1="19" x2="34" y2="19" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M11 26 H53 L56 45 H8 Z" fill="#334155" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="14" y="29" width="24" height="12" rx="2" fill="#0f2537" stroke="#64748b" stroke-width="1.3"/>' +
      '<line x1="17" y1="34" x2="33" y2="34" stroke="#34d399" stroke-width="2" stroke-linecap="round"/>' +
      '<line x1="17" y1="38" x2="27" y2="38" stroke="#5eead4" stroke-width="1.6" stroke-linecap="round"/>' +
      '<rect x="42" y="29" width="8" height="5" rx="1.2" fill="#34d399"/>' +
      '<rect x="42" y="36" width="8" height="5" rx="1.2" fill="#fbbf24"/>' +
      '<rect x="8" y="45" width="48" height="10" rx="2.5" fill="#475569" stroke="#0f172a" stroke-width="2"/>' +
      '<rect x="26" y="48.5" width="12" height="3" rx="1.5" fill="#cbd5e1"/>'
    ),
  };

  window.STUDY_SHELF_OBJECTS = OBJECTS;
})();
