import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ClipboardCheck, CheckCircle2, XCircle, Mail, ArrowRight, Award
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AssessmentExamRunner from '../components/AssessmentExamRunner';

export default function PublicAssessmentPage() {
  const { id: paramId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser, userProfile } = useAuth();

  const assessmentId = paramId || searchParams.get('id') || '';
  const initialEmail = (
    searchParams.get('email') ||
    userProfile?.email ||
    currentUser?.email ||
    ''
  ).toLowerCase().trim();

  const [emailInput, setEmailInput] = useState(initialEmail);
  const [nameInput, setNameInput] = useState(userProfile?.name || currentUser?.displayName || '');
  const [verifiedEmail, setVerifiedEmail] = useState(initialEmail);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [assessment, setAssessment] = useState(null);
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [submission, setSubmission] = useState(null);
  const [emailSent, setEmailSent] = useState(false);

  const [answers, setAnswers] = useState({});
  const [timeLeftSec, setTimeLeftSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const fetchAssessment = async (targetEmail = '') => {
    if (!assessmentId) {
      setErrorMsg('No assessment ID provided in link.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = targetEmail ? `?email=${encodeURIComponent(targetEmail)}` : '';
      const res = await fetch(`/api/assessments/public/${encodeURIComponent(assessmentId)}${qs}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Assessment could not be loaded.');
      }
      setAssessment(data.assessment);
      setAlreadyAttempted(Boolean(data.alreadyAttempted));
      setSubmission(data.mySubmission || null);
      if (data.studentProfile?.name && !nameInput) {
        setNameInput(data.studentProfile.name);
      }
      if (!data.alreadyAttempted && data.assessment?.durationMinutes) {
        setTimeLeftSec(data.assessment.durationMinutes * 60);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssessment(initialEmail);
  }, [assessmentId, initialEmail]);

  useEffect(() => {
    if (!verifiedEmail || alreadyAttempted || submission || !assessment) return;
    const timer = setInterval(() => {
      setTimeLeftSec(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [verifiedEmail, alreadyAttempted, submission, assessment]);

  const handleConfirmEmail = (e) => {
    e.preventDefault();
    const clean = emailInput.toLowerCase().trim();
    if (!clean || !clean.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setVerifiedEmail(clean);
    fetchAssessment(clean);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !assessment) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const totalDuration = (assessment.durationMinutes || 15) * 60;
      const res = await fetch(`/api/assessments/${assessment.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: verifiedEmail,
          name: nameInput.trim() || verifiedEmail.split('@')[0],
          answers,
          timeSpentSeconds: Math.max(0, totalDuration - timeLeftSec)
        })
      });
      const data = await res.json();
      if (res.status === 409 && data.submission) {
        setAlreadyAttempted(true);
        setSubmission(data.submission);
        return;
      }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit assessment.');
      }
      setAlreadyAttempted(true);
      setSubmission(data.submission);
      setEmailSent(Boolean(data.emailSent));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 100%)',
      padding: '32px 16px',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
    }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        {loading ? (
          <div style={{ background: '#FFF', borderRadius: 20, padding: 48, textAlign: 'center', border: '1px solid #E2E8F0' }}>
            Loading assessment...
          </div>
        ) : errorMsg && !assessment ? (
          <div style={{ background: '#FFF', borderRadius: 20, padding: 40, textAlign: 'center', border: '1px solid #FECACA' }}>
            <h2 style={{ margin: '0 0 8px', color: '#DC2626' }}>Assessment Unavailable</h2>
            <p style={{ color: '#64748B', marginBottom: 20 }}>{errorMsg}</p>
            <button
              type="button"
              onClick={() => navigate('/student')}
              style={{ padding: '10px 20px', borderRadius: 10, border: 'none', background: '#2563EB', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}
            >
              Go to Student Portal
            </button>
          </div>
        ) : !verifiedEmail ? (
          /* STEP 1: ENTER EMAIL TO CHECK 1-TIME ATTEMPT */
          <div style={{
            background: '#FFFFFF', borderRadius: 22, padding: '36px 30px',
            border: '1px solid #E2E8F0', boxShadow: '0 18px 45px rgba(15, 23, 42, 0.08)',
            maxWidth: 480, margin: '40px auto'
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: 14, background: '#EFF6FF',
              color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16
            }}>
              <ClipboardCheck size={26} />
            </div>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#2563EB', background: '#EFF6FF', padding: '3px 10px', borderRadius: 999 }}>
              {assessment?.batchName || 'Batch Assessment'}
            </span>
            <h2 style={{ margin: '10px 0 6px', fontSize: 22, fontWeight: 850, color: '#0F172A' }}>
              {assessment?.title}
            </h2>
            <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#64748B', lineHeight: 1.5 }}>
              Enter your registered student email ID. You can attend this assessment <strong>only once</strong>; your result will be sent to this email and saved in your Student Portal.
            </p>

            {errorMsg && (
              <div style={{ background: '#FEF2F2', color: '#B91C1C', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, marginBottom: 12 }}>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleConfirmEmail} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                  Student Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Your full name"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 13.5 }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                  Registered Email ID *
                </label>
                <input
                  type="email"
                  required
                  placeholder="student@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 13.5 }}
                />
              </div>
              <button
                type="submit"
                style={{
                  marginTop: 6, padding: '12px 18px', borderRadius: 11, border: 'none',
                  background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                  color: '#FFF', fontSize: 14.5, fontWeight: 800, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                }}
              >
                Continue to Assessment <ArrowRight size={16} />
              </button>
            </form>
          </div>
        ) : alreadyAttempted && submission ? (
          /* RESULT VIEW (SHOWN IMMEDIATELY AFTER SUBMIT OR IF EMAIL ALREADY ATTEMPTED) */
          <div style={{
            background: '#FFFFFF', borderRadius: 22, padding: '32px 28px',
            border: '1px solid #E2E8F0', boxShadow: '0 18px 45px rgba(15, 23, 42, 0.08)'
          }}>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{
                width: 60, height: 60, borderRadius: '50%',
                background: submission.passed ? '#ECFDF5' : '#FFFBEB',
                color: submission.passed ? '#059669' : '#D97706',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12
              }}>
                <Award size={30} />
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                {emailSent ? 'Result Sent to Your Email' : 'Recorded Assessment Result (1 Attempt Complete)'}
              </div>
              <h2 style={{ margin: '6px 0 4px', fontSize: 24, fontWeight: 900, color: '#0F172A' }}>
                {submission.assessmentTitle}
              </h2>
              <p style={{ margin: 0, fontSize: 13.5, color: '#64748B' }}>
                {submission.studentName} ({submission.studentEmail})
              </p>
            </div>

            <div style={{
              background: submission.passed ? '#ECFDF5' : '#EFF6FF',
              border: `1.5px solid ${submission.passed ? '#10B981' : '#93C5FD'}`,
              borderRadius: 16, padding: 22, textAlign: 'center', marginBottom: 24
            }}>
              <div style={{ fontSize: 42, fontWeight: 900, color: '#0F172A' }}>{submission.scorePercent}%</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#334155', marginTop: 6, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 12 }}>
                <span style={{ color: '#16A34A' }}>✓ {submission.correctCount} Correct</span>
                <span style={{ color: '#DC2626' }}>✕ {submission.wrongCount != null ? submission.wrongCount : Math.max(0, (submission.totalQuestions || 0) - (submission.correctCount || 0))} Wrong</span>
                <span>Total: {submission.totalQuestions}</span>
                <span>•</span>
                <span>{submission.passed ? 'PASSED' : 'COMPLETED'}</span>
              </div>
            </div>

            {emailSent && (
              <div style={{
                background: '#EEF2FF', border: '1px solid #C7D2FE', color: '#3730A3',
                padding: '10px 14px', borderRadius: 10, fontSize: 13, fontWeight: 600,
                display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20
              }}>
                <Mail size={16} /> Result breakdown was sent to <strong>{submission.studentEmail}</strong> and saved in your Student Panel.
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
              {(submission.answersReview || []).map((item, idx) => (
                <div
                  key={item.questionId || idx}
                  style={{
                    padding: '12px 14px', borderRadius: 12,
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
                      <span> • Correct: <strong style={{ color: '#059669' }}>{item.correctText}</strong></span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => navigate('/student?tab=assessments-tab')}
                style={{
                  padding: '12px 24px', borderRadius: 11, border: 'none',
                  background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                  color: '#FFF', fontSize: 14, fontWeight: 800, cursor: 'pointer'
                }}
              >
                Open Student Portal Results →
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE ASSESSMENT QUESTIONS */
          <AssessmentExamRunner
            assessment={assessment}
            studentEmail={verifiedEmail}
            answers={answers}
            onSelectAnswer={(qId, optIdx) => setAnswers((prev) => ({ ...prev, [qId]: optIdx }))}
            timeLeftSec={timeLeftSec}
            submitting={submitting}
            errorMsg={errorMsg}
            onSubmit={handleSubmit}
            inputNamePrefix="pub_q"
          />
        )}
      </div>
    </div>
  );
}
