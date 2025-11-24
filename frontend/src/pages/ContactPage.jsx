import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowBack, Email, Phone, LocationOn, Send } from '@mui/icons-material';
import '../styles/ContactPage.css';

export default function ContactPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    // Handle form submission
    console.log('Form submitted:', formData);
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="contact-page">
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
      <section className="contact-hero">
        <h1>Get in Touch</h1>
        <p>We'd love to hear from you. Send us a message!</p>
      </section>

      {/* Contact Content */}
      <section className="contact-content">
        <div className="contact-info">
          <h2>Contact Information</h2>
          <p>Have a question? We're here to help.</p>

          <div className="info-items">
            <div className="info-item">
              <Email className="info-icon" />
              <div>
                <h3>Email</h3>
                <p>support@doomcall.com</p>
              </div>
            </div>

            <div className="info-item">
              <Phone className="info-icon" />
              <div>
                <h3>Phone</h3>
                <p>+1 (555) 123-4567</p>
              </div>
            </div>

            <div className="info-item">
              <LocationOn className="info-icon" />
              <div>
                <h3>Office</h3>
                <p>123 Tech Street, San Francisco, CA 94105</p>
              </div>
            </div>
          </div>

          <div className="office-hours">
            <h3>Office Hours</h3>
            <p>Monday - Friday: 9:00 AM - 6:00 PM PST</p>
            <p>Saturday - Sunday: Closed</p>
          </div>
        </div>

        <div className="contact-form-container">
          <form onSubmit={handleSubmit} className="contact-form">
            <div className="form-group">
              <label htmlFor="name">Name</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="John Doe"
              />
            </div>

            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="john@example.com"
              />
            </div>

            <div className="form-group">
              <label htmlFor="subject">Subject</label>
              <input
                type="text"
                id="subject"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                required
                placeholder="How can we help?"
              />
            </div>

            <div className="form-group">
              <label htmlFor="message">Message</label>
              <textarea
                id="message"
                name="message"
                value={formData.message}
                onChange={handleChange}
                required
                rows="5"
                placeholder="Tell us more about your inquiry..."
              ></textarea>
            </div>

            <button type="submit" className="submit-btn" disabled={submitted}>
              {submitted ? '✓ Message Sent!' : <><Send /> Send Message</>}
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="simple-footer">
        <p>© 2025 Doom Call. All rights reserved.</p>
      </footer>
    </div>
  );
}
