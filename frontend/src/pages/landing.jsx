import React, { useState, useEffect } from "react";
import { 
  Zap, 
  Shield, 
  Globe, 
  Users, 
  Video, 
  Mic, 
  PhoneOff, 
  Monitor, 
  MessageSquare, 
  Menu, 
  X, 
  ChevronRight,
  Play,
  ArrowLeft,
  Mail,
  Lock,
  Hash,
  User
} from "lucide-react";
// --- CSS STYLES (Embedded for Single File Portability) ---
import '../LandingPage.css';
import { Link } from "react-router-dom";

// --- COMPONENTS ---

const FeatureCard = ({ icon: Icon, title, description }) => (
  <div className="feature-card">
    <div className="feature-card-glow" />
    <div className="feature-card-content">
      <div className="feature-icon-wrapper">
        <Icon size={24} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  </div>
);

const StatItem = ({ number, label }) => (
  <div className="stat-item">
    <span className="stat-number">{number}</span>
    <span className="stat-label">{label}</span>
  </div>
);

const MockVideoInterface = () => (
  <div className="mock-interface-container">
    <div className="interface-glow"></div>
    <div className="mock-interface-window">
      <div className="interface-header">
        <div className="badge badge-encrypted"><div className="status-dot"></div>Encrypted</div>
        <div className="badge badge-hd">HD 4K</div>
      </div>
      <div className="interface-main-content">
        <div className="avatar-wrapper">
            <div className="user-avatar"><span className="emoji">👩‍🚀</span></div>
            <p className="user-status">Sarah is speaking...</p>
        </div>
      </div>
      <div className="interface-pip"><div className="pip-content"><span className="emoji">👨‍💻</span></div></div>
      <div className="interface-controls">
        <button className="control-btn"><Mic size={20} /></button>
        <button className="control-btn"><Video size={20} /></button>
        <button className="control-btn btn-hangup"><PhoneOff size={20} /></button>
      </div>
    </div>
  </div>
);

// --- VIEWS ---

const LandingView = ({ onNavigate }) => (
  <>
    <main className="hero-section">
      <div className="container hero-grid">
        <div className="hero-content">
          <div className="live-badge"><span className="pulse-dot"></span>Live Version 2.0</div>
          <h1 className="hero-title">Connect without <br /><span className="gradient-text">Compromise.</span></h1>
          <p className="hero-description">Experience the next generation of video communication. Ultra-low latency, military-grade encryption, and crystal clear 4K quality.</p>
          <div className="hero-actions">
            <button onClick={() => onNavigate('auth')} className="btn btn-primary btn-large">Get Started <ChevronRight size={18} /></button>
            <button onClick={() => onNavigate('guest')} className="btn btn-secondary btn-large"><Play size={18} fill="currentColor" /> Watch Demo</button>
          </div>
          <div className="hero-trust-badges">
            <span><Shield size={16} /> End-to-End Encrypted</span>
            <span><Globe size={16} /> Browser Based</span>
          </div>
        </div>
        <div className="hero-visual"><MockVideoInterface /></div>
      </div>
    </main>

    <section className="stats-section">
      <div className="container">
        <div className="stats-grid">
          <StatItem number="10M+" label="Active Users" />
          <StatItem number="50M+" label="Calls Hosted" />
          <StatItem number="99.9%" label="Uptime" />
          <StatItem number="150+" label="Countries" />
        </div>
      </div>
    </section>

    <section id="features" className="features-section">
      <div className="container">
        <div className="section-header">
          <h2>Built for speed, designed for privacy.</h2>
          <p>Doom Call strips away the bloat and focuses on what matters: connecting you with your team and loved ones instantly.</p>
        </div>
        <div className="features-grid">
          <FeatureCard icon={Zap} title="Lightning Fast" description="Powered by WebRTC and edge computing nodes worldwide." />
          <FeatureCard icon={Shield} title="Secure by Design" description="AES-256 encryption guarantees your conversations stay private." />
          <FeatureCard icon={Monitor} title="HD Screen Share" description="Share your screen in 1080p with zero lag." />
          <FeatureCard icon={Users} title="Large Groups" description="Host town halls with up to 100 active participants." />
          <FeatureCard icon={MessageSquare} title="Ephemeral Chat" description="Chat logs are instantly destroyed after meetings." />
          <FeatureCard icon={Globe} title="Global Access" description="Works on any modern browser, anywhere in the world." />
        </div>
      </div>
    </section>

    <section id="about" className="cta-section">
      <div className="cta-card">
        <div className="cta-bg-pattern"></div>
        <div className="cta-content">
          <h2>Ready to start calling?</h2>
          <p>Join millions of users who trust Doom Call for their daily communication. No credit card required.</p>
          <div className="cta-buttons">
            <button onClick={() => onNavigate('auth')} className="btn btn-white">Create Free Account</button>
            <button onClick={() => onNavigate('guest')} className="btn btn-outline-white">Join as Guest</button>
          </div>
        </div>
      </div>
    </section>

    <footer className="footer">
      <div className="container">
        <div className="footer-content">
          <div className="footer-brand"><Video className="logo-icon-small" /><span>Doom Call</span></div>
          <div className="footer-links">
            <a href="#">Privacy</a><a href="#">Terms</a><a href="#">Twitter</a><a href="#">GitHub</a>
          </div>
        </div>
        <div className="footer-copyright">© 2025 Doom Call Inc. All rights reserved.</div>
      </div>
    </footer>
  </>
);

