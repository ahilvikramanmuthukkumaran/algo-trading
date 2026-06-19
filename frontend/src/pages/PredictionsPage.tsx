import { useState } from 'react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart, Bar
} from 'recharts'
import { BrainCircuit, Search, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import clsx from 'clsx'

export default function PredictionsPage() {
  const [ticker, setTicker] = useState('AAPL')
  const [days, setDays] = useState(30)
  const [forecast, setForecast] = useState<any>(null)
  const [signals, setSignals] = useState<any>(null)
  const [risk, setRisk] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const analyze = async () => {
    if (!ticker) return
    setLoading(true)
    try {
      const [fRes, sRes, rRes] = await Promise.allSettled([
        api.get(`/predictions/forecast/${ticker}?days=${days}`),
        api.get(`/predictions/signals/${ticker}`),
        api.get(`/predictions/risk/${ticker}`),
      ])
      if (fRes.status === 'fulfilled') setForecast(fRes.value.data)
      if (sRes.status === 'fulfilled') setSignals(sRes.value.data)
      if (rRes.status === 'fulfilled') setRisk(rRes.value.data)
      toast.success('Analysis complete!')
    } catch {
      toast.error('Analysis failed')
    } finally {
      setLoading(false)
    }
  }

  const combinedChart = forecast
    ? [
        ...forecast.historical.map((h: any) => ({ date: h.date, price: h.price, type: 'historical' })),
        ...forecast.forecast.map((f: any) => ({ date: f.date, forecast: f.price, upper: f.upper, lower: f.lower, type: 'forecast' })),
      ]
    : []

  const SignalBadge = ({ signal }: { signal: string }) => {
    const map: any = {
      'STRONG BUY': 'badge-green', 'BUY': 'badge-green', 'HOLD': 'badge-yellow',
      'SELL': 'badge-red', 'STRONG SELL': 'badge-red',
    }
    return <span className={map[signal] ?? 'badge-blue'}>{signal}</span>
  }

  const featureData = signals?.feature_importance
    ? Object.entries(signals.feature_importance).map(([k, v]) => ({ name: k, importance: Number(v) }))
    : []

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">ML Predictions</h1>
        <p className="text-slate-400 text-sm mt-1">Price forecasting, signal generation, and risk analytics</p>
      </div>

      {/* Controls */}
      <div className="card flex flex-wrap gap-3">
        <div className="flex-1 min-w-36">
          <label className="block text-xs text-slate-400 mb-1">Ticker</label>
          <input className="input font-mono" value={ticker}
            onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder="AAPL" />
        </div>
        <div className="w-36">
          <label className="block text-xs text-slate-400 mb-1">Forecast Days</label>
          <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
          </select>
        </div>
        <div className="flex items-end">
          <button className="btn-primary flex items-center gap-2 py-2.5 px-5" onClick={analyze} disabled={loading}>
            {loading ? '⏳' : <Search className="w-4 h-4" />}
            {loading ? 'Analyzing…' : 'Analyze'}
          </button>
        </div>
      </div>

      {/* Forecast + Signals */}
      {(forecast || signals) && (
        <div className="grid lg:grid-cols-3 gap-4">
          {/* Signal summary */}
          <div className="card space-y-4">
            <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-teal-400" /> ML Signal
            </h2>
            {signals && (
              <>
                <div className="text-center py-3">
                  <SignalBadge signal={signals.signal} />
                  <p className="text-3xl font-bold text-slate-100 mt-3">
                    {(signals.buy_probability * 100).toFixed(1)}%
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Buy probability</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-800 rounded-lg p-2 text-center">
                    <p className="text-xs text-slate-500">Accuracy</p>
                    <p className="text-sm font-bold text-teal-400">{(signals.model_accuracy * 100).toFixed(1)}%</p>
                  </div>
                  <div className="bg-slate-800 rounded-lg p-2 text-center">
                    <p className="text-xs text-slate-500">Confidence</p>
                    <p className="text-sm font-bold text-teal-400">{forecast ? `${(forecast.confidence * 100).toFixed(0)}%` : '—'}</p>
                  </div>
                </div>
              </>
            )}
            {forecast && (
              <div className="bg-slate-800 rounded-lg p-3">
                <p className="text-xs text-slate-500 mb-1">Price Forecast ({days}d)</p>
                <p className="text-slate-100">
                  ${forecast.current_price} → <span className="font-bold text-teal-400">${forecast.expected_price}</span>
                </p>
                <p className={clsx('text-xs font-medium mt-1', forecast.expected_return >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                  {forecast.expected_return >= 0 ? '+' : ''}{forecast.expected_return?.toFixed(2)}% expected
                </p>
              </div>
            )}
          </div>

          {/* Price forecast chart */}
          <div className="card lg:col-span-2">
            <h2 className="text-sm font-semibold text-slate-300 mb-3">Price Forecast</h2>
            <ResponsiveContainer width="100%" height={240}>
              <ComposedChart data={combinedChart}>
                <defs>
                  <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false}
                  interval={Math.floor(combinedChart.length / 8)} />
                <YAxis tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => `$${v}`} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 11 }}
                  formatter={(v: any, n: string) => [`$${Number(v).toFixed(2)}`, n]}
                />
                <Line type="monotone" dataKey="price" stroke="#14b8a6" strokeWidth={2} dot={false} name="Historical" />
                <Area type="monotone" dataKey="upper" stroke="transparent" fill="url(#forecastGrad)" name="Upper" />
                <Area type="monotone" dataKey="lower" stroke="transparent" fill="#0f172a" name="Lower" />
                <Line type="monotone" dataKey="forecast" stroke="#6366f1" strokeWidth={2} strokeDasharray="5 3" dot={false} name="Forecast" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Feature Importance */}
      {signals?.feature_importance && (
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-3">Feature Importance (XGBoost)</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={featureData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false} width={80} />
              <Tooltip
                contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 11 }}
                formatter={(v: any) => [v.toFixed(4), 'Importance']}
              />
              <Bar dataKey="importance" fill="#14b8a6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Risk metrics */}
      {risk && (
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-4">Risk Analytics — {risk.ticker}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {[
              { label: 'Annual Volatility', value: `${risk.annual_volatility}%`, color: 'text-amber-400' },
              { label: 'Annual Return', value: `${risk.annual_return}%`, color: risk.annual_return >= 0 ? 'text-emerald-400' : 'text-red-400' },
              { label: 'Sharpe Ratio', value: risk.sharpe_ratio?.toFixed(3), color: 'text-teal-400' },
              { label: 'VaR (95%)', value: `${risk.var_95}%/day`, color: 'text-red-400' },
            ].map((m) => (
              <div key={m.label} className="bg-slate-800 rounded-lg p-3">
                <p className="text-xs text-slate-500">{m.label}</p>
                <p className={clsx('text-lg font-bold mt-1', m.color)}>{m.value}</p>
              </div>
            ))}
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-2">Monte Carlo — 1-Year Price Distribution (P5 → P95)</p>
            <div className="flex items-center gap-4 flex-wrap">
              {Object.entries(risk.monte_carlo_1yr ?? {}).map(([k, v]) => (
                <div key={k} className="bg-slate-800 rounded-lg px-3 py-2 text-center">
                  <p className="text-xs text-slate-500">{k.toUpperCase()}</p>
                  <p className="text-sm font-bold text-slate-200">${Number(v).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
