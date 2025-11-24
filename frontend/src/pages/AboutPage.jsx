import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowBack, Rocket, TrendingUp, Groups } from '@mui/icons-material';
import '../styles/AboutPage.css';

export default function AboutPage() {
  const navigate = useNavigate();

  return (
    <div className="about-page">
      {/* Simple Navbar */}
      <nav className="simple-nav">
        <div className="nav-content">
          <h2 onClick={() => navigate("/")}>🎥 Doom Call</h2>
          <button onClick={() => navigate(-1)} className="back-btn">
            <ArrowBack /> Back
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="about-hero">
        <h1>About Doom Call</h1>
        <p className="about-subtitle">
          We're on a mission to make video communication accessible, 
          secure, and delightful for everyone.
        </p>
      </section>

      {/* Story Section */}
      <section className="story-section">
        <div className="story-content">
          <h2>Our Story</h2>
          <p>
            Founded in 2024, Doom Call was born from a simple idea: video calls 
            should be easy, private, and high-quality. In a world where remote 
            communication has become essential, we saw the need for a platform 
            that puts user experience and security first.
          </p>
          <p>
            Today, we serve millions of users across 150+ countries, helping 
            families stay connected, teams collaborate effectively, and educators 
            reach students worldwide.
          </p>
        </div>
      </section>

      {/* Values Section */}
      <section className="values-section">
        <h2>Our Core Values</h2>
        <div className="values-grid">
          <div className="value-card">
            <Rocket className="value-icon" />
            <h3>Innovation First</h3>
            <p>
              We constantly push boundaries to deliver cutting-edge video 
              conferencing technology.
            </p>
          </div>

          <div className="value-card">
            <TrendingUp className="value-icon" />
            <h3>Privacy Matters</h3>
            <p>
              Your data is yours. We use end-to-end encryption and auto-delete 
              features to protect your privacy.
            </p>
          </div>

          <div className="value-card">
            <Groups className="value-icon" />
            <h3>User-Centric</h3>
            <p>
              Every feature we build starts with understanding what our users 
              need and want.
            </p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="about-cta">
        <h2>Join Us on This Journey</h2>
        <p>Experience the future of video communication</p>
        <Link to="/auth" className="cta-button">
          Get Started Today
        </Link>
      </section>

      {/* Footer */}
      <footer className="simple-footer">
        <p>© 2025 Doom Call. All rights reserved.</p>
      </footer>
    </div>
  );
}
