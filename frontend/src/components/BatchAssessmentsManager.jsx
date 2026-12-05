import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardCheck, Plus, Trash2, Edit2, Copy, Check, Eye, Users,
  Clock, Award, Search, X, CheckCircle2, XCircle, Link2, Save, Sparkles, ToggleLeft, ToggleRight, Loader2
} from 'lucide-react';

const EMPTY_QUESTION = () => ({
  id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  prompt: '',
  options: ['', '', '', ''],
  correctAnswer: 0,
  topic: 'General',
  marks: 1
});

export default function BatchAssessmentsManager({
  batches = [],
  userRole = 'admin',
  userProfile = null
}) {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [batchFilter, setBatchFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  // Builder Modal State
  const [showBuilderModal, setShowBuilderModal] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formBatchId, setFormBatchId] = useState('all');
  const [formDuration, setFormDuration] = useState(15);
  const [formPassPct, setFormPassPct] = useState(60);
  const [formActive, setFormActive] = useState(true);
  const [formQuestions, setFormQuestions] = useState([EMPTY_QUESTION()]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Groq AI Question Generator State (uses server-configured GROQ_API_KEY)
  const [showAiPanel, setShowAiPanel] = useState(true);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiCount, setAiCount] = useState(5);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState('');

  // Submissions Viewer Modal State
  const [resultsModalAssessment, setResultsModalAssessment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [subsSearch, setSubsSearch] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  const fetchAssessments = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/assessments');
      const data = await res.json();
      if (data.success) {
        setAssessments(data.assessments || []);
      }
    } catch (err) {
      console.error('[Assessments] Load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssessments();
  }, []);

  const openCreateModal = () => {
    setEditingAssessment(null);
    setFormTitle('');
    setFormDesc('');
    setFormBatchId(batchFilter !== 'all' ? batchFilter : 'all');
    setFormDuration(15);
    setFormPassPct(60);
    setFormActive(true);
    setFormQuestions([EMPTY_QUESTION()]);
    setFormError('');
    setAiError('');
    setShowAiPanel(true);
    setShowBuilderModal(true);
  };

  const openEditModal = (asm) => {
    setEditingAssessment(asm);
    setFormTitle(asm.title || '');
    setFormDesc(asm.description || '');
    setFormBatchId(asm.batchId || 'all');
    setFormDuration(asm.durationMinutes || 15);
    setFormPassPct(asm.passPercentage || 60);
    setFormActive(asm.isActive !== false);
    setFormQuestions(
      Array.isArray(asm.questions) && asm.questions.length > 0
        ? asm.questions.map(q => ({ ...q, options: [...(q.options || ['', '', '', ''])] }))
        : [EMPTY_QUESTION()]
    );
    setFormError('');
    setAiError('');
    setShowAiPanel(false);
    setShowBuilderModal(true);
  };

  const handleGenerateQuestionsWithAI = async () => {
    setAiError('');
    const promptText = aiPrompt.trim();
    if (!promptText) {
      setAiError('Enter a topic or prompt for the AI to generate questions.');
      return;
    }

    setAiGenerating(true);
    try {
      const res = await fetch('/api/assessments/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          count: Number(aiCount) || 5
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAiError(data.error || 'Failed to generate questions via Groq.');
        return;
      }

      const generated = Array.isArray(data.questions) ? data.questions : [];
      if (generated.length === 0) {
        setAiError('No questions were returned by the model. Try adjusting your prompt.');
        return;
      }

      setFormQuestions((prev) => {
        const isSingleBlank =
          prev.length === 1 &&
          !String(prev[0]?.prompt || '').trim() &&
          (prev[0]?.options || []).every((o) => !String(o || '').trim());
        return isSingleBlank ? generated : [...prev, ...generated];
      });
      showToast(`Generated ${generated.length} questions with correct answers via Groq AI!`);
    } catch (err) {
      setAiError(err.message || 'Network error while contacting Groq generator.');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleAddQuestion = () => {
    setFormQuestions(prev => [...prev, EMPTY_QUESTION()]);
  };

  const handleRemoveQuestion = (qIdx) => {
    if (formQuestions.length <= 1) return;
    setFormQuestions(prev => prev.filter((_, i) => i !== qIdx));
  };

  const handleQuestionChange = (qIdx, field, val) => {
    setFormQuestions(prev => prev.map((q, i) => (i === qIdx ? { ...q, [field]: val } : q)));
  };

  const handleOptionChange = (qIdx, optIdx, val) => {
    setFormQuestions(prev =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const opts = [...q.options];
        opts[optIdx] = val;
        return { ...q, options: opts };
      })
    );
  };

  const handleSaveAssessment = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formTitle.trim()) {
      setFormError('Please enter an assessment title.');
      return;
    }

    for (let i = 0; i < formQuestions.length; i++) {
      const q = formQuestions[i];
      if (!q.prompt.trim()) {
        setFormError(`Question ${i + 1} text cannot be empty.`);
        return;
      }
      if (q.options.some(o => !String(o || '').trim())) {
        setFormError(`Please fill all 4 options for Question ${i + 1}.`);
        return;
      }
    }

    const matchedBatch = (batches || []).find(b => String(b.id || b.uid) === String(formBatchId));
    const batchName = formBatchId === 'all' ? 'All Batches' : (matchedBatch?.name || formBatchId);

    setSaving(true);
    try {
      const payload = {
        title: formTitle.trim(),
        description: formDesc.trim(),
        batchId: formBatchId,
        batchName,
        durationMinutes: Number(formDuration) || 15,
        passPercentage: Number(formPassPct) || 60,
        isActive: formActive,
        questions: formQuestions,
        createdByName: userProfile?.name || (userRole === 'admin' ? 'Admin' : 'Trainer'),
        createdByRole: userRole,
        createdById: userProfile?.id || userProfile?.uid || ''
      };

      const url = editingAssessment ? `/api/assessments/${editingAssessment.id}` : '/api/assessments';
      const method = editingAssessment ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save assessment');
      }

      setShowBuilderModal(false);
      await fetchAssessments();
      showToast(editingAssessment ? 'Assessment updated ✓' : 'Assessment created & link generated ✓');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (asm) => {
    try {
      const res = await fetch(`/api/assessments/${asm.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: asm.isActive === false })
      });
      if (res.ok) {
        await fetchAssessments();
        showToast(asm.isActive === false ? 'Assessment activated ✓' : 'Assessment closed ✓');
      }
    } catch (err) {
      console.error('Toggle active failed:', err);
    }
  };

  const handleDelete = async (asm) => {
    if (!window.confirm(`Delete assessment "${asm.title}"?`)) return;
    try {
      const res = await fetch(`/api/assessments/${asm.id}`, { method: 'DELETE' });
      if (res.ok) {
        await fetchAssessments();
        showToast('Assessment deleted');
      }
    } catch (err) {
      console.error('Delete assessment failed:', err);
    }
  };

  const handleCopyLink = (asm) => {
    const url = `${window.location.origin}/assessment/${asm.id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(asm.id);
    showToast('Assessment link copied to clipboard ✓');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const openResultsModal = async (asm) => {
    setResultsModalAssessment(asm);
    setSubsSearch('');
    setLoadingSubs(true);
    try {
      const res = await fetch(`/api/assessments/${asm.id}/submissions`);
      const data = await res.json();
      setSubmissions(data.success ? (data.submissions || []) : []);
    } catch {
      setSubmissions([]);
    } finally {
      setLoadingSubs(false);
    }
  };

  const filteredAssessments = useMemo(() => {
    return assessments.filter(a => {
      if (batchFilter !== 'all' && String(a.batchId) !== String(batchFilter)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (a.title || '').toLowerCase().includes(q);
        const matchBatch = (a.batchName || '').toLowerCase().includes(q);
        if (!matchTitle && !matchBatch) return false;
      }
      return true;
    });
  }, [assessments, batchFilter, searchQuery]);

  const filteredSubmissions = useMemo(() => {
    if (!subsSearch.trim()) return submissions;
    const q = subsSearch.toLowerCase();
    return submissions.filter(s =>
      (s.studentName || '').toLowerCase().includes(q) ||
      (s.studentEmail || '').toLowerCase().includes(q)
    );
  }, [submissions, subsSearch]);

  const totalSubmissionsCount = assessments.reduce((sum, a) => sum + (a.submissionCount || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {toastMsg && (
        <div style={{
          position: 'fixed', top: 24, right: 24, zIndex: 2500,
          background: '#0F172A', color: '#FFFFFF', padding: '11px 18px',
          borderRadius: 12, fontSize: 13, fontWeight: 700,
          boxShadow: '0 14px 32px rgba(15,23,42,0.22)',
          display: 'flex', alignItems: 'center', gap: 8
        }}>
          <CheckCircle2 size={15} color="#10B981" /> {toastMsg}
        </div>
      )}

      {/* Header Banner */}
      <div style={{
        background: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: 18,
        padding: '22px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16,
        boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 46, height: 46, borderRadius: 14,
            background: 'linear-gradient(135deg, #2563EB 0%, #4F46E5 100%)',
            color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 6px 16px rgba(37, 99, 235, 0.25)'
          }}>
            <ClipboardCheck size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 850, color: '#0F172A' }}>
              Batch Assessments &amp; Question Builder
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: '#64748B' }}>
              Select a batch, create MCQ questions, share the assessment link, and track 1-time results (auto-emailed to students).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          style={{
            background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: 11,
            padding: '11px 18px',
            fontSize: 13.5,
            fontWeight: 800,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            boxShadow: '0 6px 18px rgba(37, 99, 235, 0.28)'
          }}
        >
          <Plus size={16} /> Create Batch Assessment
        </button>
      </div>

      {/* Stats Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: '14px 18px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Total Assessments</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#0F172A', marginTop: 4 }}>{assessments.length}</div>
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: '14px 18px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Active Links</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#059669', marginTop: 4 }}>
            {assessments.filter(a => a.isActive !== false).length}
          </div>
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: '14px 18px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Total Attempts</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#2563EB', marginTop: 4 }}>{totalSubmissionsCount}</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{
        background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14,
        padding: '12px 16px', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center'
      }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={15} color="#94A3B8" style={{ position: 'absolute', left: 12, top: 11 }} />
          <input
            type="text"
            placeholder="Search assessments by title or batch..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%', boxSizing: 'border-box', padding: '8px 12px 8px 34px',
              borderRadius: 9, border: '1px solid #CBD5E1', fontSize: 13
            }}
          />
        </div>

        <select
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          style={{
            padding: '8px 12px', borderRadius: 9, border: '1px solid #CBD5E1',
            fontSize: 13, fontWeight: 600, color: '#0F172A', background: '#F8FAFC'
          }}
        >
          <option value="all">All Batches</option>
          {(batches || []).map(b => (
            <option key={b.id || b.uid} value={b.id || b.uid}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Assessments Grid */}
      {loading ? (
        <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 48, textAlign: 'center', color: '#64748B', border: '1px solid #E2E8F0' }}>
          Loading assessments...
        </div>
      ) : filteredAssessments.length === 0 ? (
        <div style={{
          background: '#FFFFFF', borderRadius: 18, padding: '48px 24px', textAlign: 'center',
          border: '1.5px dashed #CBD5E1'
        }}>
          <ClipboardCheck size={40} color="#94A3B8" style={{ margin: '0 auto 10px' }} />
          <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: '#0F172A' }}>
            No Batch Assessments Yet
          </h3>
          <p style={{ margin: '0 0 18px', fontSize: 13, color: '#64748B' }}>
            Create your first batch assessment to generate a student link and collect 1-time graded results.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            style={{
              background: '#2563EB', color: '#FFF', border: 'none', borderRadius: 10,
              padding: '10px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer'
            }}
          >
            + Create Assessment
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 18 }}>
          {filteredAssessments.map((asm) => {
            const shareUrl = `${window.location.origin}/assessment/${asm.id}`;
            const isActive = asm.isActive !== false;
            return (
              <div
                key={asm.id}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: 18,
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <span style={{
                      fontSize: 11, fontWeight: 800, color: '#2563EB',
                      background: '#EFF6FF', border: '1px solid #BFDBFE',
                      padding: '3px 10px', borderRadius: 999
                    }}>
                      {asm.batchName || 'All Batches'}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleToggleActive(asm)}
                      style={{
                        border: 'none',
                        background: isActive ? '#ECFDF5' : '#F1F5F9',
                        color: isActive ? '#059669' : '#64748B',
                        padding: '3px 10px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      {isActive ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                      {isActive ? 'Active' : 'Closed'}
                    </button>
                  </div>

                  <h3 style={{ margin: '0 0 6px', fontSize: 16.5, fontWeight: 800, color: '#0F172A' }}>
                    {asm.title}
                  </h3>
                  {asm.description && (
                    <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#64748B', lineHeight: 1.45 }}>
                      {asm.description}
                    </p>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 12, color: '#475569', fontWeight: 600 }}>
                    <span>📝 {(asm.questions || []).length} Questions</span>
                    <span>•</span>
                    <span>⏱ {asm.durationMinutes || 15} mins</span>
                    <span>•</span>
                    <span>🎯 Pass: {asm.passPercentage || 60}%</span>
                  </div>
                </div>

                {/* Shareable Link Box */}
                <div style={{
                  background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10,
                  padding: '8px 10px', display: 'flex', alignItems: 'center', gap: 8
                }}>
                  <Link2 size={14} color="#2563EB" style={{ flexShrink: 0 }} />
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    style={{
                      flex: 1, border: 'none', background: 'transparent',
                      fontSize: 11.5, color: '#475569', outline: 'none', minWidth: 0
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyLink(asm)}
                    style={{
                      padding: '4px 10px', borderRadius: 7, border: 'none',
                      background: copiedId === asm.id ? '#10B981' : '#2563EB',
                      color: '#FFF', fontSize: 11, fontWeight: 700, cursor: 'pointer',
                      display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0
                    }}
                  >
                    {copiedId === asm.id ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy Link</>}
                  </button>
                </div>

                {/* Footer Actions */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6, borderTop: '1px solid #F1F5F9' }}>
                  <button
                    type="button"
                    onClick={() => openResultsModal(asm)}
                    style={{
                      flex: 1, padding: '8px 12px', borderRadius: 9,
                      background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE',
                      fontSize: 12, fontWeight: 750, cursor: 'pointer',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6
                    }}
                  >
                    <Eye size={14} /> Results ({asm.submissionCount || 0})
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(asm)}
                    style={{
                      padding: '8px 11px', borderRadius: 9, background: '#F8FAFC',
                      color: '#334155', border: '1px solid #E2E8F0', cursor: 'pointer'
                    }}
                    title="Edit Questions & Settings"
                  >
                    <Edit2 size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(asm)}
                    style={{
                      padding: '8px 11px', borderRadius: 9, background: '#FEF2F2',
                      color: '#DC2626', border: '1px solid #FECACA', cursor: 'pointer'
                    }}
                    title="Delete Assessment"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL: CREATE / EDIT ASSESSMENT & QUESTIONS */}
      {showBuilderModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1500,
          background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18
        }}>
          <div style={{
            background: '#FFFFFF', borderRadius: 24, width: '100%', maxWidth: 980,
            maxHeight: '92vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 25px 60px rgba(15, 23, 42, 0.32)', overflow: 'hidden'
          }}>
            <div style={{
              padding: '22px 28px', borderBottom: '1px solid #E2E8F0',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 20, fontWeight: 850, color: '#0F172A' }}>
                  {editingAssessment ? 'Edit Batch Assessment' : 'Create Batch Assessment'}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#64748B' }}>
                  Students in the selected batch can attend once via the Student Panel or shareable link.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBuilderModal(false)}
                style={{ background: '#F1F5F9', border: 'none', width: 34, height: 34, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSaveAssessment} style={{ padding: '22px 28px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
              {formError && (
                <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '10px 14px', borderRadius: 10, fontSize: 12.5, fontWeight: 700 }}>
                  {formError}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    Assessment Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Python Week 2 Assessment"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 9, border: '1px solid #CBD5E1', fontSize: 13 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    Target Batch *
                  </label>
                  <select
                    value={formBatchId}
                    onChange={(e) => setFormBatchId(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 9, border: '1px solid #CBD5E1', fontSize: 13, background: '#F8FAFC', fontWeight: 600 }}
                  >
                    <option value="all">All Batches (Everyone)</option>
                    {(batches || []).map(b => (
                      <option key={b.id || b.uid} value={b.id || b.uid}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                  Instructions / Description
                </label>
                <input
                  type="text"
                  placeholder="Optional instructions for students..."
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 9, border: '1px solid #CBD5E1', fontSize: 13 }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={formDuration}
                    onChange={(e) => setFormDuration(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 9, border: '1px solid #CBD5E1', fontSize: 13 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    Pass Percentage (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formPassPct}
                    onChange={(e) => setFormPassPct(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 9, border: '1px solid #CBD5E1', fontSize: 13 }}
                  />
                </div>
              </div>

              {/* Questions List */}
              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  <strong style={{ fontSize: 14, color: '#0F172A' }}>
                    Questions ({formQuestions.length})
                  </strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => setShowAiPanel((v) => !v)}
                      style={{
                        padding: '6px 12px', borderRadius: 8,
                        background: showAiPanel ? '#6D28D9' : '#F5F3FF',
                        color: showAiPanel ? '#FFFFFF' : '#6D28D9',
                        border: '1px solid #DDD6FE', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                        display: 'inline-flex', alignItems: 'center', gap: 5
                      }}
                    >
                      <Sparkles size={14} /> {showAiPanel ? 'Hide Groq AI' : 'Generate with Groq AI'}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddQuestion}
                      style={{
                        padding: '6px 12px', borderRadius: 8, background: '#EFF6FF', color: '#2563EB',
                        border: '1px solid #BFDBFE', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                        display: 'inline-flex', alignItems: 'center', gap: 5
                      }}
                    >
                      <Plus size={14} /> Add Question
                    </button>
                  </div>
                </div>

                {showAiPanel && (
                  <div style={{
                    background: 'linear-gradient(135deg, #F5F3FF 0%, #EFF6FF 100%)',
                    border: '1.5px solid #DDD6FE', borderRadius: 16, padding: 16, marginBottom: 16,
                    display: 'flex', flexDirection: 'column', gap: 12
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 800, color: '#4C1D95', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Sparkles size={15} color="#6D28D9" /> Auto-Generate Questions & Correct Answers with AI
                      </span>
                      <span style={{
                        fontSize: 11, color: '#5B21B6', fontWeight: 700,
                        background: '#EDE9FE', padding: '3px 9px', borderRadius: 999
                      }}>
                        Groq AI Ready
                      </span>
                    </div>

                    {aiError && (
                      <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 600 }}>
                        {aiError}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 260 }}>
                        <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                          Topic / Prompt *
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 10 intermediate Python OOP, decorators, and list comprehension MCQs"
                          value={aiPrompt}
                          onChange={(e) => setAiPrompt(e.target.value)}
                          style={{ width: '100%', boxSizing: 'border-box', padding: '10px 13px', borderRadius: 10, border: '1px solid #C4B5FD', fontSize: 13, background: '#FFFFFF' }}
                        />
                      </div>
                      <div style={{ width: 125 }}>
                        <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                          Questions Count
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={aiCount}
                          onChange={(e) => setAiCount(e.target.value)}
                          style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid #C4B5FD', fontSize: 13, background: '#FFFFFF', fontWeight: 700 }}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={aiGenerating}
                        onClick={handleGenerateQuestionsWithAI}
                        style={{
                          padding: '10px 18px', borderRadius: 10, border: 'none',
                          background: 'linear-gradient(135deg, #7C3AED 0%, #2563EB 100%)',
                          color: '#FFFFFF', fontSize: 13, fontWeight: 800,
                          cursor: aiGenerating ? 'not-allowed' : 'pointer',
                          opacity: aiGenerating ? 0.75 : 1,
                          display: 'inline-flex', alignItems: 'center', gap: 7,
                          boxShadow: '0 6px 16px rgba(109, 40, 217, 0.22)'
                        }}
                      >
                        {aiGenerating ? <><Loader2 size={15} className="animate-spin" /> Generating...</> : <><Sparkles size={15} /> Generate Questions</>}
                      </button>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {formQuestions.map((q, qIdx) => {
                    const correctIdx = Number(q.correctAnswer);
                    const correctLetter = String.fromCharCode(65 + (correctIdx >= 0 && correctIdx <= 3 ? correctIdx : 0));
                    return (
                    <div key={q.id || qIdx} style={{ background: '#F8FAFC', border: '1.5px solid #E2E8F0', borderRadius: 16, padding: 18 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{
                            fontSize: 12.5, fontWeight: 800, color: '#1D4ED8',
                            background: '#DBEAFE', padding: '4px 10px', borderRadius: 8
                          }}>
                            Question {qIdx + 1}
                          </span>
                          <span style={{
                            fontSize: 11.5, fontWeight: 800, color: '#047857',
                            background: '#D1FAE5', padding: '4px 10px', borderRadius: 999,
                            display: 'inline-flex', alignItems: 'center', gap: 4
                          }}>
                            <CheckCircle2 size={13} /> Correct Answer: Option {correctLetter}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: '#64748B' }}>Set Correct:</span>
                          <div style={{ display: 'inline-flex', gap: 4, background: '#FFFFFF', padding: 3, borderRadius: 9, border: '1px solid #E2E8F0' }}>
                            {[0, 1, 2, 3].map((idx) => {
                              const active = correctIdx === idx;
                              const letter = String.fromCharCode(65 + idx);
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => handleQuestionChange(qIdx, 'correctAnswer', idx)}
                                  style={{
                                    padding: '4px 10px', borderRadius: 6, border: 'none',
                                    fontSize: 11.5, fontWeight: 800, cursor: 'pointer',
                                    background: active ? '#10B981' : 'transparent',
                                    color: active ? '#FFFFFF' : '#475569'
                                  }}
                                >
                                  {letter}
                                </button>
                              );
                            })}
                          </div>
                          {formQuestions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(qIdx)}
                              style={{
                                background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626',
                                fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: '4px 10px', borderRadius: 8
                              }}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>

                      <input
                        type="text"
                        required
                        placeholder={`Enter Question ${qIdx + 1} prompt...`}
                        value={q.prompt}
                        onChange={(e) => handleQuestionChange(qIdx, 'prompt', e.target.value)}
                        style={{
                          width: '100%', boxSizing: 'border-box', padding: '11px 14px',
                          borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13.5,
                          fontWeight: 600, color: '#0F172A', marginBottom: 12, background: '#FFFFFF'
                        }}
                      />

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 10 }}>
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = correctIdx === optIdx;
                          const letter = String.fromCharCode(65 + optIdx);
                          return (
                            <div
                              key={optIdx}
                              style={{
                                display: 'flex', alignItems: 'center', gap: 10,
                                background: isCorrect ? '#ECFDF5' : '#FFFFFF',
                                border: isCorrect ? '2px solid #10B981' : '1.5px solid #CBD5E1',
                                borderRadius: 10, padding: '8px 12px',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <input
                                type="radio"
                                name={`correct_${qIdx}`}
                                checked={isCorrect}
                                onChange={() => handleQuestionChange(qIdx, 'correctAnswer', optIdx)}
                                title={`Set Option ${letter} as correct answer`}
                                style={{ cursor: 'pointer', accentColor: '#10B981', width: 16, height: 16, flexShrink: 0 }}
                              />
                              <span style={{
                                width: 24, height: 24, borderRadius: 6, flexShrink: 0,
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 12, fontWeight: 800,
                                background: isCorrect ? '#10B981' : '#F1F5F9',
                                color: isCorrect ? '#FFFFFF' : '#475569'
                              }}>
                                {letter}
                              </span>
                              <input
                                type="text"
                                required
                                placeholder={`Enter Option ${letter}...`}
                                value={opt}
                                onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                                style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 13, fontWeight: isCorrect ? 700 : 500, color: '#0F172A', outline: 'none', minWidth: 0 }}
                              />
                              <button
                                type="button"
                                onClick={() => handleQuestionChange(qIdx, 'correctAnswer', optIdx)}
                                style={{
                                  flexShrink: 0, border: 'none', borderRadius: 6, padding: '3px 8px',
                                  fontSize: 11, fontWeight: 800, cursor: 'pointer',
                                  background: isCorrect ? '#10B981' : '#F1F5F9',
                                  color: isCorrect ? '#FFFFFF' : '#64748B'
                                }}
                              >
                                {isCorrect ? '✓ Correct' : 'Set Correct'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 10, borderTop: '1px solid #E2E8F0' }}>
                <button
                  type="button"
                  onClick={() => setShowBuilderModal(false)}
                  style={{ padding: '10px 18px', borderRadius: 10, border: '1px solid #CBD5E1', background: '#FFF', color: '#475569', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    padding: '10px 22px', borderRadius: 10, border: 'none',
                    background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                    color: '#FFF', fontWeight: 800, cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 7
                  }}
                >
                  <Save size={15} /> {saving ? 'Saving...' : (editingAssessment ? 'Save Changes' : 'Publish Assessment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VIEW STUDENT SUBMISSIONS & RESULTS */}
      {resultsModalAssessment && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1500,
          background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18
        }}>
          <div style={{
            background: '#FFFFFF', borderRadius: 22, width: '100%', maxWidth: 820,
            maxHeight: '88vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 25px 60px rgba(15, 23, 42, 0.3)', overflow: 'hidden'
          }}>
            <div style={{
              padding: '18px 24px', borderBottom: '1px solid #E2E8F0',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 17.5, fontWeight: 850, color: '#0F172A' }}>
                  Assessment Results: {resultsModalAssessment.title}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748B' }}>
                  Batch: {resultsModalAssessment.batchName || 'All Batches'} • {submissions.length} Submissions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResultsModalAssessment(null)}
                style={{ background: '#F1F5F9', border: 'none', width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '14px 24px', borderBottom: '1px solid #F1F5F9' }}>
              <input
                type="text"
                placeholder="Search student by name or email..."
                value={subsSearch}
                onChange={(e) => setSubsSearch(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '8px 12px', borderRadius: 9, border: '1px solid #CBD5E1', fontSize: 13 }}
              />
            </div>

            <div style={{ padding: '16px 24px', overflowY: 'auto', flex: 1 }}>
              {loadingSubs ? (
                <p style={{ textAlign: 'center', color: '#64748B', padding: 24 }}>Loading results...</p>
              ) : filteredSubmissions.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#64748B', padding: 32 }}>No students have completed this assessment yet.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', borderBottom: '1.5px solid #E2E8F0', color: '#64748B', fontSize: 11.5, textTransform: 'uppercase' }}>
                      <th style={{ padding: '10px 8px' }}>Student</th>
                      <th style={{ padding: '10px 8px' }}>Email ID</th>
                      <th style={{ padding: '10px 8px' }}>Correct / Wrong</th>
                      <th style={{ padding: '10px 8px' }}>Score</th>
                      <th style={{ padding: '10px 8px' }}>Status</th>
                      <th style={{ padding: '10px 8px' }}>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSubmissions.map((s) => {
                      const wrongCount = s.wrongCount != null ? s.wrongCount : Math.max(0, (s.totalQuestions || 0) - (s.correctCount || 0));
                      return (
                      <tr key={s.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '10px 8px', fontWeight: 700, color: '#0F172A' }}>{s.studentName}</td>
                        <td style={{ padding: '10px 8px', color: '#475569' }}>{s.studentEmail}</td>
                        <td style={{ padding: '10px 8px', fontSize: 12.5, fontWeight: 700 }}>
                          <span style={{ color: '#16A34A' }}>&#10003; {s.correctCount}</span>
                          <span style={{ color: '#CBD5E1', margin: '0 6px' }}>|</span>
                          <span style={{ color: '#DC2626' }}>&#10005; {wrongCount}</span>
                        </td>
                        <td style={{ padding: '10px 8px', fontWeight: 800, color: '#2563EB' }}>
                          {s.scorePercent}% ({s.correctCount}/{s.totalQuestions})
                        </td>
                        <td style={{ padding: '10px 8px' }}>
                          <span style={{
                            padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 800,
                            background: s.passed ? '#ECFDF5' : '#FFFBEB',
                            color: s.passed ? '#059669' : '#B45309'
                          }}>
                            {s.passed ? 'Passed' : 'Completed'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 8px', color: '#64748B', fontSize: 12 }}>
                          {s.submittedAt ? new Date(s.submittedAt).toLocaleString('en-IN') : ''}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
