import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowBack, Check } from '@mui/icons-material';
import '../styles/PricingPage.css';

export default function PricingPage() {
  const navigate = useNavigate();
  const [billingCycle, setBillingCycle] = useState('monthly');

  const plans = [
    {
      name: "Free",
      price: billingCycle === 'monthly' ? "0" : "0",
      description: "Perfect for personal use",
      features: [
        "Up to 40 minutes per meeting",
        "Up to 10 participants",
        "HD video quality",
        "Screen sharing",
        "Auto-delete chat",
        "Browser-based"
      ],
      cta: "Get Started Free",
      popular: false
    },
    {
      name: "Pro",
      price: billingCycle === 'monthly' ? "12" : "10",
      description: "For professionals and small teams",
      features: [
        "Unlimited meeting duration",
        "Up to 50 participants",
        "4K video quality",
        "Recording & transcription",
        "Advanced screen sharing",
        "Priority support",
        "Custom branding",
        "Analytics dashboard"
      ],
      cta: "Start Free Trial",
      popular: true
    },
    {
      name: "Enterprise",
      price: "Custom",
      description: "For large organizations",
      features: [
        "Unlimited participants",
        "Dedicated infrastructure",
        "SSO & advanced security",
        "Custom integrations",
        "24/7 premium support",
        "SLA guarantee",
        "Training & onboarding",
        "White-label solution"
      ],
      cta: "Contact Sales",
      popular: false
    }
  ];

  return (
    <div className="pricing-page">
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
      <section className="pricing-hero">
        <h1>Simple, Transparent Pricing</h1>
        <p>Choose the plan that's right for you</p>

        {/* Billing Toggle */}
        <div className="billing-toggle">
          <button
            className={billingCycle === 'monthly' ? 'active' : ''}
            onClick={() => setBillingCycle('monthly')}
          >
            Monthly
          </button>
          <button
            className={billingCycle === 'yearly' ? 'active' : ''}
            onClick={() => setBillingCycle('yearly')}
          >
            Yearly <span className="discount-badge">Save 20%</span>
          </button>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="pricing-cards">
        {plans.map((plan, index) => (
          <div key={index} className={`pricing-card ${plan.popular ? 'popular' : ''}`}>
            {plan.popular && <div className="popular-badge">Most Popular</div>}
            
            <h3 className="plan-name">{plan.name}</h3>
            <p className="plan-description">{plan.description}</p>
            
            <div className="plan-price">
              {plan.price === "Custom" ? (
                <span className="custom-price">Custom</span>
              ) : (
                <>
                  <span className="currency">$</span>
                  <span className="amount">{plan.price}</span>
                  <span className="period">/{billingCycle === 'monthly' ? 'month' : 'year'}</span>
                </>
              )}
            </div>

            <ul className="plan-features">
              {plan.features.map((feature, i) => (
                <li key={i}>
                  <Check className="check-icon" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <Link 
              to={plan.name === "Enterprise" ? "/contact" : "/auth"} 
              className={`plan-cta ${plan.popular ? 'primary' : 'secondary'}`}
            >
              {plan.cta}
            </Link>
          </div>
        ))}
      </section>

      {/* FAQ Section */}
      <section className="pricing-faq">
        <h2>Frequently Asked Questions</h2>
        <div className="faq-grid">
          <div className="faq-item">
            <h3>Can I upgrade or downgrade my plan?</h3>
            <p>Yes! You can change your plan at any time. Changes take effect immediately.</p>
          </div>
          <div className="faq-item">
            <h3>What payment methods do you accept?</h3>
            <p>We accept all major credit cards, PayPal, and wire transfers for Enterprise plans.</p>
          </div>
          <div className="faq-item">
            <h3>Is there a free trial?</h3>
            <p>Yes! Pro plan includes a 14-day free trial. No credit card required.</p>
          </div>
          <div className="faq-item">
            <h3>What if I need more participants?</h3>
            <p>Enterprise plan offers unlimited participants. Contact sales for custom solutions.</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="simple-footer">
        <p>© 2025 Doom Call. All rights reserved.</p>
      </footer>
    </div>
  );
}
