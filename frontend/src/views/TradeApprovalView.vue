<template>
  <div class="approval-page">
    <PageFocusBanner text="元富方案 1（模擬版）：AI 盤前提出條件單並算出 2×ATR 停損，由你一鍵核准後交給本機 Windows PC 自動盯盤模擬成交，不動真錢。" />

    <!-- 未登入管理員：Google 帳號驗證鎖定卡片 -->
    <section v-if="!authStore.isAdmin" class="card login-gate" data-testid="auto-trade-login-gate">
      <div class="gate-badge">🔐 Google 帳號驗證鎖定</div>
      <h1>交易核准中心（模擬模式）</h1>
      <p v-if="authStore.isLoggedIn" class="gate-warn" role="alert">
        目前登入帳號（<strong>{{ authStore.email }}</strong>）不在管理員白名單（<code>allowed_admin_emails</code>）內，請改用授權的 Google 帳號或輸入管理員密碼。
      </p>
      <p v-else class="gate-desc">
        為保護下單條件與風控設定，本頁僅開放授權管理員（<code>allowed_admin_emails</code>）操作。
      </p>

      <div class="gate-actions">
        <button
          type="button"
          class="btn google-login-btn"
          data-testid="google-login-btn"
          @click="startGoogleLogin"
        >
          🔑 使用 Google 帳號登入驗證
        </button>
        <button
          v-if="authStore.isLoggedIn"
          type="button"
          class="btn btn-outline"
          @click="authStore.logout()"
        >
          登出目前帳號
        </button>
      </div>
      <p v-if="loginError" class="gate-error" role="alert">{{ loginError }}</p>

      <details class="fallback-login">
        <summary>或使用管理員密碼登入（備援／本機測試）</summary>
        <form class="fallback-form" @submit.prevent="directLogin">
          <input
            v-model="directSecret"
            type="password"
            class="inp"
            placeholder="輸入管理員密碼（ADMIN_SECRET）"
            autocomplete="current-password"
          />
          <button type="submit" class="btn btn-primary" :disabled="directLogging || !directSecret">
            {{ directLogging ? '驗證中…' : '密碼登入' }}
          </button>
        </form>
      </details>
    </section>

    <!-- 已通過管理員驗證 -->
    <template v-else>
      <!-- 頂部狀態橫幅 -->
      <section class="card top-banner" :class="{ 'is-paused': config.kill_switch }" data-testid="auto-trade-banner">
        <div class="banner-left">
          <div class="banner-badges">
            <span class="sim-pill" data-testid="sim-mode-badge">🧪 模擬模式（SIMULATION — 不動真錢）</span>
            <span
              class="pc-pill"
              :class="isPcOnline ? 'is-online' : 'is-offline'"
              data-testid="pc-heartbeat-pill"
            >
              <span class="dot"></span>
              {{ isPcOnline ? '本機 PC 在線' : '本機 PC 離線' }}
              <small v-if="heartbeatText">（{{ heartbeatText }}）</small>
            </span>
          </div>
          <h1>AI 盤前條件單核准中心</h1>
          <p class="banner-sub">
            核准後送交本機 <code>SimBroker</code> 監看；目前登入：<strong>{{ authStore.email || authStore.name }}</strong>
          </p>
        </div>

        <div class="banner-actions">
          <button
            type="button"
            class="btn kill-btn"
            :class="{ 'is-active': config.kill_switch }"
            data-testid="kill-switch-btn"
            :disabled="busyAction"
            @click="toggleKillSwitch"
          >
            {{ config.kill_switch ? '▶ 解除緊急煞車' : '🛑 緊急煞車（Kill Switch）' }}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            data-testid="generate-proposals-btn"
            :disabled="busyAction"
            @click="handleGenerateProposals"
          >
            🤖 產生 AI 盤前提案
          </button>
          <button
            type="button"
            class="btn btn-outline"
            data-testid="toggle-manual-btn"
            @click="showManualForm = !showManualForm"
          >
            {{ showManualForm ? '收合手動單' : '➕ 手動條件單' }}
          </button>
        </div>
      </section>

      <div v-if="config.kill_switch" class="alert-banner is-danger" role="alert" data-testid="kill-switch-alert">
        🛑 緊急煞車啟動中：本機 PC 執行器已暫停所有待命條件單與模擬下單，直到你解除煞車為止。
      </div>

      <p v-if="feedbackMsg" class="feedback-bar" :class="feedbackIsError ? 'is-err' : 'is-ok'" role="status">
        {{ feedbackMsg }}
      </p>

      <!-- 家中 PC 台新即時行情看盤區（100% 唯讀） -->
      <section class="card live-quotes-panel" data-testid="taishin-live-quotes-panel">
        <div class="live-head">
          <div class="live-title-group">
            <h2>📡 家中 PC 台新即時行情（100% 唯讀）</h2>
            <div class="live-badges">
              <span
                class="runner-pill"
                :class="runnerStatus.is_online ? 'is-online' : (runnerStatus.last_quote_push_at ? 'is-standby' : 'is-idle')"
                data-testid="live-runner-status"
              >
                <span class="dot"></span>
                {{ runnerStatusText }}
              </span>
              <span class="source-pill" data-testid="live-source-badge">🛡️ 台新 Nova API 唯讀・0 筆真單</span>
            </div>
          </div>

          <div class="live-controls">
            <button
              type="button"
              class="btn btn-outline btn-sm"
              data-testid="live-quotes-refresh-btn"
              :disabled="refreshingQuotes"
              @click="manualRefreshQuotes"
            >
              {{ refreshingQuotes ? '刷新中…' : '🔄 立即刷新' }}
            </button>
            <button
              type="button"
              class="btn btn-sm poll-toggle-btn"
              :class="autoPollEnabled ? 'is-on' : 'is-off'"
              data-testid="live-quotes-autopoll-btn"
              :aria-pressed="autoPollEnabled"
              @click="toggleAutoPoll"
            >
              {{ autoPollEnabled ? '⏱ 自動更新 10s：開' : '⏸ 自動更新：已暫停' }}
            </button>
          </div>
        </div>

        <div v-if="liveQuotes.length" class="live-quote-grid">
          <article
            v-for="q in liveQuotes"
            :key="q.symbol"
            class="live-quote-card"
            :class="quoteChangeClass(q.change)"
            :data-testid="`live-quote-card-${q.symbol}`"
          >
            <div class="lq-top">
              <div class="lq-ident">
                <strong class="lq-symbol">{{ q.symbol }}</strong>
                <span class="lq-name">{{ q.name || quotes[q.symbol]?.name || '' }}</span>
              </div>
              <span class="lq-time">{{ formatQuoteStamp(q) }}</span>
            </div>

            <div class="lq-price-row">
              <strong class="lq-price" :class="quoteChangeClass(q.change)">
                {{ formatPrice(effectiveLivePrice(q)) }}
              </strong>
              <span class="lq-change-pill" :class="quoteChangeClass(q.change)">
                {{ formatQuoteChange(q) }}
              </span>
            </div>

            <div class="lq-metrics">
              <div class="lq-metric">
                <span>參考價</span>
                <strong>{{ formatPrice(q.reference_price) }}</strong>
              </div>
              <div class="lq-metric">
                <span>總成交量</span>
                <strong>{{ formatVolume(q.total_volume) }}</strong>
              </div>
              <div class="lq-metric">
                <span>{{ q.bid_price || q.ask_price ? '委買 / 委賣' : '收盤價' }}</span>
                <strong v-if="q.bid_price || q.ask_price">
                  {{ formatPrice(q.bid_price) }} / {{ formatPrice(q.ask_price) }}
                </strong>
                <strong v-else>{{ formatPrice(q.close_price) }}</strong>
              </div>
            </div>

            <div class="lq-strategy" :class="strategyHint(q).tone">
              {{ strategyHint(q).text }}
            </div>
          </article>
        </div>

        <div v-else class="live-empty" data-testid="live-quotes-empty">
          <p>
            尚未收到家中 PC 的台新即時報價。請在家中 PC 雙擊
            <code>4_start_sim_live_quotes.bat</code>
            （或從 <a href="/wake/" class="wake-link">/wake/</a> 喚醒電腦）開始同步台新報價。
          </p>
        </div>
      </section>

      <!-- 手動建立條件單抽屜 -->
      <section v-if="showManualForm" class="card manual-panel" data-testid="manual-order-form">
        <div class="panel-head">
          <h2>➕ 手動建立買進條件單（必過三道硬風控）</h2>
          <span class="hint-text">僅限白名單標的、不超過單筆上限、必帶停損價</span>
        </div>
        <form class="manual-grid" @submit.prevent="submitManualOrder">
          <label class="field">
            <span>股票代號</span>
            <input v-model.trim="manualForm.symbol" class="inp" placeholder="例如 0050 / 3041" required />
          </label>
          <label class="field">
            <span>觸發條件</span>
            <select v-model="manualForm.condition_op" class="inp">
              <option value="<=">&lt;= 低接承接</option>
              <option value=">=">&gt;= 突破確認</option>
            </select>
          </label>
          <label class="field">
            <span>觸發買價</span>
            <input v-model.number="manualForm.trigger_price" type="number" step="0.01" min="0.01" class="inp" required />
          </label>
          <label class="field">
            <span>買進股數（股）</span>
            <input v-model.number="manualForm.quantity" type="number" step="1" min="1" class="inp" required />
          </label>
          <label class="field">
            <span>強制停損價（必填）</span>
            <input v-model.number="manualForm.stop_loss_price" type="number" step="0.01" min="0.01" class="inp" required />
          </label>
          <label class="field">
            <span>停利價（選填）</span>
            <input v-model.number="manualForm.take_profit_price" type="number" step="0.01" min="0.01" class="inp" />
          </label>
          <label class="field field-wide">
            <span>進場理由</span>
            <input v-model.trim="manualForm.reasoning" class="inp" placeholder="簡短說明為何在這個價位接" />
          </label>
          <div v-if="manualRisk.hasRisk" class="risk-alert-box field-full" role="alert" data-testid="manual-risk-alert">
            <strong>⚠️ 停損價高於現價／價格已過期，請調整價格再送出</strong>
            <ul>
              <li v-for="(msg, idx) in manualRisk.issues" :key="idx">{{ msg }}</li>
            </ul>
          </div>
          <div class="manual-submit">
            <span class="est-amt" :class="{ 'is-over': manualEstimated > config.max_order_amount }">
              預估金額：{{ formatCurrency(manualEstimated) }}
              <small v-if="manualRisk.refPrice != null">（最新現價 {{ formatPrice(manualRisk.refPrice) }}）</small>
            </span>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="busyAction || manualRisk.hasRisk || manualEstimated > config.max_order_amount"
            >
              {{ manualRisk.hasRisk ? '⛔ 價格異常，不可送出' : '送入待審核區' }}
            </button>
          </div>
        </form>
      </section>

      <!-- 風控與白名單設定條 -->
      <section class="card risk-bar" data-testid="risk-config-bar">
        <div class="risk-top">
          <div class="whitelist-block">
            <div class="block-label">核准交易白名單（配置 A 硬鎖）</div>
            <div class="chip-row">
              <span v-for="sym in draftWhitelist" :key="sym" class="wl-chip">
                <strong>{{ sym }}</strong>
                <small v-if="quotes[sym]?.name">{{ quotes[sym].name }}</small>
                <button
                  type="button"
                  class="chip-del"
                  :aria-label="`移除 ${sym}`"
                  @click="removeWhitelistSymbol(sym)"
                >×</button>
              </span>
              <div class="wl-add">
                <input
                  v-model.trim="newSymbolInput"
                  class="inp wl-inp"
                  placeholder="新增代號"
                  maxlength="6"
                  @keydown.enter.prevent="addWhitelistSymbol"
                />
                <button type="button" class="btn btn-outline btn-sm" @click="addWhitelistSymbol">加入</button>
              </div>
            </div>
          </div>

          <div class="caps-block">
            <label class="cap-field">
              <span>單筆上限（NT$）</span>
              <input v-model.number="draftMaxOrder" type="number" step="10000" min="1000" class="inp cap-inp" />
            </label>
            <label class="cap-field">
              <span>單日上限（NT$）</span>
              <input v-model.number="draftMaxDaily" type="number" step="10000" min="1000" class="inp cap-inp" />
            </label>
            <button type="button" class="btn btn-outline save-cfg-btn" :disabled="busyAction" @click="saveConfig">
              儲存風控設定
            </button>
          </div>
        </div>

        <div class="quota-row">
          <div class="quota-meta">
            <span>今日已成交額度：<strong>{{ formatCurrency(summary.today_used_amount) }}</strong> ／ {{ formatCurrency(config.max_daily_amount) }}</span>
            <span>剩餘可用：<strong>{{ formatCurrency(summary.today_remaining_amount) }}</strong></span>
          </div>
          <div class="quota-track" role="progressbar" :aria-valuenow="dailyUsedPct" aria-valuemin="0" aria-valuemax="100">
            <div class="quota-fill" :class="{ 'is-high': dailyUsedPct >= 85 }" :style="{ width: `${dailyUsedPct}%` }"></div>
          </div>
        </div>
      </section>

      <!-- 三大實戰分頁 -->
      <div class="tabs filter-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="tab-button"
          :class="{ active: activeTab === 'PENDING' }"
          data-testid="tab-pending"
          @click="activeTab = 'PENDING'"
        >
          1. 待你審核提案（{{ pendingOrders.length }}）
        </button>
        <button
          type="button"
          role="tab"
          class="tab-button"
          :class="{ active: activeTab === 'ARMED' }"
          data-testid="tab-armed"
          @click="activeTab = 'ARMED'"
        >
          2. PC 監看待命中（{{ armedOrders.length }}）
        </button>
        <button
          type="button"
          role="tab"
          class="tab-button"
          :class="{ active: activeTab === 'LEDGER' }"
          data-testid="tab-ledger"
          @click="activeTab = 'LEDGER'"
        >
          3. 模擬成交與損益帳本（{{ ledgerOrders.length }}）
        </button>
      </div>

      <!-- 分頁 1：待審核提案 -->
      <section v-if="activeTab === 'PENDING'" class="tab-content" data-testid="panel-pending">
        <div v-if="pendingOrders.length" class="order-grid">
          <article
            v-for="order in pendingOrders"
            :key="order.order_id"
            class="card order-card"
            :class="{ 'has-risk-alert': pendingRisk(order).hasRisk }"
            :data-testid="`pending-card-${order.symbol}`"
          >
            <div class="order-head">
              <div>
                <div class="symbol-line">
                  <h2>{{ order.symbol }} {{ order.name }}</h2>
                  <span class="cond-pill">{{ order.side }} {{ getEdit(order).condition_op }} {{ getEdit(order).trigger_price }}</span>
                  <span v-if="getReferencePrice(order.symbol) != null" class="ref-price-pill">
                    現價 {{ formatPrice(getReferencePrice(order.symbol)) }}
                  </span>
                </div>
                <p class="order-meta">單號 {{ order.order_id }} · 有效至 {{ order.valid_until }}</p>
              </div>
              <span class="status-badge" :class="pendingRisk(order).hasRisk ? 'is-danger' : 'is-pending'">
                {{ pendingRisk(order).hasRisk ? '⚠️ 價格異常' : '待審核' }}
              </span>
            </div>

            <div
              v-if="pendingRisk(order).hasRisk"
              class="risk-alert-box"
              role="alert"
              :data-testid="`pending-risk-alert-${order.symbol}`"
            >
              <strong>⚠️ 停損價高於現價／價格已過期，請調整價格或撤單重算</strong>
              <ul>
                <li v-for="(msg, idx) in pendingRisk(order).issues" :key="idx">{{ msg }}</li>
              </ul>
            </div>

            <div class="edit-grid">
              <label class="field">
                <span>條件方向</span>
                <select v-model="getEdit(order).condition_op" class="inp">
                  <option value="<=">&lt;= 低接</option>
                  <option value=">=">&gt;= 突破</option>
                </select>
              </label>
              <label class="field">
                <span>觸發買價</span>
                <input v-model.number="getEdit(order).trigger_price" type="number" step="0.05" min="0.01" class="inp" />
              </label>
              <label class="field">
                <span>股數（股）</span>
                <input v-model.number="getEdit(order).quantity" type="number" step="10" min="1" class="inp" />
              </label>
              <label class="field">
                <span>2×ATR 停損（必填）</span>
                <input v-model.number="getEdit(order).stop_loss_price" type="number" step="0.05" min="0.01" class="inp" />
              </label>
              <label class="field">
                <span>3×ATR 停利</span>
                <input v-model.number="getEdit(order).take_profit_price" type="number" step="0.05" min="0.01" class="inp" />
              </label>
              <div class="field est-box">
                <span>預估委託金額</span>
                <strong :class="{ 'is-over': editEstimated(order) > config.max_order_amount }">
                  {{ formatCurrency(editEstimated(order)) }}
                </strong>
                <small v-if="editEstimated(order) > config.max_order_amount" class="over-warn">
                  超出單筆上限 {{ formatCurrency(config.max_order_amount) }}
                </small>
              </div>
            </div>

            <div class="reason-box">
              <span class="label">AI 盤前決策說明（ATR14 = {{ order.atr_14 }}）</span>
              <p>{{ order.reasoning }}</p>
            </div>

            <div class="action-row">
              <button
                type="button"
                class="btn approve-btn"
                :data-testid="`approve-btn-${order.symbol}`"
                :disabled="busyAction || pendingRisk(order).hasRisk || editEstimated(order) > config.max_order_amount"
                @click="handleApprove(order)"
              >
                {{ pendingRisk(order).hasRisk ? '⛔ 價格異常，已鎖定核准' : '✅ 核准交給 PC 待命' }}
              </button>
              <button
                type="button"
                class="btn reject-btn"
                :disabled="busyAction"
                @click="handleReject(order)"
              >
                ✕ 駁回
              </button>
            </div>
          </article>
        </div>
        <div v-else class="card empty-state">
          目前沒有待審核條件單，可點擊上方「🤖 產生 AI 盤前提案」或「➕ 手動條件單」。
        </div>
      </section>

      <!-- 分頁 2：PC 監看待命中 -->
      <section v-if="activeTab === 'ARMED'" class="tab-content" data-testid="panel-armed">
        <div v-if="armedOrders.length" class="order-grid">
          <article
            v-for="order in armedOrders"
            :key="order.order_id"
            class="card order-card"
            :class="{ 'has-risk-alert': armedRisk(order).hasRisk }"
            :data-testid="`armed-card-${order.symbol}`"
          >
            <div class="order-head">
              <div>
                <div class="symbol-line">
                  <h2>{{ order.symbol }} {{ order.name }}</h2>
                  <span class="cond-pill">現價 {{ order.condition_op }} {{ order.trigger_price }}</span>
                </div>
                <p class="order-meta">核准時間 {{ formatTime(order.approved_at) }} · 核准人 {{ order.approved_by }}</p>
              </div>
              <span class="status-badge" :class="armedRisk(order).hasRisk ? 'is-danger' : 'is-armed'">
                {{ armedRisk(order).hasRisk ? '⚠️ 價格異常，請撤單' : (config.kill_switch ? '已暫停（煞車）' : 'PC 監看中') }}
              </span>
            </div>

            <div
              v-if="armedRisk(order).hasRisk"
              class="risk-alert-box"
              role="alert"
              :data-testid="`armed-risk-alert-${order.symbol}`"
            >
              <strong>⚠️ 停損價高於現價／價格已過期，請立即點擊下方「撤單（Cancel）」並重新產生提案！</strong>
              <ul>
                <li v-for="(msg, idx) in armedRisk(order).issues" :key="idx">{{ msg }}</li>
              </ul>
            </div>

            <div class="armed-metrics">
              <div>
                <span class="label">最新參考價</span>
                <strong>{{ quotePrice(order.symbol) }}</strong>
              </div>
              <div>
                <span class="label">距離觸發價</span>
                <strong :class="{ 'is-risk-val': armedRisk(order).hasRisk }">{{ distanceToTriggerPct(order) }}</strong>
              </div>
              <div>
                <span class="label">委託股數／金額</span>
                <strong>{{ order.quantity }} 股 · {{ formatCurrency(order.estimated_amount) }}</strong>
              </div>
              <div>
                <span class="label">停損 ／ 停利鎖定</span>
                <strong :class="{ 'is-risk-val': armedRisk(order).stopLossInvalid }">
                  {{ order.stop_loss_price }} ／ {{ order.take_profit_price || '—' }}
                </strong>
              </div>
            </div>

            <div class="action-row">
              <button
                type="button"
                class="btn reject-btn"
                :disabled="busyAction"
                @click="handleCancel(order)"
              >
                撤單（Cancel）
              </button>
            </div>
          </article>
        </div>
        <div v-else class="card empty-state">目前沒有交給本機 PC 待命的條件單。</div>
      </section>

      <!-- 分頁 3：模擬成交與損益帳本 -->
      <section v-if="activeTab === 'LEDGER'" class="tab-content" data-testid="panel-ledger">
        <div class="kpi-strip">
          <div class="card kpi-card">
            <span class="label">模擬總本金</span>
            <strong>{{ formatCurrency(summary.initial_capital) }}</strong>
          </div>
          <div class="card kpi-card">
            <span class="label">模擬可用現金</span>
            <strong>{{ formatCurrency(summary.available_cash) }}</strong>
          </div>
          <div class="card kpi-card">
            <span class="label">已實現淨損益</span>
            <strong :class="pnlClass(summary.realized_pnl)">{{ formatSignedCurrency(summary.realized_pnl) }}</strong>
          </div>
          <div class="card kpi-card">
            <span class="label">未實現損益（估算）</span>
            <strong :class="pnlClass(summary.unrealized_pnl)">{{ formatSignedCurrency(summary.unrealized_pnl) }}</strong>
          </div>
          <div class="card kpi-card">
            <span class="label">累計手續費＋證交稅</span>
            <strong>{{ formatCurrency(summary.total_fees_and_tax) }}</strong>
          </div>
        </div>

        <div class="card table-card">
          <h2>模擬成交與平倉明細（手續費 0.1425%、證交稅 ETF 0.1%／個股 0.3%）</h2>
          <div v-if="ledgerOrders.length" class="table-wrap">
            <table class="ledger-table">
              <thead>
                <tr>
                  <th>標的</th>
                  <th>狀態</th>
                  <th>股數</th>
                  <th>成交均價</th>
                  <th>平倉價</th>
                  <th>手續費</th>
                  <th>證交稅</th>
                  <th>淨損益</th>
                  <th>時間／備註</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="o in ledgerOrders" :key="o.order_id">
                  <td><strong>{{ o.symbol }}</strong> {{ o.name }}</td>
                  <td><span class="status-badge" :class="statusBadgeClass(o.status)">{{ statusLabel(o.status) }}</span></td>
                  <td>{{ o.quantity }}</td>
                  <td>{{ o.filled_price ?? '—' }}</td>
                  <td>{{ o.closed_price ?? '—' }}</td>
                  <td>{{ formatCurrency(o.fee) }}</td>
                  <td>{{ formatCurrency(o.tax) }}</td>
                  <td :class="pnlClass(o.pnl)"><strong>{{ formatSignedCurrency(o.pnl) }}</strong></td>
                  <td>{{ formatTime(o.closed_at || o.filled_at || o.updated_at) }} {{ o.close_reason ? `(${o.close_reason})` : '' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="empty-state">尚無模擬成交或平倉紀錄。</div>
        </div>

        <div class="card table-card">
          <h2>不可竄改操作軌跡（Audit Trail）</h2>
          <div v-if="auditLogs.length" class="table-wrap">
            <table class="ledger-table">
              <thead>
                <tr>
                  <th>時間</th>
                  <th>角色／操作者</th>
                  <th>動作</th>
                  <th>標的</th>
                  <th>內容說明</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in auditLogs" :key="a.audit_id">
                  <td>{{ formatTime(a.timestamp) }}</td>
                  <td>{{ a.actor }}</td>
                  <td><code>{{ a.action }}</code></td>
                  <td>{{ a.symbol || '—' }}</td>
                  <td>{{ a.detail }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="empty-state">尚無操作稽核紀錄。</div>
        </div>
      </section>

      <!-- 既有紙上訊號日誌（僅於舊版 /api/v1/trade/pending 有項目時顯示，保留向後相容） -->
      <section v-if="legacyTrades.length" class="legacy-section">
        <p v-if="logMsg" class="log-msg">{{ logMsg }}</p>
        <div class="trade-grid">
          <article v-for="trade in legacyTrades" :key="trade.id" class="card trade-card">
            <div class="trade-head">
              <div>
                <h2>{{ trade.symbol }}</h2>
                <p>{{ trade.createdAt }}</p>
              </div>
              <div class="status-row">
                <span class="badge" :class="trade.type === 'BUY' ? 'buy' : 'sell'">{{ trade.type }}</span>
                <span class="badge pending">{{ trade.status }}</span>
              </div>
            </div>
            <div class="trade-metrics">
              <div><span class="label">信心度</span><strong>{{ trade.confidence }}%</strong></div>
              <div><span class="label">數量</span><strong>{{ trade.quantity }}</strong></div>
              <div><span class="label">預估價格</span><strong>{{ trade.estimatedPrice }}</strong></div>
            </div>
            <div class="reason-box">
              <span class="label">決策說明</span>
              <p>{{ trade.reasoning }}</p>
            </div>
            <div v-if="trade.status === 'PENDING'" class="action-row">
              <button class="btn approve-btn" @click="submitLegacyDecision(trade, 'approve')" :disabled="submittingId === trade.id">核准</button>
              <button class="btn reject-btn" @click="submitLegacyDecision(trade, 'reject')" :disabled="submittingId === trade.id">拒絕</button>
            </div>
          </article>
        </div>
      </section>
      <p v-else-if="logMsg" class="log-msg">{{ logMsg }}</p>
    </template>
  </div>
</template>

<script setup>
import PageFocusBanner from '../components/PageFocusBanner.vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { loadJournal, saveJournal, localDateStr } from '../lib/tradeMath'
import { fetchWithRetry } from '../lib/apiFetch'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()
const API_BASE = import.meta.env.VITE_API_BASE ?? ''

function authHeaders() {
  return { 'X-Admin-Token': authStore.token || '' }
}

// ── 登入相關（Google OAuth + 管理員密碼備援） ──
const directSecret = ref('')
const directLogging = ref(false)
const loginError = ref('')

function startGoogleLogin() {
  const clientId = window.__GOOGLE_CLIENT_ID__ || ''
  if (!clientId) {
    loginError.value = '此環境尚未設定 Google Client ID，請展開下方「管理員密碼登入」。'
    return
  }
  sessionStorage.setItem('post_login_redirect', '/trade-approval')
  const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36)
  sessionStorage.setItem('gsi_nonce', nonce)
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: window.location.origin + '/admin',
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce,
    prompt: 'select_account',
  })
  window.location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + params.toString()
}

