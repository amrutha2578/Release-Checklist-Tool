import { useMemo, useState } from 'react'
import { gql, useMutation, useQuery } from '@apollo/client'
import { Activity, CalendarDays, Check, CheckCircle2, ChevronDown, Circle, ClipboardCheck, Clock3, Code2, Github, Plus, Rocket, Search, Trash2, X } from 'lucide-react'

const RELEASES = gql`query Releases { releases { id name date additionalInfo completedSteps status createdAt } }`
const STEPS = gql`query ChecklistSteps { checklistSteps { id label } }`
const CREATE = gql`mutation CreateRelease($input: CreateReleaseInput!) { createRelease(input: $input) { id name date additionalInfo completedSteps status createdAt } }`
const UPDATE = gql`mutation UpdateRelease($id: ID!, $input: UpdateReleaseInput!) { updateRelease(id: $id, input: $input) { id name date additionalInfo completedSteps status } }`
const SET_STEP = gql`mutation SetStep($id: ID!, $stepId: String!, $completed: Boolean!) { setStep(id: $id, stepId: $stepId, completed: $completed) { id completedSteps status } }`
const DELETE = gql`mutation DeleteRelease($id: ID!) { deleteRelease(id: $id) }`

function formatDate(value) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}
function statusLabel(status) { return status[0].toUpperCase() + status.slice(1) }

