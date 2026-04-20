import { useState, useCallback } from 'react';
import { customerAPI, projectAPI } from '../utils/api';
import Topbar from '../components/layout/Topbar';
import { useEffect } from 'react';

const fmt  = n => new Intl.NumberFormat('en-IN').format(Math.round(n||0));
const fmtD = d => d ? new Date(d).toLocaleDateString('en-IN') : '—';

const MODE_LABEL = {
  rtgs_neft: 'RTGS/NEFT',
  cheque: 'Cheque',
  cash: 'Cash',
  online: 'Online',
};

export default function MonthlyBusinessPage() {
  const [data, setData]         = useState([]);
  const [summary, setSummary]   = useState({});
  const [loading, setLoading]   = useState(false);
  const [projects, setProjects] = useState([]);
  const [searched, setSearched] = useState(false);

  const today = new Date().toISOString().slice(0,10);
  const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0,10);

  const [filters, setFilters] = useState({
    from_date: firstOfMonth,
    to_date:   today,
    project_id: '',
    customer_name: '',
  });

  useEffect(() => {
    projectAPI.getAll({ status:'active' }).then(r => setProjects(r.data.data||[]));
  }, []);

  const handleSearch = useCallback(() => {
    setLoading(true);
    setSearched(true);
    const params = {};
    if (filters.from_date)    params.from_date     = filters.from_date;
    if (filters.to_date)      params.to_date       = filters.to_date;
    if (filters.project_id)   params.project_id    = filters.project_id;
    if (filters.customer_name)params.customer_name = filters.customer_name;

    customerAPI.getMonthlyBiz(params)
      .then(r => {
        setData(r.data.data.payments || []);
        setSummary(r.data.data.summary || {});
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { handleSearch(); }, []);

  return (
    <>
      <Topbar title="Monthly Business" subtitle="Complete payment register" />
      <div className="page-body">
        {/* Filters */}
        <div className="card" style={{ marginBottom:14 }}>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap', alignItems:'flex-end' }}>
            <div>
              <div className="form-label">From Date</div>
              <input className="form-input" type="date" value={filters.from_date}
                onChange={e => setFilters(f=>({...f,from_date:e.target.value}))} style={{ width:150 }} />
            </div>
            <div>
              <div className="form-label">To Date</div>
              <input className="form-input" type="date" value={filters.to_date}
                onChange={e => setFilters(f=>({...f,to_date:e.target.value}))} style={{ width:150 }} />
            </div>
            <div style={{ flex:'0 0 160px' }}>
              <div className="form-label">Project</div>
              <select className="form-input" value={filters.project_id}
                onChange={e => setFilters(f=>({...f,project_id:e.target.value}))}>
                <option value="">All Projects</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.project_name}</option>)}
              </select>
            </div>
            <div style={{ flex:1, minWidth:140 }}>
              <div className="form-label">Customer Name</div>
              <input className="form-input" value={filters.customer_name}
                onChange={e => setFilters(f=>({...f,customer_name:e.target.value}))}
                placeholder="Search customer..." />
            </div>
            <button className="btn btn-primary" onClick={handleSearch} style={{ marginBottom:1 }}>Search</button>
            <button className="btn btn-outline" onClick={() => { setFilters({ from_date:firstOfMonth, to_date:today, project_id:'', customer_name:'' }); }} style={{ marginBottom:1 }}>Clear</button>
          </div>
          {searched && (
            <div style={{ marginTop:10, fontSize:11, color:'var(--ink3)' }}>
              Search from: {fmtD(filters.from_date)} To: {fmtD(filters.to_date)}
            </div>
          )}
        </div>

        {/* Summary */}
        {searched && (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12, marginBottom:14 }}>
            <div className="stat-card">
              <div className="stat-label">Total Records</div>
              <div className="stat-value">{summary.total_records||0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Amount</div>
              <div className="stat-value" style={{ fontSize:17, color:'var(--green)' }}>₹{fmt(summary.total_amount)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Date Range</div>
              <div style={{ fontSize:13, fontWeight:700, color:'var(--ink)', marginTop:3 }}>
                {fmtD(filters.from_date)} — {fmtD(filters.to_date)}
              </div>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="card">
          {loading ? (
            <div style={{ display:'flex', justifyContent:'center', padding:40 }}><div className="spinner"/></div>
          ) : !searched ? (
            <div className="empty-state">Click Search to load payment records</div>
          ) : data.length === 0 ? (
            <div className="empty-state">No payment records found for selected date range</div>
          ) : (
            <>
              <div style={{ fontSize:11, color:'var(--ink3)', marginBottom:10 }}>
                Total record: {summary.total_records||0}
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th><th>Bk Date</th><th>Project</th><th>Plot</th><th>Size</th>
                      <th>Pay Type</th><th>Mode</th><th>CHQ/Ref No</th><th>CHQ Date</th>
                      <th>Amount</th><th>Deposit Date</th><th>Status</th><th>Promoter</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map(p => (
                      <tr key={p.payment_id}>
                        <td><strong style={{ color:'var(--ink)' }}>{p.customer_name}</strong></td>
                        <td style={{ fontSize:11 }}>{fmtD(p.booking_date)}</td>
                        <td><span className="badge badge-blue" style={{ fontSize:9 }}>{p.project_name}</span></td>
                        <td><strong>{p.plot_number}</strong></td>
                        <td>{p.dimension_sqft} sq.ft</td>
                        <td style={{ fontSize:11 }}>{p.payment_type==='book_amount'?'Book Amount':'Custom'}</td>
                        <td><span className="badge badge-gray">{MODE_LABEL[p.payment_mode]||p.payment_mode}</span></td>
                        <td style={{ fontFamily:'monospace', fontSize:10 }}>{p.ref_chq_number||'—'}</td>
                        <td style={{ fontSize:11 }}>{fmtD(p.ref_chq_date)}</td>
                        <td><strong style={{ color:'var(--ink)' }}>₹{fmt(p.amount)}</strong></td>
                        <td style={{ fontSize:11 }}>{fmtD(p.deposit_date)}</td>
                        <td>
                          <span className={`badge ${p.payment_status==='received'?'badge-green':'badge-red'}`}>
                            {p.payment_status==='received'?'Payment Done':''}
                          </span>
                        </td>
                        <td style={{ fontSize:10 }}>
                          {p.promoter_code}<br/>
                          <span style={{ color:'var(--ink3)' }}>{p.promoter_name}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ textAlign:'right', padding:'10px 0 0', borderTop:'1px solid var(--border)', marginTop:8, fontSize:12, fontWeight:700, color:'var(--ink)' }}>
                Total record: {summary.total_records||0} &nbsp;|&nbsp; Total Amount: <span style={{ color:'var(--green)' }}>₹{fmt(summary.total_amount)}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