async function directLogin() {
  if (!directSecret.value || directLogging.value) return
  directLogging.value = true
  loginError.value = ''
  try {
    const r = await fetch(`${API_BASE}/api/v1/auth/direct-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: directSecret.value }),
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok || !data.valid) {
      loginError.value = data.detail || '密碼錯誤'
      return
    }
    authStore.token = data.token
    authStore.user = { email: data.email, name: data.name, avatar: data.avatar, is_admin: data.is_admin }
    localStorage.setItem('admin_token', data.token)
    localStorage.setItem('admin_user', JSON.stringify(authStore.user))
    directSecret.value = ''
    await refreshAll()
  } catch {
    loginError.value = '網路錯誤，請稍後再試'
  } finally {
    directLogging.value = false
  }
}

// ── 元富方案 1 自動條件單狀態 ──
const activeTab = ref('PENDING')
const busyAction = ref(false)
const feedbackMsg = ref('')
const feedbackIsError = ref(false)
const showManualForm = ref(false)

const config = ref({
  mode: 'SIMULATION',
  whitelist: ['0050', '3041', '2498'],
  initial_capital: 1000000,
  max_order_amount: 100000,
  max_daily_amount: 300000,
  kill_switch: false,
  executor_heartbeat: { online: false, seconds_ago: null, host: '', broker_name: 'SimBroker' },
})
const summary = ref({
  initial_capital: 1000000,
  available_cash: 1000000,
  realized_pnl: 0,
  unrealized_pnl: 0,
  total_fees_and_tax: 0,
  today_used_amount: 0,
  today_remaining_amount: 300000,
})
const orders = ref([])
const auditLogs = ref([])
const quotes = ref({})
const liveQuotes = ref([])
const runnerStatus = ref({
  is_online: false,
  seconds_ago: null,
  last_quote_push_at: null,
  pushed_at: null,
  quote_source: '',
  runner_mode: 'SIMULATION',
  market_open: false,
  symbols_count: 0,
  host: '',
})
const autoPollEnabled = ref(true)
const refreshingQuotes = ref(false)
const orderEdits = reactive({})

const draftWhitelist = ref(['0050', '3041', '2498'])
const draftMaxOrder = ref(100000)
const draftMaxDaily = ref(300000)
const newSymbolInput = ref('')

const manualForm = reactive({
  symbol: '0050',
  condition_op: '<=',
  trigger_price: 195,
  quantity: 400,
  stop_loss_price: 189,
  take_profit_price: 205,
  reasoning: '手動設定支撐低接條件單',
})

const manualEstimated = computed(() => {
  return Math.round(Number(manualForm.trigger_price || 0) * Number(manualForm.quantity || 0))
})

const pendingOrders = computed(() => orders.value.filter(o => o.status === 'PENDING'))
const armedOrders = computed(() => orders.value.filter(o => o.status === 'ARMED'))
const ledgerOrders = computed(() => orders.value.filter(o => ['FILLED', 'CLOSED', 'REJECTED', 'CANCELLED'].includes(o.status)))

const dailyUsedPct = computed(() => {
  const cap = Number(config.value.max_daily_amount || 300000)
  if (cap <= 0) return 0
  return Math.min(100, Math.round((Number(summary.value.today_used_amount || 0) / cap) * 100))
})

const isPcOnline = computed(() => {
  return Boolean(config.value.executor_heartbeat?.online || runnerStatus.value.is_online)
})

const heartbeatText = computed(() => {
  const hb = config.value.executor_heartbeat
  if (runnerStatus.value.is_online && runnerStatus.value.seconds_ago != null) {
    return `${runnerStatus.value.seconds_ago} 秒前 · 台新唯讀`
  }
  if (!hb || hb.seconds_ago == null) return '尚未連線'
  return `${hb.seconds_ago} 秒前 · ${hb.broker_name || 'SimBroker'}`
})

const runnerStatusText = computed(() => {
  const rs = runnerStatus.value
  if (rs.is_online) {
    const sec = rs.seconds_ago != null ? rs.seconds_ago : 0
    const sessionTag = rs.market_open ? '盤中' : '盤後'
    return `家中 PC 在線（${sec} 秒前更新 · ${sessionTag}）`
  }
  if (rs.last_quote_push_at) {
    return `盤後待命／離線（最後更新 ${formatClock(rs.last_quote_push_at)}）`
  }
  return '盤後待命／尚未推播'
})

function effectiveLivePrice(q) {
  const raw = q?.last_price ?? q?.close_price ?? q?.reference_price
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : null
}

function formatPrice(val) {
  if (val == null || val === '') return '—'
  const n = Number(val)
  return Number.isFinite(n) ? n.toFixed(2) : '—'
}

function formatVolume(val) {
  if (val == null || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return `${new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 }).format(n)} 張`
}

function formatClock(isoStr) {
  if (!isoStr) return '—'
  const s = String(isoStr)
  if (s.includes('T')) return s.split('T')[1].slice(0, 5)
  if (s.includes(' ')) return s.split(' ')[1].slice(0, 5)
  return s.slice(0, 5)
}

function formatQuoteStamp(q) {
  const d = q?.date ? String(q.date).slice(5) : ''
  const t = q?.quote_time ? String(q.quote_time).slice(0, 8) : ''
  return [d, t].filter(Boolean).join(' ') || '最新報價'
}

function quoteChangeClass(change) {
  const n = Number(change || 0)
  if (n > 0) return 'is-up'
  if (n < 0) return 'is-down'
  return 'is-flat'
}

function formatQuoteChange(q) {
  const chg = q?.change != null ? Number(q.change) : null
  const pct = q?.change_percent != null ? Number(q.change_percent) : null
  if (chg == null && pct == null) return '平盤 0.00%'
  const arrow = chg > 0 ? '▲ ' : chg < 0 ? '▼ ' : ''
  const chgStr = chg != null ? `${chg > 0 ? '+' : ''}${chg.toFixed(2)}` : ''
  const pctStr = pct != null ? `(${pct > 0 ? '+' : ''}${pct.toFixed(2)}%)` : ''
  return `${arrow}${chgStr} ${pctStr}`.trim()
}

function strategyHint(q) {
  const sym = String(q?.symbol || '').toUpperCase()
  const cur = effectiveLivePrice(q)
  const armed = orders.value.find(o => o.symbol === sym && o.status === 'ARMED')
  const filled = orders.value.find(o => o.symbol === sym && o.status === 'FILLED')
  const pending = orders.value.find(o => o.symbol === sym && o.status === 'PENDING')

  const pctDiff = (target) => {
    if (!cur || !target) return '—'
    const p = ((Number(target) - cur) / cur) * 100
    return `${p >= 0 ? '+' : ''}${p.toFixed(2)}%`
  }

  if (armed) {
    const risk = armedRisk(armed)
    if (risk.hasRisk) {
      return {
        tone: 'is-danger',
        text: `⚠️ 已核准監看單價格異常（${armed.condition_op} ${armed.trigger_price}｜停損 ${armed.stop_loss_price}），請立即撤單重算！`,
      }
    }
    return {
      tone: 'is-armed',
      text: `🎯 已核准觸發 ${armed.condition_op} ${armed.trigger_price}（距 ${pctDiff(armed.trigger_price)}）｜停損 ${armed.stop_loss_price}（距 ${pctDiff(armed.stop_loss_price)}）`,
    }
  }
  if (filled) {
    return {
      tone: 'is-filled',
      text: `📌 模擬持有 均價 ${filled.filled_price}｜停損 ${filled.stop_loss_price}（距 ${pctDiff(filled.stop_loss_price)}）`,
    }
  }
  if (pending) {
    const risk = pendingRisk(pending)
    if (risk.hasRisk) {
      return {
        tone: 'is-danger',
        text: `⚠️ 待審提案價格異常（${pending.condition_op} ${pending.trigger_price}｜停損 ${pending.stop_loss_price}），請調整或駁回重算！`,
      }
    }
    return {
      tone: 'is-pending',
      text: `📝 待審提案 ${pending.condition_op} ${pending.trigger_price}（距 ${pctDiff(pending.trigger_price)}）｜停損 ${pending.stop_loss_price}`,
    }
  }
  return {
    tone: 'is-none',
    text: '目前無進行中條件單，可點上方「🤖 產生 AI 盤前提案」建立監看。',
  }
}

async function manualRefreshQuotes() {
  if (refreshingQuotes.value) return
  refreshingQuotes.value = true
  try {
    await loadOverview(false)
  } finally {
    refreshingQuotes.value = false
  }
}

function toggleAutoPoll() {
  autoPollEnabled.value = !autoPollEnabled.value
}

function getEdit(order) {
  if (!orderEdits[order.order_id]) {
    orderEdits[order.order_id] = {
      condition_op: order.condition_op,
      trigger_price: order.trigger_price,
      quantity: order.quantity,
      stop_loss_price: order.stop_loss_price,
      take_profit_price: order.take_profit_price,
    }
  }
  return orderEdits[order.order_id]
}

function editEstimated(order) {
  const ed = getEdit(order)
  return Math.round(Number(ed.trigger_price || 0) * Number(ed.quantity || 0))
}

function getReferencePrice(symbol) {
  const sym = String(symbol || '').trim().toUpperCase()
  if (!sym) return null
  const lq = liveQuotes.value.find(item => String(item?.symbol || '').toUpperCase() === sym)
  const liveP = effectiveLivePrice(lq)
  if (liveP != null) return liveP
  const q = quotes.value[sym]
  const fallback = Number(q?.close)
  return Number.isFinite(fallback) && fallback > 0 ? fallback : null
}

function evaluateBuyPriceRisks({ symbol, side = 'BUY', condition_op, trigger_price, stop_loss_price, take_profit_price }) {
  const refPrice = getReferencePrice(symbol)
  if (String(side || 'BUY').toUpperCase() !== 'BUY') {
    return { hasRisk: false, stopLossInvalid: false, issues: [], refPrice }
  }
  const issues = []
  let stopLossInvalid = false
  const trig = Number(trigger_price)
  const sl = Number(stop_loss_price)
  const hasTp = take_profit_price != null && take_profit_price !== ''
  const tp = hasTp ? Number(take_profit_price) : null
  const op = String(condition_op || '<=')

  if (!Number.isFinite(sl) || sl <= 0) {
    stopLossInvalid = true
    issues.push('買單必須設定有效停損價（需大於 0）。')
  } else if (Number.isFinite(trig) && trig > 0 && sl >= trig) {
    stopLossInvalid = true
    issues.push(`停損價（${sl.toFixed(2)}）不可高於或等於觸發買價（${trig.toFixed(2)}）。`)
  }

  if (tp != null && Number.isFinite(tp) && Number.isFinite(trig) && trig > 0 && tp <= trig) {
    issues.push(`停利價（${tp.toFixed(2)}）必須高於觸發買價（${trig.toFixed(2)}）。`)
  }

  if (refPrice != null && refPrice > 0) {
    if (Number.isFinite(sl) && sl > 0 && sl >= refPrice) {
      stopLossInvalid = true
      issues.push(`停損價（${sl.toFixed(2)}）高於或等於最新現價（${refPrice.toFixed(2)}），成交瞬間會異常停損。`)
    }
    if (op === '<=' && Number.isFinite(trig) && trig > refPrice) {
      issues.push(`低接買進（<=）觸發價（${trig.toFixed(2)}）高於最新現價（${refPrice.toFixed(2)}），開盤會立刻無條件市價成交。`)
    }
    if (op === '>=' && Number.isFinite(trig) && trig > refPrice * 1.15) {
      issues.push(`突破買進（>=）觸發價（${trig.toFixed(2)}）高於最新現價（${refPrice.toFixed(2)}）逾 15%，疑似過期價格。`)
    }
  }

  return { hasRisk: issues.length > 0, stopLossInvalid, issues, refPrice }
}

function pendingRisk(order) {
  const ed = getEdit(order)
  return evaluateBuyPriceRisks({
    symbol: order.symbol,
    side: order.side,
    condition_op: ed.condition_op,
    trigger_price: ed.trigger_price,
    stop_loss_price: ed.stop_loss_price,
    take_profit_price: ed.take_profit_price,
  })
}

function armedRisk(order) {
  return evaluateBuyPriceRisks({
    symbol: order.symbol,
    side: order.side,
    condition_op: order.condition_op,
    trigger_price: order.trigger_price,
    stop_loss_price: order.stop_loss_price,
    take_profit_price: order.take_profit_price,
  })
}

const manualRisk = computed(() =>
  evaluateBuyPriceRisks({
    symbol: manualForm.symbol,
    side: 'BUY',
    condition_op: manualForm.condition_op,
    trigger_price: manualForm.trigger_price,
    stop_loss_price: manualForm.stop_loss_price,
    take_profit_price: manualForm.take_profit_price,
  })
)

function quotePrice(symbol) {
  const p = getReferencePrice(symbol)
  return p != null ? p.toFixed(2) : '—'
}

function distanceToTriggerPct(order) {
  const cur = getReferencePrice(order.symbol)
  if (!cur || !order.trigger_price) return '—'
  const pct = ((Number(order.trigger_price) - cur) / cur) * 100
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`
}

