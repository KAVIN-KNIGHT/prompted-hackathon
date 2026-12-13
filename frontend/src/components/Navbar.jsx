import React from 'react';
import { BookOpen, CalendarDays, CheckCircle2, GraduationCap, Home, LogOut, Moon, RefreshCw, Sun, TrendingUp, User } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Overview', icon: Home },
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'revise', label: 'Revise', icon: RefreshCw },
  { id: 'test', label: 'Test', icon: CheckCircle2 },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
];

export default function Navbar({ currentMode, setMode, studentProfile, username, onOpenProfile, onLogout, currentTheme, onToggleTheme, onOpenStudyTools }) {
  const isLight = currentTheme === 'light';
  return <header className="site-header"><nav className="navbar" aria-label="Primary navigation">
    <button className="brand" onClick={() => setMode('home')} aria-label="Go to overview"><span className="brand-mark"><GraduationCap size={23} strokeWidth={1.7} /></span><span className="brand-copy"><strong>Nexora</strong><small>Learning workspace</small></span></button>
    <div className="nav-tabs" aria-label="Learning pages">{NAV_ITEMS.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-tab ${currentMode === id ? 'is-active' : ''}`} onClick={() => setMode(id)} aria-current={currentMode === id ? 'page' : undefined}><Icon size={17} strokeWidth={1.8} /><span>{label}</span></button>)}</div>
    <div className="profile-cluster">
      <button className="tools-launcher" onClick={onOpenStudyTools} aria-label="Open study tools"><CalendarDays size={17} /><span>Study tools</span></button>
      <button className="theme-toggle-button" onClick={onToggleTheme} aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'} title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}>{isLight ? <Moon size={17} /> : <Sun size={17} />}</button>
      <button className="account-profile-button" onClick={() => onOpenProfile('profile')} aria-label="Open profile"><User size={17} /><span>{studentProfile?.name || username}</span></button>
      <button className="nav-logout-button" onClick={onLogout} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
    </div>
  </nav></header>;
}
