import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck, Award, CheckCircle2, XCircle, Play, Mail, ChevronDown, ChevronUp
} from 'lucide-react';
import AssessmentExamRunner from './AssessmentExamRunner';

export default function StudentAssessmentsView({
  user = null,
  userProfile = null,
  studentDoc = null,
  studentBatchId = '',
  studentBatchName = ''
}) {
  const studentEmail = (studentDoc?.email || userProfile?.email || user?.email || '').toLowerCase().trim();
  const studentName = studentDoc?.name || userProfile?.name || user?.name || 'Student';

  const [subTab, setSubTab] = useState('available'); // 'available' | 'results'
  const [assessments, setAssessments] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  // Active assessment taking state
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [timeLeftSec, setTimeLeftSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Result inspection state
  const [selectedResult, setSelectedResult] = useState(null);
  const [justEmailed, setJustEmailed] = useState(false);

  const loadFeed = async () => {
    if (!studentEmail) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        email: studentEmail,
        batchId: studentBatchId || '',
        batchName: studentBatchName || ''
      });
      const res = await fetch(`/api/assessments/student/feed?${qs.toString()}`);
      const data = await res.json();
      if (data.success) {
        setAssessments(data.assessments || []);
        setResults(data.results || []);
      }
    } catch (err) {
      console.error('[StudentAssessments] Failed to fetch feed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, [studentEmail, studentBatchId, studentBatchName]);

  // Timer countdown while taking an assessment
  useEffect(() => {
    if (!activeAssessment) return;
    const timer = setInterval(() => {
      setTimeLeftSec(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeAssessment]);

  const handleStartAssessment = (asm) => {
    if (asm.alreadyAttempted && asm.mySubmission) {
      setSelectedResult(asm.mySubmission);
      setSubTab('results');
      return;
    }
    setActiveAssessment(asm);
    setAnswers({});
    setSubmitError('');
    setJustEmailed(false);
    setTimeLeftSec((asm.durationMinutes || 15) * 60);
  };

  const handleSubmitAssessment = async (e) => {
    if (e) e.preventDefault();
    if (!activeAssessment || submitting) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      const totalDuration = (activeAssessment.durationMinutes || 15) * 60;
      const res = await fetch(`/api/assessments/${activeAssessment.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: studentEmail,
          name: studentName,
          answers,
          timeSpentSeconds: Math.max(0, totalDuration - timeLeftSec)
        })
      });
      const data = await res.json();
      if (res.status === 409 && data.submission) {
        setSelectedResult(data.submission);
        setActiveAssessment(null);
        setSubTab('results');
        await loadFeed();
        return;
      }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit assessment.');
      }

      setJustEmailed(Boolean(data.emailSent));
      setSelectedResult(data.submission);
      setActiveAssessment(null);
      setSubTab('results');
      await loadFeed();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ─── ACTIVE ASSESSMENT RUNNER ──────────────────────────────────────────────
  if (activeAssessment) {
    return (
      <AssessmentExamRunner
        assessment={activeAssessment}
        studentEmail={studentEmail}
        answers={answers}
        onSelectAnswer={(qId, optIdx) => setAnswers((prev) => ({ ...prev, [qId]: optIdx }))}
        timeLeftSec={timeLeftSec}
        submitting={submitting}
        errorMsg={submitError}
        onSubmit={handleSubmitAssessment}
        onBack={() => setActiveAssessment(null)}
        inputNamePrefix="student_q"
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header + Sub-Tab Switcher */}
      <div style={{
        background: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: 18,
        padding: '20px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(135deg, #2563EB 0%, #4F46E5 100%)',
            color: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <ClipboardCheck size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 850, color: '#0F172A' }}>
              Assessments &amp; Results
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748B' }}>
              Attend each assessment once; your result is automatically emailed to <strong>{studentEmail}</strong> and stored below.
            </p>
          </div>
        </div>

        <div style={{ display: 'inline-flex', background: '#F1F5F9', padding: 4, borderRadius: 12, gap: 4 }}>
          <button
            type="button"
            onClick={() => { setSubTab('available'); setSelectedResult(null); }}
            style={{
              padding: '8px 16px', borderRadius: 9, border: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 750,
              background: subTab === 'available' ? '#FFFFFF' : 'transparent',
              color: subTab === 'available' ? '#2563EB' : '#64748B',
              boxShadow: subTab === 'available' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            Assessments ({assessments.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('results')}
            style={{
              padding: '8px 16px', borderRadius: 9, border: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 750,
              background: subTab === 'results' ? '#FFFFFF' : 'transparent',
              color: subTab === 'results' ? '#2563EB' : '#64748B',
              boxShadow: subTab === 'results' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            Assessment Results ({results.length})
          </button>
        </div>
      </div>

      {/* Just-emailed confirmation banner */}
      {justEmailed && (
        <div style={{
          background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46',
          padding: '12px 16px', borderRadius: 12, fontSize: 13.5, fontWeight: 700,
          display: 'flex', alignItems: 'center', gap: 8
        }}>
          <Mail size={16} color="#059669" /> Your assessment result has been sent to {studentEmail} and recorded below!
        </div>
      )}

      {loading ? (
        <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 48, textAlign: 'center', color: '#64748B', border: '1px solid #E2E8F0' }}>
          Loading assessments...
        </div>
      ) : subTab === 'available' ? (
        assessments.length === 0 ? (
          <div style={{ background: '#FFFFFF', borderRadius: 18, padding: '48px 24px', textAlign: 'center', border: '1.5px dashed #CBD5E1' }}>
            <ClipboardCheck size={40} color="#94A3B8" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: '#0F172A' }}>No Assessments Assigned Yet</h3>
            <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
              When your Admin or Trainer publishes an assessment for your batch, it will appear right here.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 18 }}>
            {assessments.map(asm => {
              const done = asm.alreadyAttempted && asm.mySubmission;
              return (
                <div
                  key={asm.id}
                  style={{
                    background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 18, padding: 20,
                    display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#2563EB', background: '#EFF6FF', padding: '3px 10px', borderRadius: 999 }}>
                        {asm.batchName || 'All Batches'}
                      </span>
                      {done ? (
                        <span style={{ fontSize: 11, fontWeight: 800, color: '#059669', background: '#ECFDF5', padding: '3px 10px', borderRadius: 999 }}>
                          ✓ Completed ({asm.mySubmission.scorePercent}%)
                        </span>
                      ) : (
                        <span style={{ fontSize: 11, fontWeight: 800, color: '#B45309', background: '#FFFBEB', padding: '3px 10px', borderRadius: 999 }}>
                          1 Attempt Only
                        </span>
                      )}
                    </div>
                    <h3 style={{ margin: '0 0 6px', fontSize: 16.5, fontWeight: 800, color: '#0F172A' }}>{asm.title}</h3>
                    {asm.description && (
                      <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#64748B', lineHeight: 1.45 }}>{asm.description}</p>
                    )}
                    <div style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>
                      📝 {asm.questionCount} Questions • ⏱ {asm.durationMinutes} mins • 🎯 Pass: {asm.passPercentage}%
                    </div>
                  </div>

                  {done ? (
                    <button
                      type="button"
                      onClick={() => { setSelectedResult(asm.mySubmission); setSubTab('results'); }}
                      style={{
                        width: '100%', padding: '10px 16px', borderRadius: 10,
                        background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0',
                        fontSize: 13, fontWeight: 800, cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                      }}
                    >
                      <Award size={15} /> View Result ({asm.mySubmission.scorePercent}%) →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartAssessment(asm)}
                      style={{
                        width: '100%', padding: '11px 16px', borderRadius: 10,
                        background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                        color: '#FFFFFF', border: 'none', fontSize: 13.5, fontWeight: 800, cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        boxShadow: '0 6px 16px rgba(37, 99, 235, 0.25)'
                      }}
                    >
                      <Play size={14} fill="#FFF" /> Attend Assessment →
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* ─── ASSESSMENT RESULTS TAB ─── */
        results.length === 0 ? (
          <div style={{ background: '#FFFFFF', borderRadius: 18, padding: '48px 24px', textAlign: 'center', border: '1.5px dashed #CBD5E1' }}>
            <Award size={40} color="#94A3B8" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: '#0F172A' }}>No Assessment Results Yet</h3>
            <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
              Once you attend an assessment, your score and detailed answer breakdown will appear here.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {results.map(r => {
              const isExpanded = selectedResult?.id === r.id;
              return (
                <div key={r.id} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 18, padding: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span style={{
                          padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 800,
                          background: r.passed ? '#ECFDF5' : '#FFFBEB',
                          color: r.passed ? '#059669' : '#B45309'
                        }}>
                          {r.passed ? 'PASSED' : 'COMPLETED'}
                        </span>
                        <span style={{ fontSize: 12, color: '#64748B' }}>
                          {r.submittedAt ? new Date(r.submittedAt).toLocaleString('en-IN') : ''}
                        </span>
                      </div>
                      <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0F172A' }}>{r.assessmentTitle}</h3>
                      <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                        <span>Batch: {r.batchName || 'All Batches'}</span>
                        <span>•</span>
                        <span style={{ color: '#16A34A', fontWeight: 700 }}>✓ {r.correctCount} Correct</span>
                        <span style={{ color: '#DC2626', fontWeight: 700 }}>✕ {r.wrongCount != null ? r.wrongCount : Math.max(0, (r.totalQuestions || 0) - (r.correctCount || 0))} Wrong</span>
                        <span>(Total: {r.totalQuestions})</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 28, fontWeight: 900, color: r.passed ? '#059669' : '#2563EB', lineHeight: 1 }}>
                          {r.scorePercent}%
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Pass mark: {r.passPercentage}%</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedResult(isExpanded ? null : r)}
                        style={{
                          padding: '8px 14px', borderRadius: 9, border: '1px solid #CBD5E1',
                          background: '#F8FAFC', color: '#334155', fontSize: 12.5, fontWeight: 700,
                          cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5
                        }}
                      >
                        {isExpanded ? <><ChevronUp size={14} /> Hide Review</> : <><ChevronDown size={14} /> Answer Review</>}
                      </button>
                    </div>
                  </div>

                  {isExpanded && Array.isArray(r.answersReview) && (
                    <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {r.answersReview.map((item, idx) => (
                        <div
                          key={item.questionId || idx}
                          style={{
                            padding: '12px 14px',
                            borderRadius: 12,
                            background: item.isCorrect ? '#F0FDF4' : '#FEF2F2',
                            border: `1px solid ${item.isCorrect ? '#BBF7D0' : '#FECACA'}`
                          }}
                        >
                          <div style={{ fontSize: 13.5, fontWeight: 750, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 6 }}>
                            {item.isCorrect ? <CheckCircle2 size={15} color="#059669" /> : <XCircle size={15} color="#DC2626" />}
                            <span>Q{idx + 1}. {item.prompt}</span>
                          </div>
                          <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4, paddingLeft: 21 }}>
                            Your Answer: <strong>{item.selectedText}</strong>
                            {!item.isCorrect && (
                              <span> • Correct Answer: <strong style={{ color: '#059669' }}>{item.correctText}</strong></span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