function setFeedback(msg, isErr = false) {
  feedbackMsg.value = msg
  feedbackIsError.value = isErr
}

async function apiRequest(path, options = {}) {
  const response = await fetchWithRetry(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(options.headers || {}) },
    ...options,
  })
  const payload = await response.json().catch(() => ({}))
  if (response.status === 401 && path.includes('/auto-trade/')) {
    authStore.logout()
    loginError.value = '登入已過期，請重新驗證管理員身分'
  }
  if (!response.ok) throw new Error(payload?.detail || 'API 請求失敗')
  return payload?.data ?? payload
}

function syncDraftConfig(cfg) {
  draftWhitelist.value = [...(cfg.whitelist || [])]
  draftMaxOrder.value = Number(cfg.max_order_amount || 100000)
  draftMaxDaily.value = Number(cfg.max_daily_amount || 300000)
}

async function loadOverview(syncDraft = true) {
  if (!authStore.isAdmin) return
  try {
    const data = await apiRequest('/api/v1/auto-trade/overview')
    if (data?.config) {
      config.value = data.config
      if (syncDraft) syncDraftConfig(data.config)
    }
    if (data?.summary) summary.value = data.summary
    orders.value = Array.isArray(data?.orders) ? data.orders : []
    auditLogs.value = Array.isArray(data?.audit) ? data.audit : []
    quotes.value = data?.quotes || {}
    liveQuotes.value = Array.isArray(data?.live_quotes) ? data.live_quotes : []
    if (data?.runner_status) runnerStatus.value = data.runner_status
  } catch (err) {
    // 若處於未連線測試環境，保持安全空狀態
    setFeedback(err.message || '載入條件單資料失敗', true)
  }
}

