import { useCallback, useEffect, useRef, useState } from 'react';

const statuses = ['Open', 'Investigating', 'Resolved'];
const severities = ['Low', 'Medium', 'High', 'Critical'];
const date = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
async function request(path, options) {
  const response = await fetch('/api/incidents' + path, options);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || `Request failed (${response.status}). Please try again.`);
  if (body === null) throw new Error('The server returned an invalid response. Please try again.');
  return body;
}
const send = (method, data) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

export default function App() {
  const [items, setItems] = useState([]), [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({ status: '', severity: '', service: '' });
  const latestFilters = useRef(filters);
  latestFilters.current = filters;
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const requestNumber = useRef(0);
  const [form, setForm] = useState({ title: '', description: '', service: '', severity: 'Medium' });
  const [creating, setCreating] = useState(false), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false), [editForm, setEditForm] = useState(null);
  const [error, setError] = useState(''), [note, setNote] = useState(''), [resolution, setResolution] = useState('');
  const [listError, setListError] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [refreshMessage, setRefreshMessage] = useState('');
  const [detailMessage, setDetailMessage] = useState('');
  useEffect(() => {
    if (!refreshMessage || refreshMessage === 'Refreshing…') return;
    const timer = setTimeout(() => setRefreshMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [refreshMessage]);
  useEffect(() => {
    if (!detailMessage || detailMessage === 'Refreshing…') return;
    const timer = setTimeout(() => setDetailMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [detailMessage]);
  const drawerRef = useRef(null);
  const previousFocus = useRef(null);
  const busyRef = useRef(false);
  busyRef.current = busy;
  const drawerOpen = creating || Boolean(selected);
  useEffect(() => {
    if (!drawerOpen) return;
    previousFocus.current = document.activeElement;
    const drawer = drawerRef.current;
    drawer?.querySelector('button, input, select, textarea')?.focus();
    function handleKey(event) {
      if (event.key === 'Escape' && !busyRef.current) { setCreating(false); setSelected(null); setEditing(false); }
      if (event.key !== 'Tab' || !drawer) return;
      const controls = [...drawer.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')];
      if (!controls.length) return;
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
    }
    document.addEventListener('keydown', handleKey);
    return () => { document.removeEventListener('keydown', handleKey); previousFocus.current?.focus(); };
  }, [drawerOpen]);
  useEffect(() => {
    setNote(''); setResolution(''); setReopenReason(''); setEditing(false); setEditForm(null); setDetailMessage('');
  }, [selected?._id]);
  useEffect(() => {
    requestNumber.current += 1;
    const timer = setTimeout(() => setAppliedFilters(filters), 300);
    return () => clearTimeout(timer);
  }, [filters]);
  const load = useCallback(async () => {
    const current = ++requestNumber.current;
    setLoading(true); setListError('');
    try { const query = new URLSearchParams(Object.entries(latestFilters.current).filter(([, value]) => value.trim())); const result = await request(query.size ? '?' + query : ''); if (current === requestNumber.current) setItems(result); return current === requestNumber.current; }
    catch (e) { if (current === requestNumber.current) { setItems([]); setListError(e.message === 'Failed to fetch' ? 'Could not reach the server. Check that the backend is running.' : e.message); } return false; }
    finally { if (current === requestNumber.current) setLoading(false); }
  }, [appliedFilters]);
  useEffect(() => { load(); }, [load]);
  async function create(e) {
    e.preventDefault(); setBusy(true); setError('');
    if (!form.title.trim() || !form.description.trim() || !form.service.trim()) { setError('Title, service and description cannot be blank.'); setBusy(false); return; }
    try { const created = await request('', send('POST', form)); setForm({ title: '', description: '', service: '', severity: 'Medium' }); setCreating(false); setSelected(created); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function update(path, method, data) {
    setBusy(true); setError('');
    try { const updated = await request('/' + selected._id + path, send(method, data)); setSelected(updated); setNote(''); setResolution(''); setReopenReason(''); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function saveEdit(e) {
    e.preventDefault(); setBusy(true); setError('');
    if (!editForm.title.trim() || !editForm.description.trim() || !editForm.service.trim()) { setError('Title, service and description cannot be blank.'); setBusy(false); return; }
    try { const updated = await request('/' + selected._id, send('PATCH', { ...editForm, expectedUpdatedAt: selected.updatedAt })); setSelected(updated); setEditing(false); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function refresh() {
    setRefreshMessage('Refreshing…');
    const refreshed = await load();
    if (selected) {
      try { setSelected(await request('/' + selected._id)); }
      catch (e) { setError(e.message); }
    }
    setRefreshMessage(refreshed ? 'Refresh complete' : 'Refresh failed');
  }
  async function refreshDetails() {
    setBusy(true); setError(''); setDetailMessage('Refreshing…');
    try { setSelected(await request('/' + selected._id)); await load(); setDetailMessage('Details refreshed'); }
    catch (e) { setError(e.message); setDetailMessage('Refresh failed'); }
    finally { setBusy(false); }
  }
  return <div className="app">
    <aside className="sidebar"><div className="brand"><span className="brand-mark">i</span><span>incident<span className="brand-light">desk</span></span></div><div className="side-label">WORKSPACE</div><div className="nav-active"><span className="nav-icon">▦</span> Incidents <span className="nav-count">{items.length}</span></div><div className="sidebar-bottom"><span className="side-dot"/> Incident workspace<br/><small>Response & handover</small></div></aside>
    <main><header className="topbar"><span>Workspace <span className="slash">/</span> <strong>Incidents</strong></span><span className="top-status"><span className="side-dot"/> Incident workspace</span></header>
      <div className="content"><div className="heading"><div><div className="eyebrow">INCIDENT MANAGEMENT</div><h1>Incident overview<span className="heading-dot">.</span></h1><p>Track the response. Keep the context.</p></div><button className="primary" onClick={() => { setCreating(true); setSelected(null); setError(''); }}>+ &nbsp; New incident</button></div>
        <div className="overview"><div className="overview-copy"><span className="overline">YOUR INCIDENTS</span><strong>{items.length.toString().padStart(2, '0')}</strong><span>Showing incidents matching your filters</span></div><div className="overview-note"><span className="signal">✳</span><div><strong>Every response tells a story</strong><p>Capture updates as they happen so the next person has the full picture.</p></div></div></div>
        {listError && <div role="alert" className="error">{listError} <button onClick={() => setListError('')} aria-label="Dismiss error">×</button></div>}
        <section className="panel"><div className="panel-head"><div><h2>Incident log</h2><p>All recorded incidents in one place</p></div><div className="refresh-controls"><span role="status">{refreshMessage}</span><button className="text-button" disabled={loading} onClick={refresh}>↻ &nbsp; Refresh</button></div></div>
          <div className="filters"><label>Status<select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}><option value="">All statuses</option>{statuses.map(x => <option key={x}>{x}</option>)}</select></label><label>Severity<select value={filters.severity} onChange={e => setFilters({ ...filters, severity: e.target.value })}><option value="">All severities</option>{severities.map(x => <option key={x}>{x}</option>)}</select></label><label className="service-filter">Service<input maxLength="100" placeholder="Exact service name" value={filters.service} onChange={e => setFilters({ ...filters, service: e.target.value })}/></label><button className="clear" onClick={() => setFilters({ status: '', severity: '', service: '' })}>Clear filters</button></div>
          <div className="table-wrap" aria-busy={loading}><table><colgroup><col className="col-incident"/><col className="col-service"/><col className="col-severity"/><col className="col-status"/><col className="col-date"/><col className="col-arrow"/></colgroup><thead><tr><th>INCIDENT</th><th>SERVICE</th><th>SEVERITY</th><th>STATUS</th><th>CREATED</th><th></th></tr></thead><tbody>{items.map(item => <tr key={item._id} onClick={() => { setSelected(item); setCreating(false); setError(''); }}><td><button className="incident-link">{item.title}</button><small>#{item._id.slice(-6).toUpperCase()}</small></td><td data-label="Service">{item.service}</td><td data-label="Severity"><span className={'severity ' + item.severity.toLowerCase()}><i/> {item.severity}</span></td><td data-label="Status"><span className={'status ' + item.status.toLowerCase()}>{item.status}</span></td><td data-label="Created">{date(item.createdAt)}</td><td className="arrow">↗</td></tr>)}</tbody></table>{!items.length && !listError && (loading ? <div className="empty">Loading incidents…</div> : <div className="empty"><strong>No incidents found</strong><span>Try another filter or create an incident.</span></div>)}</div>
        </section><div className="footnote">IncidentDesk <span>·</span> A clearer path from response to resolution</div></div>
    </main>
    {(creating || selected) && <div className="overlay" onMouseDown={e => { if (!busy && e.target === e.currentTarget) { setCreating(false); setSelected(null); setEditing(false); } }}><aside ref={drawerRef} role="dialog" aria-modal="true" className="drawer" aria-label={creating ? 'Create incident' : 'Incident details'}><div className="drawer-head"><div><span className="overline">{creating ? 'NEW RECORD' : 'INCIDENT DETAILS'}</span><h2>{creating ? 'Create incident' : selected.title}</h2></div><button className="close" disabled={busy} aria-label="Close" onClick={() => { setCreating(false); setSelected(null); setEditing(false); }}>×</button></div>
      {error && <div role="alert" className="error">{error}</div>}
      <fieldset className="drawer-fields" disabled={busy}>
      {editing && selected && <form onSubmit={saveEdit} className="form"><label>Incident title<input required maxLength="120" value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })}/></label><label>Affected service<input required maxLength="100" value={editForm.service} onChange={e => setEditForm({ ...editForm, service: e.target.value })}/></label><label>Severity<select value={editForm.severity} onChange={e => setEditForm({ ...editForm, severity: e.target.value })}>{severities.map(x => <option key={x}>{x}</option>)}</select></label><label>Description<textarea required maxLength="2000" rows="5" value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })}/></label><div><button className="primary" disabled={busy}>Save changes</button> <button type="button" className="secondary" disabled={busy} onClick={() => { setEditing(false); setError(''); }}>Cancel</button></div></form>}
      {!editing && (creating ? <form onSubmit={create} className="form"><p>Record the essentials. You can add updates as the investigation progresses.</p><label>Incident title<input required maxLength="120" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Payment API latency"/></label><label>Affected service<input required maxLength="100" value={form.service} onChange={e => setForm({ ...form, service: e.target.value })} placeholder="e.g. payments"/></label><label>Severity<select value={form.severity} onChange={e => setForm({ ...form, severity: e.target.value })}>{severities.map(x => <option key={x}>{x}</option>)}</select></label><label>Description<textarea required maxLength="2000" rows="5" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What happened and what is affected?"/></label><button className="primary" disabled={busy}>{busy ? 'Creating…' : 'Create incident'}</button></form> : <div className="detail"><button className="secondary" onClick={() => { setEditForm({ title: selected.title, description: selected.description, service: selected.service, severity: selected.severity }); setEditing(true); setError(''); }}>Edit incident</button> <button className="text-button" disabled={busy} onClick={refreshDetails}>Refresh details</button> <span className="detail-refresh-status" role="status">{detailMessage}</span><div className="detail-tags"><span className={'status ' + selected.status.toLowerCase()}>{selected.status}</span><span className={'severity ' + selected.severity.toLowerCase()}><i/> {selected.severity}</span></div><p className="description">{selected.description}</p><div className="metadata"><div><small>Service</small><strong>{selected.service}</strong></div><div><small>Created</small><strong>{date(selected.createdAt)}</strong></div></div>{selected.resolutionSummary && <div className="resolution"><small>RESOLUTION</small><p>{selected.resolutionSummary}</p></div>}<div className="divider"/><div className="section-title"><div><span className="overline">RESPONSE HISTORY</span><h3>Timeline</h3></div><span>{selected.notes.length} updates</span></div><div className="timeline">{selected.notes.length ? selected.notes.map(n => <div className="timeline-item" key={n._id}><span className="timeline-dot"/><div><time>{n.type === 'status' ? 'Status change · ' : 'Note · '}{date(n.createdAt)}</time><p>{n.text}</p></div></div>) : <p className="muted">No updates yet. Add the first note below.</p>}</div><form onSubmit={e => { e.preventDefault(); update('/notes', 'POST', { text: note }); }} className="form compact"><label>Add an update<textarea required maxLength="1000" rows="3" value={note} onChange={e => setNote(e.target.value)} placeholder="What have you investigated or changed?"/></label><button className="secondary" disabled={busy}>Add update</button></form><div className="divider"/><h3>Progress incident</h3>{selected.status === 'Open' && <button className="primary" disabled={busy} onClick={() => update('/status', 'PATCH', { status: 'Investigating' })}>Start investigation →</button>}{selected.status === 'Investigating' && <form className="form compact" onSubmit={e => { e.preventDefault(); update('/status', 'PATCH', { status: 'Resolved', resolutionSummary: resolution }); }}><label>Resolution summary<textarea required maxLength="2000" rows="3" value={resolution} onChange={e => setResolution(e.target.value)} placeholder="What resolved the incident?"/></label><button className="primary" disabled={busy}>Resolve incident</button></form>}{selected.status === 'Resolved' && <form className="form compact" onSubmit={e => { e.preventDefault(); update('/status', 'PATCH', { status: 'Open', reopenReason }); }}><label>Reason for reopening<textarea required maxLength="1000" rows="3" value={reopenReason} onChange={e => setReopenReason(e.target.value)} placeholder="Why is this incident open again?"/></label><button className="secondary" disabled={busy}>Reopen incident</button></form>}</div>)}
      </fieldset>
    </aside></div>}
  </div>;
}
