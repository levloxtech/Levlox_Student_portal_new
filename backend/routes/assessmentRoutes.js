'use strict';

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const localDb = require('../localDb');

function getMailTransporter() {
  try {
    const nodemailer = require('nodemailer');
    const host = process.env.MAIL_HOST || 'smtp.gmail.com';
    const port = Number(process.env.MAIL_PORT) || 587;
    const user = process.env.MAIL_USER;
    const pass = process.env.MAIL_PASSWORD || process.env.MAIL_PASS;
    if (!user || !pass) return null;
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      tls: { rejectUnauthorized: process.env.NODE_ENV === 'production' },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });
  } catch (err) {
    console.warn('[Assessment] Mail transporter error:', err.message);
    return null;
  }
}

function resolvePortalBaseUrl(req) {
  const rawOrigin = req?.headers?.origin || req?.headers?.referer;
  if (rawOrigin) {
    try {
      const parsed = new URL(rawOrigin);
      return `${parsed.protocol}//${parsed.host}`;
    } catch (_) {}
  }
  return (process.env.APP_URL || 'https://www.levloxstudent.com').replace(/\/+$/, '');
}

function sanitizeQuestionsForStudent(questions = []) {
  return (questions || []).map((q, idx) => ({
    id: q.id || `q_${idx + 1}`,
    prompt: q.prompt || '',
    options: Array.isArray(q.options) ? q.options : ['', '', '', ''],
    topic: q.topic || 'Assessment',
    marks: Number(q.marks) || 1
  }));
}

function matchesStudentBatch(assessment, batchId, batchName) {
  const aBatchId = String(assessment?.batchId || 'all').trim().toLowerCase();
  const aBatchName = String(assessment?.batchName || '').trim().toLowerCase();
  if (!aBatchId || aBatchId === 'all') return true;
  const sBatchId = String(batchId || '').trim().toLowerCase();
  const sBatchName = String(batchName || '').trim().toLowerCase();
  if (sBatchId && aBatchId === sBatchId) return true;
  if (sBatchName && (aBatchName === sBatchName || aBatchId === sBatchName)) return true;
  return false;
}

