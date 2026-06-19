import { useEffect, useState } from 'react'
import api from '../utils/api'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart, Bar
} from 'recharts'
import { Search, TrendingUp } from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'

const POPULAR = ['AAPL', 'MSFT', 'GOOGL', 'TSLA', 'NVDA', 'META', 'AMZN', 'JPM']

export default function MarketPage() {
  const [ticker, setTicker] = useState('AAPL')
  const [quote, setQuote] = useState<any>(null)
  const [history, setHistory] = useState<any[]>([])
  const [indicators, setIndicators] = useState<any[]>([])
  const [period, setPeriod] = useState('1y')
  const [loading, setLoading] = useState(false)
  const [activeIndicator, setActiveIndicator] = useState<'price' | 'rsi' | 'macd'>('price')

  const load = async (t = ticker) => {
    setLoading(true)
    try {
      const [qRes, hRes, iRes] = await Promise.allSettled([
        api.get(`/market/quote/${t}`),
        api.get(`/market/history/${t}?period=${period}`),
        api.get(`/market/indicators/${t}?period=${period}`),
      ])
      if (qRes.status === 'fulfilled') setQuote(qRes.value.data)
      if (hRes.status === 'fulfilled') setHistory(hRes.value.data.data ?? [])
      if (iRes.status === 'fulfilled') setIndicators(iRes.value.data.indicators ?? [])
    } catch {
      toast.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [period])

  const selectTicker = (t: string) => { setTicker(t); load(t) }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Market Data</h1>
        <p className="text-slate-400 text-sm mt-1">Real-time quotes, charts & technical indicators</p>
      </div>

      {/* Search */}
      <div className="card">
        <div className="flex gap-3 mb-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input className="input pl-9 font-mono" value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="AAPL" />
          </div>
          <select className="input w-28" value={period} onChange={(e) => setPeriod(e.target.value)}>
            {['1mo', '3mo', '6mo', '1y', '2y', '5y'].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <button className="btn-primary" onClick={() => load()}>Search</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {POPULAR.map((t) => (
            <button key={t} onClick={() => selectTicker(t)}
              className={clsx('text-xs font-mono px-3 py-1.5 rounded-lg border transition-colors',
                ticker === t
                  ? 'bg-teal-500/10 border-teal-500/30 text-teal-400'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-600')}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Quote */}
      {quote && (
        <div className="card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold font-mono text-slate-100">{quote.ticker}</span>
                <span className={clsx('text-sm px-2 py-0.5 rounded font-medium', quote.change_pct >= 0 ? 'badge-green' : 'badge-red')}>
                  {quote.change_pct >= 0 ? '+' : ''}{quote.change_pct?.toFixed(2)}%
                </span>
              </div>
              <p className="text-slate-400 text-sm mt-0.5">{quote.name}</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-slate-100">${quote.price}</p>
              <p className={clsx('text-sm font-medium', quote.change >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                {quote.change >= 0 ? '+' : ''}{quote.change?.toFixed(2)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
            {[
              { label: 'Sector', value: quote.sector },
              { label: 'P/E Ratio', value: quote.pe_ratio ?? 'N/A' },
              { label: '52W High', value: `$${quote['52w_high']}` },
              { label: '52W Low', value: `$${quote['52w_low']}` },
            ].map((item) => (
              <div key={item.label} className="bg-slate-800 rounded-lg px-3 py-2">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="text-sm font-semibold text-slate-200 mt-0.5">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts */}
      {indicators.length > 0 && (
        <div className="card">
          <div className="flex items-center gap-3 mb-4">
            {(['price', 'rsi', 'macd'] as const).map((tab) => (
              <button key={tab} onClick={() => setActiveIndicator(tab)}
                className={clsx('text-sm font-medium px-3 py-1.5 rounded-lg capitalize transition-colors',
                  activeIndicator === tab ? 'bg-teal-500/10 text-teal-400' : 'text-slate-400 hover:text-slate-200')}>
                {tab === 'price' ? 'Price + MA' : tab.toUpperCase()}
              </button>
            ))}
          </div>

          {activeIndicator === 'price' && (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={indicators.slice(-120)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false}
                  interval={Math.floor(indicators.length / 6)} />
                <YAxis tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => `$${v}`} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 11 }}
                  formatter={(v: any, n: string) => [`$${Number(v).toFixed(2)}`, n]}
                />
                <Line type="monotone" dataKey="close" stroke="#14b8a6" strokeWidth={2} dot={false} name="Close" />
                <Line type="monotone" dataKey="ma20" stroke="#6366f1" strokeWidth={1.5} dot={false} strokeDasharray="4 2" name="MA20" />
                <Line type="monotone" dataKey="ma50" stroke="#f59e0b" strokeWidth={1.5} dot={false} strokeDasharray="4 2" name="MA50" />
                <Line type="monotone" dataKey="bb_upper" stroke="#475569" strokeWidth={1} dot={false} strokeDasharray="2 3" name="BB Upper" />
                <Line type="monotone" dataKey="bb_lower" stroke="#475569" strokeWidth={1} dot={false} strokeDasharray="2 3" name="BB Lower" />
              </LineChart>
            </ResponsiveContainer>
          )}

          {activeIndicator === 'rsi' && (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={indicators.slice(-120)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false}
                  interval={Math.floor(indicators.length / 6)} />
                <YAxis domain={[0, 100]} tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 11 }}
                  formatter={(v: any) => [Number(v).toFixed(2), 'RSI']}
                />
                <Line type="monotone" dataKey="rsi" stroke="#14b8a6" strokeWidth={2} dot={false} name="RSI" />
              </LineChart>
            </ResponsiveContainer>
          )}

          {activeIndicator === 'macd' && (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={indicators.slice(-120)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false}
                  interval={Math.floor(indicators.length / 6)} />
                <YAxis tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 11 }}
                />
                <Bar dataKey="macd_hist" name="MACD Hist" fill="#14b8a6" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  )
}
