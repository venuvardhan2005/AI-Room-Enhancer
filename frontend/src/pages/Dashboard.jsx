import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useToast } from '../App';
import { api } from '../api';

export default function Dashboard() {
  const { user } = useAuth();
  const addToast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDashboard()
      .then(setData)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: 'var(--space-20)' }}>
        <div className="spinner" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--primary)', width: 32, height: 32 }} />
      </div>
    );
  }

  if (!data) return null;

  const { total_redesigns, completed_redesigns, saved_count = 0, avg_rating, feedback_count, recent_uploads, recent_feedback } = data;

  return (
    <div className="min-h-screen bg-zinc-50/50 pb-20">
      {/* SaaS Dashboard Header */}
      <div className="bg-white border-b border-zinc-200/80 sticky top-0 z-40 backdrop-blur-xl bg-white/80">
        <div className="container py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="animate-in fade-in slide-in-from-left-4 duration-700">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-black rounded-xl flex items-center justify-center text-white font-black text-xl shadow-lg ring-4 ring-black/5">R</div>
                <h1 className="text-2xl font-black tracking-tighter text-black">RoomAI Dashboard</h1>
              </div>
              <p className="text-zinc-500 text-sm font-medium">Welcome back, <span className="text-black font-bold">{user?.username}</span>. Your workspace is ready.</p>
            </div>
            <div className="flex items-center gap-3 animate-in fade-in slide-in-from-right-4 duration-700 flex-wrap">
              <Link to="/saved" className="btn btn--outline text-xs font-bold uppercase tracking-wider px-4 flex items-center gap-1.5">
                <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
                Saved ({saved_count})
              </Link>
              <Link to="/" className="btn btn--subtle text-xs font-bold uppercase tracking-wider px-4">Landing Page</Link>
              <Link to="/upload" className="btn btn--dark btn--lg shadow-xl shadow-black/10 flex items-center gap-2 group">
                <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24" className="group-hover:rotate-90 transition-transform">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                </svg>
                New Transformation
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="container mt-10 space-y-12">
        {/* Core Stats Section */}
        <section className="animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { label: 'Total Transformations', value: total_redesigns, sub: 'All time', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /> },
              { label: 'Cloud Generated', value: completed_redesigns, sub: 'Ready now', color: 'text-green-600', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /> },
              { label: 'Saved Designs', value: saved_count, sub: 'Bookmarked', color: 'text-primary', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /> },
              { label: 'Community Rating', value: feedback_count > 0 ? avg_rating.toFixed(1) : '—', sub: `${feedback_count} reviews`, color: 'text-yellow-500', icon: <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /> },
            ].map((stat, i) => (
              <div key={i} className="bg-white p-7 rounded-[2rem] border border-zinc-200/60 shadow-sm hover:shadow-xl hover:shadow-black/5 transition-all duration-500 group">
                <div className="flex items-center justify-between mb-4">
                  <div className={`p-3 rounded-2xl bg-zinc-50 group-hover:scale-110 transition-transform ${stat.color || 'text-black'}`}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">{stat.icon}</svg>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">{stat.sub}</span>
                </div>
                <div className="text-3xl font-black tracking-tighter mb-1">{stat.value}</div>
                <div className="text-xs font-bold text-zinc-500 uppercase tracking-tight">{stat.label}</div>
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Main Feed */}
          <div className="lg:col-span-2 space-y-8 animate-in fade-in slide-in-from-left-4 duration-700 delay-200">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <h2 className="text-xl font-black tracking-tight">Recent Transformations</h2>
              <Link to="/upload" className="text-sm font-bold text-black border-b-2 border-black">View All</Link>
            </div>

            {recent_uploads && recent_uploads.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {recent_uploads.map(upload => (
                  <Link
                    key={upload.id}
                    to={upload.result_pk ? `/result/${upload.result_pk}` : '#'}
                    className="group bg-white rounded-[2.5rem] border border-zinc-200/60 overflow-hidden hover:shadow-2xl hover:shadow-black/10 transition-all duration-500"
                  >
                    <div className="relative aspect-video overflow-hidden bg-zinc-100">
                      {upload.original_image ? (
                        <img
                          src={upload.original_image}
                          alt={upload.style_display}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                      ) : (
                        <div className="flex items-center justify-center w-full h-full text-zinc-400">No Image</div>
                      )}
                      <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black tracking-wider uppercase border border-black/5">
                        {upload.style_display}
                      </div>
                      <div className="absolute bottom-4 right-4">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase ${
                          upload.status === 'completed' ? 'bg-green-500 text-white' :
                          upload.status === 'failed' ? 'bg-red-500 text-white' : 'bg-black text-white'
                        }`}>
                          {upload.status}
                        </span>
                      </div>
                    </div>
                    <div className="p-6">
                      <div className="flex justify-between items-center text-xs text-zinc-400 font-bold mb-1">
                        <span>{upload.created_at}</span>
                        {upload.result_pk && <span className="text-black font-extrabold group-hover:translate-x-1 transition-transform">Explore →</span>}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-[2rem] border border-dashed border-zinc-300 p-12 text-center">
                <div className="w-16 h-16 bg-zinc-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-zinc-400">
                  <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
                </div>
                <h3 className="font-black text-lg mb-1">No transformations yet</h3>
                <p className="text-zinc-500 text-sm mb-6">Upload your first room to get started.</p>
                <Link to="/upload" className="btn btn--dark">Start Transformation</Link>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-700 delay-300">
            {/* Quick Actions / Tips */}
            <div className="bg-black text-white p-8 rounded-[2.5rem] relative overflow-hidden group shadow-2xl shadow-black/10">
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-zinc-800 rounded-full blur-2xl group-hover:bg-zinc-700 transition-colors" />
              <div className="relative z-10 space-y-4">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">5 Advanced Features</span>
                <h3 className="text-2xl font-black tracking-tight leading-tight">Interactive Comparison &amp; AI Breakdown</h3>
                <p className="text-zinc-400 text-xs leading-relaxed">
                  Generate an AI room redesign, compare before and after with an interactive slider, get approximate Indian Rupee renovation costs, and save your design.
                </p>
                <div className="pt-2 flex gap-3">
                  <Link to="/upload" className="btn bg-white text-black hover:bg-zinc-100 font-bold text-xs rounded-xl py-3 px-5">Try It Now</Link>
                  <Link to="/saved" className="btn bg-zinc-800 text-white hover:bg-zinc-700 font-bold text-xs rounded-xl py-3 px-5">Saved</Link>
                </div>
              </div>
            </div>

            {/* Community Reviews Feed */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-zinc-200/60 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <h3 className="font-black tracking-tight">Recent Feedback</h3>
                <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">Reviews</span>
              </div>

              {recent_feedback && recent_feedback.length > 0 ? (
                <div className="space-y-4">
                  {recent_feedback.map(fb => (
                    <div key={fb.id} className="p-4 rounded-2xl bg-zinc-50 border border-zinc-100 space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-black">{fb.style_display}</span>
                        <span className="text-yellow-500 font-black">{'★'.repeat(fb.rating)}</span>
                      </div>
                      <p className="text-xs text-zinc-600 italic">"{fb.comment}"</p>
                      <span className="text-[10px] text-zinc-400 block">{fb.created_at}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-400 text-center py-6">No reviews submitted yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
