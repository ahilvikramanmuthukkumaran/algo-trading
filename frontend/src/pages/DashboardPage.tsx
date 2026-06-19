import { useEffect, useState } from 'react'
import api from '../utils/api'
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import { TrendingUp, TrendingDown, Activity, DollarSign, BarChart3, Zap } from 'lucide-react'
import clsx from 'clsx'

const TICKERS = ['AAPL', 'MSFT', 'TSLA', 'NVDA']

export default function DashboardPage() {
  const [quotes, setQuotes] = useState<any[]>([])
  const [indices, setIndices] = useState<any[]>([])
  const [performance, setPerformance] = useState<any[]>([])
  const [strategies, setStrategies] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [idxRes, perfRes, stratRes] = await Promise.allSettled([
          api.get('/market/market-overview'),
          api.get('/portfolio/performance'),
          api.get('/strategies/'),
        ])

        if (idxRes.status === 'fulfilled') setIndices(idxRes.value.data.indices ?? [])
        if (perfRes.status === 'fulfilled') setPerformance(perfRes.value.data.performance?.slice(-90) ?? [])
        if (stratRes.status === 'fulfilled') setStrategies(stratRes.value.data ?? [])

        // Quotes
        const qPromises = TICKERS.map((t) => api.get(`/market/quote/${t}`).catch(() => null))
        const qResults = await Promise.all(qPromises)
        setQuotes(qResults.filter(Boolean).map((r) => r!.data))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const portfolioValue = performance.length ? performance[performance.length - 1].value : 0
  const portfolioReturn = performance.length
    ? ((performance[performance.length - 1].value - 100000) / 100000) * 100
    : 0

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">Your algorithmic trading overview</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Portfolio Value"
          value={`$${portfolioValue.toLocaleString('en', { maximumFractionDigits: 0 })}`}
          sub={`${portfolioReturn >= 0 ? '+' : ''}${portfolioReturn.toFixed(2)}%`}
          positive={portfolioReturn >= 0}
          icon={<DollarSign className="w-4 h-4" />}
        />
        <KpiCard
          label="Active Strategies"
          value={strategies.filter((s) => s.is_active).length.toString()}
          sub={`${strategies.length} total`}
          icon={<Zap className="w-4 h-4" />}
        />
        <KpiCard
          label="Win Rate (avg)"
          value="64.3%"
          sub="Last 30 backtests"
          positive={true}
          icon={<BarChart3 className="w-4 h-4" />}
        />
        <KpiCard
          label="Sharpe Ratio"
          value="1.42"
          sub="Annualized"
          positive={true}
          icon={<Activity className="w-4 h-4" />}
        />
      </div>

      {/* Market Indices */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-300 mb-3">Market Overview</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {indices.map((idx) => (
            <div key={idx.symbol} className="bg-slate-800 rounded-lg p-3">
              <p className="text-xs text-slate-400">{idx.name}</p>
              <p className="text-sm font-bold text-slate-100 mt-1">{idx.price?.toLocaleString()}</p>
              <p className={clsx('text-xs font-medium mt-0.5', idx.change_pct >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                {idx.change_pct >= 0 ? '+' : ''}{idx.change_pct?.toFixed(2)}%
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Portfolio Chart */}
        <div className="card lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-300 mb-4">Portfolio Performance (90 days)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={performance}>
              <defs>
                <linearGradient id="portfolioGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="date" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false}
                tickFormatter={(v) => v.slice(5)} interval={14} />
              <YAxis tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: '#94a3b8' }}
                formatter={(v: any) => [`$${Number(v).toLocaleString()}`, 'Value']}
              />
              <Area type="monotone" dataKey="value" stroke="#14b8a6" strokeWidth={2} fill="url(#portfolioGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Watch list */}
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-3">Watchlist</h2>
          <div className="space-y-2">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-12 bg-slate-800 rounded-lg animate-pulse" />
                ))
              : quotes.map((q) => (
                  <div key={q.ticker} className="flex items-center justify-between bg-slate-800 rounded-lg px-3 py-2.5">
                    <div>
                      <p className="text-sm font-bold text-slate-200">{q.ticker}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[100px]">{q.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-100">${q.price}</p>
                      <p className={clsx('text-xs font-medium', q.change_pct >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                        {q.change_pct >= 0 ? '+' : ''}{q.change_pct?.toFixed(2)}%
                      </p>
                    </div>
                  </div>
                ))}
          </div>
        </div>
      </div>

      {/* Active Strategies */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-300 mb-3">Active Strategies</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {strategies.map((s) => (
            <div key={s.id} className="bg-slate-800 rounded-lg p-3 border border-slate-700">
              <div className="flex items-start justify-between">
                <p className="text-sm font-semibold text-slate-200">{s.name}</p>
                <span className={s.is_active ? 'badge-green' : 'badge-yellow'}>
                  {s.is_active ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{s.description}</p>
              <p className="text-xs font-mono text-teal-400 mt-2">{s.strategy_type}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function KpiCard({ label, value, sub, positive, icon }: any) {
  return (
    <div className="card flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 flex-shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-lg font-bold text-slate-100 leading-tight">{value}</p>
        {sub && (
          <p className={clsx('text-xs font-medium', positive === true ? 'text-emerald-400' : positive === false ? 'text-red-400' : 'text-slate-500')}>
            {sub}
          </p>
        )}
      </div>
    </div>
  )
}