async function sendAssessmentResultEmail({ submission, assessment, portalBaseUrl }) {
  const transporter = getMailTransporter();
  if (!transporter) {
    console.warn('[Assessment] SMTP not configured; skipping result email.');
    return { sent: false, error: 'SMTP not configured' };
  }

  try {
    const resultsLink = `${portalBaseUrl}/student?tab=assessments-tab`;
    const badgeColor = submission.passed ? '#10B981' : '#F59E0B';
    const badgeBg = submission.passed ? '#ECFDF5' : '#FFFBEB';
    const statusLabel = submission.passed ? 'PASSED' : 'COMPLETED';

    const reviewRows = (submission.answersReview || [])
      .map((item, idx) => {
        const markIcon = item.isCorrect ? '✅' : '❌';
        const rowBg = item.isCorrect ? '#F0FDF4' : '#FEF2F2';
        return `
          <div style="background: ${rowBg}; border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px;">
            <div style="font-size: 13px; font-weight: 700; color: #0F172A; margin-bottom: 4px;">
              ${markIcon} Q${idx + 1}. ${item.prompt}
            </div>
            <div style="font-size: 12px; color: #475569;">
              Your Answer: <strong>${item.selectedText || 'Not answered'}</strong>
              ${!item.isCorrect ? ` &bull; Correct Answer: <strong style="color:#059669;">${item.correctText}</strong>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: 0 auto; background: #F8FAFC; padding: 24px;">
        <div style="background: #FFFFFF; border-radius: 16px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);">
          <div style="background: linear-gradient(135deg, #1E293B 0%, #0F172A 100%); padding: 28px 24px; text-align: center; color: #FFFFFF;">
            <h1 style="margin: 0; font-size: 22px; font-weight: 800;">LEVLOX ASSESSMENT RESULT</h1>
            <p style="margin: 6px 0 0; font-size: 13px; color: #94A3B8;">${assessment.title} &bull; ${assessment.batchName || 'All Batches'}</p>
          </div>
          <div style="padding: 28px 24px; color: #1E293B;">
            <p style="margin: 0 0 16px; font-size: 15px;">Hello <strong>${submission.studentName}</strong>,</p>
            <p style="margin: 0 0 20px; font-size: 14px; color: #475569; line-height: 1.55;">
              Your assessment submission has been graded and recorded in your Student Portal under <strong>Assessment Results</strong>.
            </p>

            <div style="background: ${badgeBg}; border: 1.5px solid ${badgeColor}; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 22px;">
              <div style="font-size: 11px; font-weight: 800; color: ${badgeColor}; letter-spacing: 0.6px; text-transform: uppercase;">
                ${statusLabel}
              </div>
              <div style="font-size: 36px; font-weight: 900; color: #0F172A; margin: 6px 0;">
                ${submission.scorePercent}%
              </div>
              <div style="font-size: 13px; color: #475569; font-weight: 700; margin-bottom: 10px;">
                <span style="color: #16A34A;">&#10003; ${submission.correctCount} Correct</span>
                &nbsp;&bull;&nbsp;
                <span style="color: #DC2626;">&#10005; ${submission.wrongCount != null ? submission.wrongCount : Math.max(0, (submission.totalQuestions || 0) - (submission.correctCount || 0))} Wrong</span>
                &nbsp;&bull;&nbsp;
                <span style="color: #334155;">Total: ${submission.totalQuestions}</span>
              </div>
              <div style="font-size: 12px; color: #64748B; font-weight: 600;">
                Pass mark: ${submission.passPercentage}%
              </div>
            </div>

            ${reviewRows ? `<h3 style="font-size: 14px; font-weight: 800; margin: 0 0 10px; color: #0F172A;">Question Summary</h3>${reviewRows}` : ''}

            <div style="text-align: center; margin: 24px 0 10px;">
              <a href="${resultsLink}" style="display: inline-block; background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%); color: #FFFFFF; font-weight: 700; font-size: 14px; padding: 12px 28px; border-radius: 10px; text-decoration: none;">
                View in Student Portal →
              </a>
            </div>
          </div>
        </div>
      </div>
    `;

    const info = await transporter.sendMail({
      from: `"${process.env.MAIL_FROM_NAME || 'Levlox Academy'}" <${process.env.MAIL_FROM || process.env.MAIL_USER}>`,
      to: submission.studentEmail,
      subject: `Assessment Result: ${assessment.title} — ${submission.scorePercent}% (${statusLabel})`,
      text: `Hello ${submission.studentName}, you scored ${submission.scorePercent}% (${submission.correctCount}/${submission.totalQuestions}) on ${assessment.title}. View your results at ${resultsLink}.`,
      html
    });

    console.log(`[Assessment] Result email sent to ${submission.studentEmail} (${submission.scorePercent}%)`);
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.warn('[Assessment] Failed to send result email:', err.message);
    return { sent: false, error: err.message };
  }
}

// ── ADMIN & TRAINER: LIST ALL ASSESSMENTS ───────────────────────────────────
router.get('/', (req, res) => {
  try {
    const assessments = localDb.loadCollection('assessments') || [];
    const submissions = localDb.loadCollection('assessment_submissions') || [];
    const { batchId } = req.query;

    let list = assessments.map((a) => {
      const subs = submissions.filter((s) => String(s.assessmentId) === String(a.id));
      const avgScore = subs.length > 0
        ? Math.round(subs.reduce((sum, s) => sum + (Number(s.scorePercent) || 0), 0) / subs.length)
        : 0;
      return {
        ...a,
        submissionCount: subs.length,
        avgScore
      };
    });

    if (batchId && batchId !== 'all') {
      list = list.filter((a) => String(a.batchId) === String(batchId));
    }

    list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    res.json({ success: true, assessments: list });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load assessments: ' + err.message });
  }
});

// ── ADMIN & TRAINER: ALL SUBMISSIONS OVERVIEW ───────────────────────────────
router.get('/admin/all-submissions', (req, res) => {
  try {
    const submissions = localDb.loadCollection('assessment_submissions') || [];
    const sorted = [...submissions].sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
    res.json({ success: true, submissions: sorted });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load submissions: ' + err.message });
  }
});

// ── ADMIN & TRAINER: CREATE ASSESSMENT ──────────────────────────────────────
router.post('/', (req, res) => {
  try {
    const {
      title,
      description = '',
      batchId = 'all',
      batchName = 'All Batches',
      durationMinutes = 15,
      passPercentage = 60,
      questions = [],
      isActive = true,
      createdByName = 'Admin',
      createdByRole = 'admin',
      createdById = ''
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Assessment title is required.' });
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'Please add at least 1 question to create the assessment.' });
    }

    const cleanQuestions = questions.map((q, idx) => ({
      id: q.id || `q_${Date.now()}_${idx}_${crypto.randomBytes(2).toString('hex')}`,
      prompt: String(q.prompt || '').trim(),
      options: Array.isArray(q.options) ? q.options.map(o => String(o || '').trim()) : ['', '', '', ''],
      correctAnswer: Number(q.correctAnswer) || 0,
      topic: String(q.topic || 'General').trim(),
      marks: Number(q.marks) || 1
    }));

    const assessments = localDb.loadCollection('assessments') || [];
    const id = `asm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const newAssessment = {
      id,
      uid: id,
      title: String(title).trim(),
      description: String(description || '').trim(),
      batchId: String(batchId || 'all'),
      batchName: String(batchName || (batchId === 'all' ? 'All Batches' : 'Batch')),
      durationMinutes: Math.max(1, Number(durationMinutes) || 15),
      passPercentage: Math.min(100, Math.max(1, Number(passPercentage) || 60)),
      isActive: Boolean(isActive),
      questions: cleanQuestions,
      createdByName,
      createdByRole,
      createdById,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    assessments.unshift(newAssessment);
    localDb.saveCollection('assessments', assessments);

    // Notify students in the target batch
    try {
      const students = localDb.loadCollection('students') || [];
      const notifs = localDb.loadCollection('notifications') || [];
      const nowIso = new Date().toISOString();
      const targetStudents = students.filter(s =>
        matchesStudentBatch(newAssessment, s.batch_id || s.batchId, s.batch_name || s.batch)
      );
      for (const s of targetStudents) {
        const sId = s.id || s.uid;
        if (!sId) continue;
        notifs.unshift({
          id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          userId: sId,
          title: `📝 New Assessment: ${newAssessment.title}`,
          message: `${createdByName} published an assessment (${cleanQuestions.length} questions) for ${newAssessment.batchName}. Attend once in Assessments.`,
          type: 'assessment',
          data: { assessmentId: newAssessment.id, title: newAssessment.title },
          link: '/student?tab=assessments-tab',
          read: false,
          createdAt: nowIso,
          createdBy: createdByName
        });
      }
      localDb.saveCollection('notifications', notifs);
    } catch (notifErr) {
      console.warn('[Assessment] Notification broadcast warning:', notifErr.message);
    }

    const shareUrl = `${resolvePortalBaseUrl(req)}/assessment/${newAssessment.id}`;
    res.json({ success: true, assessment: newAssessment, shareUrl });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create assessment: ' + err.message });
  }
});

// ── ADMIN & TRAINER: UPDATE ASSESSMENT ──────────────────────────────────────
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const assessments = localDb.loadCollection('assessments') || [];
    const idx = assessments.findIndex(a => String(a.id) === String(id));
    if (idx === -1) return res.status(404).json({ error: 'Assessment not found.' });

    const existing = assessments[idx];
    const body = req.body || {};

    const updatedQuestions = Array.isArray(body.questions)
      ? body.questions.map((q, qIdx) => ({
          id: q.id || `q_${Date.now()}_${qIdx}_${crypto.randomBytes(2).toString('hex')}`,
          prompt: String(q.prompt || '').trim(),
          options: Array.isArray(q.options) ? q.options.map(o => String(o || '').trim()) : ['', '', '', ''],
          correctAnswer: Number(q.correctAnswer) || 0,
          topic: String(q.topic || 'General').trim(),
          marks: Number(q.marks) || 1
        }))
      : existing.questions;

    const updated = {
      ...existing,
      title: body.title !== undefined ? String(body.title).trim() : existing.title,
      description: body.description !== undefined ? String(body.description).trim() : existing.description,
      batchId: body.batchId !== undefined ? String(body.batchId) : existing.batchId,
      batchName: body.batchName !== undefined ? String(body.batchName) : existing.batchName,
      durationMinutes: body.durationMinutes !== undefined ? Math.max(1, Number(body.durationMinutes) || 15) : existing.durationMinutes,
      passPercentage: body.passPercentage !== undefined ? Math.min(100, Math.max(1, Number(body.passPercentage) || 60)) : existing.passPercentage,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
      questions: updatedQuestions,
      updatedAt: new Date().toISOString()
    };

    assessments[idx] = updated;
    localDb.saveCollection('assessments', assessments);
    res.json({ success: true, assessment: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update assessment: ' + err.message });
  }
});

// ── ADMIN & TRAINER: DELETE ASSESSMENT ──────────────────────────────────────
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const assessments = localDb.loadCollection('assessments') || [];
    const filtered = assessments.filter(a => String(a.id) !== String(id));
    if (filtered.length === assessments.length) {
      return res.status(404).json({ error: 'Assessment not found.' });
    }
    localDb.saveCollection('assessments', filtered);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete assessment: ' + err.message });
  }
});