function addWhitelistSymbol() {
  const sym = String(newSymbolInput.value || '').trim().toUpperCase()
  if (!sym) return
  if (!/^[0-9A-Z]{4,6}$/.test(sym)) {
    setFeedback(`代號「${sym}」格式不正確（需為 4～6 碼英數字）`, true)
    return
  }
  if (!draftWhitelist.value.includes(sym)) {
    draftWhitelist.value.push(sym)
  }
  newSymbolInput.value = ''
}

function removeWhitelistSymbol(sym) {
  if (draftWhitelist.value.length <= 1) {
    setFeedback('白名單至少須保留 1 檔標的', true)
    return
  }
  draftWhitelist.value = draftWhitelist.value.filter(s => s !== sym)
}

async function saveConfig() {
  busyAction.value = true
  try {
    const cfg = await apiRequest('/api/v1/auto-trade/config', {
      method: 'PUT',
      body: JSON.stringify({
        whitelist: draftWhitelist.value,
        max_order_amount: Number(draftMaxOrder.value),
        max_daily_amount: Number(draftMaxDaily.value),
      }),
    })
    config.value = cfg
    syncDraftConfig(cfg)
    await loadOverview(false)
    setFeedback('已更新白名單與配置 A 風控上限')
  } catch (err) {
    setFeedback(err.message, true)
  } finally {
    busyAction.value = false
  }
}

