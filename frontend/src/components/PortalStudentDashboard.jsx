import React, { useMemo } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Award,
  Play,
  PlayCircle,
  Sparkles,
  Clock,
  CheckCircle2,
  Lock,
  ArrowRight,
  Layers,
  GraduationCap,
  TrendingUp
} from 'lucide-react';
import { getAllWatchProgress } from '../utils/videoUtils';

const TRACK_ACCENTS = [
  { bg: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)', border: '#BFDBFE', color: '#1D4ED8', bar: '#2563EB' },
  { bg: 'linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%)', border: '#DDD6FE', color: '#6D28D9', bar: '#7C3AED' },
  { bg: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)', border: '#A7F3D0', color: '#047857', bar: '#059669' },
  { bg: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)', border: '#FDE68A', color: '#B45309', bar: '#D97706' }
];

/**
 * Tailored self-paced dashboard for Portal Students (Recorded Courses, Assessments & Internship Hub).
 * Intentionally excludes Live Class Attendance metrics and widgets.
 */
export default function PortalStudentDashboard({
  greetingText = 'Welcome Back',
  studentId = 'student',
  studentName = 'Student',
  studentEmail = '',
  studentBatchId = '',
  studentBatchName = '',
  studentCourseName = 'Data Science & AI',
  recordedClasses = [],
  playlists = [],
  courses = [],
  recentlyViewed = [],
  assessments = [],
  assessmentResults = [],
  studentDaysRemaining = 30,
  rawAccessExpiresAt = null,
  isMembershipExpired = false,
  isYearlyMember = false,
  hasInternshipHubAccess = false,
  isFreePortalUser = false,
  weeklyOfferPrice = 499,
  examEligibility = null,
  examConfig = null,
  onOpenTab,
  onSelectReplay,
  onOpenRenewal,
  onOpenExam
}) {
  const safeRecordings = Array.isArray(recordedClasses) ? recordedClasses : [];
  const safePlaylists = Array.isArray(playlists) ? playlists : [];
  const safeCourses = Array.isArray(courses) ? courses : [];
  const safeRecent = Array.isArray(recentlyViewed) ? recentlyViewed : [];
  const safeAssessments = Array.isArray(assessments) ? assessments : [];
  const safeResults = Array.isArray(assessmentResults) ? assessmentResults : [];

  const watchProgressMap = useMemo(() => getAllWatchProgress(studentId), [studentId]);

  // Build visible recorded course tracks matching RecordedClassesPage logic
  const courseTracks = useMemo(() => {
    const normBatchId = String(studentBatchId || '').trim().toLowerCase();
    const normBatchName = String(studentBatchName || '').trim().toLowerCase();
    const tracks = [];
    const seenIds = new Set();

    safePlaylists.forEach((pl) => {
      if (!pl || !pl.name) return;
      const plId = String(pl.id || pl.uid);
      const plBatchId = String(pl.batch_id || pl.batchId || '').trim().toLowerCase();
      const plBatchName = String(pl.batch_name || pl.batchName || '').trim().toLowerCase();
      const isBatchRestricted =
        pl.access_type === 'batch' || (plBatchId && plBatchId !== 'all' && pl.visibility !== 'everyone');

      if (isBatchRestricted) {
        const matchesBatch =
          (normBatchId && plBatchId === normBatchId) ||
          (normBatchName && plBatchName === normBatchName) ||
          (normBatchName && plBatchId === normBatchName);
        if (!matchesBatch) return;
      }

      const lessons = safeRecordings.filter((r) => {
        const rPlId = String(r.playlist_id || r.playlistId || '');
        const rBatchId = String(r.batch_id || r.batchId || '');
        const rPlName = String(r.playlist_name || r.playlistName || '').toLowerCase().trim();
        return rPlId === plId || rBatchId === plId || (rPlName && rPlName === pl.name.toLowerCase().trim());
      });

      let completed = 0;
      lessons.forEach((l) => {
        const prog = watchProgressMap[l.id || l.uid];
        if (prog?.completed || (prog?.progress && prog.progress >= 90)) completed += 1;
      });

      const pct = lessons.length > 0 ? Math.round((completed / lessons.length) * 100) : 0;
      seenIds.add(plId);
      tracks.push({
        id: plId,
        title: pl.name,
        category: pl.course_name || pl.category || 'Recorded Series',
        lessonCount: lessons.length,
        completedCount: completed,
        progress: pct,
        firstLesson: lessons[0] || null
      });
    });

    // Include standalone courses if playlists are fewer or empty
    safeCourses.forEach((c) => {
      if (!c) return;
      const cid = String(c.id || c.uid || c.title || c.name);
      const title = c.title || c.name;
      if (!title || seenIds.has(cid)) return;
      if (tracks.some((t) => t.title.toLowerCase() === title.toLowerCase())) return;
      const lessons = safeRecordings.filter((r) => {
        const rCid = String(r.course_id || r.courseId || '');
        const rSub = String(r.subject || r.courseName || r.category || '').toLowerCase().trim();
        return rCid === cid || (rSub && rSub === title.toLowerCase().trim());
      });
      tracks.push({
        id: cid,
        title,
        category: c.category || 'Course Track',
        lessonCount: lessons.length || Number(c.lessons_count) || 0,
        completedCount: 0,
        progress: Number(c.progress) || 0,
        firstLesson: lessons[0] || null
      });
    });

    if (tracks.length === 0) {
      return [
        { id: 'python', title: 'Python & Advanced Python', category: 'Core Programming', lessonCount: 0, completedCount: 0, progress: 0 },
        { id: 'ml', title: 'Machine Learning Mastery', category: 'Applied AI', lessonCount: 0, completedCount: 0, progress: 0 },
        { id: 'sql', title: 'SQL & Database Systems', category: 'Data Engineering', lessonCount: 0, completedCount: 0, progress: 0 }
      ];
    }

    return tracks;
  }, [safePlaylists, safeCourses, safeRecordings, studentBatchId, studentBatchName, watchProgressMap]);

  const totalLessonsCount = useMemo(() => {
    const trackSum = courseTracks.reduce((sum, t) => sum + (Number(t.lessonCount) || 0), 0);
    return Math.max(safeRecordings.length, trackSum);
  }, [safeRecordings.length, courseTracks]);

  const pendingAssessments = safeAssessments.filter((a) => !a.alreadyAttempted);
  const avgAssessmentScore = useMemo(() => {
    if (safeResults.length === 0) return null;
    const sum = safeResults.reduce((acc, r) => acc + (Number(r.scorePercent) || 0), 0);
    return Math.round(sum / safeResults.length);
  }, [safeResults]);

  const planBadge = isMembershipExpired
    ? { label: 'Plan Expired', bg: '#FEE2E2', color: '#B91C1C', border: '#FECACA' }
    : isYearlyMember
      ? { label: '1-Year Internship Pass', bg: '#EDE9FE', color: '#6D28D9', border: '#DDD6FE' }
      : isFreePortalUser
        ? { label: 'Free Portal Trial (2 Videos / Course)', bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' }
        : { label: 'Monthly Portal Access', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' };

  const kpiCards = [
    {
      label: 'Recorded Lessons',
      value: totalLessonsCount > 0 ? totalLessonsCount : `${courseTracks.length} Tracks`,
      subtext: isFreePortalUser ? 'First 2 videos unlocked per course' : '24/7 unlimited recorded streaming',
      icon: PlayCircle,
      accent: '#2563EB',
      softBg: '#EFF6FF',
      borderTint: '#DBEAFE',
      onClick: () => onOpenTab('recorded-classes-tab')
    },
    {
      label: 'Course Tracks',
      value: courseTracks.length,
      subtext: studentCourseName || 'Python, ML, SQL & Projects',
      icon: Layers,
      accent: '#7C3AED',
      softBg: '#F5F3FF',
      borderTint: '#EDE9FE',
      onClick: () => onOpenTab('recorded-classes-tab')
    },
    {
      label: 'Assessments & Results',
      value: `${safeResults.length} / ${safeAssessments.length}`,
      subtext: avgAssessmentScore !== null
        ? `Avg Score: ${avgAssessmentScore}%${pendingAssessments.length > 0 ? ` • ${pendingAssessments.length} pending` : ''}`
        : pendingAssessments.length > 0
          ? `${pendingAssessments.length} ready to attend`
          : 'No pending assessments',
      icon: ClipboardCheck,
      accent: '#059669',
      softBg: '#ECFDF5',
      borderTint: '#D1FAE5',
      onClick: () => onOpenTab('assessments-tab')
    },
    {
      label: 'Internship Hub',
      value: hasInternshipHubAccess ? 'Unlocked' : 'Locked',
      subtext: hasInternshipHubAccess
        ? 'Projects & interview vault active'
        : 'Upgrade to 1-Year Pass to unlock',
      icon: Award,
      accent: hasInternshipHubAccess ? '#059669' : '#D97706',
      softBg: hasInternshipHubAccess ? '#ECFDF5' : '#FFFBEB',
      borderTint: hasInternshipHubAccess ? '#D1FAE5' : '#FDE68A',
      onClick: () => onOpenTab('yearly-vault-tab')
    }
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* 1. HERO WELCOME BANNER */}
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #F4F7FF 52%, #EEF2FF 100%)',
          border: '1px solid #DBEAFE',
          borderRadius: 24,
          padding: '28px 32px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 24,
          boxShadow: '0 14px 36px rgba(37, 99, 235, 0.07)'
        }}
      >
        <div style={{ flex: '1 1 480px', position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11.5,
                fontWeight: 800,
                padding: '5px 13px',
                borderRadius: 999,
                background: planBadge.bg,
                color: planBadge.color,
                border: `1px solid ${planBadge.border}`
              }}
            >
              <GraduationCap size={14} /> {planBadge.label}
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11.5,
                fontWeight: 750,
                padding: '5px 12px',
                borderRadius: 999,
                background: '#FFFFFF',
                color: isMembershipExpired ? '#DC2626' : '#334155',
                border: '1px solid #CBD5E1'
              }}
            >
              <Clock size={12} />
              {isMembershipExpired
                ? 'Access Expired'
                : rawAccessExpiresAt
                  ? `${studentDaysRemaining} Days Left (till ${new Date(rawAccessExpiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`
                  : `${studentDaysRemaining} Days Active`}
            </span>
          </div>

          <h1 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 900, color: '#0F172A', letterSpacing: '-0.025em' }}>
            {greetingText}, {studentName}!
          </h1>
          <p style={{ margin: '0 0 22px', fontSize: 14, color: '#475569', lineHeight: 1.6, maxWidth: 620 }}>
            Welcome to your <strong>Self-Paced Recorded Learning Portal</strong>. Stream HD course recordings anytime, attend batch assessments, and build job-ready projects at your own pace.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              onClick={() => onOpenTab('recorded-classes-tab')}
              style={{
                background: 'linear-gradient(135deg, #2563EB 0%, #4F46E5 100%)',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 12,
                padding: '12px 22px',
                fontSize: 13.5,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 8px 20px rgba(37, 99, 235, 0.28)'
              }}
            >
              <Play size={14} fill="#FFFFFF" /> Watch Recorded Courses
            </button>

            <button
              type="button"
              onClick={() => onOpenTab('assessments-tab')}
              style={{
                background: '#FFFFFF',
                color: '#0F172A',
                border: '1.5px solid #CBD5E1',
                borderRadius: 12,
                padding: '11px 18px',
                fontSize: 13.5,
                fontWeight: 750,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <ClipboardCheck size={15} color="#2563EB" /> Assessments &amp; Results
            </button>

            {!isYearlyMember && (
              <button
                type="button"
                onClick={onOpenRenewal}
                style={{
                  background: '#F5F3FF',
                  color: '#6D28D9',
                  border: '1.5px solid #DDD6FE',
                  borderRadius: 12,
                  padding: '11px 18px',
                  fontSize: 13.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <Sparkles size={14} /> Upgrade Plan
              </button>
            )}
          </div>
        </div>

        {/* Right Account & Progress Summary Card */}
        <div
          style={{
            flex: '0 1 295px',
            background: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(8px)',
            border: '1px solid #E2E8F0',
            borderRadius: 18,
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 850, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Portal Account
            </span>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#059669', background: '#ECFDF5', padding: '2px 8px', borderRadius: 999 }}>
              ● Active
            </span>
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 850, color: '#0F172A' }}>{studentName}</div>
            <div style={{ fontSize: 12, color: '#64748B', wordBreak: 'break-word' }}>{studentEmail}</div>
          </div>
          <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span style={{ color: '#64748B', fontWeight: 600 }}>Learning Mode</span>
              <span style={{ color: '#2563EB', fontWeight: 800 }}>Recorded Self-Paced</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span style={{ color: '#64748B', fontWeight: 600 }}>Internship Hub</span>
              <span style={{ color: hasInternshipHubAccess ? '#059669' : '#D97706', fontWeight: 800 }}>
                {hasInternshipHubAccess ? '✓ Active' : 'Locked'}
              </span>
            </div>
            {avgAssessmentScore !== null && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span style={{ color: '#64748B', fontWeight: 600 }}>Assessment Avg</span>
                <span style={{ color: '#0F172A', fontWeight: 850 }}>{avgAssessmentScore}%</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. 4 KPI STAT CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              style={{
                background: '#FFFFFF',
                border: `1px solid ${card.borderTint}`,
                borderRadius: 18,
                padding: '18px 20px',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                boxShadow: '0 6px 18px rgba(15, 23, 42, 0.03)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span style={{ fontSize: 12.5, fontWeight: 750, color: '#64748B' }}>{card.label}</span>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    background: card.softBg,
                    color: card.accent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Icon size={19} />
                </div>
              </div>
              <div style={{ fontSize: 27, fontWeight: 900, color: '#0F172A', lineHeight: 1.1 }}>
                {card.value}
              </div>
              <div style={{ fontSize: 12, color: '#64748B', fontWeight: 600 }}>
                {card.subtext}
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. MAIN WORKSPACE GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20, alignItems: 'stretch' }}>
        {/* LEFT: RECORDED COURSE TRACKS + CONTINUE WATCHING */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: 22,
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            boxShadow: '0 6px 22px rgba(15, 23, 42, 0.04)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 17.5, fontWeight: 850, color: '#0F172A' }}>
                Your Recorded Courses
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748B' }}>
                Choose a course track to start or resume watching HD sessions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTab('recorded-classes-tab')}
              style={{
                background: '#EFF6FF',
                color: '#2563EB',
                border: '1px solid #DBEAFE',
                borderRadius: 10,
                padding: '7px 13px',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                flexShrink: 0
              }}
            >
              All Courses <ArrowRight size={13} />
            </button>
          </div>

          {isFreePortalUser && (
            <div
              style={{
                background: '#ECFDF5',
                border: '1px solid #A7F3D0',
                color: '#065F46',
                borderRadius: 12,
                padding: '10px 14px',
                fontSize: 12.5,
                fontWeight: 600,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8
              }}
            >
              <span>Free Trial: First 2 recorded videos in Python, ML &amp; SQL are unlocked.</span>
              <button
                type="button"
                onClick={onOpenRenewal}
                style={{
                  background: '#059669',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  padding: '5px 11px',
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                Unlock All Videos →
              </button>
            </div>
          )}

          {/* Course Cards Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {courseTracks.slice(0, 6).map((track, idx) => {
              const theme = TRACK_ACCENTS[idx % TRACK_ACCENTS.length];
              return (
                <div
                  key={track.id}
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: 16,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          background: theme.bg,
                          border: `1px solid ${theme.border}`,
                          color: theme.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <BookOpen size={17} />
                      </div>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          color: theme.color,
                          background: '#FFFFFF',
                          border: `1px solid ${theme.border}`,
                          padding: '2px 8px',
                          borderRadius: 999
                        }}
                      >
                        {track.lessonCount > 0 ? `${track.lessonCount} Lessons` : 'Recorded'}
                      </span>
                    </div>

                    <div style={{ fontSize: 14.5, fontWeight: 850, color: '#0F172A', marginBottom: 3, lineHeight: 1.3 }}>
                      {track.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>
                      {track.category}
                    </div>
                  </div>

                  <div>
                    {track.lessonCount > 0 && (
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: '#64748B', marginBottom: 4 }}>
                          <span>Progress</span>
                          <span>{track.progress}%</span>
                        </div>
                        <div style={{ height: 5, background: '#E2E8F0', borderRadius: 999, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${track.progress}%`, background: theme.bar, borderRadius: 999 }} />
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (track.firstLesson && onSelectReplay) {
                          onSelectReplay({
                            ...track.firstLesson,
                            courseId: track.id
                          });
                        } else {
                          onOpenTab('recorded-classes-tab');
                        }
                      }}
                      style={{
                        width: '100%',
                        background: '#FFFFFF',
                        color: '#1E293B',
                        border: '1px solid #CBD5E1',
                        borderRadius: 9,
                        padding: '8px 12px',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6
                      }}
                    >
                      <Play size={12} fill="#2563EB" color="#2563EB" /> Open Course
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recently Watched Strip (if any) */}
          {safeRecent.length > 0 && (
            <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>
                Recently Watched
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {safeRecent.slice(0, 2).map((lesson, idx) => (
                  <div
                    key={lesson.id || idx}
                    style={{
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: 11,
                      padding: '10px 13px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 750, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {lesson.title || lesson.lessonTitle || 'Recorded Lesson'}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>
                        {lesson.courseTitle || lesson.courseName || 'Recorded Course'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => (onSelectReplay ? onSelectReplay(lesson) : onOpenTab('recorded-classes-tab'))}
                      style={{
                        background: '#EFF6FF',
                        color: '#2563EB',
                        border: 'none',
                        borderRadius: 8,
                        padding: '6px 11px',
                        fontSize: 11.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                    >
                      Resume →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: ASSESSMENTS + INTERNSHIP HUB */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Batch Assessments Card */}
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: 22,
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              boxShadow: '0 6px 22px rgba(15, 23, 42, 0.04)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 9, background: '#EFF6FF', color: '#2563EB',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <TrendingUp size={16} />
                </div>
                <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 850, color: '#0F172A' }}>
                  Assessments &amp; Results
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenTab('assessments-tab')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563EB',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                View All →
              </button>
            </div>

            {pendingAssessments.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {pendingAssessments.slice(0, 2).map((asm) => (
                  <div
                    key={asm.id}
                    style={{
                      background: '#FFFBEB',
                      border: '1px solid #FDE68A',
                      borderRadius: 12,
                      padding: '11px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>{asm.title}</div>
                      <div style={{ fontSize: 11.5, color: '#92400E', fontWeight: 600 }}>
                        {asm.questionCount || 0} Questions • {asm.durationMinutes || 15} mins
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenTab('assessments-tab')}
                      style={{
                        background: '#2563EB',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: 8,
                        padding: '6px 13px',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      Attend
                    </button>
                  </div>
                ))}
              </div>
            )}

            {safeResults.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {safeResults.slice(0, 3).map((resItem) => {
                  const wrong = resItem.wrongCount ?? Math.max(0, (resItem.totalQuestions || 0) - (resItem.correctCount || 0));
                  return (
                    <div
                      key={resItem.id}
                      style={{
                        background: resItem.passed ? '#ECFDF5' : '#F8FAFC',
                        border: `1px solid ${resItem.passed ? '#A7F3D0' : '#E2E8F0'}`,
                        borderRadius: 13,
                        padding: '12px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                          {resItem.assessmentTitle}
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 700, marginTop: 3, display: 'flex', gap: 10 }}>
                          <span style={{ color: '#16A34A' }}>✓ {resItem.correctCount} Correct</span>
                          <span style={{ color: '#DC2626' }}>✕ {wrong} Wrong</span>
                        </div>
                      </div>
                      <div style={{
                        fontSize: 19,
                        fontWeight: 900,
                        color: resItem.passed ? '#059669' : '#2563EB'
                      }}>
                        {resItem.scorePercent}%
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : pendingAssessments.length === 0 ? (
              <div style={{ background: '#F8FAFC', borderRadius: 12, padding: 16, fontSize: 12.5, color: '#64748B', textAlign: 'center' }}>
                No assessments assigned yet. Batch assessments will appear here automatically.
              </div>
            ) : null}
          </div>

          {/* Internship Hub & Subscription Card */}
          <div
            style={{
              flex: 1,
              background: hasInternshipHubAccess
                ? 'linear-gradient(135deg, #ECFDF5 0%, #F0FDFA 100%)'
                : 'linear-gradient(135deg, #F5F3FF 0%, #EFF6FF 100%)',
              border: `1px solid ${hasInternshipHubAccess ? '#A7F3D0' : '#DDD6FE'}`,
              borderRadius: 22,
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                {hasInternshipHubAccess ? <CheckCircle2 size={22} color="#059669" /> : <Lock size={20} color="#6D28D9" />}
                <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 850, color: '#0F172A' }}>
                  {hasInternshipHubAccess ? 'Internship Hub Active' : 'Unlock 1-Year Internship Hub'}
                </h3>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: '#475569', lineHeight: 1.55 }}>
                {hasInternshipHubAccess
                  ? 'Full access enabled for real-world portfolio projects, resume builder, and interview preparation kits.'
                  : `Renew Monthly at ₹${weeklyOfferPrice}/mo, or unlock the 1-Year Internship Hub via the Qualifying Exam or ₹9,999 Yearly Plan.`}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {['Industry Projects', 'Resume Builder', 'Interview Kit'].map((tag) => (
                  <span
                    key={tag}
                    style={{
                      fontSize: 11,
                      fontWeight: 750,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.85)',
                      color: hasInternshipHubAccess ? '#047857' : '#5B21B6',
                      border: `1px solid ${hasInternshipHubAccess ? '#A7F3D0' : '#DDD6FE'}`
                    }}
                  >
                    ✓ {tag}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                onClick={() => onOpenTab('yearly-vault-tab')}
                style={{
                  background: hasInternshipHubAccess ? '#059669' : '#6D28D9',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 10,
                  padding: '10px 16px',
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {hasInternshipHubAccess ? 'Open Internship Hub →' : 'Preview Internship Hub'}
              </button>
              {!hasInternshipHubAccess && onOpenExam && (
                <button
                  type="button"
                  onClick={onOpenExam}
                  style={{
                    background: '#FFFFFF',
                    color: '#6D28D9',
                    border: '1px solid #DDD6FE',
                    borderRadius: 10,
                    padding: '10px 16px',
                    fontSize: 13,
                    fontWeight: 750,
                    cursor: 'pointer'
                  }}
                >
                  {examEligibility?.hasPassed
                    ? 'Activate 1-Year Pass'
                    : `Take ${examConfig?.courseName || 'Qualifying'} Exam`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
