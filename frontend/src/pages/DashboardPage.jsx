import { useState, useEffect } from 'react';
import { dashboardAPI } from '../utils/api';
import Topbar from '../components/layout/Topbar';
import { useAuth } from '../context/AuthContext';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const StatCard = ({ label, value, sub, iconBg, iconColor, icon }) => (
  <div className="stat-card">
    <div className="stat-icon" style={{ background: iconBg }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2">
        {icon}
      </svg>
    </div>
    <div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div>
    {sub && <div className="stat-sub">{sub}</div>}
  </div>
);

const fmt = (n) => new Intl.NumberFormat('en-IN').format(Math.round(n || 0));

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardAPI.get()
      .then(r => setData(r.data.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <>
      <Topbar title="Dashboard" subtitle="Loading..." />
      <div className="page-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200 }}>
        <div className="spinner" />
      </div>
    </>
  );

  const d = data || {};

  return (
    <>
      <Topbar title="Dashboard" subtitle={`Welcome back, ${user?.name}`}>
        <div style={{ background: 'var(--goldl)', border: '1px solid var(--gold)', borderRadius: 8, padding: '5px 12px', fontSize: 11, color: 'var(--gold2)', fontWeight: 600 }}>
          {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
      </Topbar>

      <div className="page-body">
        {/* Stat cards */}
        <div className="stat-grid stat-grid-4">
          <StatCard
            label="Monthly Business (Self)" value={`₹${fmt(d.monthlyBusinessSelf)}`}
            sub="This month" iconBg="#FEE2E2" iconColor="#C0392B"
            icon={<><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></>}
          />
          <StatCard
            label="Monthly Business (Team)" value={`₹${fmt(d.monthlyBusinessTeam)}`}
            sub="This month" iconBg="var(--bluel)" iconColor="var(--blue)"
            icon={<><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></>}
          />
          <StatCard
            label="Total Self Business" value={`₹${fmt(d.totalSelfBusiness)}`}
            sub={<span style={{ color: 'var(--green)', background: 'var(--greenl)', padding: '1px 6px', borderRadius: 20, fontSize: 9.5, fontWeight: 700 }}>Active</span>}
            iconBg="var(--greenl)" iconColor="var(--green)"
            icon={<><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></>}
          />
          <StatCard
            label="Net Payout Received" value={`₹${fmt(d.myPayout)}`}
            sub={<span style={{ color: 'var(--amber)', background: 'var(--ambl)', padding: '1px 6px', borderRadius: 20, fontSize: 9.5, fontWeight: 700 }}>5 payments</span>}
            iconBg="var(--ambl)" iconColor="var(--amber)"
            icon={<><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></>}
          />
        </div>

        {/* Team stats */}
        <div className="stat-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 14 }}>
          <div className="stat-card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ textAlign: 'center', flex: 1 }}>
              <div className="stat-label">My Direct</div>
              <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--ink)' }}>{d.directMembers || 0}</div>
            </div>
            <div style={{ width: 1, height: 40, background: 'var(--border)' }} />
            <div style={{ textAlign: 'center', flex: 1 }}>
              <div className="stat-label">My Team</div>
              <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--ink)' }}>{d.teamMembers || 0}</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label" style={{ marginBottom: 10 }}>Booking summary</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div style={{ background: '#F4F4FA', borderRadius: 9, padding: '10px', textAlign: 'center' }}>
                <div style={{ fontSize: 9, color: 'var(--ink3)', marginBottom: 2 }}>Monthly Booking</div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>{d.monthlyBookings || 0}+0</div>
                <div style={{ fontSize: 9, color: 'var(--ink3)' }}>Self + Team</div>
              </div>
              <div style={{ background: 'var(--goldl)', borderRadius: 9, padding: '10px', textAlign: 'center' }}>
                <div style={{ fontSize: 9, color: 'var(--gold2)', marginBottom: 2 }}>Total Booking</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--gold)' }}>{d.totalBookings || 0}+0</div>
                <div style={{ fontSize: 9, color: 'var(--gold2)' }}>{fmt(d.totalSqft || 0)} sq.ft</div>
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              {[
                ['My Payout', `₹${fmt(d.myPayout)}`],
                ['My Payment', `₹${fmt(d.myPayment)}`],
                ['Balance', '₹0'],
              ].map(([label, val], i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: i < 2 ? '1px solid #F4F4FA' : 'none', fontSize: 12 }}>
                  <span style={{ color: 'var(--ink2)' }}>{label}</span>
                  <span style={{ fontWeight: 700, color: i === 2 ? 'var(--green)' : 'var(--ink)' }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Analytics — last 11 months</div>
            <span className="badge badge-gray">Self business</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={d.analytics || []} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F1F8" />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#888AAA' }} />
              <YAxis tick={{ fontSize: 10, fill: '#888AAA' }} tickFormatter={v => `₹${(v/100000).toFixed(1)}L`} />
              <Tooltip formatter={v => [`₹${fmt(v)}`, 'Business']} labelStyle={{ fontSize: 11 }} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
              <Bar dataKey="total" fill="var(--gold)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );
}
