import { useEffect, useState } from 'react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import {
  AreaChart, Area, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, ReferenceLine
} from 'recharts'
import { FlaskConical, Play, TrendingUp, TrendingDown, AlertTriangle, Award, Activity } from 'lucide-react'
import clsx from 'clsx'

export default function BacktestPage() {
  const [strategies, setStrategies] = useState<any[]>([])
  const [form, setForm] = useState({
    ticker: 'AAPL', strategy_id: '', start_date: '2022-01-01',
    end_date: new Date().toISOString().slice(0, 10), initial_capital: 100000,
  })
  const [result, setResult] = useState<any>(null)
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'equity' | 'trades'>('equity')

  useEffect(() => {
    api.get('/strategies/').then((r) => setStrategies(r.data))
    api.get('/backtest/history').then((r) => setHistory(r.data))
  }, [])

  const runBacktest = async () => {
    if (!form.ticker || !form.strategy_id) {
      toast.error('Select a ticker and strategy')
      return
    }
    setLoading(true)
    try {
      const { data } = await api.post('/backtest/run', {
        ticker: form.ticker,
        strategy_id: Number(form.strategy_id),
        start_date: form.start_date,
        end_date: form.end_date,
        initial_capital: Number(form.initial_capital),
      })
      setResult(data)
      toast.success('Backtest complete!')
      api.get('/backtest/history').then((r) => setHistory(r.data))
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Backtest failed')
    } finally {
      setLoading(false)
    }
  }

  const m = result?.metrics ?? {}
  const equityCurve = result?.equity_curve ?? []
  const trades = result?.trades ?? []
  const sellTrades = trades.filter((t: any) => t.action === 'SELL')

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Backtester</h1>
        <p className="text-slate-400 text-sm mt-1">Simulate your strategies on historical data</p>
      </div>

      {/* Config */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-teal-400" /> Configuration
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Ticker</label>
            <input className="input font-mono" value={form.ticker}
              onChange={(e) => setForm((f) => ({ ...f, ticker: e.target.value.toUpperCase() }))}
              placeholder="AAPL" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Strategy</label>
            <select className="input" value={form.strategy_id}
              onChange={(e) => setForm((f) => ({ ...f, strategy_id: e.target.value }))}>
              <option value="">Select strategy…</option>
              {strategies.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Initial Capital ($)</label>
            <input className="input" type="number" value={form.initial_capital}
              onChange={(e) => setForm((f) => ({ ...f, initial_capital: Number(e.target.value) }))} />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Start Date</label>
            <input className="input" type="date" value={form.start_date}
              onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">End Date</label>
            <input className="input" type="date" value={form.end_date}
              onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))} />
          </div>
          <div className="flex items-end">
            <button className="btn-primary w-full flex items-center justify-center gap-2 py-2.5" onClick={runBacktest} disabled={loading}>
              {loading ? <span className="animate-spin">⏳</span> : <Play className="w-4 h-4" />}
              {loading ? 'Running…' : 'Run Backtest'}
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {result && (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <MetricCard label="Total Return" value={`${m.total_return >= 0 ? '+' : ''}${m.total_return?.toFixed(2)}%`} positive={m.total_return >= 0} icon={<TrendingUp className="w-4 h-4" />} />
            <MetricCard label="Sharpe Ratio" value={m.sharpe_ratio?.toFixed(3)} positive={m.sharpe_ratio > 1} icon={<Award className="w-4 h-4" />} />
            <MetricCard label="Max Drawdown" value={`-${m.max_drawdown?.toFixed(2)}%`} positive={false} icon={<TrendingDown className="w-4 h-4" />} />
            <MetricCard label="Win Rate" value={`${m.win_rate?.toFixed(1)}%`} positive={m.win_rate > 50} icon={<Activity className="w-4 h-4" />} />
            <MetricCard label="Ann. Return" value={`${m.annualized_return?.toFixed(2)}%`} positive={m.annualized_return >= 0} icon={<TrendingUp className="w-4 h-4" />} />
            <MetricCard label="Sortino Ratio" value={m.sortino_ratio?.toFixed(3)} positive={m.sortino_ratio > 1} icon={<Award className="w-4 h-4" />} />
            <MetricCard label="Total Trades" value={m.total_trades?.toString()} icon={<FlaskConical className="w-4 h-4" />} />
            <MetricCard label="Profit Factor" value={m.profit_factor?.toFixed(3)} positive={m.profit_factor > 1} icon={<AlertTriangle className="w-4 h-4" />} />
          </div>

          {/* Charts */}
          <div className="card">
            <div className="flex items-center gap-3 mb-4">
              <button onClick={() => setActiveTab('equity')}
                className={clsx('text-sm font-medium px-3 py-1.5 rounded-lg transition-colors',
                  activeTab === 'equity' ? 'bg-teal-500/10 text-teal-400' : 'text-slate-400 hover:text-slate-200')}>
                Equity Curve
              </button>
              <button onClick={() => setActiveTab('trades')}
                className={clsx('text-sm font-medium px-3 py-1.5 rounded-lg transition-colors',
                  activeTab === 'trades' ? 'bg-teal-500/10 text-teal-400' : 'text-slate-400 hover:text-slate-200')}>
                Trade P&L
              </button>
            </div>

            {activeTab === 'equity' && (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={equityCurve}>
                  <defs>
                    <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} interval={Math.floor(equityCurve.length / 6)} />
                  <YAxis tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false}
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 12 }}
                    formatter={(v: any) => [`$${Number(v).toLocaleString()}`, 'Equity']}
                  />
                  <ReferenceLine y={form.initial_capital} stroke="#475569" strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="equity" stroke="#14b8a6" strokeWidth={2} fill="url(#eqGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}

            {activeTab === 'trades' && (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={sellTrades.slice(-50)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} />
                  <YAxis tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false}
                    tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 12 }}
                    formatter={(v: any) => [`$${Number(v).toFixed(2)}`, 'P&L']}
                  />
                  <ReferenceLine y={0} stroke="#475569" />
                  <Bar dataKey="pnl" fill="#14b8a6"
                    radius={[3, 3, 0, 0]}
                    // @ts-ignore
                    fill={(entry: any) => entry.pnl >= 0 ? '#10b981' : '#ef4444'}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Trade log */}
          <div className="card">
            <h2 className="text-sm font-semibold text-slate-300 mb-3">Trade Log ({trades.length} trades)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800">
                    {['Date', 'Action', 'Price', 'Shares', 'P&L', 'P&L %'].map((h) => (
                      <th key={h} className="text-left py-2 px-3 text-xs font-medium text-slate-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trades.slice(0, 30).map((t: any, i: number) => (
                    <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="py-2 px-3 text-xs text-slate-400 font-mono">{t.date}</td>
                      <td className="py-2 px-3">
                        <span className={t.action === 'BUY' ? 'badge-green' : 'badge-red'}>{t.action}</span>
                      </td>
                      <td className="py-2 px-3 text-xs font-mono text-slate-300">${t.price}</td>
                      <td className="py-2 px-3 text-xs text-slate-400">{t.shares}</td>
                      <td className="py-2 px-3 text-xs font-mono">
                        {t.pnl != null ? (
                          <span className={t.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                            {t.pnl >= 0 ? '+' : ''}${t.pnl?.toFixed(2)}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-2 px-3 text-xs">
                        {t.pnl_pct != null ? (
                          <span className={t.pnl_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                            {t.pnl_pct >= 0 ? '+' : ''}{t.pnl_pct?.toFixed(2)}%
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* History */}
      {history.length > 0 && !result && (
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-3">Backtest History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800">
                  {['Ticker', 'Period', 'Return', 'Sharpe', 'Max DD', 'Win Rate', 'Trades'].map((h) => (
                    <th key={h} className="text-left py-2 px-3 text-xs font-medium text-slate-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((b: any) => (
                  <tr key={b.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                    <td className="py-2 px-3 text-xs font-bold text-slate-200 font-mono">{b.ticker}</td>
                    <td className="py-2 px-3 text-xs text-slate-500">{b.start_date} → {b.end_date}</td>
                    <td className={clsx('py-2 px-3 text-xs font-semibold', (b.total_return ?? 0) >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                      {b.total_return != null ? `${b.total_return >= 0 ? '+' : ''}${b.total_return.toFixed(2)}%` : '—'}
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-400">{b.sharpe_ratio?.toFixed(3) ?? '—'}</td>
                    <td className="py-2 px-3 text-xs text-red-400">{b.max_drawdown != null ? `-${b.max_drawdown.toFixed(2)}%` : '—'}</td>
                    <td className="py-2 px-3 text-xs text-slate-400">{b.win_rate?.toFixed(1) ?? '—'}%</td>
                    <td className="py-2 px-3 text-xs text-slate-400">{b.total_trades ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

function MetricCard({ label, value, positive, icon }: any) {
  return (
    <div className="card flex items-center gap-3">
      <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 flex-shrink-0">{icon}</div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className={clsx('text-base font-bold', positive === true ? 'text-emerald-400' : positive === false ? 'text-red-400' : 'text-slate-100')}>
          {value ?? '—'}
        </p>
      </div>
    </div>
  )
}
