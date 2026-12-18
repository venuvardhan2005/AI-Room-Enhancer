import React, { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { useAuth, useToast } from '../App';

export default function Login() {
  const { user, loginUser } = useAuth();
  const addToast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      await loginUser(form.username, form.password);
      navigate('/dashboard');
    } catch (err) {
      if (err.data) {
        setErrors(err.data);
      } else {
        addToast(err.message || 'Login failed', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-white px-6 py-12">
      <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="mb-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-black text-white font-black text-xl mb-6 shadow-xl shadow-black/10">AI</div>
          <h1 className="text-3xl font-bold tracking-tight text-black">Welcome back</h1>
          <p className="mt-2 text-zinc-500">Enter your credentials to access your workspace</p>
        </div>

        <div className="bg-white rounded-3xl border border-zinc-100 p-8 shadow-2xl shadow-zinc-200/50">
          <form onSubmit={handleSubmit} className="space-y-6">
            {errors.non_field_errors && (
              <div className="rounded-2xl bg-red-50 border border-red-100 p-4 text-sm text-red-600 animate-in shake-in duration-500">
                {errors.non_field_errors.map((e, i) => <p key={i}>{e}</p>)}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm font-semibold tracking-wide text-zinc-700" htmlFor="username">Username</label>
              <input
                id="username"
                className="flex h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50/50 px-4 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                type="text"
                placeholder="Name"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
              />
              {errors.username && <span className="text-xs text-red-500 font-medium pl-1">{errors.username[0]}</span>}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold tracking-wide text-zinc-700" htmlFor="password">Password</label>
              <input
                id="password"
                className="flex h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50/50 px-4 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                type="password"
                placeholder="••••••••"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
              {errors.password && <span className="text-xs text-red-500 font-medium pl-1">{errors.password[0]}</span>}
            </div>

            <button
              type="submit"
              className="group relative flex h-12 w-full items-center justify-center overflow-hidden rounded-2xl bg-black text-sm font-bold tracking-widest text-white transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-70"
              disabled={loading}
            >
              {loading ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
              ) : (
                'SIGN IN'
              )}
            </button>
          </form>

          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-100"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-widest">
              <span className="bg-white px-4 text-zinc-400">New around here?</span>
            </div>
          </div>

          <Link
            to="/register"
            className="flex h-12 w-full items-center justify-center rounded-2xl border-2 border-zinc-100 text-sm font-bold tracking-widest text-black transition-all hover:bg-zinc-50 active:scale-[0.98]"
          >
            CREATE ACCOUNT
          </Link>
        </div>

        <p className="mt-8 text-center text-xs text-zinc-400">
          By continuing, you agree to our <a href="#" className="underline hover:text-black">Terms of Service</a>
        </p>
      </div>
    </div>
  );
}
