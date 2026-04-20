import { useState, useEffect } from 'react';
import { authAPI } from '../utils/api';
import Topbar from '../components/layout/Topbar';

export default function WelcomeLetterPage() {
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    authAPI.getMe().then(r => setProfile(r.data.data.profile));
  }, []);

  const handlePrint = () => window.print();

  if (!profile) return (
    <>
      <Topbar title="Welcome Letter" />
      <div className="page-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200 }}><div className="spinner" /></div>
    </>
  );

  const joiningDate = profile.joining_date
    ? new Date(profile.joining_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : '—';

  return (
    <>
      <Topbar title="Welcome Letter" subtitle="Official joining confirmation">
        <button className="btn btn-outline" onClick={handlePrint}>🖨️ Print / Save PDF</button>
      </Topbar>
      <div className="page-body">
        <div id="welcome-letter" style={{ maxWidth: 620, background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, padding: 28 }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20, paddingBottom: 18, borderBottom: '2px solid var(--gold)' }}>
            <div style={{ width: 48, height: 48, background: 'var(--gold)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
                <polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 18, fontWeight: 700, color: 'var(--ink)' }}>Avya Home Private Limited</div>
              <div style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 600, letterSpacing: '0.05em' }}>Real Estate Plot Management</div>
            </div>
          </div>

          {/* Title */}
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 20, fontWeight: 700, textDecoration: 'underline', color: 'var(--ink)' }}>
              Welcome Letter
            </div>
          </div>

          {/* Body */}
          <p style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Dear {profile.name},</p>
          <p style={{ fontSize: 12.5, color: 'var(--ink2)', lineHeight: 1.75, marginBottom: 12 }}>
            Welcome to the family of <strong>"AVYA HOME PRIVATE LIMITED"</strong> — your complete solution for wealth through real estate investment.
          </p>
          <p style={{ fontSize: 12.5, color: 'var(--ink2)', lineHeight: 1.75, marginBottom: 12 }}>
            We have developed an effective and proven progress plan to help you launch a profitable business and deliver various growth against investment in real estate. The income is tremendous for those who endure the effort required to develop a stable organization, one from which you can potentially benefit eternally.
          </p>
          <p style={{ fontSize: 12.5, color: 'var(--ink2)', lineHeight: 1.75, marginBottom: 16 }}>
            We are confident that you will receive gratification from your involvement with "AVYA HOME PRIVATE LIMITED" and we wish you every success. TDS will be deducted on income as per income tax rules. The company shall deduct tax at sources from the incentives as per rates prescribed under the Income Tax Act 1961.
          </p>
          <p style={{ fontSize: 13, color: 'var(--gold)', fontStyle: 'italic', fontWeight: 600, marginBottom: 20 }}>
            Keep it up… See you at the top.
          </p>

          {/* Details row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 10, color: 'var(--ink3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>Associate ID</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--gold)' }}>{profile.associate_code}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10, color: 'var(--ink3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>Joining Date</div>
              <div style={{ fontSize: 13, fontWeight: 600, textDecoration: 'underline' }}>{joiningDate}</div>
            </div>
          </div>

          {/* Signature */}
          <p style={{ fontSize: 12.5, color: 'var(--ink2)', marginBottom: 6 }}>Thanking You,</p>
          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 20 }}>For AVYA HOME PRIVATE LIMITED,</p>
          <div style={{ width: 140, borderTop: '1px solid var(--border)', marginBottom: 4 }} />
          <p style={{ fontSize: 11, color: 'var(--ink3)', fontStyle: 'italic', marginBottom: 16 }}>(Authorized Signatory)</p>
          <p style={{ fontSize: 11, color: 'var(--ink3)' }}>
            Note*: This is a computer generated receipt and does not require a signature.<br />
            For More Details Log On To www.avyahome.com
          </p>
        </div>

        <style>{`
          @media print {
            .main-content > *:not(.page-body) { display: none !important; }
            .page-body > *:not(#welcome-letter) { display: none !important; }
            #welcome-letter { border: none !important; box-shadow: none !important; }
          }
        `}</style>
      </div>
    </>
  );
}
