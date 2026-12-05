import React from 'react';
import { ArrowLeft, CheckCircle2, Clock, Send, ShieldCheck } from 'lucide-react';

function formatTimer(secs) {
  const safe = Math.max(0, Number(secs) || 0);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Shared distraction-free assessment runner used in both StudentAssessmentsView
 * and PublicAssessmentPage with sticky progress bar, question navigator, and 2-column options.
 */
export default function AssessmentExamRunner({
  assessment,
  studentEmail,
  answers = {},
  onSelectAnswer,
  timeLeftSec = 0,
  submitting = false,
  errorMsg = '',
  onSubmit,
  onBack = null,
  inputNamePrefix = 'exam_q'
}) {
  const questions = assessment?.questions || [];
  const totalQuestions = questions.length;
  const answeredCount = questions.reduce(
    (acc, q) => (answers[q.id] !== undefined && answers[q.id] !== null ? acc + 1 : acc),
    0
  );
  const progressPct = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const isUrgent = timeLeftSec > 0 && timeLeftSec < 60;

  const scrollToQuestion = (qId) => {
    const el = document.getElementById(`${inputNamePrefix}_card_${qId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Sticky Assessment Header + Live Progress + Quick Question Navigator */}
      <div
        style={{
          position: 'sticky',
          top: 12,
          zIndex: 25,
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(12px)',
          border: '1px solid #E2E8F0',
          borderRadius: 20,
          padding: '18px 24px',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.08)'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 14,
            marginBottom: 14
          }}
        >
          <div style={{ minWidth: 240, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    color: '#475569',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '4px 10px',
                    borderRadius: 8
                  }}
                >
                  <ArrowLeft size={13} /> Back
                </button>
              )}
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: '#2563EB',
                  background: '#EFF6FF',
                  border: '1px solid #DBEAFE',
                  padding: '3px 10px',
                  borderRadius: 999
                }}
              >
                {assessment?.batchName || 'Batch Assessment'}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 750,
                  color: '#7C3AED',
                  background: '#F5F3FF',
                  border: '1px solid #EDE9FE',
                  padding: '3px 10px',
                  borderRadius: 999,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                <ShieldCheck size={12} /> 1 Attempt • Pass {assessment?.passPercentage || 60}%
              </span>
            </div>

            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 850, color: '#0F172A', letterSpacing: '-0.01em' }}>
              {assessment?.title}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#64748B' }}>
              Attending as <strong style={{ color: '#334155' }}>{studentEmail}</strong> • Result emailed automatically upon submission
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                padding: '8px 14px',
                borderRadius: 12,
                textAlign: 'center'
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Progress
              </div>
              <div style={{ fontSize: 14, fontWeight: 850, color: '#0F172A' }}>
                {answeredCount} / {totalQuestions}
              </div>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: isUrgent ? '#FEF2F2' : 'linear-gradient(135deg, #EFF6FF 0%, #EEF2FF 100%)',
                color: isUrgent ? '#DC2626' : '#1D4ED8',
                border: `1.5px solid ${isUrgent ? '#FECACA' : '#BFDBFE'}`,
                padding: '10px 16px',
                borderRadius: 13,
                fontWeight: 850,
                fontSize: 16,
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              <Clock size={17} /> {formatTimer(timeLeftSec)}
            </div>
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div style={{ height: 6, background: '#F1F5F9', borderRadius: 999, overflow: 'hidden', marginBottom: 12 }}>
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              background: answeredCount === totalQuestions && totalQuestions > 0
                ? 'linear-gradient(90deg, #10B981 0%, #059669 100%)'
                : 'linear-gradient(90deg, #2563EB 0%, #4F46E5 100%)',
              borderRadius: 999,
              transition: 'width 0.25s ease'
            }}
          />
        </div>

        {/* Question Jump Navigator Pills */}
        {totalQuestions > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#64748B', marginRight: 4 }}>Questions:</span>
            {questions.map((q, idx) => {
              const isAnswered = answers[q.id] !== undefined && answers[q.id] !== null;
              return (
                <button
                  key={q.id || idx}
                  type="button"
                  onClick={() => scrollToQuestion(q.id)}
                  style={{
                    minWidth: 28,
                    height: 26,
                    padding: '0 8px',
                    borderRadius: 8,
                    border: isAnswered ? '1px solid #2563EB' : '1px solid #E2E8F0',
                    background: isAnswered ? '#2563EB' : '#F8FAFC',
                    color: isAnswered ? '#FFFFFF' : '#475569',
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {assessment?.description && (
        <div
          style={{
            background: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: 14,
            padding: '12px 18px',
            fontSize: 13,
            color: '#475569',
            fontWeight: 500
          }}
        >
          <strong style={{ color: '#0F172A' }}>Instructions:</strong> {assessment.description}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#B91C1C',
            padding: '12px 16px',
            borderRadius: 12,
            fontSize: 13,
            fontWeight: 700
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Question Cards */}
      <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {questions.map((q, idx) => {
          const currentChoice = answers[q.id];
          const isQuestionAnswered = currentChoice !== undefined && currentChoice !== null;
          return (
            <div
              key={q.id || idx}
              id={`${inputNamePrefix}_card_${q.id}`}
              style={{
                background: '#FFFFFF',
                border: isQuestionAnswered ? '1.5px solid #93C5FD' : '1px solid #E2E8F0',
                borderRadius: 18,
                padding: '22px 24px',
                boxShadow: isQuestionAnswered
                  ? '0 6px 20px rgba(37, 99, 235, 0.06)'
                  : '0 4px 16px rgba(15, 23, 42, 0.03)',
                transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
              }}
            >
              {/* Card Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 850,
                      color: '#1D4ED8',
                      background: '#DBEAFE',
                      padding: '4px 11px',
                      borderRadius: 8
                    }}
                  >
                    Question {idx + 1} of {totalQuestions}
                  </span>
                  {q.topic && q.topic !== 'General' && (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#64748B',
                        background: '#F1F5F9',
                        padding: '3px 9px',
                        borderRadius: 999
                      }}
                    >
                      {q.topic}
                    </span>
                  )}
                </div>

                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 750,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: isQuestionAnswered ? '#ECFDF5' : '#F8FAFC',
                    color: isQuestionAnswered ? '#059669' : '#94A3B8',
                    border: `1px solid ${isQuestionAnswered ? '#A7F3D0' : '#E2E8F0'}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  {isQuestionAnswered ? (
                    <>
                      <CheckCircle2 size={13} /> Answered
                    </>
                  ) : (
                    'Select 1 option'
                  )}
                </span>
              </div>

              {/* Question Prompt */}
              <div
                style={{
                  fontSize: 15.5,
                  fontWeight: 750,
                  color: '#0F172A',
                  lineHeight: 1.55,
                  marginBottom: 16
                }}
              >
                {q.prompt}
              </div>

              {/* 2-Column Option Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                  gap: 11
                }}
              >
                {(q.options || []).map((opt, optIdx) => {
                  const selected = currentChoice === optIdx;
                  const letter = String.fromCharCode(65 + optIdx);
                  return (
                    <label
                      key={optIdx}
                      style={{
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '13px 15px',
                        borderRadius: 12,
                        cursor: 'pointer',
                        background: selected
                          ? 'linear-gradient(135deg, #EFF6FF 0%, #EEF2FF 100%)'
                          : '#F8FAFC',
                        border: selected ? '2px solid #2563EB' : '1.5px solid #E2E8F0',
                        boxShadow: selected ? '0 4px 12px rgba(37, 99, 235, 0.12)' : 'none',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <input
                        type="radio"
                        name={`${inputNamePrefix}_${q.id}`}
                        checked={selected}
                        onChange={() => onSelectAnswer(q.id, optIdx)}
                        style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }}
                      />
                      <span
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          flexShrink: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 12.5,
                          fontWeight: 850,
                          background: selected ? '#2563EB' : '#FFFFFF',
                          color: selected ? '#FFFFFF' : '#475569',
                          border: selected ? '1px solid #2563EB' : '1px solid #CBD5E1'
                        }}
                      >
                        {letter}
                      </span>
                      <span
                        style={{
                          flex: 1,
                          fontSize: 13.5,
                          lineHeight: 1.45,
                          fontWeight: selected ? 700 : 500,
                          color: selected ? '#0F172A' : '#334155'
                        }}
                      >
                        {opt}
                      </span>
                      {selected ? (
                        <CheckCircle2 size={18} color="#2563EB" style={{ flexShrink: 0 }} />
                      ) : (
                        <span
                          style={{
                            width: 17,
                            height: 17,
                            borderRadius: '50%',
                            border: '1.5px solid #CBD5E1',
                            background: '#FFFFFF',
                            flexShrink: 0
                          }}
                        />
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Bottom Submit Action Bar */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: 18,
            padding: '18px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 14,
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)'
          }}
        >
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
              Answered {answeredCount} of {totalQuestions} questions
            </div>
            <div style={{ fontSize: 12, color: answeredCount === totalQuestions ? '#059669' : '#64748B', fontWeight: 600 }}>
              {answeredCount === totalQuestions
                ? 'All questions answered — ready to submit!'
                : `${totalQuestions - answeredCount} question${totalQuestions - answeredCount === 1 ? '' : 's'} remaining`}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            style={{
              background: 'linear-gradient(135deg, #2563EB 0%, #4F46E5 100%)',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 12,
              padding: '13px 28px',
              fontSize: 14.5,
              fontWeight: 800,
              cursor: submitting ? 'not-allowed' : 'pointer',
              opacity: submitting ? 0.75 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 8px 20px rgba(37, 99, 235, 0.28)'
            }}
          >
            <Send size={16} /> {submitting ? 'Submitting & Emailing Result...' : 'Submit Assessment'}
          </button>
        </div>
      </form>
    </div>
  );
}
