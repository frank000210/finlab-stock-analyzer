import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'home',
    alias: '/market-hub',
    component: () => import('./views/MarketHubView.vue'),
  },
  {
    path: '/legacy-home',
    name: 'legacy-home',
    component: () => import('./views/HomeView.vue'),
  },
  {
    path: '/overview',
    name: 'overview',
    component: () => import('./views/OverviewView.vue'),
  },
  {
    path: '/decision',
    name: 'decision',
    component: () => import('./views/DecisionView.vue'),
  },
  {
    path: '/watchlist',
    name: 'watchlist',
    component: () => import('./views/WatchlistView.vue'),
  },
  {
    path: '/graph',
    name: 'graph',
    component: () => import('./views/GraphView.vue'),
  },
  {
    path: '/rotation',
    name: 'rotation',
    component: () => import('./views/RotationView.vue'),
  },
  {
    path: '/compare',
    name: 'compare',
    component: () => import('./views/StockCompareView.vue'),
  },
  {
    path: '/etf-compare',
    name: 'etf-compare',
    component: () => import('./views/EtfCompareView.vue'),
  },
  {
    path: '/market-lights',
    name: 'market-lights',
    component: () => import('./views/MarketLightsView.vue'),
  },
  {
    path: '/news-checker',
    name: 'news-checker',
    component: () => import('./views/NewsCheckerView.vue'),
  },
  {
    path: '/screener',
    name: 'screener',
    component: () => import('./views/ScreenerView.vue'),
  },
  {
    path: '/stocks/:symbol',
    name: 'analysis',
    component: () => import('./views/AnalysisView.vue'),
  },
  {
    path: '/stocks/:symbol/backtest',
    name: 'backtest',
    component: () => import('./views/BacktestView.vue'),
  },
  {
    path: '/stocks/:symbol/seasonal',
    name: 'seasonal',
    component: () => import('./views/SeasonalView.vue'),
  },
  {
    path: '/stocks/:symbol/lead-lag',
    name: 'lead-lag',
    component: () => import('./views/LeadLagView.vue'),
  },
  {
    path: '/stocks/:symbol/major-players',
    name: 'major-players',
    component: () => import('./views/MajorPlayersView.vue'),
  },
  {
    path: '/stocks/:symbol/chip',
    name: 'chip',
    component: () => import('./views/ChipAnalysisView.vue'),
  },
  {
    path: '/stocks/:symbol/social-buzz',
    name: 'social-buzz',
    component: () => import('./views/SocialBuzzView.vue'),
  },
  {
    path: '/stocks/:symbol/public-data',
    name: 'public-data',
    component: () => import('./views/PublicDataView.vue'),
  },
  {
    path: '/risk-sizing',
    name: 'risk-sizing',
    component: () => import('./views/RiskSizingView.vue'),
  },
  {
    path: '/portfolio-heat',
    name: 'portfolio-heat',
    component: () => import('./views/PortfolioHeatView.vue'),
  },
  {
    path: '/journal',
    name: 'journal',
    component: () => import('./views/JournalView.vue'),
  },
  {
    path: '/events',
    name: 'events',
    component: () => import('./views/EventDeskView.vue'),
  },
  {
    path: '/events/briefs/:id',
    name: 'event-brief',
    component: () => import('./views/EventBriefView.vue'),
  },
  {
    path: '/monte-carlo',
    name: 'monte-carlo',
    component: () => import('./views/MonteCarloView.vue'),
  },
  {
    path: '/price-alerts',
    name: 'price-alerts',
    component: () => import('./views/PriceAlertView.vue'),
  },
  {
    path: '/signals',
    name: 'signals',
    component: () => import('./views/SignalsView.vue'),
  },
  {
    path: '/daily-brief',
    name: 'daily-brief',
    component: () => import('./views/DailyBriefView.vue'),
  },
  {
    path: '/command',
    name: 'command',
    component: () => import('./views/CommandView.vue'),
  },
  {
    path: '/ignition-desk',
    name: 'ignition-desk',
    component: () => import('./views/IgnitionDeskView.vue'),
  },
  {
    path: '/ai-hud',
    name: 'ai-hud',
    component: () => import('./views/AiHudWarRoomView.vue'),
  },
  {
    path: '/guide',
    name: 'guide',
    component: () => import('./views/OnboardingView.vue'),
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('./views/SettingsView.vue'),
  },
  {
    path: '/trade-dashboard',
    name: 'TradeDashboard',
    component: () => import('./views/TradeDashboardView.vue'),
  },
  {
    path: '/ai-signals',
    name: 'AISignals',
    component: () => import('./views/AISignalsView.vue'),
  },
  {
    path: '/risk-monitor',
    name: 'RiskMonitor',
    component: () => import('./views/RiskMonitorView.vue'),
  },
  {
    path: '/data-agent',
    name: 'DataAgent',
    component: () => import('./views/DataAgentView.vue'),
  },
  {
    path: '/trade-approval',
    name: 'TradeApproval',
    component: () => import('./views/TradeApprovalView.vue'),
  },
  {
    path: '/signal-rules',
    name: 'SignalRules',
    component: () => import('./views/SignalRulesView.vue'),
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('./views/AdminView.vue'),
  },
  {
    path: '/feedback',
    name: 'feedback',
    component: () => import('./views/FeedbackView.vue'),
  },
  {
    path: '/kb-qa',
    name: 'kb-qa',
    component: () => import('./views/KbQaView.vue'),
  },
  // 學習中心：Claude Code 客製化課程（教材在 repo 根目錄 course/）
  {
    path: '/learn',
    name: 'learn',
    component: () => import('./views/LearnHomeView.vue'),
  },
  {
    path: '/learn/placement',
    name: 'learn-placement',
    component: () => import('./views/LearnPlacementView.vue'),
  },
  {
    path: '/learn/u/:unitId',
    name: 'learn-unit',
    component: () => import('./views/LearnUnitView.vue'),
  },
  {
    path: '/learn/cert/:certId',
    name: 'learn-cert',
    component: () => import('./views/LearnCertificateView.vue'),
  },
  {
    path: '/learn/admin',
    name: 'learn-admin',
    component: () => import('./views/LearnAdminView.vue'),
  },
  // 建站教學：給非 IT 人員看的「從申請帳號到上線」說明（純靜態頁，不需登入）
  {
    path: '/build-guide',
    name: 'build-guide',
    component: () => import('./views/BuildGuideView.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
