import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const NavItem = ({ to, icon, label, badge }) => (
  <NavLink to={to} end={to==='/'} style={{ textDecoration:'none' }}>
    {({ isActive }) => (
      <div style={{
        display:'flex', alignItems:'center', gap:8, padding:'7px 10px',
        borderRadius:8, marginBottom:2,
        background: isActive ? 'var(--gold)' : 'transparent',
        color: isActive ? '#fff' : 'rgba(255,255,255,0.55)',
        fontSize:12, fontWeight: isActive ? 600 : 400, transition:'all .12s', cursor:'pointer',
      }}>
        <span style={{ fontSize:14, flexShrink:0 }}>{icon}</span>
        <span style={{ flex:1 }}>{label}</span>
        {badge !== undefined && (
          <span style={{ background:'rgba(255,255,255,0.2)', color:'#fff', fontSize:9, fontWeight:700, padding:'1px 5px', borderRadius:20 }}>
            {badge}
          </span>
        )}
      </div>
    )}
  </NavLink>
);

const SLabel = ({ t }) => (
  <div style={{ fontSize:9, letterSpacing:'.1em', textTransform:'uppercase', color:'rgba(255,255,255,0.28)', padding:'0 10px', margin:'12px 0 4px' }}>{t}</div>
);

export default function Sidebar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => { await logout(); navigate('/login'); };

  const initials = user?.name?.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase() || 'AH';

  return (
    <div style={{ width:'var(--sidebar-w)', background:'var(--ink)', height:'100vh', display:'flex', flexDirection:'column', position:'fixed', left:0, top:0, zIndex:100 }}>
      {/* Logo */}
      <div style={{ padding:'18px 14px 14px', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:9, marginBottom:14 }}>
          <div style={{ width:36, height:36, background:'var(--gold)', borderRadius:9, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </div>
          <div>
            <div style={{ fontFamily:'var(--serif)', fontSize:13, color:'#fff', fontWeight:700, lineHeight:1.2 }}>Avya Home</div>
            <div style={{ fontSize:9, color:'rgba(255,255,255,0.4)', marginTop:1 }}>Private Limited</div>
          </div>
        </div>
        <div style={{ background:'rgba(255,255,255,0.08)', borderRadius:9, padding:'9px 10px', display:'flex', alignItems:'center', gap:9 }}>
          <div style={{ width:30, height:30, borderRadius:'50%', background:'var(--gold)', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:11, color:'#fff', flexShrink:0 }}>
            {initials}
          </div>
          <div style={{ overflow:'hidden', flex:1 }}>
            <div style={{ fontSize:11, fontWeight:600, color:'#fff', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{user?.name}</div>
            <div style={{ fontSize:9, color:'rgba(255,255,255,0.4)' }}>{user?.associate_code} · {user?.role === 'super_admin' ? 'Admin' : user?.role === 'manager' ? 'Manager' : 'Associate'}</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex:1, padding:'8px 8px', overflowY:'auto' }}>
        <SLabel t="Overview" />
        <NavItem to="/" icon="⊞" label="Dashboard" />

        <SLabel t="Business" />
        <NavItem to="/customers"         icon="👥" label="Customer details" />
        <NavItem to="/monthly-business"  icon="📅" label="Monthly business" />

        <SLabel t="Inventory" />
        <NavItem to="/projects"          icon="🏗️" label="Projects" />
        <NavItem to="/plot-status"       icon="📍" label="Plot status" />

        <SLabel t="Earnings" />
        <NavItem to="/payout-detail"     icon="₹"  label="Payout detail" />
        <NavItem to="/payments"          icon="🏦" label="Payments" />
        <NavItem to="/team-payout"       icon="📄" label="Team payout rep." />

        <SLabel t="Network" />
        <NavItem to="/referral-tree"     icon="🌳" label="Referral tree" />
        <NavItem to="/downline"          icon="👨‍👩‍👧" label="Downline / Team" />

        {isAdmin && (
          <>
            <SLabel t="Admin" />
            <NavItem to="/admin/associates" icon="⚙️" label="Manage associates" />
          </>
        )}

        <SLabel t="Account" />
        <NavItem to="/profile"           icon="👤" label="Profile edit" />
        <NavItem to="/welcome-letter"    icon="📃" label="Welcome letter" />
        <NavItem to="/change-password"   icon="🔒" label="Change password" />
      </nav>

      {/* Logout */}
      <div style={{ padding:'8px', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
        <button onClick={handleLogout} style={{ width:'100%', display:'flex', alignItems:'center', gap:8, padding:'8px 10px', borderRadius:8, border:'none', background:'rgba(192,57,43,0.15)', color:'#E87B6E', fontSize:12, fontWeight:600, cursor:'pointer' }}>
          <span>🚪</span> Logout
        </button>
      </div>
    </div>
  );
}
