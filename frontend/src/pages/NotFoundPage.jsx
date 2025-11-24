import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Home, ArrowBack } from '@mui/icons-material';
import '../styles/NotFoundPage.css';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="not-found-page">
      <div className="not-found-content">
        <h1 className="error-code">404</h1>
        <h2>Page Not Found</h2>
        <p>Oops! The page you're looking for doesn't exist.</p>
        
        <div className="not-found-actions">
          <button onClick={() => navigate(-1)} className="secondary-btn">
            <ArrowBack /> Go Back
          </button>
          <Link to="/" className="primary-btn">
            <Home /> Go Home
          </Link>
        </div>

        <div className="not-found-illustration">
          <div className="floating-element">🎥</div>
          <div className="floating-element">📹</div>
          <div className="floating-element">💬</div>
        </div>
      </div>
    </div>
  );
}
