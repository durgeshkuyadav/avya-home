import { useState, useEffect, useCallback } from 'react';
import { customerAPI, projectAPI, associateAPI, plotAPI } from '../utils/api';
import Topbar from '../components/layout/Topbar';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const fmt  = n => new Intl.NumberFormat('en-IN').format(Math.round(n || 0));
const fmtD = d => d ? new Date(d).toLocaleDateString('en-IN') : '—';

const STATUS_BADGE = {
  active:    'badge-blue',
  sold_out:  'badge-green',
  cancelled: 'badge-red',
};

const MODE_LABEL = {
  rtgs_neft: 'RTGS/NEFT',
  cheque:    'Cheque',
  cash:      'Cash',
  online:    'Online',
};

/* ── Payment Modal ── */
function PaymentModal({ customer, onClose, onSaved }) {
  const [form, setForm] = useState({
    amount: '', payment_type: 'custom_installment', payment_mode: 'rtgs_neft',
    ref_chq_number: '', ref_chq_date: '', ref_chq_bank: '',
    deposit_date: new Date().toISOString().slice(0,10), remarks: '',
  });
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await customerAPI.addPayment(customer.id, { ...form, amount: parseFloat(form.amount) });
      toast.success('Payment recorded successfully!');
      onSaved(); onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add payment');
    } finally { setSaving(false); }
  };

  const balance = parseFloat(customer.total_amount) - parseFloat(customer.amount_paid);

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:20 }}>
      <div style={{ background:'var(--card)', borderRadius:16, padding:24, width:'100%', maxWidth:480, maxHeight:'90vh', overflowY:'auto' }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:16 }}>
          <div>
            <div style={{ fontSize:14, fontWeight:700 }}>Add Payment</div>
            <div style={{ fontSize:11, color:'var(--ink3)', marginTop:2 }}>
              {customer.name} · Balance: <strong style={{ color:'var(--red)' }}>₹{fmt(balance)}</strong>
            </div>
          </div>
          <button onClick={onClose} style={{ background:'none', border:'none', fontSize:20, color:'var(--ink3)', cursor:'pointer' }}>×</button>
        </div>
        <form onSubmit={handleAdd}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
            <div className="form-group" style={{ gridColumn:'1/-1' }}>
              <label className="form-label">Amount (₹) *</label>
              <input className="form-input" type="number" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} placeholder={`Max ₹${fmt(balance)}`} min="1" step="0.01" required />
            </div>
            <div className="form-group">
              <label className="form-label">Payment Type</label>
              <select className="form-input" value={form.payment_type} onChange={e=>setForm(f=>({...f,payment_type:e.target.value}))}>
                <option value="book_amount">Book Amount</option>
                <option value="custom_installment">Custom Installment</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Payment Mode *</label>
              <select className="form-input" value={form.payment_mode} onChange={e=>setForm(f=>({...f,payment_mode:e.target.value}))} required>
                <option value="rtgs_neft">RTGS / NEFT</option>
                <option value="cheque">Cheque</option>
                <option value="cash">Cash</option>
                <option value="online">Online</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">CHQ / Ref Number</label>
              <input className="form-input" value={form.ref_chq_number} onChange={e=>setForm(f=>({...f,ref_chq_number:e.target.value}))} placeholder="RTGS ref or CHQ no." />
            </div>
            <div className="form-group">
              <label className="form-label">CHQ / Ref Date</label>
              <input className="form-input" type="date" value={form.ref_chq_date} onChange={e=>setForm(f=>({...f,ref_chq_date:e.target.value}))} />
            </div>
            <div className="form-group">
              <label className="form-label">Bank Name</label>
              <input className="form-input" value={form.ref_chq_bank} onChange={e=>setForm(f=>({...f,ref_chq_bank:e.target.value}))} placeholder="e.g. SBI, HDFC" />
            </div>
            <div className="form-group">
              <label className="form-label">Deposit Date</label>
              <input className="form-input" type="date" value={form.deposit_date} onChange={e=>setForm(f=>({...f,deposit_date:e.target.value}))} />
            </div>
            <div className="form-group" style={{ gridColumn:'1/-1' }}>
              <label className="form-label">Remarks</label>
              <input className="form-input" value={form.remarks} onChange={e=>setForm(f=>({...f,remarks:e.target.value}))} placeholder="e.g. Book amount, 1st installment..." />
            </div>
          </div>
          <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving?'Saving...':'Record Payment'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Payment History Panel ── */
