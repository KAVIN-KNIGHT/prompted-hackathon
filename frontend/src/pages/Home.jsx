import React from 'react';
import { BookOpen, CheckCircle2, RefreshCw, TrendingUp } from 'lucide-react';
import StickyNotesWidget from '../components/StickyNotesWidget';

const MODES = [
  { id: 'learn', title: 'Learn', description: 'Work through a topic, ask questions, or study from your course material.', action: 'Open lessons', icon: BookOpen },
  { id: 'revise', title: 'Revise', description: 'Revisit recent topics and practise the concepts that need more attention.', action: 'Review topics', icon: RefreshCw },
  { id: 'test', title: 'Test', description: 'Check your understanding with a short assessment and specific feedback.', action: 'Take a test', icon: CheckCircle2 },
];

export default function Home({ setMode, studentId, studentProfile, learnerSummary, onOpenProfile }) {
  const name = studentProfile?.name?.trim();
  const streak = learnerSummary?.streaks?.current_streak || 0;
  const mastered = learnerSummary?.mastered_subconcepts_count || 0;
  const needsReview = learnerSummary?.active_misconceptions_count || 0;
  const rewards = learnerSummary?.rewards;

  return (
    <div className="home-page">
      <header className="workspace-heading">
        <div><span className="page-eyebrow">Your workspace</span><h1>{name ? `Welcome back, ${name}.` : 'Your study overview.'}</h1><p>Pick up a lesson, review a topic, or check what you know.</p></div>
        <button className="btn-secondary" onClick={() => setMode('progress')}><TrendingUp size={17} /> View progress</button>
      </header>
      <section className="overview-metrics" aria-label="Learning summary">
        <button onClick={() => onOpenProfile('rewards')}><span>Study streak</span><strong>{streak}<small>{streak === 1 ? 'day' : 'days'}</small></strong><p>{streak ? 'Keep your routine going.' : 'Complete a session to get started.'}</p></button>
        <button onClick={() => setMode('progress')}><span>Concepts mastered</span><strong>{mastered}</strong><p>Based on your completed assessments.</p></button>
        <button onClick={() => setMode('revise')}><span>Needs review</span><strong>{needsReview}</strong><p>{needsReview ? 'Topics to revisit in your next session.' : 'Review topics as you work through them.'}</p></button>
        <button onClick={() => onOpenProfile('rewards')}><span>Learning level</span><strong>{rewards?.level || 1}<small>{rewards?.xp || 0} XP</small></strong><p>{rewards?.level_title || 'Build a regular study habit.'}</p></button>
      </section>
      <section className="overview-section" aria-labelledby="study-heading">
        <div className="workspace-section-heading"><h2 id="study-heading">What would you like to work on?</h2><p>Choose a place to start.</p></div>
        <div className="overview-mode-grid">{MODES.map(({ id, title, description, action, icon: Icon }) => (
          <button key={id} className="overview-mode-card" onClick={() => setMode(id)}><span className="overview-mode-icon"><Icon size={22} strokeWidth={1.7} /></span><h3>{title}</h3><p>{description}</p><span className="overview-mode-action">{action}</span></button>
        ))}</div>
      </section>
      <StickyNotesWidget studentId={studentId} />
      <footer className="workspace-footer"><span>Nexora · Learning workspace</span><span>Lessons, practice, and progress in one place.</span></footer>
    </div>
  );
}

