import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          {/* Brand */}
          <div>
            <Link to="/" className="navbar__logo" style={{ marginBottom: 'var(--space-3)' }}>
              <div className="navbar__logo-icon">AI</div>
              <span>RoomAI</span>
            </Link>
            <p className="footer__brand-text">
              Transform your spaces with AI-powered interior design concepts in seconds.
            </p>
          </div>

          {/* Product */}
          <div>
            <h4 className="footer__heading">Product</h4>
            <ul className="footer__list">
              <li><Link to="/dashboard" className="footer__link">Dashboard</Link></li>
              <li><Link to="/upload" className="footer__link">Create Redesign</Link></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="footer__heading">Legal</h4>
            <ul className="footer__list">
              <li><a href="#" className="footer__link">Privacy Policy</a></li>
              <li><a href="#" className="footer__link">Terms of Service</a></li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <p>&copy; {new Date().getFullYear()} RoomAI. All rights reserved.</p>
          <div className="flex items-center gap-2">
            <span className="dot dot--primary" style={{ width: 5, height: 5 }} />
            <span>Built with AI intelligence</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