const AuthView = ({ onNavigate }) => (
  <div className="page-container">
    <div className="form-card">
      <button onClick={() => onNavigate('landing')} className="back-link">
        <ArrowLeft size={16} /> Back to Home
      </button>
      <div className="form-header">
        <h2>Welcome Back</h2>
        <p>Sign in to your account</p>
      </div>
      <div className="form-group">
        <label className="form-label">Email Address</label>
        <div className="form-input-wrapper">
          <Mail size={18} className="form-input-icon" />
          <input type="email" placeholder="you@example.com" className="form-input" />
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Password</label>
        <div className="form-input-wrapper">
          <Lock size={18} className="form-input-icon" />
          <input type="password" placeholder="••••••••" className="form-input" />
        </div>
      </div>
      <button className="btn btn-primary full-width">Sign In</button>
    </div>
  </div>
);

const GuestView = ({ onNavigate }) => (
  <div className="page-container">
    <div className="form-card">
      <button onClick={() => onNavigate('landing')} className="back-link">
        <ArrowLeft size={16} /> Back to Home
      </button>
      <div className="form-header">
        <h2>Join as Guest</h2>
        <p>Enter meeting details to join</p>
      </div>
      <div className="form-group">
        <label className="form-label">Meeting ID</label>
        <div className="form-input-wrapper">
          <Hash size={18} className="form-input-icon" />
          <input type="text" placeholder="e.g. 123-456-789" className="form-input" />
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Display Name</label>
        <div className="form-input-wrapper">
          <User size={18} className="form-input-icon" />
          <input type="text" placeholder="Your Name" className="form-input" />
        </div>
      </div>
      <button className="btn btn-primary full-width">Join Meeting</button>
    </div>
  </div>
);

// --- MAIN APP ---

