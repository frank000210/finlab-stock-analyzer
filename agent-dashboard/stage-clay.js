// 2.5D Matte-Clay Diorama Stage ("軟陶微縮棚") for Frank Portal Agent Dashboard
window.CLAY_STAGE = (function () {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function stateIcon(st, bm) {
    if (st === 'blocked' || (bm && bm.cls === 'blocked')) return '❓';
    if (bm && bm.cls === 'queued') return '🚀';
    if (st === 'working' || (bm && bm.cls === 'working')) return '●';
    return '☕';
  }

  function renderUnit(agent, opts, isForeman) {
    var counts = opts.countAgentTasks(agent.id);
    var st = agent.status || 'idle';
    var featured = opts.pickFeaturedTask(agent.id);
    var bm = opts.taskBubbleMeta(featured, agent);
    if (st === 'blocked' && bm.cls === 'done') {
      bm = { cls: 'blocked', icon: '❓', label: '待核准／卡關', id: agent.name, title: agent.statusText || '等待確認' };
    }
    var isSelected = opts.selectedAgentId === agent.id;
    var doingTotal = counts.in_progress + counts.blocked;
    var isBlocked = st === 'blocked' || bm.cls === 'blocked';
    var isWorking = st === 'working' || bm.cls === 'working';
    var figHtml = window.CLAY_SPRITES
      ? window.CLAY_SPRITES.figurine(agent.spriteKey, agent.name)
      : '';
    var meta = window.CLAY_SPRITES ? window.CLAY_SPRITES.meta(agent.spriteKey) : { accent: '#C6B092' };
    var fullTip = '[' + bm.label + '] ' + bm.id + ' ' + bm.title;
    var displayName = agent.id === 'intern-agent' ? '實習生-TONG' : agent.name;
    var subText = agent.id === 'intern-agent' ? '小狗督導・雙週總結' : agent.roleTitle;

    var statusCls = isBlocked ? 'is-blocked' : (isWorking ? 'is-working' : (bm.cls === 'queued' ? 'is-queued' : 'is-idle'));

    return (
      '<button type="button" class="clay-unit ' + statusCls + (isForeman ? ' is-foreman' : '') + (isSelected ? ' selected' : '') + '"' +
      ' data-agent-id="' + esc(agent.id) + '" style="--clay-accent:' + esc(meta.accent) + ';"' +
      ' title="' + esc(fullTip) + '（點擊篩選「' + esc(agent.name) + '」的工作）">' +
        '<div class="clay-ui-bubble ' + esc(bm.cls) + '">' +
          '<div class="clay-ui-bar"><span class="clay-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="clay-ui-id">' + esc(bm.id) + '</span></div>' +
          '<div class="clay-ui-body">' +
            '<span class="clay-ui-dot ' + esc(bm.cls) + '" aria-hidden="true">' + (isBlocked ? '?' : (isWorking ? '' : esc(stateIcon(st, bm)))) + '</span>' +
            '<span class="clay-ui-title">' + esc(bm.title) + '</span>' +
          '</div>' +
        '</div>' +
        (isBlocked ? '<span class="clay-blocked-q" aria-label="卡關待確認">?</span>' : '') +
        '<div class="clay-figure-box">' + figHtml + '</div>' +
        '<div class="clay-nameplate">' + esc(displayName) + '</div>' +
        '<div class="clay-role">' + esc(subText) + '</div>' +
        '<div class="clay-counts">' +
          '<span class="clay-cnt' + (doingTotal ? ' has-doing' : '') + '">進 ' + doingTotal + '</span>' +
          '<span class="clay-cnt' + (counts.todo ? ' has-todo' : '') + '">待 ' + counts.todo + '</span>' +
          '<span class="clay-cnt">完 ' + counts.done + '</span>' +
        '</div>' +
      '</button>'
    );
  }

  function render(container, data, opts) {
    if (!container || !data) return;
    var agents = data.agents || [];
    var tasks = data.tasks || [];

    var todoCnt = 0, doingCnt = 0, blockedCnt = 0, doneCnt = 0;
    tasks.forEach(function (t) {
      if (t.status === 'blocked') blockedCnt++;
      else if (t.status === 'in_progress') doingCnt++;
      else if (t.status === 'todo') todoCnt++;
      else if (t.status === 'done') doneCnt++;
    });

    var foreman = agents.find(function (a) { return a.zone === 'command'; });
    var meetAgents = [];
    var portalActive = [];
    var finlabActive = [];
    var loungeAgents = [];

    agents.forEach(function (a) {
      if (a.zone === 'command') return;
      var place = opts.classicAgentPlace(a);
      if (place === 'foreman_meet') meetAgents.push(a);
      else if (place === 'lounge') loungeAgents.push(a);
      else if (a.zone === 'finlab') finlabActive.push(a);
      else portalActive.push(a);
    });

    var plantHtml = '<img class="clay-plant-decor clay-plant-left" src="assets/clay/fig-prop-plant.webp" alt="" aria-hidden="true">' +
                    '<img class="clay-plant-decor clay-plant-right" src="assets/clay/fig-prop-plant.webp" alt="" aria-hidden="true">';

    var roadSvg =
      '<svg class="clay-road-svg" viewBox="0 0 1200 540" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M 110 215 H 1090 Q 1125 215 1125 250 V 395 Q 1125 430 1090 430 H 110 Q 75 430 75 395 V 250 Q 75 215 110 215 Z" fill="none" stroke="var(--clay-road)" stroke-width="26" stroke-linejoin="round"/>' +
        '<path d="M 110 215 H 1090 Q 1125 215 1125 250 V 395 Q 1125 430 1090 430 H 110 Q 75 430 75 395 V 250 Q 75 215 110 215 Z" fill="none" stroke="var(--clay-road-dash)" stroke-width="2.5" stroke-dasharray="14 12" stroke-linecap="round"/>' +
        '<path d="M 600 135 V 430" fill="none" stroke="var(--clay-road)" stroke-width="22"/>' +
        '<path d="M 600 135 V 430" fill="none" stroke="var(--clay-road-dash)" stroke-width="2.2" stroke-dasharray="12 10" stroke-linecap="round"/>' +
      '</svg>';

    var statusWindowHtml =
      '<div class="clay-studio-window">' +
        '<div class="clay-win-head">' +
          '<span class="clay-dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
          '<span>🏺 霧面軟陶工作室 · 即時指揮窗</span>' +
        '</div>' +
        '<div class="clay-win-body">' +
          '<div class="clay-kpi"><span class="clay-kpi-dot is-doing"></span><strong>' + doingCnt + '</strong><span>進行中</span></div>' +
          '<div class="clay-kpi"><span class="clay-kpi-dot is-blocked"></span><strong>' + blockedCnt + '</strong><span>卡關</span></div>' +
          '<div class="clay-kpi"><span class="clay-kpi-dot is-todo"></span><strong>' + todoCnt + '</strong><span>待辦</span></div>' +
          '<div class="clay-kpi"><span class="clay-kpi-dot is-done"></span><strong>' + doneCnt + '</strong><span>已完成</span></div>' +
        '</div>' +
      '</div>';

    var meetHtml = meetAgents.length
      ? '<div class="clay-meet-zone">' +
          '<div class="clay-zone-title">📋 工頭匯報／待核准區</div>' +
          '<div class="clay-meet-row">' + meetAgents.map(function (a) { return renderUnit(a, opts, false); }).join('') + '</div>' +
        '</div>'
      : '';

    var portalHtml = portalActive.length
      ? portalActive.map(function (a) { return renderUnit(a, opts, false); }).join('')
      : '<div class="clay-zone-empty">☕ 入口團隊目前在休憩角待命，派工即上工桌</div>';

    var finlabHtml = finlabActive.length
      ? finlabActive.map(function (a) { return renderUnit(a, opts, false); }).join('')
      : '<div class="clay-zone-empty">☕ FinLab 專員目前在休憩角待命，派工即上工桌</div>';

    var loungeHtml = loungeAgents.length
      ? loungeAgents.map(function (a) { return renderUnit(a, opts, false); }).join('')
      : '<div class="clay-zone-empty">⚡ 全員上工中，休憩角目前無人待命</div>';

    container.innerHTML =
      '<div class="clay-plinth">' +
        roadSvg +
        plantHtml +
        '<div class="clay-top-bar">' +
          '<span class="clay-plaque">🏢 Frank Studio · 霧面軟陶微縮棚</span>' +
          '<span class="clay-plaque">點選任一人偶可聚焦篩選任務</span>' +
        '</div>' +
        '<div class="clay-command-row">' +
          (foreman ? renderUnit(foreman, opts, true) : '') +
          statusWindowHtml +
          meetHtml +
        '</div>' +
        '<div class="clay-zones-grid">' +
          '<div class="clay-zone-box">' +
            '<div class="clay-zone-title">🏛️ 入口各站 &amp; 小狗 TONG（作業區）</div>' +
            '<div class="clay-zone-units">' + portalHtml + '</div>' +
          '</div>' +
          '<div class="clay-zone-box">' +
            '<div class="clay-zone-title">📈 FinLab 主站 5 大類（作業區）</div>' +
            '<div class="clay-zone-units">' + finlabHtml + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="clay-lounge-box">' +
          '<div class="clay-zone-title">☕ 軟陶休憩角（待命・☕ 茶杯休息區）</div>' +
          '<div class="clay-lounge-units">' + loungeHtml + '</div>' +
        '</div>' +
      '</div>';

    container.querySelectorAll('.clay-unit[data-agent-id]').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-agent-id');
        if (opts.onSelectAgent) opts.onSelectAgent(id);
      });
    });
  }

  return { render: render };
})();
