import React, { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { useAuth, useToast } from '../App';

export default function Register() {
  const { user, registerUser } = useAuth();
  const addToast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', password: '', password2: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      await registerUser(form.username, form.email, form.password, form.password2);
      navigate('/dashboard');
    } catch (err) {
      if (err.data) {
        setErrors(err.data);
      } else {
        addToast(err.message || 'Registration failed', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-white px-6 py-12">
      <div className="w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="mb-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-black text-white font-black text-xl mb-6 shadow-xl shadow-black/10">AI</div>
          <h1 className="text-3xl font-bold tracking-tight text-black">Create your workspace</h1>
          <p className="mt-2 text-zinc-500">Join thousands of users redesigning their spaces with AI</p>
        </div>

        <div className="bg-white rounded-3xl border border-zinc-100 p-8 shadow-2xl shadow-zinc-200/50">
          <form onSubmit={handleSubmit} className="space-y-6">
            {errors.non_field_errors && (
              <div className="rounded-2xl bg-red-50 border border-red-100 p-4 text-sm text-red-600 animate-in shake-in duration-500">
                {errors.non_field_errors.map((e, i) => <p key={i}>{e}</p>)}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold tracking-wide text-zinc-700" htmlFor="reg-username">Username</label>
                <input
                  id="reg-username"
                  className="flex h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50/50 px-4 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                  type="text"
                  placeholder="Username"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  required
                />
                {errors.username && <span className="text-xs text-red-500 font-medium pl-1">{errors.username[0]}</span>}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold tracking-wide text-zinc-700" htmlFor="reg-email">Email</label>
                <input
                  id="reg-email"
                  className="flex h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50/50 px-4 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
                {errors.email && <span className="text-xs text-red-500 font-medium pl-1">{errors.email[0]}</span>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold tracking-wide text-zinc-700" htmlFor="reg-pass1">Password</label>
                <input
                  id="reg-pass1"
                  className="flex h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50/50 px-4 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                  type="password"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
                {errors.password && <span className="text-xs text-red-500 font-medium pl-1">{errors.password[0]}</span>}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold tracking-wide text-zinc-700" htmlFor="reg-pass2">Confirm</label>
                <input
                  id="reg-pass2"
                  className="flex h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50/50 px-4 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                  type="password"
                  placeholder="••••••••"
                  value={form.password2}
                  onChange={(e) => setForm({ ...form, password2: e.target.value })}
                  required
                />
                {errors.password2 && <span className="text-xs text-red-500 font-medium pl-1">{errors.password2[0]}</span>}
              </div>
            </div>

            <button
              type="submit"
              className="group relative flex h-14 w-full items-center justify-center overflow-hidden rounded-2xl bg-black text-sm font-bold tracking-widest text-white transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-70 shadow-lg shadow-black/10"
              disabled={loading}
              style={{ marginTop: '2rem' }}
            >
              {loading ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
              ) : (
                'CREATE ACCOUNT'
              )}
            </button>
          </form>

          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-100"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-widest">
              <span className="bg-white px-4 text-zinc-400">Already a member?</span>
            </div>
          </div>

          <Link
            to="/login"
            className="flex h-12 w-full items-center justify-center rounded-2xl border-2 border-zinc-100 text-sm font-bold tracking-widest text-black transition-all hover:bg-zinc-50 active:scale-[0.98]"
          >
            SIGN IN
          </Link>
        </div>

        <p className="mt-8 text-center text-xs text-zinc-400">
          By signing up, you agree to our <a href="#" className="underline hover:text-black">Privacy Policy</a> & <a href="#" className="underline hover:text-black">Terms</a>
        </p>
      </div>
    </div>
  );
}
