import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowBack, Videocam, Security, Speed, ScreenShare,
  Chat, People, Cloud, DarkMode, PushPin, Delete
} from '@mui/icons-material';
import '../styles/FeaturesPage.css';

export default function FeaturesPage() {
  const navigate = useNavigate();

  const features = [
    {
      icon: <Videocam />,
      title: "HD Video & Audio",
      description: "Experience crystal-clear video calls with up to 4K resolution and high-fidelity audio.",
      features: ["4K video support", "Noise cancellation", "Adaptive bitrate"]
    },
    {
      icon: <Security />,
      title: "End-to-End Encryption",
      description: "Your conversations are protected with military-grade encryption.",
      features: ["256-bit encryption", "Zero-knowledge architecture", "Secure by default"]
    },
    {
      icon: <ScreenShare />,
      title: "Screen Sharing",
      description: "Share your screen with one click. Perfect for presentations and collaboration.",
      features: ["Full screen sharing", "Application window sharing", "High frame rate"]
    },
    {
      icon: <Chat />,
      title: "Secure Chat",
      description: "Real-time messaging with auto-delete for complete privacy.",
      features: ["Auto-delete messages", "File sharing", "Emoji support"]
    },
    {
      icon: <People />,
      title: "Large Meetings",
      description: "Host meetings with up to 100 participants without compromising quality.",
      features: ["100+ participants", "Grid view", "Spotlight mode"]
    },
    {
      icon: <DarkMode />,
      title: "Customizable Interface",
      description: "Pin participants, drag to reorder, and personalize your meeting experience.",
      features: ["Pin videos", "Drag & drop layout", "Fullscreen mode"]
    },
    {
      icon: <Speed />,
      title: "Lightning Fast",
      description: "Low-latency connections ensure smooth, lag-free communication.",
      features: ["< 100ms latency", "Global CDN", "Smart routing"]
    },
    {
      icon: <Cloud />,
      title: "No Downloads Required",
      description: "Join meetings instantly from your browser. No software installation needed.",
      features: ["Browser-based", "Cross-platform", "Mobile support"]
    }
  ];

  return (
    <div className="features-page">
      {/* Navbar */}
      <nav className="simple-nav">
        <div className="nav-content">
          <h2 onClick={() => navigate("/")}>🎥 Doom Call</h2>
          <button onClick={() => navigate(-1)} className="back-btn">
            <ArrowBack /> Back
          </button>
        </div>
      </nav>

      {/* Hero */}
      <section className="features-hero">
        <h1>Powerful Features for Better Communication</h1>
        <p>Everything you need to connect, collaborate, and communicate effectively</p>
      </section>

      {/* Features Grid */}
      <section className="features-list">
        {features.map((feature, index) => (
          <div key={index} className="feature-detail-card">
            <div className="feature-detail-icon">{feature.icon}</div>
            <div className="feature-detail-content">
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <ul className="feature-list">
                {feature.features.map((item, i) => (
                  <li key={i}>✓ {item}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </section>

      {/* Interactive Demo Section */}
      <section className="demo-section">
        <h2>See It in Action</h2>
        <p>Experience Doom Call's features firsthand</p>
        <div className="demo-buttons">
          <Link to="/guest" className="demo-btn primary">
            Try a Demo Meeting
          </Link>
          <Link to="/contact" className="demo-btn secondary">
            Request a Demo
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="simple-footer">
        <p>© 2025 Doom Call. All rights reserved.</p>
      </footer>
    </div>
  );
}