export default function App() {
  const [currentView, setCurrentView] = useState('landing'); // 'landing', 'auth', 'guest'
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleNavigate = (target) => {
    setMobileMenuOpen(false);
    
    if (target.startsWith('#')) {
      const elementId = target.replace('#', '');
      
      if (currentView !== 'landing') {
        setCurrentView('landing');
        // Wait for render to complete then scroll
        setTimeout(() => {
          document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else {
        document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      setCurrentView(target);
      window.scrollTo(0, 0);
    }
  };

  return (
    <div className="app-container">
      {/* INJECTED STYLES */}

      {/* Background Decor */}
      <div className="background-decor">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
      </div>

      {/* Navbar */}
      <nav className={`navbar ${scrolled ? "scrolled" : ""}`}>
        <div className="container nav-container">
          <div onClick={() => handleNavigate('landing')} className="logo-section">
            <div className="logo-icon"><Video color="white" size={20} /></div>
            <span className="logo-text">Doom Call</span>
          </div>

          {/* Desktop Nav */}
          <div className="nav-links-desktop">
            <a onClick={() => handleNavigate('#about')} className="nav-link">About</a>
            <a onClick={() => handleNavigate('#features')} className="nav-link">Features</a>
            <div className="nav-divider"></div>
           <Link to="/guest" className="guestLink">Join as Guest</Link>
              <button onClick={() => handleNavigate('auth')} className="btn btn-login">Sign In</button>
          </div>

          {/* Mobile Menu Button */}
          <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Menu Dropdown */}
        {mobileMenuOpen && (
          <div className="mobile-menu-dropdown">
            <div className="mobile-menu-content">
              <a onClick={() => handleNavigate('#about')} className="mobile-link">About</a>
              <a onClick={() => handleNavigate('#features')} className="mobile-link">Features</a>
              <Link to="/guest" className="guestLink">Join as Guest</Link>
//            <button onClick={() => handleNavigate('auth')} className="btn btn-primary full-width">Sign In</button>
            </div>
          </div>
        )}
      </nav>

      {/* View Rendering */}
      {currentView === 'landing' && <LandingView onNavigate={handleNavigate} />}
      {currentView === 'auth' && <AuthView onNavigate={handleNavigate} />}
      {currentView === 'guest' && <GuestView onNavigate={handleNavigate} />}
    </div>
  );
}
// import React, { useState, useEffect } from "react";
// import { Link, useNavigate } from "react-router-dom";
// import "LandingPage.css"
// // --- INLINE SVG ICONS ---
// function Globe() {
//   return (
//     <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//       <circle cx="12" cy="12" r="10"></circle>
//       <line x1="2" y1="12" x2="22" y2="12"></line>
//       <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
//     </svg>
//   );
// }

// const Heart = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//     <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l7.78-7.78a5.5 5.5 0 0 0 0-7.78z"></path>
//   </svg>
// );

// const LockKeyhole = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//     <circle cx="12" cy="16" r="1"></circle>
//     <rect x="3" y="10" width="18" height="12" rx="2"></rect>
//     <path d="M7 10V7a5 5 0 0 1 10 0v3"></path>
//   </svg>
// );

// const Rocket = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//     <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.3.0-3.08S5.2 15.66 4.5 16.5z"></path>
//     <path d="m12 15-3-3a9 9 0 0 1 3-12 9 9 0 0 1 12 3l-3 3"></path>
//     <path d="m21 21-7-7"></path>
//     <path d="m15 12 3.4 3.4c.5.5.5 1.3 0 1.8l-2.2 2.2c-.5.5-1.3.5-1.8 0L12 15"></path>
//   </svg>
// );

// const Zap = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//     <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
//   </svg>
// );

// const UsersIcon = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//     <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
//     <circle cx="9" cy="7" r="4"></circle>
//     <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
//     <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
//   </svg>
// );

// const ScreenShareIcon = () => (
//   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//     <path d="M13 17l5-5-5-5"></path>
//     <path d="M18 12H6"></path>
//   </svg>
// );

// // ----------------------------
// //        MAIN COMPONENT
// // ----------------------------
// export default function LandingPage() {
//   const navigate = useNavigate();
//   const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
//   const [scrolled, setScrolled] = useState(false);

//   useEffect(() => {
//     const handleScroll = () => setScrolled(window.scrollY > 50);
//     window.addEventListener("scroll", handleScroll);
//     return () => window.removeEventListener("scroll", handleScroll);
//   }, []);

//   const scrollToSection = (sectionId) => {
//     const element = document.getElementById(sectionId);
//     if (element) element.scrollIntoView({ behavior: 'smooth' });
//     setMobileMenuOpen(false);
//   };

//   const features = [
//     { icon: <Zap />, title: "HD Video Quality", description: "Crystal clear video calls with up to 4K resolution" },
//     { icon: <LockKeyhole />, title: "End-to-End Encryption", description: "Your conversations are private and secure" },
//     { icon: <Rocket />, title: "Lightning Fast", description: "Low latency connections for seamless communication" },
//     { icon: <UsersIcon />, title: "Group Meetings", description: "Host meetings with up to 100 participants" },
//     { icon: <ScreenShareIcon />, title: "Screen Sharing", description: "Share your screen with one click" },
//     { icon: <Heart />, title: "Secure Chat", description: "Auto-delete chat messages for privacy" }
//   ];

//   const stats = [
//     { number: "10M+", label: "Active Users" },
//     { number: "50M+", label: "Meetings Hosted" },
//     { number: "99.9%", label: "Uptime" },
//     { number: "150+", label: "Countries" }
//   ];

//   return (
//     <div className="landingPageContainer">
//       {/* Navbar */}
//       <nav className={`navbarGlass ${scrolled ? 'scrolled' : ''}`}>
//         <div className="navContent">
//           <div className="navHeader">
//             <h2 onClick={() => navigate("/")}>🎥 Doom Call</h2>
//           </div>

//           <div className="navlist">
//             <p onClick={() => scrollToSection('about')} className="guestLink">About</p>
//             <Link to="/guest" className="guestLink">Join as Guest</Link>
//             <button onClick={() => navigate("/auth")} className="loginBtn">Login</button>
//             <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
//               {mobileMenuOpen ? '✕' : '☰'}
//             </button>
//           </div>
//         </div>

//         {mobileMenuOpen && (
//           <div className="mobile-menu">
//             <p onClick={() => scrollToSection('about')}>About</p>
//             <Link to="/guest" onClick={() => setMobileMenuOpen(false)}>Join as Guest</Link>
//             <button onClick={() => { navigate("/auth"); setMobileMenuOpen(false); }} className="loginBtn">Login</button>
//           </div>
//         )}
//       </nav>

//       {/* Hero Section */}
//       <main className="landingMainContainer">
//         <div className="heroContent">
//           <h1 className="hero-title">
//             <span className="gradient-text">Connect</span> with your loved ones
//           </h1>
//           <p className="hero-subtitle">
//             Close the distance with <b>Doom Video Call</b> — crystal clear,
//             secure, and fast video conversations that bring people closer.
//           </p>

//           <div className="cta-buttons">
//             <button onClick={() => navigate("/auth")} className="primaryCTA">Get Started Free</button>
//             <Link to="/guest" className="secondaryCTA">Join as Guest</Link>
//           </div>

//           <p className="hero-note">✨ No credit card required • Free forever</p>
//         </div>

//         <div className="hero-video-grid">
//           <img src="img.png" alt="Video preview" />
//         </div>
//       </main>

//       {/* Stats Section */}
//       <section className="stats-section">
//         <div className="stats-container">
//           {stats.map((stat, i) => (
//             <div key={i} className="stat-card">
//               <h3 className="stat-number">{stat.number}</h3>
//               <p className="stat-label">{stat.label}</p>
//             </div>
//           ))}
//         </div>
//       </section>

//       {/* About Section */}
//       <section id="about" className="about-section">
//         <div className="about-container">
//           <div className="about-text">
//             <h2>About Doom Call</h2>
//             <p>We're on a mission to make video communication accessible, secure, and delightful for everyone.</p>
//             <p>Doom Call was born from the idea that video calls should be easy, private, and high-quality.</p>
//           </div>
//         </div>
//       </section>

//       {/* Features Grid */}
//       <section className="features-section">
//         <div className="section-header">
//           <h2>Why Choose Doom Call?</h2>
//           <p>Everything you need for seamless video communication</p>
//         </div>
//         <div className="features-grid">
//           {features.map((feature, i) => (
//             <div key={i} className="feature-card">
//               <div className="feature-icon">{feature.icon}</div>
//               <h3>{feature.title}</h3>
//               <p>{feature.description}</p>
//             </div>
//           ))}
//         </div>
//         <div className="features-cta">
//           <Link to="/auth" className="link-button">Try It Now →</Link>
//         </div>
//       </section>

//       {/* Footer */}
//       <footer className="footer">
//         <p>© 2025 Doom Call. All rights reserved.</p>
//       </footer>
//     </div>
//   );
// }




// // import React from "react";
// // import "../App.css";
// // import { Link, useNavigate } from "react-router-dom";

// // export default function LandingPage() {
// //   const router = useNavigate();

// //   return (
// //     <div className="landingPageContainer">
// //       {/* Navbar */}
// //       <nav className="navbarGlass">
// //         <div className="navHeader">
// //           <h2 onClick={() => router("/")}>Doom Call</h2>
// //         </div>

// //         <div className="navlist">
// //           <p onClick={() => router("/guest")}>Join as Guest</p>
// //           <button onClick={() => router("/auth")} className="loginBtn">
// //             Login
// //           </button>
// //         </div>
// //       </nav>

// //       {/* Hero Section */}
// //       <main className="landingMainContainer">
// //         <div className="heroContent">
// //           <h1>
// //             <span>Connect</span> with your loved ones
// //           </h1>
// //           <p>
// //             Close the distance with <b>Doom Video Call</b> — crystal clear,
// //             secure, and fast video conversations that bring people closer.
// //           </p>

// //           <Link to="/auth" className="primaryCTA">
// //             Get Started
// //           </Link>
// //         </div>
// //       </main>

// //       {/* Footer */}
// //       <footer className="footer">
// //         <p>© 2025 Doom Call. All rights reserved.</p>
// //       </footer>
// //     </div>
// //   );
// // }