async function toggleKillSwitch() {
  busyAction.value = true
  const nextPaused = !config.value.kill_switch
  try {
    const cfg = await apiRequest('/api/v1/auto-trade/kill-switch', {
      method: 'POST',
      body: JSON.stringify({ paused: nextPaused, reason: nextPaused ? '管理員按下緊急煞車' : '管理員解除煞車' }),
    })
    config.value = cfg
    await loadOverview(false)
    setFeedback(nextPaused ? '🛑 已啟動緊急煞車，PC 停止所有下單' : '▶ 已解除煞車，PC 恢復監看待命')
  } catch (err) {
    setFeedback(err.message, true)
  } finally {
    busyAction.value = false
  }
}

async function handleGenerateProposals() {
  busyAction.value = true
  try {
    const res = await apiRequest('/api/v1/auto-trade/proposals/generate', { method: 'POST' })
    const count = res?.created?.length || 0
    const skipped = res?.skipped_symbols || []
    await loadOverview(false)
    activeTab.value = 'PENDING'
    setFeedback(
      count > 0
        ? `已產生 ${count} 筆 AI 盤前條件單提案${skipped.length ? `（已有待審或待命單略過：${skipped.join('、')}）` : ''}`
        : `目前白名單標的（${skipped.join('、')}）皆已有進行中提案或待命單`
    )
  } catch (err) {
    setFeedback(err.message, true)
  } finally {
    busyAction.value = false
  }
}

