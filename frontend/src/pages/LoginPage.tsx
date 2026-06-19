import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import toast from 'react-hot-toast'
import { Activity, TrendingUp, Lock, Mail } from 'lucide-react'
import api from '../utils/api'

export default function LoginPage() {
  const [email, setEmail] = useState('admin@algotrade.com')
  const [password, setPassword] = useState('admin123')
  const [loading, setLoading] = useState(false)
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const { login } = useAuthStore()
  const navigate = useNavigate()

  const handleSeedAdmin = async () => {
    try {
      await api.post('/auth/seed-admin')
      toast.success('Demo account ready!')
    } catch {
      toast.error('Already seeded or error')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (isRegister) {
        await api.post('/auth/register', { email, username, password })
        toast.success('Account created!')
      }
      await login(email, password)
      navigate('/')
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* Left panel */}
      <div className="hidden lg:flex flex-1 flex-col justify-between p-12 bg-gradient-to-br from-slate-900 to-slate-950 border-r border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500 flex items-center justify-center">
            <Activity className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <p className="font-bold text-slate-100">AlgoTrade ML</p>
            <p className="text-xs text-teal-400 font-mono">Algorithmic Trading Platform</p>
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <h1 className="text-4xl font-bold text-slate-100 leading-tight">
              Trade smarter<br />with <span className="text-teal-400">machine learning</span>
            </h1>
            <p className="mt-4 text-slate-400 text-lg">
              Backtest strategies, optimize portfolios, and predict market movements with ML-powered analytics.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              ['5+ Strategies', 'MA, RSI, MACD, Bollinger, ML'],
              ['Real-time Data', 'Live market feeds'],
              ['Portfolio Optimizer', 'Markowitz efficient frontier'],
              ['Risk Analytics', 'VaR, CVaR, Monte Carlo'],
            ].map(([title, desc]) => (
              <div key={title} className="card">
                <p className="text-sm font-semibold text-slate-200">{title}</p>
                <p className="text-xs text-slate-500 mt-1">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-600">© 2024 AlgoTrade ML. For educational purposes only.</p>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 lg:max-w-md flex flex-col items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center">
              <Activity className="w-4 h-4 text-slate-950" />
            </div>
            <p className="font-bold text-slate-100">AlgoTrade ML</p>
          </div>

          <h2 className="text-2xl font-bold text-slate-100">
            {isRegister ? 'Create account' : 'Welcome back'}
          </h2>
          <p className="text-slate-400 mt-1 text-sm">
            {isRegister ? 'Start trading algorithmically' : 'Sign in to your trading dashboard'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Username</label>
                <input className="input" placeholder="traderpro" value={username} onChange={(e) => setUsername(e.target.value)} required />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input className="input pl-9" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input className="input pl-9" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
            </div>

            <button type="submit" className="btn-primary w-full py-2.5 mt-2" disabled={loading}>
              {loading ? 'Please wait…' : isRegister ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <div className="mt-4 p-3 bg-slate-900 border border-slate-800 rounded-lg">
            <p className="text-xs text-slate-400 font-medium mb-2">Demo credentials</p>
            <p className="text-xs font-mono text-teal-400">admin@algotrade.com / admin123</p>
            <button onClick={handleSeedAdmin} className="text-xs text-slate-500 hover:text-teal-400 mt-2 underline transition-colors">
              Initialize demo account →
            </button>
          </div>

          <p className="text-center text-sm text-slate-500 mt-6">
            {isRegister ? 'Already have an account? ' : "Don't have an account? "}
            <button className="text-teal-400 hover:underline" onClick={() => setIsRegister(!isRegister)}>
              {isRegister ? 'Sign in' : 'Register'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
