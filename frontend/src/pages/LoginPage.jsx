import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ mobile: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const validate = () => {
    const e = {};
    if (!/^[6-9]\d{9}$/.test(form.mobile)) e.mobile = 'Enter valid 10-digit mobile number';
    if (!form.password) e.password = 'Password is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await login(form.mobile, form.password);
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed. Please try again.';
      toast.error(msg);
      if (msg.includes('password')) setErrors({ password: msg });
      else if (msg.includes('mobile')) setErrors({ mobile: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: 'var(--bg)' }}>
      {/* Left Panel */}
      <div style={{
        width: '45%', background: 'var(--ink)', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', padding: '40px',
      }}>
        <div style={{ textAlign: 'center', maxWidth: '320px' }}>
          <div style={{
            width: 64, height: 64, background: 'var(--gold)', borderRadius: 16,
            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px',
          }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </div>
          <h1 style={{ fontFamily: 'var(--serif)', fontSize: 28, color: 'var(--gold)', marginBottom: 6 }}>
            Avya Home
          </h1>
          <p style={{ color: '#fff', fontSize: 16, marginBottom: 4 }}>Private Limited</p>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, letterSpacing: '0.06em' }}>
            REAL ESTATE PLOT MANAGEMENT CRM
          </p>
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', margin: '32px 0', padding: '20px 0' }}>
            {[
              'Manage plot inventory & bookings',
              'Track associate network & commissions',
              'Auto TDS calculation & payout statements',
            ].map((t, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, textAlign: 'left' }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)', flexShrink: 0 }} />
                <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>{t}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>
            Welcome back
          </h2>
          <p style={{ color: 'var(--ink3)', fontSize: 13, marginBottom: 28 }}>
            Sign in to your associate portal
          </p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Mobile Number</label>
              <input
                className={`form-input ${errors.mobile ? 'error' : ''}`}
                type="tel"
                placeholder="Enter 10-digit mobile number"
                value={form.mobile}
                onChange={e => setForm(f => ({ ...f, mobile: e.target.value }))}
                maxLength={10}
              />
              {errors.mobile && <div className="form-error">{errors.mobile}</div>}
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  className={`form-input ${errors.password ? 'error' : ''}`}
                  type={showPass ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  style={{ paddingRight: 40 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(s => !s)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--ink3)', fontSize: 13 }}
                >
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
              {errors.password && <div className="form-error">{errors.password}</div>}
            </div>

            <div style={{ textAlign: 'right', marginBottom: 20 }}>
              <Link to="/forgot-password" style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 600 }}>
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ width: '100%', justifyContent: 'center', padding: '11px', fontSize: 13 }}
            >
              {loading ? (
                <>
                  <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                  Signing in...
                </>
              ) : 'Sign In'}
            </button>
          </form>

          <div style={{
            marginTop: 28, padding: 14, background: 'var(--goldl)',
            borderRadius: 10, border: '1px solid #E8C840',
          }}>
            <p style={{ fontSize: 11, color: 'var(--amber)', fontWeight: 600, marginBottom: 4 }}>
              Default Admin Credentials
            </p>
            <p style={{ fontSize: 11, color: 'var(--ink2)' }}>
              Mobile: <strong>9999999999</strong> &nbsp;|&nbsp; Password: <strong>Admin@123</strong>
            </p>
            <p style={{ fontSize: 10, color: 'var(--ink3)', marginTop: 4 }}>
              Change immediately after first login
            </p>
          </div>

          <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--ink3)', marginTop: 20 }}>
            Avya Home Private Limited © 2026
          </p>
        </div>
      </div>
    </div>
  );
}