async function submitManualOrder() {
  busyAction.value = true
  try {
    const created = await apiRequest('/api/v1/auto-trade/orders/manual', {
      method: 'POST',
      body: JSON.stringify({
        symbol: manualForm.symbol,
        side: 'BUY',
        condition_op: manualForm.condition_op,
        trigger_price: Number(manualForm.trigger_price),
        quantity: Number(manualForm.quantity),
        stop_loss_price: Number(manualForm.stop_loss_price),
        take_profit_price: manualForm.take_profit_price ? Number(manualForm.take_profit_price) : null,
        reasoning: manualForm.reasoning,
      }),
    })
    showManualForm.value = false
    activeTab.value = 'PENDING'
    await loadOverview(false)
    setFeedback(`已建立 ${created.symbol} 手動條件單，請確認後核准交給 PC`)
  } catch (err) {
    setFeedback(err.message, true)
  } finally {
    busyAction.value = false
  }
}

async function handleApprove(order) {
  busyAction.value = true
  const ed = getEdit(order)
  try {
    await apiRequest(`/api/v1/auto-trade/orders/${encodeURIComponent(order.order_id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({
        condition_op: ed.condition_op,
        trigger_price: Number(ed.trigger_price),
        quantity: Number(ed.quantity),
        stop_loss_price: Number(ed.stop_loss_price),
        take_profit_price: ed.take_profit_price ? Number(ed.take_profit_price) : null,
      }),
    })
    await loadOverview(false)
    setFeedback(`✅ 已核准 ${order.symbol}（${ed.condition_op} ${ed.trigger_price} × ${ed.quantity} 股），交給本機 PC 監看待命`)
  } catch (err) {
    setFeedback(err.message, true)
  } finally {
    busyAction.value = false
  }
}

async function handleReject(order) {
  busyAction.value = true
  try {
    await apiRequest(`/api/v1/auto-trade/orders/${encodeURIComponent(order.order_id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason: '管理員於審核中心駁回' }),
    })
    await loadOverview(false)
    setFeedback(`已駁回 ${order.symbol} 提案`)
  } catch (err) {
    setFeedback(err.message, true)
  } finally {
    busyAction.value = false
  }
}

