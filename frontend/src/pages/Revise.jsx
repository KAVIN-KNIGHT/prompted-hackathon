import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  Layers,
  HelpCircle,
  RefreshCw,
  Plus,
  Trash2,
  Clock,
  History,
  Check,
  ChevronRight,
  Calendar
} from 'lucide-react';
import FlashcardDeck from '../components/FlashcardDeck';
import FormattedText from '../components/FormattedText';
import { ReadButton, VoiceChoiceInput } from '../components/ReadingAssistant';
import ScheduleModal from '../components/ScheduleModal';
import LanguageSelector, { loadOutputLanguage, saveOutputLanguage } from '../components/LanguageSelector';

function RevisionThinkingIndicator() {
  const [stage, setStage] = useState(0);
  const stages = [
    'Inspecting chat history & question patterns...',
    'Analyzing repeated concepts & self-explanations...',
    'Cross-referencing quiz mistakes & misconceptions...',
    'Synthesizing targeted explanation & interactive flashcards...',
    'Saving revision session locally under this topic...',
  ];

  useEffect(() => {
    const timers = [
      setTimeout(() => setStage(1), 1600),
      setTimeout(() => setStage(2), 3400),
      setTimeout(() => setStage(3), 5600),
      setTimeout(() => setStage(4), 8000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="mode-thinking-state">
      <div className="shimmer-indicator-bubble shimmer-indicator-bubble--flashcards">
        <div className="generation-skeleton" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span key={stage} className="thinking-text shimmer-stage-animate">
          {stages[stage]}
        </span>
      </div>
      <p style={{ fontSize: '0.82rem', color: 'var(--text-sub)', maxWidth: '420px', margin: '0 auto' }}>
        Nexora is evaluating your chat interaction patterns and test history to build and store your personalized revision session.
      </p>
    </div>
  );
}

function formatRelativeTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffSec = Math.floor((now - date) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function Revise({ studentId, studentProfile, onRefreshProfile }) {
  const [outputLanguage, setOutputLanguage] = useState(() => loadOutputLanguage(studentId));
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  // Topic sessions state
  const [topicSessions, setTopicSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [loadingSession, setLoadingSession] = useState(false);

  // Active revision session data
  const [revisionData, setRevisionData] = useState(null);
  const [revisionLoading, setRevisionLoading] = useState(false);
  const [answers, setAnswers] = useState({});
  const [verifyResult, setVerifyResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchTopics();
  }, [studentId]);

  const fetchTopics = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/revise/topics/${studentId}`);
      const data = await res.json();
      setTopics(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching revision topics:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectTopic = async (topicName) => {
    setSelectedTopic(topicName);
    setRevisionData(null);
    setSelectedSessionId(null);
    setVerifyResult(null);
    setAnswers({});
    setLoadingSession(true);

    try {
      const res = await fetch(`/api/revise/sessions/${studentId}/${encodeURIComponent(topicName)}`);
      const sessions = await res.json();
      const sessionList = Array.isArray(sessions) ? sessions : [];
      setTopicSessions(sessionList);

      if (sessionList.length > 0) {
        // Load the most recent session
        await loadSession(sessionList[0].id);
      } else {
        // No sessions exist yet for this topic -> generate the first one automatically
        await handleGenerateNewRevision(topicName);
      }
    } catch (err) {
      console.error('Error loading topic revision sessions:', err);
    } finally {
      setLoadingSession(false);
    }
  };

  const loadSession = async (sessionId) => {
    setLoadingSession(true);
    try {
      const res = await fetch(`/api/revise/session/${sessionId}`);
      if (!res.ok) throw new Error('Could not fetch revision session');
      const data = await res.json();
      setRevisionData(data);
      setSelectedSessionId(sessionId);
      setAnswers(data.answers || {});
      setVerifyResult(data.verify_result || null);
    } catch (err) {
      console.error('Error fetching session details:', err);
      alert(`Error loading session: ${err.message}`);
    } finally {
      setLoadingSession(false);
    }
  };

  const handleGenerateNewRevision = async (topicName = selectedTopic) => {
    if (!topicName) return;
    setRevisionLoading(true);
    setVerifyResult(null);
    setAnswers({});

    try {
      const res = await fetch('/api/revise/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: studentId, topic: topicName, output_language: outputLanguage })
      });
      if (!res.ok) throw new Error('Revision generation failed');
      const savedSession = await res.json();

      // Update state with newly saved session
      setRevisionData(savedSession);
      setSelectedSessionId(savedSession.id);

      // Prepend to topicSessions list
      setTopicSessions((prev) => {
        const filtered = prev.filter((s) => s.id !== savedSession.id);
        return [savedSession, ...filtered];
      });

      // Refresh topics list to reflect incremented revision count
      fetchTopics();
    } catch (err) {
      console.error('Error generating revision:', err);
      alert(`Error starting revision: ${err.message}`);
    } finally {
      setRevisionLoading(false);
    }
  };

  const handleDeleteSession = async (e, sessionId) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this revision session?')) {
      return;
    }

    try {
      const res = await fetch(`/api/revise/session/${sessionId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete session');

      const updated = topicSessions.filter((s) => s.id !== sessionId);
      setTopicSessions(updated);
      fetchTopics();

      // If we deleted the active session, switch to next available or generate/reset
      if (selectedSessionId === sessionId) {
        if (updated.length > 0) {
          loadSession(updated[0].id);
        } else {
          setRevisionData(null);
          setSelectedSessionId(null);
        }
      }
    } catch (err) {
      alert(`Could not delete session: ${err.message}`);
    }
  };

  const handleVerify = async () => {
    if (!revisionData?.questions) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/revise/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: studentId,
          topic: selectedTopic,
          answers: answers,
          questions: revisionData.questions,
          session_id: revisionData.id,
          output_language: outputLanguage
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || `Verification failed (${res.status}).`);
      }
      setVerifyResult(data);

      // Update active session locally
      setRevisionData((prev) => ({
        ...prev,
        answers: answers,
        verify_result: data,
        passed: data.passed,
        score: data.score
      }));

      // Update session status in pills list
      setTopicSessions((prev) =>
        prev.map((s) =>
          s.id === revisionData.id
            ? { ...s, passed: data.passed, score: data.score }
            : s
        )
      );

      onRefreshProfile?.();
      fetchTopics();
    } catch (err) {
      alert(`Verification error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const diagnosis = revisionData?.diagnosis;
  const hasSignals = diagnosis?.has_signals;

  return (
    <div className="mode-workspace revise-workspace">
      {/* Header */}
      <div className="glass-card mode-hero mode-hero--revise" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div className="mode-hero__copy">
          <h2 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <RefreshCw size={22} style={{ color: 'var(--primary-cyan)' }} />
            Revise
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-sub)', margin: 0 }}>
            Review your recent topics, work through difficult concepts, and check your understanding.
          </p>
        </div>

        <LanguageSelector compact value={outputLanguage} onChange={(value) => { setOutputLanguage(value); saveOutputLanguage(studentId, value); }} />

        <button className="mode-schedule-button mode-schedule-button--revise"
          onClick={() => setShowScheduleModal(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            borderRadius: '8px',
            background: 'var(--accent-soft)',
            border: 'none',
            color: 'var(--text-main)',
            fontSize: '0.85rem',
            fontWeight: 650,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(13, 148, 136, 0.3)',
            flexShrink: 0
          }}
        >
          <Calendar size={15} /> Schedule Revision
        </button>
      </div>

      {!selectedTopic ? (
        /* TOPICS DASHBOARD */
        <div className="mode-dashboard">
          <h3 className="mode-section-title" style={{ fontSize: '1.1rem', color: 'var(--primary-cyan)', marginBottom: '16px' }}>
            Available Topics for Revision ({topics.length})
          </h3>

          {loading ? (
            <div className="glass-card mode-state-card" style={{ textAlign: 'center', padding: '30px' }}>
              <span className="skeleton-shimmer-text">Loading learner memory & topics...</span>
            </div>
          ) : topics.length === 0 ? (
            <div className="glass-card mode-state-card mode-state-card--empty" style={{ textAlign: 'center', padding: '40px' }}>
              <p style={{ fontSize: '1.1rem', color: 'var(--text-sub)' }}>
                No active topics found in <strong>{studentProfile?.name ? `${studentProfile.name}'s` : 'your'}</strong> Learn workspace yet.
              </p>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                Go to <strong>LEARN</strong> mode to create a chat session and start studying!
              </p>
            </div>
          ) : (
            <div className="mode-topic-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
              {topics.map((t, idx) => (
                <div
                  key={idx}
                  className="glass-card mode-topic-card mode-topic-card--revise"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transition: 'transform 0.2s, border-color 0.2s',
                    cursor: 'pointer'
                  }}
                  onClick={() => handleSelectTopic(t.topic)}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <h4 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)' }}>
                        {t.topic}
                      </h4>
                      <span className={`badge ${t.status === 'MASTERED' ? 'badge-mastered' : 'badge-revision'}`}>
                        {t.status}
                      </span>
                    </div>

                    {t.document_name && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--primary-cyan)', marginBottom: '8px' }}>
                        Source: {t.document_name}
                      </div>
                    )}

                    {/* Revision Sessions Count Badge */}
                    <div style={{ marginBottom: '10px' }}>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--primary-cyan)',
                          background: 'rgba(99, 102, 241, 0.12)',
                          border: '1px solid rgba(129, 140, 248, 0.25)',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <History size={12} />
                        {t.revision_count > 0
                          ? `${t.revision_count} Saved Revision${t.revision_count > 1 ? 's' : ''}`
                          : 'No revisions yet'}
                      </span>
                    </div>

                    {t.misconceptions && t.misconceptions.length > 0 && (
                      <div style={{ background: 'rgba(239, 68, 68, 0.12)', padding: '10px 12px', borderRadius: '8px', marginBottom: '12px', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
                        <div style={{ fontSize: '.75rem', color: 'var(--accent-red)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <AlertCircle size={13} /> ACTIVE MISCONCEPTION
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--accent-red)', marginTop: '3px' }}>
                          {t.misconceptions[0].misconception}
                        </div>
                      </div>
                    )}

                    {t.weak_subconcepts && t.weak_subconcepts.length > 0 && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--accent-red)', marginBottom: '12px' }}>
                        Weak Areas: {t.weak_subconcepts.join(', ')}
                      </div>
                    )}
                  </div>

                  <button
                    className="btn-primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectTopic(t.topic);
                    }}
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      marginTop: '16px',
                      background: 'var(--accent-soft)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    Open Revisions for {t.topic} <ChevronRight size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* REVISION TOPIC WORKSPACE & SESSIONS */
        <div className="mode-detail-workspace">
          {/* Top navigation and action bar */}
          <div className="mode-toolbar"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '20px'
            }}
          >
            <button
              className="btn-secondary"
              onClick={() => {
                setSelectedTopic(null);
                setRevisionData(null);
                setSelectedSessionId(null);
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <ArrowLeft size={16} /> Back to Revision Topics
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                className="btn-primary mode-primary-action"
                onClick={() => handleGenerateNewRevision(selectedTopic)}
                disabled={revisionLoading}
                style={{
                  background: 'var(--accent-soft)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 14px rgba(99, 102, 241, 0.3)'
                }}
              >
                <Plus size={16} />
                Generate New Revision in {selectedTopic}
              </button>
            </div>
          </div>

          {/* Local Revision Sessions Selector (Tabs / Pills) */}
          <div
            className="glass-card mode-session-shelf mode-session-shelf--revise"
            style={{
              padding: '16px 18px',
              marginBottom: '24px',
              background: 'var(--surface-raised)'
            }}
          >
            <div className="mode-session-shelf__header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <History size={16} style={{ color: 'var(--primary-cyan)' }} />
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Saved Sessions for {selectedTopic}
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-sub)' }}>
                  ({topicSessions.length})
                </span>
              </div>
              <span style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>
                Saved locally as "Revision 'n' in {selectedTopic}"
              </span>
            </div>

            {topicSessions.length === 0 && !revisionLoading ? (
              <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-sub)', fontSize: '0.86rem' }}>
                No revision sessions saved for this topic yet. Click <strong>Generate New Revision</strong> above.
              </div>
            ) : (
              <div className="mode-session-rail"
                style={{
                  display: 'flex',
                  gap: '10px',
                  overflowX: 'auto',
                  paddingBottom: '6px',
                  scrollbarWidth: 'thin'
                }}
              >
                {topicSessions.map((s) => {
                  const isActive = s.id === selectedSessionId;
                  const isPassed = s.passed === true;
                  const isFailed = s.passed === false;

                  return (
                    <div className={`mode-session-chip ${isActive ? 'is-active' : ''} ${isPassed ? 'is-passed' : ''} ${isFailed ? 'is-failed' : ''}`}
                      key={s.id}
                      onClick={() => !isActive && loadSession(s.id)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: '10px',
                        cursor: isActive ? 'default' : 'pointer',
                        background: isActive
                          ? 'linear-gradient(135deg, rgba(99, 102, 241, 0.35), rgba(168, 85, 247, 0.25))'
                          : 'var(--surface-raised)',
                        border: isActive
                          ? '1px solid rgba(129, 140, 248, 0.6)'
                          : '1px solid rgba(148, 163, 184, 0.16)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        flexShrink: 0,
                        transition: 'all 0.2s ease',
                        boxShadow: isActive ? '0 4px 15px rgba(99, 102, 241, 0.2)' : 'none'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 650, color: isActive ? 'var(--text-main)' : 'var(--text-sub)' }}>
                          {s.title}
                        </div>
                        <div style={{ fontSize: '.75rem', color: 'var(--text-sub)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                          <span>{formatRelativeTime(s.created_at)}</span>
                          {isPassed && (
                            <span style={{ color: 'var(--accent-green)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '3px' }}>
                              <Check size={11} /> Mastered
                            </span>
                          )}
                          {isFailed && (
                            <span style={{ color: 'var(--accent-red)', fontWeight: 700 }}>
                              Remediation
                            </span>
                          )}
                          {s.passed === null && (
                            <span style={{ color: 'var(--accent-warning)' }}>
                              In Progress
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Delete Session Button */}
                      <button
                        onClick={(e) => handleDeleteSession(e, s.id)}
                        title="Delete this revision session"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          padding: '4px',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          transition: 'color 0.2s'
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                        onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Revision Content or Shimmer Loading */}
          {revisionLoading ? (
            <RevisionThinkingIndicator />
          ) : loadingSession ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: '40px' }}>
              <span className="skeleton-shimmer-text">Loading revision session...</span>
            </div>
          ) : revisionData ? (
            <div>
              {/* Session Banner */}
              <div className="mode-session-banner"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: 'rgba(30, 27, 75, 0.4)',
                  border: '1px solid rgba(129, 140, 248, 0.2)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={18} style={{ color: 'var(--primary-cyan)' }} />
                  <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {revisionData.title}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>
                    (Saved locally on {new Date(revisionData.created_at).toLocaleString()})
                  </span>
                </div>

                {verifyResult && (
                  <span className={`badge ${verifyResult.passed ? 'badge-mastered' : 'badge-revision'}`}>
                    {verifyResult.passed ? '✓ MASTERED' : 'NEEDS REMEDIATION'}
                  </span>
                )}
              </div>

              {/* Weakness Diagnosis Report */}
              {hasSignals && diagnosis && (
                <div className="mode-insight-card mode-insight-card--revise"
                  style={{
                    background: 'var(--accent-soft)',
                    border: '1px solid rgba(129, 140, 248, 0.3)',
                    borderRadius: '14px',
                    padding: '20px',
                    marginBottom: '24px',
                    boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--primary-cyan)', fontSize: '0.85rem', fontWeight: 700, marginBottom: '8px' }}>
                    <Sparkles size={16} /> LEARNER WEAKNESS ANALYSIS (FROM CHAT & TESTS)
                  </div>
                  <p style={{ fontSize: '0.98rem', color: 'var(--text-main)', lineHeight: 1.55, marginBottom: '14px' }}>
                    {diagnosis.diagnosis_summary}
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                    {diagnosis.repeated_questions && diagnosis.repeated_questions.length > 0 && (
                      <div style={{ background: 'rgba(51, 65, 85, 0.5)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(148, 163, 184, 0.15)' }}>
                        <strong style={{ fontSize: '.75rem', color: 'var(--primary-cyan)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                          Repeated Chat Questions
                        </strong>
                        <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.82rem', color: 'var(--text-sub)' }}>
                          {diagnosis.repeated_questions.map((q, i) => <li key={i}>{q}</li>)}
                        </ul>
                      </div>
                    )}

                    {diagnosis.faulty_explanations && diagnosis.faulty_explanations.length > 0 && (
                      <div style={{ background: 'rgba(239, 68, 68, 0.1)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                        <strong style={{ fontSize: '.75rem', color: 'var(--accent-red)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                          Detected Misconceptions in Chat
                        </strong>
                        <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.82rem', color: 'var(--accent-red)' }}>
                          {diagnosis.faulty_explanations.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                      </div>
                    )}

                    {diagnosis.quiz_errors && diagnosis.quiz_errors.length > 0 && (
                      <div style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                        <strong style={{ fontSize: '.75rem', color: 'var(--accent-warning)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                          Test Pitfalls to Resolve
                        </strong>
                        <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.82rem', color: '#fde68a' }}>
                          {diagnosis.quiz_errors.map((qe, i) => <li key={i}>{qe}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Targeted Revision Text */}
              <div className="glass-card mode-content-card" style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '1.25rem', color: 'var(--primary-cyan)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BookOpen size={20} /> Targeted Revision Lesson: {selectedTopic}
                </h3>
                <div style={{ background: 'var(--surface-raised)', padding: '22px', borderRadius: '12px', borderLeft: '4px solid #818cf8' }}>
                  <FormattedText content={revisionData.revision_lesson} />
                  <ReadButton text={revisionData.revision_lesson} title="Revision lesson" />
                </div>
              </div>

              {/* Interactive Flashcard Deck (At the end of text generation) */}
              {revisionData.flashcards && revisionData.flashcards.cards && revisionData.flashcards.cards.length > 0 && (
                <div className="glass-card mode-content-card mode-content-card--flashcards" style={{ marginBottom: '28px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                    <Layers size={20} style={{ color: 'var(--primary-cyan)' }} />
                    <h3 style={{ fontSize: '1.15rem', color: 'var(--primary-cyan)', margin: 0 }}>
                      Quick Lesson Revision Deck
                    </h3>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-sub)', marginBottom: '16px' }}>
                    Flip each card to reinforce core formulas, worked examples, and key ideas before taking your verification quiz.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <FlashcardDeck data={revisionData.flashcards} />
                  </div>
                </div>
              )}

              {/* 2-Question Revision Verification Quiz */}
              {revisionData.questions && revisionData.questions.length > 0 && (
                <div className="glass-card mode-verification-card">
                  <h4 style={{ fontSize: '1.15rem', color: 'var(--text-main)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <HelpCircle size={18} style={{ color: 'var(--primary-cyan)' }} />
                    Mastery Verification Quiz ({revisionData.questions.length} questions)
                  </h4>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-sub)', marginBottom: '18px' }}>
                    Demonstrate that you have resolved the prior misconceptions to achieve MASTERED status.
                  </p>

                  {revisionData.questions.map((q, qIdx) => {
                    const qId = q.id || `rq${qIdx + 1}`;
                    const selectedAnswer = answers[qId] || '';
                    const isSubmitted = Boolean(verifyResult);

                    return (
                      <div className="mode-question-block"
                        key={qId}
                        style={{
                          background: 'var(--surface-raised)',
                          padding: '16px',
                          borderRadius: '10px',
                          marginBottom: '16px'
                        }}
                      >
                        <p style={{ fontWeight: 600, marginBottom: '10px', fontSize: '0.92rem', color: 'var(--text-main)' }}>
                          Q{qIdx + 1} <span style={{ color: 'var(--primary-cyan)', fontWeight: 500 }}>({q.sub_concept})</span>: {q.question}
                        </p>
                        <ReadButton text={`${q.question}\n\n${q.options.join('\n')}`} title={`Revision question ${qIdx + 1}`} />
                        {!isSubmitted && <VoiceChoiceInput options={q.options} onChoose={(option) => setAnswers((prev) => ({ ...prev, [qId]: option }))} />}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {q.options.map((opt, optIdx) => (
                            <label className={`mode-answer-option ${selectedAnswer === opt ? 'is-selected' : ''}`}
                              key={optIdx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                cursor: isSubmitted ? 'default' : 'pointer',
                                fontSize: '0.88rem',
                                color: 'var(--text-sub)',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                background: selectedAnswer === opt ? 'rgba(99, 102, 241, 0.15)' : 'transparent'
                              }}
                            >
                              <input
                                type="radio"
                                name={qId}
                                value={opt}
                                checked={selectedAnswer === opt}
                                disabled={isSubmitted}
                                onChange={() => setAnswers((prev) => ({ ...prev, [qId]: opt }))}
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {!verifyResult ? (
                    <button
                      className="btn-primary"
                      onClick={handleVerify}
                      disabled={submitting || Object.keys(answers).length < revisionData.questions.length}
                      style={{ marginTop: '8px' }}
                    >
                      {submitting ? 'Verifying...' : 'Submit Verification Quiz'}
                    </button>
                  ) : (
                    <div style={{ marginTop: '20px' }}>
                      <div
                        className={`badge ${verifyResult.passed ? 'badge-mastered' : 'badge-revision'}`}
                        style={{ fontSize: '1rem', padding: '8px 16px', marginBottom: '14px' }}
                      >
                        {verifyResult.passed ? '✓ MASTERED' : '⚠ NEEDS REMEDIATION'}
                      </div>
                      <p style={{ fontSize: '0.95rem', marginBottom: '16px', color: 'var(--text-main)' }}>
                        {verifyResult.message}
                      </p>
                      <ReadButton text={verifyResult.message} title="Verification feedback" />

                      {verifyResult.remediation && (
                        <div
                          style={{
                            background: 'var(--surface-raised)',
                            padding: '18px',
                            borderRadius: '12px',
                            borderLeft: '4px solid #f87171'
                          }}
                        >
                          <h5 style={{ color: 'var(--accent-red)', marginBottom: '8px', fontWeight: 700 }}>
                            Remediation Strategy:
                          </h5>
                          <p style={{ color: 'var(--text-sub)', fontSize: '0.9rem', lineHeight: 1.55 }}>
                            {verifyResult.remediation.explanation || verifyResult.remediation.content}
                          </p>
                          <ReadButton text={verifyResult.remediation.explanation || verifyResult.remediation.content} title="Revision explanation" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="glass-card mode-state-card mode-state-card--empty" style={{ textAlign: 'center', padding: '40px' }}>
              <p style={{ color: 'var(--text-sub)', fontSize: '0.95rem' }}>
                Click <strong>Generate New Revision</strong> to create a personalized revision session.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Scheduling Modal */}
      <ScheduleModal
        isOpen={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        studentId={studentId}
        studentProfile={studentProfile}
        mode="revise"
        defaultTopic={selectedTopic || ''}
        availableTopics={topics.map((t) => t.topic)}
      />
    </div>
  );
}
