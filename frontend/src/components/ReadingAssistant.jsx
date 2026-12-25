import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Mic, Pause, Play, Settings2, Square, X } from 'lucide-react';
import './reading-assistant.css';

const ReadingContext = createContext(null);
const defaults = { speed: 1, lineSpacing: 1.7, letterSpacing: 0, width: 72, background: 'default' };
const cleanText = (value) => String(value || '').replace(/```[\s\S]*?```/g, ' code example ').replace(/[#*`_]/g, '').trim();

export function ReadingProvider({ studentId, children }) {
  const key = `nexora:reading:${studentId}`;
  const [preferences, setPreferences] = useState(defaults);
  const [loadedFor, setLoadedFor] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const [passage, setPassage] = useState(null);
  const [paragraphIndex, setParagraphIndex] = useState(0);
  const [wordIndex, setWordIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [explaining, setExplaining] = useState(false);
  const utteranceRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let local = defaults;
    try { local = { ...defaults, ...JSON.parse(localStorage.getItem(key) || '{}') }; }
    catch { /* Use defaults. */ }
    setPreferences(local); setLoadedFor('');
    fetch('/api/reading/preferences').then((response) => response.ok ? response.json() : null)
      .then((saved) => { if (!cancelled) { setPreferences(saved && Object.keys(saved).length ? { ...defaults, ...saved } : local); setLoadedFor(studentId); } })
      .catch(() => { if (!cancelled) setLoadedFor(studentId); });
    return () => { cancelled = true; };
  }, [key]);
  useEffect(() => {
    if (!studentId || loadedFor !== studentId) return;
    localStorage.setItem(key, JSON.stringify(preferences));
    const timer = setTimeout(() => fetch('/api/reading/preferences', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(preferences) }).catch(() => null), 350);
    return () => clearTimeout(timer);
  }, [key, preferences, studentId, loadedFor]);
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--reading-line-height', preferences.lineSpacing);
    root.style.setProperty('--reading-letter-spacing', `${preferences.letterSpacing}px`);
    root.style.setProperty('--reading-width', `${preferences.width}ch`);
    root.dataset.readingBackground = preferences.background;
  }, [preferences]);

  const stop = useCallback(() => {
    window.speechSynthesis?.cancel();
    utteranceRef.current = null;
    setPlaying(false); setPaused(false); setWordIndex(-1);
  }, []);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  const open = useCallback((text, title = 'Reading') => {
    stop(); setPassage({ title, text: cleanText(text) }); setParagraphIndex(0);
    setExplanation(''); setPanelOpen(false);
  }, [stop]);
  const paragraphs = useMemo(() => passage?.text.split(/\n\s*\n|(?<=[.!?])\s*\n/).map((p) => p.trim()).filter(Boolean) || [], [passage]);
  const activeText = paragraphs[paragraphIndex] || '';
  const words = useMemo(() => [...activeText.matchAll(/\S+|\s+/g)].map((match) => ({ text: match[0], start: match.index })), [activeText]);
  const speak = () => {
    if (!activeText || !window.speechSynthesis) return;
    if (paused && utteranceRef.current) { window.speechSynthesis.resume(); setPaused(false); return; }
    stop();
    const utterance = new SpeechSynthesisUtterance(activeText);
    utterance.rate = Number(preferences.speed);
    utterance.onboundary = (event) => {
      const index = words.findIndex((word, i) => !/^\s+$/.test(word.text) && word.start <= event.charIndex && (words[i + 1]?.start ?? Infinity) > event.charIndex);
      if (index >= 0) setWordIndex(index);
    };
    utterance.onend = () => { setPlaying(false); setWordIndex(-1); };
    utterance.onerror = () => { setPlaying(false); setWordIndex(-1); };
    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance); setPlaying(true);
  };
  const explain = async () => {
    if (!activeText) return;
    setExplaining(true); setExplanation('');
    try {
      const response = await fetch('/api/reading/explain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: activeText }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Explanation unavailable.');
      setExplanation(data.explanation);
    } catch (error) { setExplanation(error.message); }
    finally { setExplaining(false); }
  };
  const changeParagraph = (next) => { stop(); setParagraphIndex(next); setExplanation(''); };
  const value = useMemo(() => ({ open }), [open]);
  return <ReadingContext.Provider value={value}>
    <div className="reading-scope">{children}</div>
    <button className="reading-launch" onClick={() => setPanelOpen(true)} aria-label="Reading preferences"><Settings2 size={17} /> Reading</button>
    {panelOpen && <div className="reading-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setPanelOpen(false)}><section className="reading-settings" role="dialog" aria-modal="true" aria-label="Reading preferences">
      <header><h2>Reading preferences</h2><button onClick={() => setPanelOpen(false)} aria-label="Close"><X size={18} /></button></header>
      <label>Read-aloud speed <select value={preferences.speed} onChange={(e) => setPreferences((p) => ({ ...p, speed: Number(e.target.value) }))}>{[0.75, 1, 1.25, 1.5, 2].map((n) => <option key={n} value={n}>{n}×</option>)}</select></label>
      <label>Line spacing <input type="range" min="1.3" max="2.4" step="0.1" value={preferences.lineSpacing} onChange={(e) => setPreferences((p) => ({ ...p, lineSpacing: Number(e.target.value) }))} /><output>{preferences.lineSpacing}</output></label>
      <label>Letter spacing <input type="range" min="0" max="3" step="0.25" value={preferences.letterSpacing} onChange={(e) => setPreferences((p) => ({ ...p, letterSpacing: Number(e.target.value) }))} /><output>{preferences.letterSpacing}px</output></label>
      <label>Text width <input type="range" min="40" max="90" step="5" value={preferences.width} onChange={(e) => setPreferences((p) => ({ ...p, width: Number(e.target.value) }))} /><output>{preferences.width} characters</output></label>
      <label>Background <select value={preferences.background} onChange={(e) => setPreferences((p) => ({ ...p, background: e.target.value }))}><option value="default">Default</option><option value="cream">Soft cream</option><option value="blue">Soft blue</option><option value="sage">Soft sage</option></select></label>
      <p>Saved to this learner’s account and on this device.</p>
    </section></div>}
    {passage && <div className="reading-backdrop reading-focus-backdrop"><section className="reading-focus" role="dialog" aria-modal="true" aria-label={`${passage.title} focused reading`}>
      <header><span><BookOpen size={17} /> {passage.title}</span><button onClick={() => { stop(); setPassage(null); }} aria-label="Exit focused reading"><X size={19} /> Exit</button></header>
      <div className="reading-focus-content"><small>Part {paragraphIndex + 1} of {paragraphs.length}</small><p>{words.map((word, i) => <span key={i} className={i === wordIndex ? 'reading-current-word' : ''}>{word.text}</span>)}</p>
        {explanation && <div className="reading-explanation"><strong>In plain language</strong><p>{explanation}</p></div>}
      </div>
      <footer><div><button onClick={playing && !paused ? () => { window.speechSynthesis.pause(); setPaused(true); } : speak} disabled={!('speechSynthesis' in window)}>{playing && !paused ? <Pause size={17} /> : <Play size={17} />}{playing && !paused ? 'Pause' : paused ? 'Resume' : 'Read aloud'}</button><button onClick={stop} disabled={!playing}><Square size={15} /> Stop</button><select aria-label="Reading speed" value={preferences.speed} onChange={(e) => { stop(); setPreferences((p) => ({ ...p, speed: Number(e.target.value) })); }}>{[0.75, 1, 1.25, 1.5, 2].map((n) => <option key={n} value={n}>{n}×</option>)}</select></div><button onClick={explain} disabled={explaining}>{explaining ? 'Explaining…' : 'Explain simply'}</button><div><button onClick={() => changeParagraph(paragraphIndex - 1)} disabled={paragraphIndex === 0}>Previous</button><button onClick={() => changeParagraph(paragraphIndex + 1)} disabled={paragraphIndex >= paragraphs.length - 1}>Next</button></div></footer>
    </section></div>}
  </ReadingContext.Provider>;
}