async function handleCancel(order) {
  busyAction.value = true
  try {
    await apiRequest(`/api/v1/auto-trade/orders/${encodeURIComponent(order.order_id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: '管理員手動撤單' }),
    })
    await loadOverview(false)
    setFeedback(`已撤銷 ${order.symbol} 待命條件單`)
  } catch (err) {
    setFeedback(err.message, true)
  } finally {
    busyAction.value = false
  }
}

// ── 舊版 C1 紙上交易相容層（僅於 /api/v1/trade/pending 回傳項目時顯示） ──
const legacyTrades = ref([])
const submittingId = ref('')
const logMsg = ref('')

async function loadLegacyTrades() {
  if (!authStore.isAdmin) return
  try {
    const payload = await apiRequest('/api/v1/trade/pending?status=PENDING')
    const list = Array.isArray(payload) ? payload : Array.isArray(payload?.items) ? payload.items : []
    legacyTrades.value = list.map((item, idx) => ({
      id: item.id || item.task_id || `trade-${idx}`,
      taskId: item.task_id || item.id || `trade-${idx}`,
      symbol: item.symbol || item.stock_symbol || 'N/A',
      type: String(item.type || item.signal || item.action || 'HOLD').toUpperCase(),
      status: String(item.status || 'PENDING').toUpperCase(),
      confidence: Math.max(0, Math.min(100, Math.round(Number(item.confidence ?? 0) <= 1 ? Number(item.confidence ?? 0) * 100 : Number(item.confidence ?? 0)))),
      quantity: item.quantity ?? item.qty ?? 0,
      rawQuantity: Number(item.quantity ?? item.qty ?? 0),
      rawPrice: Number(item.estimated_price ?? item.estimatedPrice ?? item.price ?? 0),
      estimatedPrice: formatCurrency(item.estimated_price ?? item.estimatedPrice ?? item.price ?? 0),
      reasoning: item.reasoning || item.reason || '無決策說明',
      createdAt: formatTime(item.created_at || item.createdAt || item.timestamp),
    }))
  } catch {
    legacyTrades.value = []
  }
}

async function submitLegacyDecision(trade, action) {
  submittingId.value = trade.id
  logMsg.value = ''
  try {
    await apiRequest('/api/v1/trade/approve', {
      method: 'POST',
      body: JSON.stringify({ task_id: trade.taskId, action }),
    })
    if (action === 'approve') {
      const entry = Number(trade.rawPrice)
      if (entry > 0) {
        const side = trade.type === 'SELL' ? 'short' : 'long'
        let dist = entry * 0.05
        let name = trade.symbol
        try {
          const payload = await apiRequest(`/api/v1/risk/sizing/${encodeURIComponent(trade.symbol)}`)
          const robust = payload?.suggested_stops?.find(s => s.label === '穩健')
          if (Number(robust?.distance) > 0) dist = Number(robust.distance)
          else if (Number(payload?.atr) > 0) dist = 2 * Number(payload.atr)
          if (payload?.name) name = payload.name
        } catch { /* fallback */ }
        const stop = Math.round((side === 'short' ? entry + dist : entry - dist) * 100) / 100
        const journal = loadJournal()
        if (journal.some(t => t.status === 'open' && t.symbol === trade.symbol && t.side === side)) {
          logMsg.value = `已核准 ${trade.symbol}；交易日誌已有同方向進行中部位，未重複寫入。`
        } else {
          journal.unshift({
            id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
            symbol: trade.symbol, name, side, entry, stop, target: null,
            lots: Math.max(1, Math.floor((Number(trade.rawQuantity) || 0) / 1000)),
            tag: 'AI核准', openDate: localDateStr(),
            status: 'open', exit: null, exitDate: null,
          })
          saveJournal(journal)
          logMsg.value = `已核准 ${trade.symbol} 並記錄到交易日誌（紙上交易：進場 ${entry}、停損 ${stop}）。到「交易日誌」平倉即納入統計。`
        }
      }
    }
    await loadLegacyTrades()
  } catch (error) {
    window.alert(error.message || '提交失敗')
  }
  submittingId.value = ''
}

// ── 格式化工具 ──
function formatCurrency(value) {
  return `NT$ ${new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 }).format(Number(value || 0))}`
}

function formatSignedCurrency(value) {
  const num = Number(value || 0)
  const prefix = num > 0 ? '+' : num < 0 ? '-' : ''
  return `${prefix}NT$ ${new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 }).format(Math.abs(num))}`
}

function formatTime(value) {
  if (!value) return '—'
  return String(value).replace('T', ' ').slice(0, 16)
}

function pnlClass(val) {
  const n = Number(val || 0)
  return n > 0 ? 'pnl-up' : n < 0 ? 'pnl-down' : ''
}

function statusLabel(st) {
  return {
    PENDING: '待審核',
    ARMED: 'PC 待命',
    FILLED: '持有中',
    CLOSED: '已平倉',
    REJECTED: '已駁回',
    CANCELLED: '已撤單',
  }[st] || st
}

function statusBadgeClass(st) {
  return {
    PENDING: 'is-pending',
    ARMED: 'is-armed',
    FILLED: 'is-filled',
    CLOSED: 'is-closed',
    REJECTED: 'is-rejected',
    CANCELLED: 'is-cancelled',
  }[st] || ''
}

async function refreshAll() {
  if (!authStore.isAdmin) return
  await Promise.all([loadOverview(true), loadLegacyTrades()])
}

let pollTimer = null
function handleVisibilityChange() {
  if (!document.hidden && authStore.isAdmin && autoPollEnabled.value) {
    loadOverview(false)
  }
}

onMounted(async () => {
  await refreshAll()
  document.addEventListener('visibilitychange', handleVisibilityChange)
  pollTimer = setInterval(() => {
    if (authStore.isAdmin && autoPollEnabled.value && !document.hidden) {
      loadOverview(false)
    }
  }, 10000)
})

watch(() => authStore.isAdmin, (isAdm) => {
  if (isAdm) refreshAll()
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<style scoped>
.approval-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  font-size: 16px;
  line-height: 1.55;
  color: var(--text-primary);
}

/* Google 登入鎖定卡片 */
.login-gate {
  max-width: 620px;
  margin: 24px auto;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.gate-badge {
  align-self: flex-start;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--blue-soft);
  color: var(--accent-blue);
  font-size: 0.95rem;
  font-weight: 700;
}

.login-gate h1 {
  margin: 0;
  font-size: 1.65rem;
}

.gate-desc,
.gate-warn {
  margin: 0;
  font-size: 1rem;
  color: var(--text-secondary);
}

.gate-warn {
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--warn-soft);
  color: var(--text-primary);
}

.gate-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 4px;
}

.google-login-btn {
  padding: 12px 20px;
  font-size: 1.05rem;
  font-weight: 700;
  background: var(--accent-blue);
  color: var(--on-accent);
  border: none;
  border-radius: 10px;
  cursor: pointer;
}

.gate-error {
  margin: 0;
  color: var(--color-up);
  font-weight: 600;
}

.fallback-login {
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
  font-size: 0.95rem;
  color: var(--text-secondary);
}

.fallback-login summary {
  cursor: pointer;
  font-weight: 600;
}

.fallback-form {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}

/* 頂部狀態橫幅 */
.top-banner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 20px 22px;
}

.top-banner.is-paused {
  border-color: var(--color-up);
}

.banner-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 8px;
}

.sim-pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 14px;
  border-radius: 999px;
  background: var(--warn-soft);
  color: var(--text-primary);
  border: 1px solid var(--color-warning);
  font-size: 0.95rem;
  font-weight: 700;
}

.pc-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 0.95rem;
  font-weight: 600;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
}

.pc-pill .dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--text-muted);
}

.pc-pill.is-online {
  border-color: var(--color-down);
  background: var(--down-soft);
}

.pc-pill.is-online .dot {
  background: var(--color-down);
}

.top-banner h1 {
  margin: 0;
  font-size: 1.55rem;
}

.banner-sub {
  margin: 4px 0 0;
  color: var(--text-secondary);
  font-size: 0.96rem;
}

.banner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.btn {
  padding: 10px 16px;
  border-radius: 10px;
  font-size: 0.98rem;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid transparent;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--accent-blue);
  color: var(--on-accent);
}

.btn-outline {
  background: var(--bg-elevated);
  color: var(--text-primary);
  border-color: var(--border-color);
}

.btn-sm {
  padding: 7px 12px;
  font-size: 0.9rem;
}

.kill-btn {
  background: var(--up-soft);
  color: var(--color-up);
  border-color: var(--color-up);
}

.kill-btn.is-active {
  background: var(--color-up);
  color: var(--on-accent);
}

.alert-banner.is-danger {
  padding: 14px 18px;
  border-radius: 12px;
  background: var(--up-soft);
  color: var(--color-up);
  border: 1px solid var(--color-up);
  font-weight: 700;
  font-size: 1rem;
}

.feedback-bar {
  margin: 0;
  padding: 12px 16px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.98rem;
}

.feedback-bar.is-ok {
  background: var(--down-soft);
  color: var(--color-down);
}

.feedback-bar.is-err {
  background: var(--up-soft);
  color: var(--color-up);
}

/* 手動條件單表單 & 風控條 */
/* 家中 PC 台新即時行情看盤區（100% 唯讀） */
.live-quotes-panel {
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.live-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.live-title-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.live-title-group h2 {
  margin: 0;
  font-size: 1.3rem;
  color: var(--text-primary);
}

.live-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.runner-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 0.94rem;
  font-weight: 700;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-primary);
}

.runner-pill .dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--text-muted);
  flex-shrink: 0;
}

.runner-pill.is-online {
  border-color: var(--color-down);
  background: var(--down-soft);
}

.runner-pill.is-online .dot {
  background: var(--color-down);
}

.runner-pill.is-standby {
  border-color: var(--color-warning);
  background: var(--warn-soft);
}

.runner-pill.is-standby .dot {
  background: var(--color-warning);
}

.source-pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 0.94rem;
  font-weight: 700;
  background: var(--blue-soft);
  color: var(--accent-blue);
  border: 1px solid var(--accent-blue);
}

.live-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.poll-toggle-btn.is-on {
  background: var(--down-soft);
  color: var(--color-down);
  border-color: var(--color-down);
}

.poll-toggle-btn.is-off {
  background: var(--bg-well);
  color: var(--text-secondary);
  border-color: var(--border-color);
}

.live-quote-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.live-quote-card {
  padding: 18px;
  border-radius: 14px;
  background: var(--bg-elevated);
  border: 1.5px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.live-quote-card.is-up {
  border-top: 4px solid var(--color-up);
}

.live-quote-card.is-down {
  border-top: 4px solid var(--color-down);
}

.live-quote-card.is-flat {
  border-top: 4px solid var(--accent-blue);
}

.lq-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.lq-ident {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.lq-symbol {
  font-size: 1.32rem;
  font-weight: 800;
  color: var(--text-primary);
}

.lq-name {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-secondary);
}

.lq-time {
  font-size: 0.9rem;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

.lq-price-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.lq-price {
  font-size: 2rem;
  line-height: 1.15;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

.lq-price.is-up {
  color: var(--color-up);
}

.lq-price.is-down {
  color: var(--color-down);
}

.lq-change-pill {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 0.96rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: var(--bg-well);
  color: var(--text-primary);
}

.lq-change-pill.is-up {
  background: var(--up-soft);
  color: var(--color-up);
}

.lq-change-pill.is-down {
  background: var(--down-soft);
  color: var(--color-down);
}

.lq-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
}

.lq-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.lq-metric span {
  font-size: 0.88rem;
  color: var(--text-secondary);
  font-weight: 600;
}

.lq-metric strong {
  font-size: 0.98rem;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
  word-break: break-word;
}

.lq-strategy {
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.94rem;
  font-weight: 600;
  line-height: 1.45;
  background: var(--bg-well);
  color: var(--text-secondary);
  border: 1px dashed var(--border-color);
}

.lq-strategy.is-armed {
  background: var(--blue-soft);
  color: var(--accent-blue);
  border-style: solid;
  border-color: var(--accent-blue);
}

.lq-strategy.is-filled {
  background: var(--down-soft);
  color: var(--color-down);
  border-style: solid;
  border-color: var(--color-down);
}

.lq-strategy.is-pending {
  background: var(--warn-soft);
  color: var(--text-primary);
  border-style: solid;
  border-color: var(--color-warning);
}

.lq-strategy.is-danger {
  background: var(--up-soft);
  color: var(--color-up);
  border-style: solid;
  border-width: 2px;
  border-color: var(--color-up);
  font-weight: 700;
}

.live-empty {
  padding: 18px 20px;
  border-radius: 12px;
  background: var(--bg-well);
  border: 1px dashed var(--border-color);
  font-size: 1rem;
  color: var(--text-primary);
}

.live-empty p {
  margin: 0;
}

.wake-link {
  color: var(--accent-blue);
  font-weight: 700;
  text-decoration: underline;
}

.manual-panel,
.risk-bar {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.panel-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.panel-head h2 {
  margin: 0;
  font-size: 1.2rem;
}

.hint-text {
  color: var(--text-secondary);
  font-size: 0.92rem;
}

.manual-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.94rem;
}

.field > span {
  color: var(--text-secondary);
  font-weight: 600;
}

.field-wide {
  grid-column: span 2;
}

.inp {
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-primary);
  color: var(--text-primary);
  font-size: 1rem;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
}

.manual-submit {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.est-amt {
  font-weight: 700;
  font-size: 1rem;
}

.est-amt.is-over,
.is-over,
.over-warn {
  color: var(--color-up);
}

.risk-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-end;
}

.block-label {
  font-weight: 700;
  margin-bottom: 8px;
  font-size: 0.96rem;
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.wl-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px 6px 12px;
  border-radius: 999px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  font-size: 0.95rem;
}

.wl-chip small {
  color: var(--text-secondary);
}

.chip-del {
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 1.1rem;
  line-height: 1;
  padding: 0 4px;
}

.wl-add {
  display: flex;
  gap: 6px;
  align-items: center;
}

.wl-inp {
  width: 110px;
}

.caps-block {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-end;
}

.cap-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.cap-inp {
  width: 140px;
}

.quota-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.quota-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
  font-size: 0.95rem;
}

.quota-track {
  height: 10px;
  border-radius: 999px;
  background: var(--bg-well);
  overflow: hidden;
}

.quota-fill {
  height: 100%;
  background: var(--accent-blue);
  transition: width 0.25s ease;
}

.quota-fill.is-high {
  background: var(--color-up);
}

/* 三大分頁 */
.filter-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.tab-button {
  padding: 10px 18px;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 0.98rem;
  font-weight: 700;
}

.tab-button.active {
  background: var(--accent-blue);
  border-color: var(--accent-blue);
  color: var(--on-accent);
}

.order-grid,
.trade-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 18px;
}

.order-card,
.trade-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.order-card.has-risk-alert {
  border: 2px solid var(--color-up);
  box-shadow: 0 0 0 3px var(--up-soft);
}

.risk-alert-box {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--up-soft);
  border: 2px solid var(--color-up);
  color: var(--color-up);
  font-size: 0.98rem;
  line-height: 1.55;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.risk-alert-box strong {
  font-size: 1.02rem;
  font-weight: 800;
}

.risk-alert-box ul {
  margin: 0;
  padding-left: 20px;
  font-weight: 600;
}

.field-full {
  grid-column: 1 / -1;
}

.ref-price-pill {
  padding: 4px 10px;
  border-radius: 8px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
  font-weight: 700;
  font-size: 0.92rem;
  font-variant-numeric: tabular-nums;
}

.is-risk-val {
  color: var(--color-up);
}

.order-head,
.trade-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.symbol-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.symbol-line h2 {
  margin: 0;
  font-size: 1.3rem;
}

.cond-pill {
  padding: 4px 10px;
  border-radius: 8px;
  background: var(--blue-soft);
  color: var(--accent-blue);
  font-weight: 700;
  font-size: 0.95rem;
}

.order-meta {
  margin: 4px 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.status-badge {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 0.88rem;
  font-weight: 700;
  white-space: nowrap;
}

.status-badge.is-pending { background: var(--warn-soft); color: var(--text-primary); }
.status-badge.is-armed { background: var(--blue-soft); color: var(--accent-blue); }
.status-badge.is-filled { background: var(--down-soft); color: var(--color-down); }
.status-badge.is-closed { background: var(--bg-well); color: var(--text-primary); }
.status-badge.is-rejected,
.status-badge.is-cancelled,
.status-badge.is-danger { background: var(--up-soft); color: var(--color-up); border: 1px solid var(--color-up); }

.edit-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.est-box {
  justify-content: center;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-well);
}

.armed-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.armed-metrics > div,
.reason-box,
.trade-metrics div {
  padding: 12px;
  border-radius: 10px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.label {
  font-size: 0.9rem;
  color: var(--text-secondary);
  font-weight: 600;
}

.reason-box p {
  margin: 4px 0 0;
  font-size: 0.98rem;
  line-height: 1.55;
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.approve-btn {
  background: var(--down-soft);
  color: var(--color-down);
  border-color: var(--color-down);
  flex: 1;
}

.approve-btn:hover:not(:disabled) {
  background: var(--color-down);
  color: var(--on-accent);
}

.reject-btn {
  background: var(--up-soft);
  color: var(--color-up);
  border-color: var(--color-up);
}

.reject-btn:hover:not(:disabled) {
  background: var(--color-up);
  color: var(--on-accent);
}

/* 帳本與 KPI */
.kpi-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

.kpi-card {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kpi-card strong {
  font-size: 1.35rem;
}

.table-card {
  padding: 18px 20px;
  margin-bottom: 16px;
}

.table-card h2 {
  margin: 0 0 12px;
  font-size: 1.15rem;
}

.table-wrap {
  overflow-x: auto;
}

.ledger-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95rem;
}

.ledger-table th,
.ledger-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-color);
  text-align: left;
}

.ledger-table th {
  color: var(--text-secondary);
  font-weight: 700;
}

.pnl-up { color: var(--color-up); }
.pnl-down { color: var(--color-down); }

.empty-state {
  padding: 24px;
  text-align: center;
  color: var(--text-secondary);
  font-size: 1rem;
}

/* 相容舊版 C1 區塊 */
.legacy-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.log-msg {
  color: var(--color-down);
  font-size: 0.98rem;
  font-weight: 600;
}

.trade-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.badge {
  padding: 4px 10px;
  border-radius: 999px;
  color: var(--on-accent);
  font-size: 0.85rem;
  font-weight: 700;
}

.buy { background: var(--color-up); }
.sell { background: var(--color-down); }
.pending { background: var(--color-warning); }

@media (max-width: 1080px) {
  .live-quote-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .live-quote-grid {
    grid-template-columns: 1fr;
  }

  .lq-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .order-grid,
  .trade-grid {
    grid-template-columns: 1fr;
  }

  .edit-grid,
  .armed-metrics,
  .trade-metrics {
    grid-template-columns: 1fr;
  }

  .field-wide {
    grid-column: span 1;
  }
}
</style>
