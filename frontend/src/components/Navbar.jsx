import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useToast } from '../App';

/* ── Logout confirmation dialog ── */
function LogoutDialog({ onConfirm, onCancel, loading }) {
  // Trap focus inside dialog and close on Escape
  const dialogRef = useRef(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    el.focus();
    const handleKey = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  return (
    /* Backdrop */
    <div
      className="logout-backdrop"
      onClick={onCancel}
      role="presentation"
    >
      {/* Dialog panel */}
      <div
        ref={dialogRef}
        className="logout-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        aria-describedby="logout-desc"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Icon */}
        <div className="logout-dialog__icon">
          <svg width="28" height="28" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
        </div>

        <h2 id="logout-title" className="logout-dialog__title">Sign out?</h2>
        <p id="logout-desc" className="logout-dialog__desc">
          You'll need to sign in again to access your workspace and designs.
        </p>

        <div className="logout-dialog__actions">
          <button
            id="logout-cancel-btn"
            className="btn btn--subtle logout-dialog__btn-cancel"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            id="logout-confirm-btn"
            className="btn logout-dialog__btn-confirm"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
                Signing out…
              </>
            ) : (
              <>
                <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2"
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Yes, sign out
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Navbar ── */
export default function Navbar() {
  const { user, logoutUser } = useAuth();
  const addToast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [dropdownOpen, setDropdownOpen]       = useState(false);
  const [mobileOpen, setMobileOpen]           = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [logoutLoading, setLogoutLoading]     = useState(false);

  const isActive = (path) => location.pathname === path;

  // Close dropdown when route changes
  useEffect(() => {
    setDropdownOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  const openLogoutDialog = () => {
    setDropdownOpen(false);
    setShowLogoutDialog(true);
  };

  const handleLogoutConfirm = useCallback(async () => {
    setLogoutLoading(true);
    try {
      await logoutUser();
      setShowLogoutDialog(false);
      navigate('/login', { replace: true });
    } catch {
      addToast('Sign out failed. Please try again.', 'error');
    } finally {
      setLogoutLoading(false);
    }
  }, [logoutUser, navigate, addToast]);

  const handleLogoutCancel = useCallback(() => {
    if (!logoutLoading) setShowLogoutDialog(false);
  }, [logoutLoading]);

  return (
    <>
      <header className="navbar">
        <nav className="navbar__inner">

          {/* Logo */}
          <Link to={user ? '/dashboard' : '/'} className="navbar__logo">
            <div className="navbar__logo-icon">AI</div>
            <span>RoomAI</span>
          </Link>

          {/* Center Nav Links */}
          <ul className={`navbar__links ${mobileOpen ? 'navbar__links--open' : ''}`}>
            {user ? (
              <>
                <li>
                  <Link
                    to="/dashboard"
                    id="nav-dashboard"
                    className={`navbar__link ${isActive('/dashboard') ? 'navbar__link--active' : ''}`}
                  >
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link
                    to="/upload"
                    id="nav-upload"
                    className={`navbar__link ${isActive('/upload') ? 'navbar__link--active' : ''}`}
                  >
                    New Redesign
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li><a href="/#styles" className="navbar__link">Styles</a></li>
                <li><a href="/#how-it-works" className="navbar__link">How It Works</a></li>
                <li><a href="/#team" className="navbar__link">Team</a></li>
                <li><a href="/#contact" className="navbar__link">Contact</a></li>
              </>
            )}
          </ul>

          {/* Actions */}
          <div className="navbar__actions">
            {/* Mobile hamburger */}
            <button
              id="nav-mobile-toggle"
              className="navbar__mobile-toggle"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
            >
              <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>

            {user ? (
              <div className="navbar__profile">
                {/* Profile trigger button */}
                <button
                  id="nav-profile-btn"
                  className="navbar__profile-btn"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  aria-haspopup="true"
                  aria-expanded={dropdownOpen}
                  aria-label="User menu"
                >
                  <div className="navbar__avatar" aria-hidden="true">
                    {user.username[0].toUpperCase()}
                  </div>
                  <span className="navbar__username">{user.username}</span>
                  <svg
                    width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    style={{ transition: 'transform 200ms', transform: dropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {dropdownOpen && (
                  <>
                    {/* Click-away overlay */}
                    <div
                      style={{ position: 'fixed', inset: 0, zIndex: 150 }}
                      onClick={() => setDropdownOpen(false)}
                      aria-hidden="true"
                    />

                    {/* Dropdown panel */}
                    <div className="navbar__dropdown" role="menu" aria-label="User menu">

                      {/* User identity header */}
                      <div className="navbar__dropdown-header">
                        <div className="navbar__dropdown-avatar">
                          {user.username[0].toUpperCase()}
                        </div>
                        <div className="navbar__dropdown-identity">
                          <span className="navbar__dropdown-name">{user.username}</span>
                          {user.email && (
                            <span className="navbar__dropdown-email">{user.email}</span>
                          )}
                        </div>
                      </div>

                      <div className="navbar__dropdown-divider" />

                      {/* Dashboard */}
                      <Link
                        to="/dashboard"
                        id="dropdown-dashboard"
                        className="navbar__dropdown-item"
                        role="menuitem"
                        onClick={() => setDropdownOpen(false)}
                      >
                        <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                            d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                        </svg>
                        My Dashboard
                      </Link>

                      {/* New Design */}
                      <Link
                        to="/upload"
                        id="dropdown-new-design"
                        className="navbar__dropdown-item"
                        role="menuitem"
                        onClick={() => setDropdownOpen(false)}
                      >
                        <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                            d="M12 4v16m8-8H4" />
                        </svg>
                        New Design
                      </Link>

                      {/* My Saved Designs */}
                      <Link
                        to="/saved"
                        id="dropdown-saved"
                        className="navbar__dropdown-item"
                        role="menuitem"
                        onClick={() => setDropdownOpen(false)}
                      >
                        <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                        </svg>
                        My Saved Designs
                      </Link>

                      <div className="navbar__dropdown-divider" />

                      {/* Logout — destructive style */}
                      <button
                        id="dropdown-logout"
                        className="navbar__dropdown-item navbar__dropdown-item--danger"
                        role="menuitem"
                        onClick={openLogoutDialog}
                      >
                        <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        Sign Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                <Link to="/login"    className="btn btn--outline" style={{ fontSize: '0.8125rem' }}>Sign In</Link>
                <Link to="/register" className="btn btn--primary" style={{ fontSize: '0.8125rem' }}>Get Started</Link>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* Logout confirmation dialog — rendered in a portal-like position via fixed positioning */}
      {showLogoutDialog && (
        <LogoutDialog
          onConfirm={handleLogoutConfirm}
          onCancel={handleLogoutCancel}
          loading={logoutLoading}
        />
      )}
    </>
  );
}
