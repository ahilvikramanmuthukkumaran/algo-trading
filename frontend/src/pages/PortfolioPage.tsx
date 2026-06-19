import { useEffect, useState } from 'react'
import api from '../utils/api'
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid
} from 'recharts'
import { Briefcase, RefreshCw, TrendingUp } from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'

const COLORS = ['#14b8a6', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#10b981']

export default function PortfolioPage() {
  const [portfolio, setPortfolio] = useState<any>(null)
  const [performance, setPerformance] = useState<any>(null)
  const [optimizeResult, setOptimizeResult] = useState<any>(null)
  const [optimizeTickers, setOptimizeTickers] = useState('AAPL,MSFT,GOOGL,TSLA,NVDA')
  const [loading, setLoading] = useState(true)
  const [optimizing, setOptimizing] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const [pRes, perfRes] = await Promise.all([api.get('/portfolio/'), api.get('/portfolio/performance')])
      setPortfolio(pRes.data)
      setPerformance(perfRes.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleOptimize = async () => {
    setOptimizing(true)
    try {
      const { data } = await api.get(`/portfolio/optimize?tickers=${optimizeTickers}`)
      setOptimizeResult(data)
      toast.success('Optimization complete!')
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Optimization failed')
    } finally {
      setOptimizing(false)
    }
  }

  const holdings = portfolio?.holdings ?? []
  const pieData = holdings.map((h: any) => ({ name: h.ticker, value: h.market_value }))

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Portfolio</h1>
          <p className="text-slate-400 text-sm mt-1">Holdings, performance & optimization</p>
        </div>
        <button className="btn-ghost flex items-center gap-2" onClick={load}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Summary */}
      {portfolio && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Value', value: `$${portfolio.total_value?.toLocaleString('en', { maximumFractionDigits: 0 })}` },
            { label: 'Market Value', value: `$${portfolio.market_value?.toLocaleString('en', { maximumFractionDigits: 0 })}` },
            { label: 'Cash', value: `$${portfolio.cash?.toLocaleString('en', { maximumFractionDigits: 0 })}` },
            { label: 'Positions', value: holdings.length.toString() },
          ].map((item) => (
            <div key={item.label} className="card">
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="text-xl font-bold text-slate-100 mt-1">{item.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Holdings table */}
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-teal-400" /> Holdings
          </h2>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-10 bg-slate-800 rounded animate-pulse" />)}
            </div>
          ) : (
            <div className="space-y-2">
              {holdings.map((h: any, i: number) => (
                <div key={h.ticker} className="flex items-center gap-3 bg-slate-800 rounded-lg px-3 py-2.5">
                  <div className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="text-sm font-bold text-slate-200 w-14 font-mono">{h.ticker}</span>
                  <span className="text-xs text-slate-500 flex-1">{h.shares} shares</span>
                  <span className="text-sm font-semibold text-slate-200">${h.price}</span>
                  <span className={clsx('text-xs font-medium w-14 text-right', h.change_pct >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                    {h.change_pct >= 0 ? '+' : ''}{h.change_pct?.toFixed(2)}%
                  </span>
                  <span className="text-xs text-slate-400 w-20 text-right">${h.market_value?.toLocaleString('en', { maximumFractionDigits: 0 })}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pie chart */}
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-3">Allocation</h2>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                  outerRadius={90} innerRadius={50} strokeWidth={2} stroke="#0f172a">
                  {pieData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 12 }}
                  formatter={(v: any) => [`$${Number(v).toLocaleString()}`, 'Value']}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : <div className="h-40 flex items-center justify-center text-slate-600 text-sm">No holdings</div>}
        </div>
      </div>

      {/* Portfolio Optimizer */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-teal-400" /> Markowitz Portfolio Optimizer
        </h2>
        <div className="flex gap-3 mb-4">
          <input className="input flex-1" value={optimizeTickers}
            onChange={(e) => setOptimizeTickers(e.target.value)}
            placeholder="AAPL,MSFT,GOOGL,TSLA" />
          <button className="btn-primary whitespace-nowrap" onClick={handleOptimize} disabled={optimizing}>
            {optimizing ? 'Optimizing…' : 'Optimize'}
          </button>
        </div>

        {optimizeResult && (
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Efficient Frontier */}
            <div>
              <p className="text-xs text-slate-400 mb-2">Efficient Frontier (1,000 portfolios)</p>
              <ResponsiveContainer width="100%" height={220}>
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="vol" name="Volatility %" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false}
                    label={{ value: 'Volatility %', position: 'insideBottom', fill: '#475569', fontSize: 10, dy: 10 }} />
                  <YAxis dataKey="ret" name="Return %" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 11 }}
                    formatter={(v: any, name: string) => [`${Number(v).toFixed(2)}%`, name]}
                  />
                  <Scatter data={optimizeResult.efficient_frontier} fill="#14b8a6" fillOpacity={0.4} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>

            {/* Best portfolios */}
            <div className="space-y-3">
              {[
                { label: '⭐ Max Sharpe Ratio', data: optimizeResult.max_sharpe },
                { label: '🛡️ Min Volatility', data: optimizeResult.min_volatility },
              ].map(({ label, data }) => (
                <div key={label} className="bg-slate-800 rounded-lg p-3">
                  <p className="text-xs font-semibold text-slate-300 mb-2">{label}</p>
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    <div>
                      <p className="text-xs text-slate-500">Return</p>
                      <p className="text-sm font-bold text-emerald-400">{data.return?.toFixed(2)}%</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Volatility</p>
                      <p className="text-sm font-bold text-amber-400">{data.volatility?.toFixed(2)}%</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Sharpe</p>
                      <p className="text-sm font-bold text-teal-400">{data.sharpe?.toFixed(3)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(data.weights ?? {}).map(([ticker, w]: any) => (
                      <span key={ticker} className="text-xs font-mono bg-slate-700 text-slate-300 px-2 py-0.5 rounded">
                        {ticker}: {w.toFixed(1)}%
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