export default function App() {
  const [selectedId, setSelectedId] = useState(null)
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editingInfo, setEditingInfo] = useState(false)
  const [infoDraft, setInfoDraft] = useState('')
  const [form, setForm] = useState({ name: '', date: '', additionalInfo: '' })
  const [formError, setFormError] = useState('')
  const { data, loading, error, refetch } = useQuery(RELEASES, { fetchPolicy: 'cache-and-network' })
  const { data: stepData } = useQuery(STEPS)
  const [createRelease, { loading: creating }] = useMutation(CREATE, { onCompleted: (result) => { setSelectedId(result.createRelease.id); setShowCreate(false); setForm({ name: '', date: '', additionalInfo: '' }); refetch() } })
  const [updateRelease] = useMutation(UPDATE, { onCompleted: () => { setEditingInfo(false); refetch() } })
  const [setStep] = useMutation(SET_STEP, { onCompleted: () => refetch() })
  const [deleteRelease] = useMutation(DELETE, { onCompleted: () => { setSelectedId(null); refetch() } })

  const releases = data?.releases ?? []
  const steps = stepData?.checklistSteps ?? []
  const filtered = useMemo(() => releases.filter(r => r.name.toLowerCase().includes(search.toLowerCase())), [releases, search])
  const selected = releases.find(r => r.id === selectedId) || filtered[0] || releases[0]
  const doneCount = selected?.completedSteps?.length ?? 0
  const progress = steps.length ? Math.round(doneCount / steps.length * 100) : 0
  const stats = { total: releases.length, ongoing: releases.filter(r => r.status === 'ongoing').length, done: releases.filter(r => r.status === 'done').length }

  async function submitCreate(event) {
    event.preventDefault(); setFormError('')
    if (!form.name.trim() || !form.date) { setFormError('Please enter a release name and due date.'); return }
    try { await createRelease({ variables: { input: { name: form.name.trim(), date: new Date(form.date).toISOString(), additionalInfo: form.additionalInfo.trim() || null } } }) }
    catch (e) { setFormError(e.message) }
  }
  async function saveInfo() {
    try { await updateRelease({ variables: { id: selected.id, input: { additionalInfo: infoDraft } } }) }
    catch (e) { window.alert(e.message) }
  }
  async function toggleStep(stepId, checked) {
    try { await setStep({ variables: { id: selected.id, stepId, completed: checked } }) }
    catch (e) { window.alert(e.message) }
  }
  async function removeRelease() {
    if (window.confirm(`Delete “${selected.name}”? This cannot be undone.`)) await deleteRelease({ variables: { id: selected.id } })
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Rocket size={19} /></div><span>shipshape</span></div>
      <div className="workspace"><div className="workspace-icon">A</div><div><strong>Acme Studio</strong><small>Workspace</small></div><ChevronDown size={15} /></div>
      <div className="side-label">WORKSPACE</div>
      <button className="nav-item active"><ClipboardCheck size={17} /> Releases <span className="nav-count">{releases.length}</span></button>
      <div className="side-bottom"><div className="help-card"><div className="help-icon"><Activity size={17}/></div><strong>Ship with confidence</strong><p>Keep every release on track with a clear checklist.</p><a href="https://github.com" target="_blank" rel="noreferrer">Explore GitHub <Github size={13}/></a></div><div className="profile"><div className="avatar">AV</div><div><strong>Amrutha</strong><small>Developer</small></div><span className="online-dot" /></div></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>Releases</strong></div><div className="top-actions"><span className="system-status"><i/> All systems operational</span><div className="avatar small">AV</div></div></header>
      <section className="page-content">
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> RELEASE MANAGEMENT</div><h1>Releases</h1><p className="subheading">Plan, track, and ship your software with confidence.</p></div><button className="primary-btn" onClick={() => setShowCreate(true)}><Plus size={17}/> New release</button></div>
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-top"><span>Total releases</span><div className="stat-icon purple"><Rocket size={17}/></div></div><strong>{stats.total}</strong><small>Across your workspace</small></div>
          <div className="stat-card"><div className="stat-top"><span>In progress</span><div className="stat-icon amber"><Clock3 size={17}/></div></div><strong>{stats.ongoing}</strong><small>Currently being shipped</small></div>
          <div className="stat-card"><div className="stat-top"><span>Completed</span><div className="stat-icon green"><CheckCircle2 size={17}/></div></div><strong>{stats.done}</strong><small>Successfully released</small></div>
        </div>
        <div className="content-grid">
          <section className="panel release-panel"><div className="panel-heading"><div><h2>All releases</h2><p>Your release pipeline at a glance</p></div><span className="result-count">{filtered.length} total</span></div><div className="search-wrap"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search releases..." /></div>
            {loading && <div className="empty-state">Loading releases…</div>}
            {error && <div className="error-state">Could not load releases: {error.message}</div>}
            {!loading && !error && filtered.length === 0 && <div className="empty-state"><div className="empty-icon"><Rocket size={22}/></div><strong>No releases yet</strong><p>Create your first release to start tracking progress.</p><button className="text-btn" onClick={() => setShowCreate(true)}>Create a release <Plus size={14}/></button></div>}
            <div className="release-list">{filtered.map(release => { const count = release.completedSteps.length; const pct = Math.round(count / (steps.length || 10) * 100); return <button key={release.id} className={`release-row ${selected?.id === release.id ? 'selected' : ''}`} onClick={() => { setSelectedId(release.id); setEditingInfo(false) }}><div className="release-symbol"><Code2 size={18}/></div><div className="release-main"><strong>{release.name}</strong><span><CalendarDays size={13}/> {formatDate(release.date)}</span><div className="mini-progress"><i style={{ width: `${pct}%` }}/></div></div><div className="release-meta"><span className={`status-pill ${release.status}`}>{release.status === 'done' ? <Check size={12}/> : release.status === 'ongoing' ? <Activity size={12}/> : <Circle size={10}/>} {statusLabel(release.status)}</span><small>{count}/{steps.length || 10} steps</small></div></button> })}</div>
          </section>

          <section className="panel detail-panel">{selected ? <><div className="detail-header"><div><div className="detail-kicker">RELEASE OVERVIEW</div><h2>{selected.name}</h2><div className="detail-date"><CalendarDays size={14}/> Due {formatDate(selected.date)}</div></div><button className="icon-btn danger-hover" title="Delete release" onClick={removeRelease}><Trash2 size={17}/></button></div>
            <div className="progress-card"><div className="progress-copy"><div><span>Release progress</span><strong>{progress}%</strong></div><small>{doneCount} of {steps.length} tasks completed</small></div><div className="progress-track"><i style={{ width: `${progress}%` }}/></div><div className="progress-foot"><span className={`status-pill ${selected.status}`}>{statusLabel(selected.status)}</span><span>{steps.length - doneCount} tasks remaining</span></div></div>
            <div className="checklist-heading"><div><h3>Release checklist</h3><p>Complete each step before shipping.</p></div><span className="checklist-count">{doneCount}/{steps.length}</span></div>
            <div className="checklist">{steps.map((step, index) => { const checked = selected.completedSteps.includes(step.id); return <label className={`check-row ${checked ? 'checked' : ''}`} key={step.id}><input type="checkbox" checked={checked} onChange={e => toggleStep(step.id, e.target.checked)}/><span className="custom-check">{checked && <Check size={13}/>}</span><span className="step-number">{String(index + 1).padStart(2, '0')}</span><span className="step-label">{step.label}</span>{checked && <span className="done-label">Done</span>}</label> })}</div>
            <div className="additional-info"><div className="info-heading"><div><h3>Additional information</h3><p>Notes, links, or context for this release.</p></div>{!editingInfo && <button className="text-btn" onClick={() => { setInfoDraft(selected.additionalInfo || ''); setEditingInfo(true) }}>Edit notes</button>}</div>{editingInfo ? <><textarea value={infoDraft} onChange={e => setInfoDraft(e.target.value)} placeholder="Add release notes, deployment links, or important context..." rows={4}/><div className="info-actions"><button className="secondary-btn" onClick={() => setEditingInfo(false)}>Cancel</button><button className="primary-btn compact" onClick={saveInfo}>Save notes</button></div></> : <div className="info-content">{selected.additionalInfo || <span className="muted">No additional information added yet.</span>}</div>}</div>
          </> : <div className="empty-detail"><div className="empty-icon"><ClipboardCheck size={24}/></div><strong>Select a release</strong><p>Choose a release from the list to view its checklist.</p></div>}</section>
        </div>
        <footer className="footer"><span>© 2026 Shipshape</span><span>Built for smoother releases <span className="heart">♥</span></span></footer>
      </section>
    </main>
    {showCreate && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowCreate(false)}><div className="modal"><div className="modal-heading"><div><div className="detail-kicker">GET STARTED</div><h2>Create a release</h2><p>Set up a new release and start tracking its progress.</p></div><button className="icon-btn" onClick={() => setShowCreate(false)}><X size={18}/></button></div><form onSubmit={submitCreate}><label>Release name <span>*</span><input autoFocus value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. v2.4.0 — Spring release" maxLength={160}/></label><label>Due date <span>*</span><input type="datetime-local" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/></label><label>Additional information <small>OPTIONAL</small><textarea value={form.additionalInfo} onChange={e => setForm({ ...form, additionalInfo: e.target.value })} placeholder="Add notes, links, or release context..." rows={3}/></label>{formError && <div className="form-error">{formError}</div>}<div className="modal-actions"><button type="button" className="secondary-btn" onClick={() => setShowCreate(false)}>Cancel</button><button type="submit" className="primary-btn" disabled={creating}>{creating ? 'Creating…' : <><Plus size={16}/> Create release</>}</button></div></form></div></div>}
  </div>
}
