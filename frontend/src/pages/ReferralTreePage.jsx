import { useState, useEffect } from 'react';
import { associateAPI } from '../utils/api';
import Topbar from '../components/layout/Topbar';

const COLORS = ['var(--bluel)','var(--greenl)','var(--ambl)','var(--purplel)','var(--redl)'];
const TEXT_COLORS = ['var(--blue)','var(--green)','var(--amber)','var(--purple)','var(--red)'];

const TreeNode = ({ node, depth = 0 }) => {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasChildren = node.children && node.children.length > 0;
  const initials = node.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const bg = COLORS[depth % COLORS.length];
  const tc = TEXT_COLORS[depth % TEXT_COLORS.length];
  const isRoot = depth === 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div
        onClick={() => hasChildren && setExpanded(e => !e)}
        style={{
          background: isRoot ? 'var(--ink)' : 'var(--card)',
          border: isRoot ? '2px solid var(--gold)' : '1.5px solid var(--border)',
          borderRadius: 12, padding: '12px 16px', minWidth: 150, maxWidth: 180,
          textAlign: 'center', cursor: hasChildren ? 'pointer' : 'default',
          transition: 'all 0.15s',
        }}
      >
        <div style={{ width: 34, height: 34, borderRadius: '50%', background: isRoot ? 'var(--gold)' : bg, color: isRoot ? '#fff' : tc, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12, margin: '0 auto 7px' }}>
          {initials}
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: isRoot ? '#fff' : 'var(--ink)', marginBottom: 2 }}>{node.name}</div>
        <div style={{ fontSize: 10, color: isRoot ? 'rgba(255,255,255,0.5)' : 'var(--ink3)' }}>{node.associate_code}</div>
        <div style={{ marginTop: 5 }}>
          <span className={`badge ${isRoot ? 'badge-gold' : 'badge-blue'}`} style={{ fontSize: 9 }}>
            {node.role} · {node.commission_pct}%
          </span>
        </div>
        {hasChildren && (
          <div style={{ fontSize: 9, color: isRoot ? 'rgba(255,255,255,0.4)' : 'var(--ink3)', marginTop: 4 }}>
            {expanded ? '▲ collapse' : `▼ ${node.children.length} member${node.children.length !== 1 ? 's' : ''}`}
          </div>
        )}
      </div>

      {hasChildren && expanded && (
        <>
          <div style={{ width: 2, height: 20, background: 'var(--border)' }} />
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', position: 'relative' }}>
            {node.children.map((child, i) => (
              <div key={child.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ width: 2, height: 16, background: 'var(--border)' }} />
                <TreeNode node={child} depth={depth + 1} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default function ReferralTreePage() {
  const [tree, setTree] = useState(null);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    associateAPI.getDownlineTree(null)
      .then(r => setTree(r.data.data.tree))
      .catch(console.error)
      .finally(() => setLoading(false));

    associateAPI.getDownlineFlat(null, { limit: 1 })
      .then(r => setStats({ total: r.data.pagination?.total || 0 }))
      .catch(() => {});
  }, []);

  return (
    <>
      <Topbar title="Referral Tree" subtitle="Your network structure" />
      <div className="page-body">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
        ) : !tree ? (
          <div className="empty-state">Could not load tree</div>
        ) : (
          <>
            {/* Summary */}
            <div className="card" style={{ marginBottom: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, fontSize: 12 }}>
                {[
                  ['Direct Members', tree.children?.length || 0],
                  ['Total Team', stats.total || 0],
                  ['Self Business', '₹—'],
                  ['Team Business', '₹0'],
                ].map(([label, val]) => (
                  <div key={label} style={{ textAlign: 'center', padding: '10px', background: '#F4F4FA', borderRadius: 9 }}>
                    <div style={{ fontSize: 10, color: 'var(--ink3)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)' }}>{val}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card" style={{ overflowX: 'auto' }}>
              <div className="card-header">
                <div className="card-title">Promoter Level Network</div>
                <span style={{ fontSize: 11, color: 'var(--ink3)' }}>Click a node to expand / collapse</span>
              </div>
              <div style={{ minWidth: 400, display: 'flex', justifyContent: 'center', padding: '20px 10px' }}>
                <TreeNode node={tree} depth={0} />
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
