/**
 * 四關看盤台 — 即時部位風控與安全買進上限計算模組（對齊台股 1 張 = 1000 股與零股）。
 */

export function round2(v) {
  return Math.round((Number(v) || 0) * 100) / 100
}

export function calcPositionRisk({
  capital = 300000,
  riskPct = 2,
  entryPrice = 0,
  stopPrice = 0,
  ema200 = 0,
  targetMode = 'ema200',
  maxSafeStopPct = 10,
} = {}) {
  const cap = Math.max(0, Number(capital) || 0)
  const rPct = Math.max(0, Number(riskPct) || 0)
  const entry = Math.max(0, Number(entryPrice) || 0)
  const stop = Math.max(0, Number(stopPrice) || 0)
  const ema = Math.max(0, Number(ema200) || 0)
  const safeStopRatio = Math.max(0.01, Math.min(0.5, (Number(maxSafeStopPct) || 10) / 100))

  const maxLossAmount = Math.round(cap * (rPct / 100))
  const riskPerShare = entry > stop && stop > 0 ? round2(entry - stop) : 0
  const stopDistPct = entry > 0 && stop > 0 ? Math.round(((stop - entry) / entry) * 10000) / 100 : 0
  const safeBuyCap = stop > 0 ? round2(stop / (1 - safeStopRatio)) : 0
  const isStopTooWide = stopDistPct < -(safeStopRatio * 100)

  let targetPrice = entry
  if (targetMode === '2r' && riskPerShare > 0) {
    targetPrice = round2(entry + riskPerShare * 2)
  } else if (targetMode === '3r' && riskPerShare > 0) {
    targetPrice = round2(entry + riskPerShare * 3)
  } else if (ema > 0) {
    targetPrice = round2(ema)
  }

  const targetPct = entry > 0 ? Math.round(((targetPrice - entry) / entry) * 1000) / 10 : 0
  const rewardPerShare = targetPrice - entry
  const rrRatio = riskPerShare > 0 ? Math.round((rewardPerShare / riskPerShare) * 10) / 10 : 0

  let shares = 0
  let capitalCapped = false
  if (entry > 0 && riskPerShare > 0 && maxLossAmount > 0) {
    const riskShares = Math.floor(maxLossAmount / riskPerShare)
    const maxCapShares = Math.floor(cap / entry)
    if (cap > 0 && riskShares > maxCapShares) {
      shares = Math.max(0, maxCapShares)
      capitalCapped = true
    } else {
      shares = Math.max(0, riskShares)
    }
  }

  const wholeLots = Math.floor(shares / 1000)
  const oddShares = shares % 1000
  const lots = Math.round((shares / 1000) * 100) / 100
  const investedAmount = Math.round(shares * entry)
  const investedPct = cap > 0 ? Math.round((investedAmount / cap) * 1000) / 10 : 0
  const estProfit = Math.round(shares * rewardPerShare)
  const estLoss = riskPerShare > 0 ? -Math.round(shares * riskPerShare) : 0

  return {
    maxLossAmount,
    riskPerShare,
    stopDistPct,
    safeBuyCap,
    isStopTooWide,
    targetPrice,
    targetPct,
    rrRatio,
    shares,
    lots,
    wholeLots,
    oddShares,
    investedAmount,
    investedPct,
    estProfit,
    estLoss,
    capitalCapped,
  }
}
