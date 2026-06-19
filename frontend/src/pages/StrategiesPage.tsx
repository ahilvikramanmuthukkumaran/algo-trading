import { useEffect, useState } from 'react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { Plus, Trash2, Edit2, X, Check, Zap } from 'lucide-react'

const STRATEGY_TYPE_LABELS: Record<string, string> = {
  ma_crossover: 'MA Crossover', rsi: 'RSI', macd: 'MACD',
  bollinger: 'Bollinger Bands', ml_based: 'ML Ensemble',
}

export default function StrategiesPage() {
  const [strategies, setStrategies] = useState<any[]>([])
  const [types, setTypes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', strategy_type: 'ma_crossover', parameters: {} as any })
  const [editId, setEditId] = useState<number | null>(null)

  const fetchAll = async () => {
    const [sRes, tRes] = await Promise.all([api.get('/strategies/'), api.get('/strategies/types/list')])
    setStrategies(sRes.data)
    setTypes(tRes.data.types)
    setLoading(false)
  }

  useEffect(() => { fetchAll() }, [])

  const handleTypeChange = (type: string) => {
    const def = types.find((t) => t.id === type)
    const defaultParams = Object.fromEntries((def?.parameters ?? []).map((p: any) => [p.key, p.default]))
    setForm((f) => ({ ...f, strategy_type: type, parameters: defaultParams }))
  }

  const handleSubmit = async () => {
    try {
      if (editId) {
        await api.put(`/strategies/${editId}`, form)
        toast.success('Strategy updated')
      } else {
        await api.post('/strategies/', form)
        toast.success('Strategy created')
      }
      setShowForm(false)
      setEditId(null)
      setForm({ name: '', description: '', strategy_type: 'ma_crossover', parameters: {} })
      fetchAll()
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Error saving strategy')
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this strategy?')) return
    await api.delete(`/strategies/${id}`)
    toast.success('Deleted')
    fetchAll()
  }

  const startEdit = (s: any) => {
    setForm({ name: s.name, description: s.description, strategy_type: s.strategy_type, parameters: s.parameters })
    setEditId(s.id)
    setShowForm(true)
  }

  const selectedType = types.find((t) => t.id === form.strategy_type)

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Strategies</h1>
          <p className="text-slate-400 text-sm mt-1">Manage your algorithmic trading strategies</p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => { setShowForm(true); setEditId(null) }}>
          <Plus className="w-4 h-4" /> New Strategy
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="card border border-teal-500/20">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-200">{editId ? 'Edit Strategy' : 'Create Strategy'}</h2>
            <button onClick={() => setShowForm(false)} className="text-slate-500 hover:text-slate-300">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Name</label>
              <input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="My Strategy" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Type</label>
              <select className="input" value={form.strategy_type} onChange={(e) => handleTypeChange(e.target.value)}>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Description</label>
              <input className="input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Optional description" />
            </div>
            {/* Dynamic parameters */}
            {selectedType?.parameters?.map((p: any) => (
              <div key={p.key}>
                <label className="block text-xs text-slate-400 mb-1">{p.label}</label>
                <input
                  className="input"
                  type="number"
                  step={p.type === 'float' ? 0.1 : 1}
                  min={p.min}
                  max={p.max}
                  value={form.parameters[p.key] ?? p.default}
                  onChange={(e) => setForm((f) => ({ ...f, parameters: { ...f.parameters, [p.key]: Number(e.target.value) } }))}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-4">
            <button className="btn-primary flex items-center gap-2" onClick={handleSubmit}>
              <Check className="w-4 h-4" /> {editId ? 'Update' : 'Create'}
            </button>
            <button className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Strategy cards */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-40 bg-slate-900 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {strategies.map((s) => (
            <div key={s.id} className="card border border-slate-800 hover:border-slate-700 transition-colors">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-teal-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-200">{s.name}</p>
                    <p className="text-xs text-teal-400 font-mono">{STRATEGY_TYPE_LABELS[s.strategy_type] ?? s.strategy_type}</p>
                  </div>
                </div>
                <span className={s.is_active ? 'badge-green' : 'badge-yellow'}>
                  {s.is_active ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-3">{s.description || 'No description'}</p>
              <div className="bg-slate-800 rounded-lg p-2 mb-3">
                <p className="text-xs text-slate-500 mb-1">Parameters</p>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(s.parameters ?? {}).map(([k, v]) => (
                    <span key={k} className="text-xs font-mono bg-slate-700 text-slate-300 px-2 py-0.5 rounded">
                      {k}: {String(v)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button className="btn-ghost flex items-center gap-1 text-xs py-1.5 flex-1" onClick={() => startEdit(s)}>
                  <Edit2 className="w-3 h-3" /> Edit
                </button>
                <button className="btn-ghost flex items-center gap-1 text-xs py-1.5 text-red-400 hover:text-red-300" onClick={() => handleDelete(s.id)}>
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