export function ReadButton({ text, title = 'Reading', children = 'Read / focus' }) {
  const reader = useContext(ReadingContext);
  if (!text) return null;
  return <button type="button" className="read-button" onClick={() => reader?.open(text, title)}><BookOpen size={14} /> {children}</button>;
}

export function UploadedReadButton({ attachment, documentName }) {
  const reader = useContext(ReadingContext);
  const name = attachment?.display_name || documentName;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const openDocument = async () => {
    setLoading(true); setError('');
    try {
      const url = attachment ? `/api/learn/attachments/${attachment.id}/text` : `/api/documents/${encodeURIComponent(documentName)}/text`;
      const response = await fetch(url);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Could not read document.');
      reader?.open(data.text, name);
    } catch (caught) { setError(caught.message); }
    finally { setLoading(false); }
  };
  return <><button type="button" className="read-button" onClick={openDocument} disabled={loading}><BookOpen size={14} /> {loading ? 'Loading text…' : `Read ${name}`}</button>{error && <span role="alert" className="voice-error">{error}</span>}</>;
}

export function VoiceInput({ onAccept }) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState(null);
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);
  useEffect(() => () => recognitionRef.current?.abort(), []);
  const start = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setError('Voice input is not supported in this browser.'); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || 'en-US'; recognition.interimResults = true; recognition.continuous = true;
    recognition.onresult = (event) => setTranscript(Array.from(event.results).map((result) => result[0].transcript).join(' '));
    recognition.onerror = (event) => { setError(`Microphone: ${event.error}`); setListening(false); };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition; setTranscript(''); setError(''); setListening(true);
    try { recognition.start(); } catch (err) { setListening(false); setError(err?.message || 'Could not start microphone.'); }
  };
  return <><button type="button" className="read-button" onClick={listening ? () => recognitionRef.current?.stop() : start} aria-label={listening ? 'Stop dictation' : 'Dictate answer'}><Mic size={15} /> {listening ? 'Stop recording' : 'Voice input'}</button>
    {error && <span role="alert" className="voice-error">{error}</span>}
    {transcript !== null && <div className="voice-review" role="dialog" aria-label="Review voice transcript"><strong>Review transcript before using it</strong><textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} rows="3" /><div><button type="button" onClick={() => { recognitionRef.current?.stop(); setTranscript(null); }}>Discard</button><button type="button" disabled={!transcript.trim() || listening} onClick={() => { onAccept(transcript.trim()); setTranscript(null); }}>Use transcript</button></div></div>}
  </>;
}

export function VoiceChoiceInput({ options, onChoose }) {
  const [message, setMessage] = useState('');
  const choose = (transcript) => {
    const normalized = transcript.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
    const exact = options.find((option) => option.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim() === normalized);
    const spoken = normalized.match(/^(?:option|answer|choice)\s+([a-z]|\d+)$/);
    const index = spoken ? (/^\d+$/.test(spoken[1]) ? Number(spoken[1]) - 1 : spoken[1].charCodeAt(0) - 97) : -1;
    const selected = exact || options[index];
    if (selected) { onChoose(selected); setMessage(`Selected: ${selected}`); }
    else setMessage('Transcript did not match an option. Select an answer manually.');
  };
  return <span className="voice-choice"><VoiceInput onAccept={choose} />{message && <small role="status">{message}</small>}</span>;
}