// ── ADMIN & TRAINER: SUBMISSIONS FOR ONE ASSESSMENT ─────────────────────────
router.get('/:id/submissions', (req, res) => {
  try {
    const { id } = req.params;
    const submissions = localDb.loadCollection('assessment_submissions') || [];
    const filtered = submissions
      .filter(s => String(s.assessmentId) === String(id))
      .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
    res.json({ success: true, submissions: filtered });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load assessment submissions: ' + err.message });
  }
});

// ── STUDENT PORTAL FEED: ASSESSMENTS FOR STUDENT + ALL THEIR RESULTS ────────
router.get('/student/feed', (req, res) => {
  try {
    const normEmail = String(req.query.email || '').toLowerCase().trim();
    const batchId = String(req.query.batchId || '').trim();
    const batchName = String(req.query.batchName || '').trim();

    const assessments = localDb.loadCollection('assessments') || [];
    const submissions = localDb.loadCollection('assessment_submissions') || [];

    const mySubmissions = normEmail
      ? submissions.filter(s => String(s.studentEmail || '').toLowerCase().trim() === normEmail)
      : [];
    const subByAssessmentId = new Map(mySubmissions.map(s => [String(s.assessmentId), s]));

    const visibleAssessments = assessments
      .filter(a => {
        const alreadyDone = subByAssessmentId.has(String(a.id));
        if (alreadyDone) return true;
        if (a.isActive === false) return false;
        return matchesStudentBatch(a, batchId, batchName);
      })
      .map(a => {
        const mySub = subByAssessmentId.get(String(a.id)) || null;
        return {
          id: a.id,
          title: a.title,
          description: a.description,
          batchId: a.batchId,
          batchName: a.batchName,
          durationMinutes: a.durationMinutes,
          passPercentage: a.passPercentage,
          questionCount: (a.questions || []).length,
          questions: mySub ? [] : sanitizeQuestionsForStudent(a.questions),
          createdByName: a.createdByName,
          createdByRole: a.createdByRole,
          createdAt: a.createdAt,
          alreadyAttempted: Boolean(mySub),
          mySubmission: mySub
        };
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const results = [...mySubmissions].sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));

    res.json({
      success: true,
      assessments: visibleAssessments,
      results
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load student assessments: ' + err.message });
  }
});

// ── PUBLIC / LINK ROUTE: FETCH ASSESSMENT BY ID (CHECK 1-TIME ATTEMPT) ──────
router.get('/public/:id', (req, res) => {
  try {
    const { id } = req.params;
    const normEmail = String(req.query.email || '').toLowerCase().trim();

    const assessments = localDb.loadCollection('assessments') || [];
    const assessment = assessments.find(a => String(a.id) === String(id));
    if (!assessment) {
      return res.status(404).json({ error: 'Assessment not found or may have been removed.' });
    }

    let existingSub = null;
    let knownStudent = null;
    if (normEmail) {
      const submissions = localDb.loadCollection('assessment_submissions') || [];
      existingSub = submissions.find(
        s => String(s.assessmentId) === String(id) && String(s.studentEmail || '').toLowerCase().trim() === normEmail
      ) || null;

      const students = localDb.loadCollection('students') || [];
      const users = localDb.loadCollection('users') || [];
      knownStudent = students.find(s => String(s.email || '').toLowerCase().trim() === normEmail)
        || users.find(u => String(u.email || '').toLowerCase().trim() === normEmail)
        || null;
    }

    if (assessment.isActive === false && !existingSub) {
      return res.status(403).json({ error: 'This assessment is currently closed by your instructor.' });
    }

    res.json({
      success: true,
      assessment: {
        id: assessment.id,
        title: assessment.title,
        description: assessment.description,
        batchId: assessment.batchId,
        batchName: assessment.batchName,
        durationMinutes: assessment.durationMinutes,
        passPercentage: assessment.passPercentage,
        questionCount: (assessment.questions || []).length,
        questions: existingSub ? [] : sanitizeQuestionsForStudent(assessment.questions),
        createdByName: assessment.createdByName,
        createdByRole: assessment.createdByRole
      },
      alreadyAttempted: Boolean(existingSub),
      mySubmission: existingSub,
      studentProfile: knownStudent ? {
        name: knownStudent.name,
        email: knownStudent.email,
        batchName: knownStudent.batch_name || knownStudent.batch || ''
      } : null
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load assessment: ' + err.message });
  }
});

// ── SUBMIT ASSESSMENT (ONE-TIME ATTEMPT + GRADE + EMAIL RESULT) ─────────────
router.post('/:id/submit', async (req, res) => {
  try {
    const { id } = req.params;
    const { email, name, answers = {}, timeSpentSeconds = 0 } = req.body || {};

    const normEmail = String(email || '').toLowerCase().trim();
    if (!normEmail || !normEmail.includes('@')) {
      return res.status(400).json({ error: 'A valid student email ID is required to submit the assessment.' });
    }

    const assessments = localDb.loadCollection('assessments') || [];
    const assessment = assessments.find(a => String(a.id) === String(id));
    if (!assessment) {
      return res.status(404).json({ error: 'Assessment not found.' });
    }

    const submissions = localDb.loadCollection('assessment_submissions') || [];
    const existingSub = submissions.find(
      s => String(s.assessmentId) === String(id) && String(s.studentEmail || '').toLowerCase().trim() === normEmail
    );
    if (existingSub) {
      return res.status(409).json({
        error: 'You have already attended this assessment. Only one attempt is allowed.',
        alreadyAttempted: true,
        submission: existingSub
      });
    }

    const students = localDb.loadCollection('students') || [];
    const users = localDb.loadCollection('users') || [];
    const matchedStudent = students.find(s => String(s.email || '').toLowerCase().trim() === normEmail)
      || users.find(u => String(u.email || '').toLowerCase().trim() === normEmail);

    const studentName = String(name || matchedStudent?.name || normEmail.split('@')[0]).trim();
    const studentBatchName = matchedStudent?.batch_name || matchedStudent?.batch || assessment.batchName || 'Portal';
    const studentId = matchedStudent?.id || matchedStudent?.uid || normEmail;

    const questions = assessment.questions || [];
    let correctCount = 0;
    const answersReview = questions.map((q) => {
      const selectedIdx = answers[q.id] !== undefined && answers[q.id] !== null ? Number(answers[q.id]) : null;
      const correctIdx = Number(q.correctAnswer);
      const isCorrect = selectedIdx !== null && selectedIdx === correctIdx;
      if (isCorrect) correctCount += 1;

      return {
        questionId: q.id,
        prompt: q.prompt,
        options: q.options || [],
        selectedIndex: selectedIdx,
        selectedText: selectedIdx !== null && q.options?.[selectedIdx] !== undefined ? q.options[selectedIdx] : 'Not answered',
        correctIndex: correctIdx,
        correctText: q.options?.[correctIdx] !== undefined ? q.options[correctIdx] : '',
        isCorrect
      };
    });

    const totalQuestions = questions.length;
    const wrongCount = Math.max(0, totalQuestions - correctCount);
    const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const passPercentage = Number(assessment.passPercentage) || 60;
    const passed = scorePercent >= passPercentage;

    const subId = `asub_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const submission = {
      id: subId,
      assessmentId: assessment.id,
      assessmentTitle: assessment.title,
      batchId: assessment.batchId,
      batchName: assessment.batchName,
      studentId,
      studentName,
      studentEmail: normEmail,
      studentBatchName,
      correctCount,
      wrongCount,
      totalQuestions,
      scorePercent,
      passPercentage,
      passed,
      timeSpentSeconds: Number(timeSpentSeconds) || 0,
      answersReview,
      submittedAt: new Date().toISOString()
    };

    submissions.unshift(submission);
    localDb.saveCollection('assessment_submissions', submissions);

    const portalBaseUrl = resolvePortalBaseUrl(req);
    const mailResult = await sendAssessmentResultEmail({
      submission,
      assessment,
      portalBaseUrl
    });

    res.json({
      success: true,
      submission,
      emailSent: Boolean(mailResult?.sent)
    });
  } catch (err) {
    console.error('[Assessment] Submit error:', err);
    res.status(500).json({ error: 'Failed to submit assessment: ' + err.message });
  }
});

// POST /api/assessments/generate-questions
// Generate multiple-choice questions with correct answers via Groq API
router.post('/generate-questions', async (req, res) => {
  try {
    const { prompt, count = 5, apiKey, model } = req.body || {};
    const cleanPrompt = String(prompt || '').trim();
    if (!cleanPrompt) {
      return res.status(400).json({ error: 'Please enter a topic or prompt to generate questions.' });
    }

    const groqKey = String(apiKey || process.env.GROQ_API_KEY || '').trim();
    if (!groqKey) {
      return res.status(400).json({ error: 'Groq API key is required. Paste your gsk_... key or configure GROQ_API_KEY on the server.' });
    }

    const numQuestions = Math.min(Math.max(Number(count) || 5, 1), 30);
    const preferredModels = [
      String(model || '').trim(),
      String(process.env.GROQ_MODEL || '').trim(),
      'openai/gpt-oss-120b',
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-20b'
    ].filter(Boolean);

    // Discover active chat models on the provided Groq account so stale model IDs never fail
    let availableChatModels = [];
    try {
      const modelsRes = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${groqKey}` }
      });
      if (modelsRes.ok) {
        const modelsData = await modelsRes.json().catch(() => ({}));
        const excluded = /(whisper|orpheus|prompt-guard|guard|tts|stt)/i;
        availableChatModels = (Array.isArray(modelsData?.data) ? modelsData.data : [])
          .filter((m) => m?.active !== false && m?.id && !excluded.test(m.id))
          .map((m) => m.id);
      }
    } catch {
      // Proceed with preferred model list if discovery fails
    }

    let chosenModel = preferredModels.find((m) =>
      availableChatModels.length === 0 || availableChatModels.includes(m)
    ) || availableChatModels[0] || 'openai/gpt-oss-120b';

    const systemPrompt = [
      'You are an expert technical instructor generating multiple-choice assessment questions.',
      'Return ONLY valid JSON (no markdown, no explanation) with a top-level "questions" array.',
      `Generate exactly ${numQuestions} clear, unambiguous multiple-choice questions based on the user prompt.`,
      'Each item in "questions" must have:',
      '- "prompt": string (the question text)',
      '- "options": array of exactly 4 distinct answer strings (do NOT prefix with "A.", "B.", etc.)',
      '- "correctAnswer": integer index 0, 1, 2, or 3 indicating which option in "options" is correct',
      '- "topic": short string label for the subtopic'
    ].join(' ');

    const callGroqChat = async (targetModel, useJsonFormat = true) => {
      const payload = {
        model: targetModel,
        temperature: 0.4,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: cleanPrompt }
        ]
      };
      if (useJsonFormat) {
        payload.response_format = { type: 'json_object' };
      }
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`
        },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      return { res, json };
    };

    let { res: response, json: data } = await callGroqChat(chosenModel, true);

    // Retry without json_object response_format or with another discovered model if needed
    if (!response.ok) {
      const errMsg = String(data?.error?.message || '');
      if (/response_format|json_object/i.test(errMsg)) {
        ({ res: response, json: data } = await callGroqChat(chosenModel, false));
      } else if (/model|not exist|decommissioned|not found/i.test(errMsg) && availableChatModels.length > 0) {
        const fallbackModel = availableChatModels.find((m) => m !== chosenModel);
        if (fallbackModel) {
          chosenModel = fallbackModel;
          ({ res: response, json: data } = await callGroqChat(chosenModel, true));
        }
      }
    }

    if (!response.ok) {
      const msg = data?.error?.message || `Groq API request failed (${response.status})`;
      return res.status(response.status === 401 ? 401 : 400).json({ error: msg });
    }

    const rawContent = data?.choices?.[0]?.message?.content || '{}';
    let parsed;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      const cleaned = rawContent.replace(/```json|```/gi, '').trim();
      const match = cleaned.match(/\{[\s\S]*\}/);
      parsed = match ? JSON.parse(match[0]) : {};
    }

    const rawList = Array.isArray(parsed?.questions) ? parsed.questions : [];
    const letterMap = { A: 0, B: 1, C: 2, D: 3 };
    const questions = rawList
      .map((q, idx) => {
        const opts = Array.isArray(q?.options) ? q.options.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4) : [];
        while (opts.length < 4) opts.push(`Option ${String.fromCharCode(65 + opts.length)}`);

        let correctIdx = Number(q?.correctAnswer);
        if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx > 3) {
          const upper = String(q?.correctAnswer ?? '').trim().toUpperCase();
          if (upper in letterMap) {
            correctIdx = letterMap[upper];
          } else {
            const byText = opts.findIndex((o) => o.toLowerCase() === String(q?.correctAnswer ?? '').trim().toLowerCase());
            correctIdx = byText >= 0 ? byText : 0;
          }
        }

        return {
          id: `q_ai_${Date.now()}_${idx}_${crypto.randomBytes(2).toString('hex')}`,
          prompt: String(q?.prompt || q?.question || '').trim(),
          options: opts,
          correctAnswer: correctIdx,
          topic: String(q?.topic || '').trim() || 'AI Generated',
          marks: 1
        };
      })
      .filter((q) => q.prompt.length > 0);

    if (questions.length === 0) {
      return res.status(502).json({ error: 'Groq did not return any valid questions. Please refine your prompt and try again.' });
    }

    return res.json({ success: true, model: chosenModel, questions });
  } catch (err) {
    console.error('[Assessments] Groq generate error:', err);
    return res.status(500).json({ error: err.message || 'Failed to generate questions via Groq' });
  }
});

module.exports = router;