function PaymentHistory({ customerId, onAddClick, isAdmin, refresh }) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading]   = useState(true);

  const load = useCallback(() => {
    customerAPI.getPayments(customerId)
      .then(r => setPayments(r.data.data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [customerId]);

  useEffect(() => { load(); }, [load, refresh]);

  const handleStatus = async (payId, status) => {
    try {
      await customerAPI.updatePayment(customerId, payId, { status });
      toast.success('Payment status updated');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  if (loading) return <div style={{ padding:20, textAlign:'center' }}><div className="spinner" /></div>;

  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
        <div style={{ fontSize:12, fontWeight:700, color:'var(--ink)' }}>Payment History ({payments.length})</div>
        {isAdmin && <button className="btn btn-sm btn-primary" onClick={onAddClick}>+ Add Payment</button>}
      </div>
      <div style={{ fontSize:11, color:'var(--ink3)', marginBottom:8 }}>
        PLC/Discount detail: No Additional Charge Or Discount Applicable
      </div>
      {payments.length === 0 ? (
        <div className="empty-state">No payments recorded yet</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>#</th><th>Type</th><th>Mode</th><th>Ref/CHQ No</th><th>Ref Date</th><th>Bank</th><th>Amount</th><th>Deposit Date</th><th>Status</th><th>Recorded By</th>{isAdmin&&<th>Actions</th>}</tr>
            </thead>
            <tbody>
              {payments.map((p, i) => (
                <tr key={p.id}>
                  <td style={{ color:'var(--gold)', fontWeight:700 }}>R{p.id}</td>
                  <td style={{ fontSize:11 }}>{p.payment_type === 'book_amount' ? 'Book Amount' : 'Custom'}</td>
                  <td><span className="badge badge-blue">{MODE_LABEL[p.payment_mode] || p.payment_mode}</span></td>
                  <td style={{ fontFamily:'monospace', fontSize:11 }}>{p.ref_chq_number || '—'}</td>
                  <td>{fmtD(p.ref_chq_date)}</td>
                  <td>{p.ref_chq_bank || '—'}</td>
                  <td><strong style={{ color:'var(--ink)' }}>₹{fmt(p.amount)}</strong></td>
                  <td>{fmtD(p.deposit_date)}</td>
                  <td>
                    <span className={`badge ${p.status==='received'?'badge-green':p.status==='bounced'?'badge-red':'badge-gray'}`}>
                      {p.status==='received'?'Received':p.status==='bounced'?'Bounced':'Cancelled'}
                    </span>
                  </td>
                  <td style={{ fontSize:11 }}>{p.recorded_by_name || '—'}</td>
                  {isAdmin && (
                    <td>
                      {p.status === 'received' && (
                        <button className="btn btn-sm" style={{ background:'var(--redl)', color:'var(--red)', border:'none' }}
                          onClick={() => handleStatus(p.id, 'bounced')}>Bounced</button>
                      )}
                      {p.status === 'bounced' && (
                        <button className="btn btn-sm" style={{ background:'var(--greenl)', color:'var(--greend)', border:'none' }}
                          onClick={() => handleStatus(p.id, 'received')}>Received</button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ── Booking Modal ── */
function BookingModal({ onClose, onSaved }) {
  const [projects, setProjects]   = useState([]);
  const [associates, setAssoc]    = useState([]);
  const [availPlots, setAvailPlots] = useState([]);
  const [form, setForm] = useState({
    name:'', mobile:'', email:'', aadhar_number:'', pan_number:'', address:'',
    project_id:'', plot_id:'', promoter_id:'',
    booking_date: new Date().toISOString().slice(0,10), plc_discount:'0'
  });
  const [saving, setSaving] = useState(false);
  const [plotDetail, setPlotDetail] = useState(null);

  useEffect(() => {
    projectAPI.getAll({ status:'active' }).then(r => setProjects(r.data.data || []));
    associateAPI.getAll({ limit:100, status:'active' }).then(r => setAssoc(r.data.data || []));
  }, []);

  useEffect(() => {
    if (!form.project_id) { setAvailPlots([]); return; }
    plotAPI.getAll({ project_id: form.project_id, status:'available', limit:200 })
      .then(r => setAvailPlots(r.data.data || []));
  }, [form.project_id]);

  useEffect(() => {
    if (!form.plot_id) { setPlotDetail(null); return; }
    const p = availPlots.find(p => p.id === parseInt(form.plot_id));
    setPlotDetail(p || null);
  }, [form.plot_id, availPlots]);

  const calcTotal = () => {
    if (!plotDetail) return 0;
    return (parseFloat(plotDetail.dimension_sqft) * parseFloat(plotDetail.bsp_per_sqft)) +
           (parseFloat(plotDetail.plc_charges)||0) - (parseFloat(form.plc_discount)||0);
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, plot_id: parseInt(form.plot_id), promoter_id: form.promoter_id ? parseInt(form.promoter_id) : undefined, plc_discount: parseFloat(form.plc_discount)||0 };
      const { data } = await customerAPI.create(payload);
      toast.success(`Booking created! Total: ₹${fmt(data.data.total_amount)}`);
      onSaved(); onClose();
    } catch (err) { toast.error(err.response?.data?.message || 'Booking failed'); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:20 }}>
      <div style={{ background:'var(--card)', borderRadius:16, padding:24, width:'100%', maxWidth:580, maxHeight:'90vh', overflowY:'auto' }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:18 }}>
          <div style={{ fontSize:15, fontWeight:700 }}>New Customer Booking</div>
          <button onClick={onClose} style={{ background:'none', border:'none', fontSize:22, color:'var(--ink3)', cursor:'pointer' }}>×</button>
        </div>
        <form onSubmit={handleBook}>
          <div style={{ marginBottom:14, fontWeight:600, fontSize:12, color:'var(--gold)', borderBottom:'1px solid var(--border)', paddingBottom:8 }}>Customer Information</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input className="form-input" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Customer full name" required />
            </div>
            <div className="form-group">
              <label className="form-label">Mobile *</label>
              <input className="form-input" type="tel" value={form.mobile} onChange={e=>setForm(f=>({...f,mobile:e.target.value}))} placeholder="10-digit mobile" maxLength={10} required />
            </div>
            <div className="form-group">
              <label className="form-label">Aadhar Number</label>
              <input className="form-input" value={form.aadhar_number} onChange={e=>setForm(f=>({...f,aadhar_number:e.target.value}))} placeholder="Aadhar card number" />
            </div>
            <div className="form-group">
              <label className="form-label">PAN Number</label>
              <input className="form-input" value={form.pan_number} onChange={e=>setForm(f=>({...f,pan_number:e.target.value}))} placeholder="PAN card number" />
            </div>
            <div className="form-group" style={{ gridColumn:'1/-1' }}>
              <label className="form-label">Address</label>
              <input className="form-input" value={form.address} onChange={e=>setForm(f=>({...f,address:e.target.value}))} placeholder="Full address" />
            </div>
          </div>

          <div style={{ marginBottom:14, marginTop:8, fontWeight:600, fontSize:12, color:'var(--gold)', borderBottom:'1px solid var(--border)', paddingBottom:8 }}>Plot & Booking Details</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
            <div className="form-group">
              <label className="form-label">Project *</label>
              <select className="form-input" value={form.project_id} onChange={e=>setForm(f=>({...f,project_id:e.target.value,plot_id:''}))} required>
                <option value="">Select Project</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.project_name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Available Plot *</label>
              <select className="form-input" value={form.plot_id} onChange={e=>setForm(f=>({...f,plot_id:e.target.value}))} required disabled={!form.project_id}>
                <option value="">Select Plot</option>
                {availPlots.map(p => <option key={p.id} value={p.id}>{p.plot_number} — {p.dimension_sqft} sq.ft @ ₹{fmt(p.bsp_per_sqft)}/sq.ft</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Promoter (Associate)</label>
              <select className="form-input" value={form.promoter_id} onChange={e=>setForm(f=>({...f,promoter_id:e.target.value}))}>
                <option value="">No Promoter</option>
                {associates.map(a => <option key={a.id} value={a.id}>{a.associate_code} — {a.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Booking Date *</label>
              <input className="form-input" type="date" value={form.booking_date} onChange={e=>setForm(f=>({...f,booking_date:e.target.value}))} required />
            </div>
            <div className="form-group">
              <label className="form-label">Discount (₹)</label>
              <input className="form-input" type="number" value={form.plc_discount} onChange={e=>setForm(f=>({...f,plc_discount:e.target.value}))} placeholder="0" min="0" />
            </div>
          </div>

          {plotDetail && (
            <div style={{ background:'var(--goldl)', border:'1px solid #E8C840', borderRadius:10, padding:'12px 14px', marginBottom:14 }}>
              <div style={{ fontSize:11, fontWeight:700, color:'var(--amber)', marginBottom:8 }}>Price Breakdown</div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr 1fr', gap:8, fontSize:11 }}>
                {[
                  ['Dimension', `${plotDetail.dimension_sqft} sq.ft`],
                  ['BSP', `₹${fmt(plotDetail.bsp_per_sqft)}/sq.ft`],
                  ['PLC Charges', `₹${fmt(plotDetail.plc_charges||0)}`],
                  ['Discount', `-₹${fmt(form.plc_discount||0)}`],
                ].map(([l,v]) => (
                  <div key={l} style={{ textAlign:'center' }}>
                    <div style={{ color:'var(--amber)', fontSize:9, marginBottom:2 }}>{l}</div>
                    <div style={{ fontWeight:600, color:'var(--ink)' }}>{v}</div>
                  </div>
                ))}
              </div>
              <div style={{ borderTop:'1px solid #E8C840', marginTop:10, paddingTop:10, textAlign:'center' }}>
                <span style={{ fontSize:14, fontWeight:700, color:'var(--ink)' }}>Total: ₹{fmt(calcTotal())}</span>
              </div>
            </div>
          )}

          <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving?'Booking...':'Confirm Booking'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Main Page ── */
export default function CustomersPage() {
  const { isAdmin } = useAuth();
  const [customers, setCustomers]     = useState([]);
  const [pagination, setPagination]   = useState({});
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage]               = useState(1);
  const [expandedId, setExpandedId]   = useState(null);
  const [showBooking, setShowBooking] = useState(false);
  const [payModal, setPayModal]       = useState(null);
  const [payRefresh, setPayRefresh]   = useState(0);
  const [projects, setProjects]       = useState([]);
  const [projectFilter, setProjectFilter] = useState('');

  useEffect(() => {
    projectAPI.getAll({ status:'active' }).then(r => setProjects(r.data.data || []));
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    customerAPI.getAll({ search, status: statusFilter, project_id: projectFilter, page, limit:15 })
      .then(r => { setCustomers(r.data.data||[]); setPagination(r.data.pagination||{}); })
      .catch(console.error).finally(() => setLoading(false));
  }, [search, statusFilter, projectFilter, page]);

  useEffect(() => { load(); }, [load]);

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this booking? The plot will become available again.')) return;
    try { await customerAPI.cancel(id); toast.success('Booking cancelled'); load(); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  return (
    <>
      <Topbar title="Customer Details" subtitle={`${pagination.total||0} total customers`}>
        <div style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
          <input className="form-input" type="text" placeholder="Search name, mobile..." value={search}
            onChange={e=>{setSearch(e.target.value);setPage(1);}} style={{ width:180 }} />
          <select className="form-input" value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1);}} style={{ width:130 }}>
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="sold_out">Sold Out</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select className="form-input" value={projectFilter} onChange={e=>{setProjectFilter(e.target.value);setPage(1);}} style={{ width:160 }}>
            <option value="">All Projects</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.project_name}</option>)}
          </select>
          {isAdmin && <button className="btn btn-primary" onClick={() => setShowBooking(true)}>+ Book Plot</button>}
        </div>
      </Topbar>

      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Total record: {pagination.total||0}</div>
            <span className="badge badge-green">{customers.filter(c=>c.status==='sold_out').length} sold out</span>
          </div>

          {loading ? (
            <div style={{ display:'flex', justifyContent:'center', padding:40 }}><div className="spinner"/></div>
          ) : customers.length === 0 ? (
            <div className="empty-state">No customers found. {isAdmin && 'Click "Book Plot" to add the first booking.'}</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>#</th><th>Name</th><th>Mobile</th><th>Bk Date</th><th>Project</th><th>Plot</th><th>Size (sq.ft)</th><th>Total (₹)</th><th>Paid (₹)</th><th>Balance</th><th>Promoter</th><th>Status</th><th>Payments</th></tr>
                </thead>
                <tbody>
                  {customers.map((c, i) => {
                    const balance = parseFloat(c.total_amount) - parseFloat(c.amount_paid);
                    return (
                      <>
                        <tr key={c.id} style={{ background: expandedId===c.id ? 'var(--goldl)' : undefined }}>
                          <td>{(page-1)*15 + i+1}</td>
                          <td>
                            <button style={{ background:'none', border:'none', cursor:'pointer', fontWeight:700, color:'var(--ink)', fontSize:12, textAlign:'left', padding:0 }}
                              onClick={() => setExpandedId(expandedId===c.id ? null : c.id)}>
                              {c.name}
                            </button>
                          </td>
                          <td>{c.mobile}</td>
                          <td>{fmtD(c.booking_date)}</td>
                          <td><span className="badge badge-blue" style={{ fontSize:9 }}>{c.project_name}</span></td>
                          <td><strong>{c.plot_number}</strong></td>
                          <td>{c.dimension_sqft}</td>
                          <td>₹{fmt(c.total_amount)}</td>
                          <td>₹{fmt(c.amount_paid)}</td>
                          <td>
                            <span className={`badge ${balance<=0?'badge-green':'badge-amber'}`}>
                              ₹{fmt(balance)}
                            </span>
                          </td>
                          <td style={{ fontSize:11 }}>
                            {c.promoter_name ? <>{c.promoter_code}<br /><span style={{ color:'var(--ink3)' }}>{c.promoter_name}</span></> : '—'}
                          </td>
                          <td>
                            <span className={`badge ${STATUS_BADGE[c.status]||'badge-gray'}`}>
                              {c.status==='sold_out'?'Sold Out':c.status==='cancelled'?'Cancelled':'Active'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display:'flex', gap:4 }}>
                              <button className="btn btn-sm btn-secondary"
                                onClick={() => { setExpandedId(expandedId===c.id ? null : c.id); }}>
                                Payments {expandedId===c.id ? '▲' : '▼'}
                              </button>
                              {isAdmin && c.status==='active' && (
                                <button className="btn btn-sm" style={{ background:'var(--redl)', color:'var(--red)', border:'none' }}
                                  onClick={() => handleCancel(c.id)}>Cancel</button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {expandedId===c.id && (
                          <tr key={`exp-${c.id}`}>
                            <td colSpan={13} style={{ background:'#F8F9FE', padding:'14px 16px' }}>
                              {/* Customer detail card */}
                              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))', gap:8, marginBottom:14 }}>
                                {[
                                  ['Aadhar', c.aadhar_number||'—'],
                                  ['PAN', c.pan_number||'—'],
                                  ['Email', c.email||'—'],
                                  ['Address', c.address||'—'],
                                  ['Block Code', c.block_code||'—'],
                                  ['Category', c.plot_category||'—'],
                                ].map(([l,v]) => (
                                  <div key={l} style={{ background:'var(--card)', borderRadius:7, padding:'7px 10px', border:'1px solid var(--border)' }}>
                                    <div style={{ fontSize:9, color:'var(--ink3)' }}>{l}</div>
                                    <div style={{ fontSize:11, fontWeight:600, color:'var(--ink)' }}>{v}</div>
                                  </div>
                                ))}
                              </div>
                              <PaymentHistory
                                customerId={c.id}
                                isAdmin={isAdmin}
                                refresh={payRefresh}
                                onAddClick={() => setPayModal(c)}
                              />
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', paddingTop:12, marginTop:10, borderTop:'1px solid var(--border)', fontSize:12 }}>
              <span style={{ color:'var(--ink3)' }}>Page {pagination.page} of {pagination.totalPages} · {pagination.total} records</span>
              <div style={{ display:'flex', gap:6 }}>
                <button className="btn btn-outline btn-sm" disabled={!pagination.hasPrev} onClick={() => setPage(p=>p-1)}>← Prev</button>
                <button className="btn btn-outline btn-sm" disabled={!pagination.hasNext} onClick={() => setPage(p=>p+1)}>Next →</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showBooking && <BookingModal onClose={() => setShowBooking(false)} onSaved={load} />}
      {payModal && (
        <PaymentModal
          customer={payModal}
          onClose={() => setPayModal(null)}
          onSaved={() => { setPayRefresh(r=>r+1); load(); }}
        />
      )}
    </>
  );
}
