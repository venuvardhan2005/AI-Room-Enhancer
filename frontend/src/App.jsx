import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from './api';
import { cn } from './lib/utils';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Toast from './components/Toast';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import Detail from './pages/Detail';
import SavedDesigns from './pages/SavedDesigns';
import { NavBar } from './components/ui/tubelight-navbar';
import { Home, Sparkles, LayoutGrid, Info } from 'lucide-react';

const NAV_ITEMS = [
  { name: 'Home', url: '/', icon: Home },
  { name: 'Styles', url: '#styles', icon: LayoutGrid },
  { name: 'How It Works', url: '#how-it-works', icon: Sparkles },
  { name: 'About', url: '#what-is-it', icon: Info },
];

/* ── Auth Context ── */
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

/* ── Toast Context ── */
const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="auth-page"><div className="spinner" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--primary)' }} /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);

  const fetchUser = useCallback(async () => {
    try {
      const data = await api.getUser();
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUser(); }, [fetchUser]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const loginUser = async (username, password) => {
    const data = await api.login(username, password);
    setUser(data.user);
    addToast(`Welcome back, ${data.user.username}!`, 'success');
    return data;
  };

  const registerUser = async (username, email, password, password2) => {
    const data = await api.register(username, email, password, password2);
    setUser(data.user);
    addToast('Account created successfully!', 'success');
    return data;
  };

  const logoutUser = async () => {
    await api.logout();
    setUser(null);
    addToast('You have been signed out successfully.', 'success');
  };

  const location = useLocation();
  const isLanding  = location.pathname === '/';
  // Auth pages have their own full-page layouts — no shared chrome needed
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  // App pages (dashboard, upload, result) need the Navbar with user menu + logout
  const isAppPage  = !isLanding && !isAuthPage;

  return (
    <AuthContext.Provider value={{ user, loading, loginUser, registerUser, logoutUser, fetchUser }}>
      <ToastContext.Provider value={addToast}>
        <div className="page-wrapper">
          {/* Landing-page tubelight navbar */}
          {isLanding && <NavBar items={NAV_ITEMS} />}
          {/* App-page standard navbar with user menu & logout */}
          {isAppPage && <Navbar />}

          <main
            className={cn('page-content', (isLanding || isAppPage) && 'mt-16')}
            style={(isLanding || isAppPage) ? { marginTop: '64px' } : {}}
          >
            <Routes>
              <Route path="/"           element={<Landing />} />
              <Route path="/login"      element={<Login />} />
              <Route path="/register"   element={<Register />} />
              <Route path="/dashboard"  element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/upload"     element={<ProtectedRoute><Upload /></ProtectedRoute>} />
              <Route path="/result/:pk" element={<ProtectedRoute><Detail /></ProtectedRoute>} />
              <Route path="/saved"      element={<ProtectedRoute><SavedDesigns /></ProtectedRoute>} />
              <Route path="*"           element={<Navigate to="/" replace />} />
            </Routes>
          </main>

          {(isLanding || isAppPage) && <Footer />}

          <div className="toast-container">
            {toasts.map(t => <Toast key={t.id} message={t.message} type={t.type} />)}
          </div>
        </div>
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}
