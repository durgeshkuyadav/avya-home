import { useState, useEffect, useCallback } from 'react';
import { associateAPI } from '../utils/api';
import Topbar from '../components/layout/Topbar';

export default function DownlinePage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({});
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    associateAPI.getDownlineFlat(null, { search, page, limit: 20 })
      .then(r => { setRows(r.data.data); setPagination(r.data.pagination || {}); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [search, page]);

  useEffect(() => { load(); }, [load]);

  const roleBadge = (role) => {
    const map = { super_admin: 'badge-red', manager: 'badge-amber', associate: 'badge-blue', sub_associate: 'badge-gray' };
    return map[role] || 'badge-gray';
  };

  return (
    <>
      <Topbar title="Downline / Team" subtitle={`${pagination.total || 0} total members`}>
        <input
          className="form-input" type="text" placeholder="Search name, ID, mobile..."
          value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
          style={{ width: 220 }}
        />
      </Topbar>
      <div className="page-body">
        <div className="card">
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="spinner" /></div>
          ) : rows.length === 0 ? (
            <div className="empty-state">No team members found</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Prom ID</th><th>Name</th><th>Mobile</th><th>Joined</th>
                    <th>Sponsor</th><th>%</th><th>Level</th><th>Address</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.id}>
                      <td><strong style={{ color: 'var(--gold)' }}>{r.associate_code}</strong></td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--goldl)', color: 'var(--gold2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>
                            {r.name?.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase()}
                          </div>
                          <strong style={{ color: 'var(--ink)' }}>{r.name}</strong>
                        </div>
                      </td>
                      <td>{r.mobile}</td>
                      <td>{r.joining_date ? new Date(r.joining_date).toLocaleDateString('en-IN') : '—'}</td>
                      <td style={{ fontSize: 11 }}>{r.sponsor_code}<br /><span style={{ color: 'var(--ink3)' }}>{r.sponsor_name}</span></td>
                      <td>
                        <span className={`badge ${r.commission_pct >= 8 ? 'badge-green' : 'badge-amber'}`}>
                          {r.commission_pct}%
                        </span>
                      </td>
                      <td><span className={`badge ${roleBadge(r.role)}`}>{r.role}</span></td>
                      <td style={{ fontSize: 11, maxWidth: 150 }}>{r.address || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 14, marginTop: 10, borderTop: '1px solid var(--border)', fontSize: 12 }}>
              <span style={{ color: 'var(--ink3)' }}>Page {pagination.page} of {pagination.totalPages} · {pagination.total} records</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-outline btn-sm" disabled={!pagination.hasPrev} onClick={() => setPage(p => p - 1)}>← Prev</button>
                <button className="btn btn-outline btn-sm" disabled={!pagination.hasNext} onClick={() => setPage(p => p + 1)}>Next →</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
