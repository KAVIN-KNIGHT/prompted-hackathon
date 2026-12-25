import React, { useEffect, useRef, useState } from 'react';
import { Accessibility, Archive, Bookmark, CalendarDays, Check, Download, FileUp, Plus, Trash2, X } from 'lucide-react';

const keyFor = (studentId, name) => `nexora:${name}:${studentId || 'local'}`;
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch { return fallback; } };

export default function StudyTools({ isOpen, onClose, studentId, currentMode }) {
  const [tab, setTab] = useState('planner');
  const [events, setEvents] = useState([]);
  const [saved, setSaved] = useState([]);
  const [event, setEvent] = useState({ date: new Date().toISOString().slice(0, 10), title: '', minutes: '30' });
  const [note, setNote] = useState('');
  const [largeText, setLargeText] = useState(() => localStorage.getItem('nexora:font-scale') === 'large');
  const [reducedMotion, setReducedMotion] = useState(() => localStorage.getItem('nexora:reduced-motion') === 'true');
  const [highContrast, setHighContrast] = useState(() => localStorage.getItem('nexora:high-contrast') === 'true');
  const fileRef = useRef(null);

  useEffect(() => {
    setEvents(read(keyFor(studentId, 'planner'), []));
    setSaved(read(keyFor(studentId, 'saved'), []));
  }, [studentId]);
  useEffect(() => { localStorage.setItem(keyFor(studentId, 'planner'), JSON.stringify(events)); }, [events, studentId]);
  useEffect(() => { localStorage.setItem(keyFor(studentId, 'saved'), JSON.stringify(saved)); }, [saved, studentId]);
  if (!isOpen) return null;

  const addEvent = (e) => { e.preventDefault(); if (!event.title.trim()) return; setEvents((items) => [...items, { ...event, id: crypto.randomUUID() }].sort((a, b) => a.date.localeCompare(b.date))); setEvent({ ...event, title: '' }); };
  const addSaved = (e) => { e.preventDefault(); if (!note.trim()) return; setSaved((items) => [{ id: crypto.randomUUID(), text: note.trim(), source: currentMode, created: new Date().toISOString() }, ...items]); setNote(''); };
  const downloadBackup = () => {
    const payload = { exportedAt: new Date().toISOString(), planner: events, saved, preferences: { fontScale: localStorage.getItem('nexora:font-scale'), reducedMotion: localStorage.getItem('nexora:reduced-motion'), highContrast: localStorage.getItem('nexora:high-contrast') } };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'nexora-backup.json'; link.click(); URL.revokeObjectURL(url);
  };
  const restoreBackup = (e) => { const file = e.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { try { const data = JSON.parse(reader.result); if (Array.isArray(data.planner)) setEvents(data.planner); if (Array.isArray(data.saved)) setSaved(data.saved); } catch { window.alert('That backup file is not valid Nexora data.'); } }; reader.readAsText(file); e.target.value = ''; };

  return <div className="tools-overlay" role="dialog" aria-modal="true" aria-labelledby="tools-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <section className="tools-panel">
      <header className="tools-header"><div><span>STUDY TOOLS</span><h2 id="tools-title">Keep your workspace in order</h2></div><button className="icon-button" onClick={onClose} aria-label="Close study tools"><X size={18} /></button></header>
      <nav className="tools-tabs" aria-label="Study tools sections">
        <button className={tab === 'planner' ? 'is-active' : ''} onClick={() => setTab('planner')}><CalendarDays size={15} /> Planner</button>
        <button className={tab === 'saved' ? 'is-active' : ''} onClick={() => setTab('saved')}><Bookmark size={15} /> Saved</button>
        <button className={tab === 'accessibility' ? 'is-active' : ''} onClick={() => setTab('accessibility')}><Accessibility size={15} /> Reading</button>
        <button className={tab === 'backup' ? 'is-active' : ''} onClick={() => setTab('backup')}><Archive size={15} /> Data</button>
      </nav>
      <div className="tools-body">
        {tab === 'planner' && <>
          <p className="tools-intro">Plan short, specific sessions instead of leaving study time to chance.</p>
          <form className="tools-form" onSubmit={addEvent}><input type="date" value={event.date} onChange={(e) => setEvent({ ...event, date: e.target.value })} aria-label="Study date" /><input value={event.title} onChange={(e) => setEvent({ ...event, title: e.target.value })} placeholder="What will you study?" aria-label="Study task" /><input type="number" min="5" max="480" value={event.minutes} onChange={(e) => setEvent({ ...event, minutes: e.target.value })} aria-label="Minutes" /><button className="btn-primary" title="Add study session"><Plus size={16} /> Add</button></form>
          <div className="tools-list">{events.length ? events.map((item) => <div className="tools-row" key={item.id}><CalendarDays size={16} /><div><strong>{item.title}</strong><small>{new Date(`${item.date}T12:00:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} · {item.minutes} min</small></div><button className="icon-button" onClick={() => setEvents((items) => items.filter((x) => x.id !== item.id))} aria-label={`Remove ${item.title}`}><Trash2 size={15} /></button></div>) : <div className="tools-empty">No sessions planned yet.</div>}</div>
        </>}
        {tab === 'saved' && <>
          <p className="tools-intro">Save a definition, insight, or question to revisit later.</p>
          <form className="tools-save-form" onSubmit={addSaved}><textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Paste or type something worth revisiting…" aria-label="Saved note" /><button className="btn-primary"><Bookmark size={16} /> Save note</button></form>
          <div className="tools-list">{saved.length ? saved.map((item) => <div className="tools-row tools-row--note" key={item.id}><Bookmark size={16} /><div><strong>{item.text}</strong><small>Saved from {item.source}</small></div><button className="icon-button" onClick={() => setSaved((items) => items.filter((x) => x.id !== item.id))} aria-label="Delete saved note"><Trash2 size={15} /></button></div>) : <div className="tools-empty">Your saved notes will appear here.</div>}</div>
        </>}
        {tab === 'accessibility' && <div className="tools-preferences"><p className="tools-intro">Adjust the reading experience for every page. These settings are saved on this device.</p><label className="tools-toggle"><span><strong>Large text</strong><small>Increase the interface scale</small></span><input type="checkbox" checked={largeText} onChange={(e) => { const next = e.target.checked; setLargeText(next); localStorage.setItem('nexora:font-scale', next ? 'large' : 'normal'); document.documentElement.dataset.fontScale = next ? 'large' : 'normal'; }} /></label><label className="tools-toggle"><span><strong>Reduce motion</strong><small>Disable transitions and animations</small></span><input type="checkbox" checked={reducedMotion} onChange={(e) => { const next = e.target.checked; setReducedMotion(next); localStorage.setItem('nexora:reduced-motion', String(next)); document.documentElement.dataset.reducedMotion = String(next); }} /></label><label className="tools-toggle"><span><strong>High contrast</strong><small>Increase borders and text contrast</small></span><input type="checkbox" checked={highContrast} onChange={(e) => { const next = e.target.checked; setHighContrast(next); localStorage.setItem('nexora:high-contrast', String(next)); document.documentElement.dataset.highContrast = String(next); }} /></label><div className="tools-confirm"><Check size={15} /> Settings apply immediately</div></div>}
        {tab === 'backup' && <div className="tools-preferences"><p className="tools-intro">Take your planner and saved notes with you. Backup files stay on your device.</p><button className="btn-primary tools-wide" onClick={downloadBackup}><Download size={16} /> Download backup</button><button className="btn-secondary tools-wide" onClick={() => fileRef.current?.click()}><FileUp size={16} /> Restore backup</button><input ref={fileRef} type="file" accept="application/json" hidden onChange={restoreBackup} /><p className="tools-footnote">This export does not include passwords or private server data.</p></div>}
      </div>
    </section>
  </div>;
}
