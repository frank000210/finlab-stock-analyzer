// Matte-Clay Figurines & Circular Portraits Helper (shared across /, /spline, /sprint)
window.CLAY_SPRITES = (function () {
  var KEYS = {
    foreman:  { accent: '#C6B092', badge: '#4A5D3B', label: '工頭' },
    portal:   { accent: '#4B5868', badge: '#8C4B47', label: '門面管家' },
    share:    { accent: '#6B846B', badge: '#4A5D3B', label: '筆記助教' },
    revival:  { accent: '#7E6B84', badge: '#5A4A63', label: '晨興書記' },
    kb:       { accent: '#59748C', badge: '#3E556B', label: '圖書館員' },
    decision: { accent: '#5A7C73', badge: '#3A5438', label: '決策掃描' },
    stock:    { accent: '#B26346', badge: '#8C4830', label: '個股分析' },
    market:   { accent: '#C29148', badge: '#8F682A', label: '關聯輪動' },
    risk:     { accent: '#4A5362', badge: '#363E4B', label: '風控紀律' },
    platform: { accent: '#52728A', badge: '#3B576C', label: '平台總管' },
    intern:   { accent: '#D99B58', badge: '#4D8B84', label: '實習生-TONG' }
  };

  function safeKey(key) {
    return KEYS[key] ? key : 'foreman';
  }

  function escAttr(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function avatarUrl(key) {
    return 'assets/clay/avatar-' + safeKey(key) + '.webp';
  }

  function figurineUrl(key) {
    return 'assets/clay/fig-' + safeKey(key) + '.webp';
  }

  function avatar(key, alt, extraClass) {
    var k = safeKey(key);
    var label = alt || KEYS[k].label;
    var cls = 'avatar-clay' + (extraClass ? ' ' + extraClass : '');
    return (
      '<img class="' + cls + '" src="' + avatarUrl(k) + '" alt="' + escAttr(label) + '"' +
      ' loading="eager" decoding="async"' +
      ' onerror="this.onerror=null;this.style.visibility=\'hidden\'">'
    );
  }

  function figurine(key, alt, extraClass) {
    var k = safeKey(key);
    var label = alt || KEYS[k].label;
    var cls = 'clay-figurine-img' + (extraClass ? ' ' + extraClass : '');
    return (
      '<img class="' + cls + '" src="' + figurineUrl(k) + '" alt="' + escAttr(label) + '"' +
      ' loading="eager" decoding="async"' +
      ' onerror="this.onerror=null;this.style.visibility=\'hidden\'">'
    );
  }

  function meta(key) {
    return KEYS[safeKey(key)];
  }

  return {
    avatarUrl: avatarUrl,
    figurineUrl: figurineUrl,
    avatar: avatar,
    figurine: figurine,
    meta: meta,
    keys: Object.keys(KEYS)
  };
})();
