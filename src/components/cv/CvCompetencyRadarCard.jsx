import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Calendar,
  RefreshCw,
  FileSearch,
  Info,
} from 'lucide-react';
import haptics from '../../utils/haptics';

const INDICATOR_ORDER = [
  'Technical Skills',
  'Work Experience',
  'Education',
  'Problem Solving',
  'Communication Evidence',
  'Leadership Evidence',
];

function buildFallbackDisplay(cv) {
  const facts = cv?.extracted_facts || {};
  const skillsInfo = cv?.skills_analysis || {};
  const matched = Array.isArray(skillsInfo.matchedSkills) ? skillsInfo.matchedSkills : [];
  const tech = Array.isArray(facts.technicalSkills) ? facts.technicalSkills : [];
  const soft = Array.isArray(facts.softSkills) ? facts.softSkills : [];
  const exp = Array.isArray(facts.experience) ? facts.experience : [];
  const edu = Array.isArray(facts.education) ? facts.education : [];
  const certs = Array.isArray(facts.certifications) ? facts.certifications : [];
  const projects = Array.isArray(facts.projects) ? facts.projects : [];
  const matchScore = Number(cv?.match_score ?? 0);

  const combinedText = [
    facts.summary || '',
    cv?.previewText || '',
    ...soft,
    ...exp,
    ...projects,
    ...certs,
  ]
    .join(' ')
    .toLowerCase();

  const commMatches = combinedText.match(
    /komunikasi|presentasi|kolaborasi|stakeholder|dokumentasi|workshop|diskusi|negosiasi|klien|client|mentoring|scrum|agile|demo|onboarding|standup|communication|presentation|collaborat/gi
  ) || [];
  const uniqueCommCount = new Set(commMatches.map((w) => w.toLowerCase())).size;

  const leadMatches = combinedText.match(
    /memimpin|pimpin|leader|lead|ketua|manajer|manager|koordinator|mengoordinasikan|mengelola|mentor|head of|supervisor|code review|membimbing|prioritas|project manager|tech lead|owner/gi
  ) || [];
  const uniqueLeadCount = new Set(leadMatches.map((w) => w.toLowerCase())).size;

  const hasProblemSolving =
    projects.length > 0 ||
    /optim|mengatas|solus|troubleshoot|debug|refactor|meningkat|performa|efisien|scalable|arsitektur|bug|latency|problem|solve/i.test(
      combinedText
    );

  const items = [
    matched.length > 0 || tech.length > 0
      ? {
          name: 'Technical Skills',
          score: Math.min(100, matched.length > 0 ? 50 + matched.length * 10 : 35 + tech.length * 9),
          evidenceStatus: 'sufficient',
          summary: `Detected ${matched.length || tech.length} technical skill(s) in CV.`,
        }
      : {
          name: 'Technical Skills',
          score: null,
          evidenceStatus: 'insufficient',
          summary: 'Insufficient evidence in CV.',
        },
    exp.length > 0
      ? {
          name: 'Work Experience',
          score: Math.min(95, 50 + exp.length * 18),
          evidenceStatus: 'sufficient',
          summary: skillsInfo.experienceMatchExplanation || 'Relevant work experience found in CV.',
        }
      : {
          name: 'Work Experience',
          score: null,
          evidenceStatus: 'insufficient',
          summary: 'Insufficient evidence in CV.',
        },
    edu.length > 0
      ? {
          name: 'Education',
          score: Math.min(95, 68 + (certs.length > 0 ? 15 : 0)),
          evidenceStatus: 'sufficient',
          summary: skillsInfo.educationMatchExplanation || 'Relevant educational background.',
        }
      : {
          name: 'Education',
          score: null,
          evidenceStatus: 'insufficient',
          summary: 'Insufficient evidence in CV.',
        },
    hasProblemSolving
      ? {
          name: 'Problem Solving',
          score: Math.min(92, Math.max(55, Math.round(matchScore * 0.85))),
          evidenceStatus: 'sufficient',
          summary: 'Evidence from completed projects or optimization achievements in CV.',
        }
      : {
          name: 'Problem Solving',
          score: null,
          evidenceStatus: 'insufficient',
          summary: 'Insufficient evidence in CV.',
        },
    uniqueCommCount > 0
      ? {
          name: 'Communication Evidence',
          score: Math.min(92, Math.max(60, 56 + uniqueCommCount * 7)),
          evidenceStatus: 'sufficient',
          summary: `Evidence of communication, collaboration, documentation, or presentation found in CV (${uniqueCommCount} signal(s)).`,
        }
      : {
          name: 'Communication Evidence',
          score: null,
          evidenceStatus: 'insufficient',
          summary: 'Insufficient evidence in CV.',
        },
    uniqueLeadCount > 0
      ? {
          name: 'Leadership Evidence',
          score: Math.min(92, Math.max(58, 55 + uniqueLeadCount * 8)),
          evidenceStatus: 'sufficient',
          summary: `Evidence of team coordination, mentoring, or leadership responsibility found in CV (${uniqueLeadCount} signal(s)).`,
        }
      : {
          name: 'Leadership Evidence',
          score: null,
          evidenceStatus: 'insufficient',
          summary: 'Insufficient evidence in CV.',
        },
  ];

  const scored = items.filter((i) => i.evidenceStatus === 'sufficient' && typeof i.score === 'number');
  const overallScore =
    scored.length > 0
      ? Math.round(scored.reduce((s, i) => s + i.score, 0) / scored.length)
      : null;

  return {
    overallScore,
    competencies: items,
    lastAnalyzedAt: cv?.analyzed_at || null,
  };
}

export default function CvCompetencyRadarCard({
  cv,
  loading = false,
  error = '',
  onRetry,
  onOpenAnalyzer,
  showHeaderButton = true,
  className = '',
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const analysis = useMemo(() => {
    if (!cv) return null;
    const stored = cv?.skills_analysis?.cvCompetencyAnalysis;
    if (stored && Array.isArray(stored.competencies) && stored.competencies.length > 0) {
      const byName = new Map(
        stored.competencies.map((c) => [String(c.name || '').toLowerCase(), c])
      );
      const ordered = INDICATOR_ORDER.map((name) => {
        const hit = byName.get(name.toLowerCase());
        if (!hit) {
          return {
            name,
            score: null,
            evidenceStatus: 'insufficient',
            summary: 'Insufficient evidence in CV.',
          };
        }
        const insufficient =
          hit.evidenceStatus === 'insufficient' || hit.score === null || hit.score === undefined;
        return {
          name,
          score: insufficient ? null : Math.max(0, Math.min(100, Math.round(Number(hit.score)))),
          evidenceStatus: insufficient ? 'insufficient' : 'sufficient',
          summary: hit.summary || (insufficient ? 'Insufficient evidence in CV.' : ''),
        };
      });
      const scored = ordered.filter((c) => c.evidenceStatus === 'sufficient' && c.score !== null);
      const overallScore =
        stored.overallScore !== undefined && stored.overallScore !== null
          ? Math.round(Number(stored.overallScore))
          : scored.length > 0
            ? Math.round(scored.reduce((sum, c) => sum + c.score, 0) / scored.length)
            : null;
      return {
        overallScore,
        competencies: ordered,
        lastAnalyzedAt: stored.lastAnalyzedAt || cv.analyzed_at || null,
      };
    }
    return buildFallbackDisplay(cv);
  }, [cv]);

  // Loading state
  if (loading) {
    return (
      <section className={`surface-card p-5 sm:p-6 space-y-4 ${className}`} aria-busy="true">
        <div className="space-y-2 animate-pulse">
          <div className="h-4 w-44 rounded bg-[var(--md-surface-container-highest)]" />
          <div className="h-3 w-72 rounded bg-[var(--md-surface-container)]" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center animate-pulse">
          <div className="lg:col-span-6 h-64 rounded-2xl bg-[var(--md-surface-container)]" />
          <div className="lg:col-span-6 space-y-3">
            <div className="h-20 rounded-2xl bg-[var(--md-surface-container)]" />
            <div className="h-20 rounded-2xl bg-[var(--md-surface-container)]" />
            <div className="h-16 rounded-2xl bg-[var(--md-surface-container)]" />
          </div>
        </div>
      </section>
    );
  }

  // Error state
  if (error) {
    return (
      <section className={`surface-card p-5 sm:p-6 ${className}`} role="alert">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] flex items-center justify-center shrink-0">
              <AlertTriangle size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                CV Competency Analysis
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1 m-0">{error}</p>
            </div>
          </div>
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn-secondary text-xs px-4">
              <RefreshCw size={14} aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  // Empty state (no CV uploaded/analyzed yet)
  if (!cv || !analysis) {
    return (
      <section className={`surface-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 ${className}`}>
        <div className="flex items-start gap-4 min-w-0">
          <span
            className="w-12 h-12 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <FileSearch size={22} />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] m-0">
              CV Competency Analysis
            </h2>
            <p className="text-xs text-[var(--text-muted)] m-0">
              AI-powered competency assessment based on your uploaded CV.
            </p>
            <p className="text-sm text-[var(--text-secondary)] pt-1 m-0 leading-relaxed">
              Unggah dan analisis CV Anda untuk melihat Radar Chart 6 indikator kompetensi (Technical Skills, Work Experience, Education, Problem Solving, Communication Evidence, dan Leadership Evidence).
            </p>
          </div>
        </div>
        {showHeaderButton && onOpenAnalyzer && (
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onOpenAnalyzer();
            }}
            className="btn-primary text-xs px-5 shrink-0"
          >
            <span>Analisis CV Sekarang</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </section>
    );
  }

  const { competencies, overallScore, lastAnalyzedAt } = analysis;
  const sufficientList = competencies.filter(
    (c) => c.evidenceStatus === 'sufficient' && c.score !== null
  );
  const insufficientList = competencies.filter((c) => c.evidenceStatus === 'insufficient');

  const topStrengths = [...sufficientList].sort((a, b) => b.score - a.score).slice(0, 3);
  const areasToImprove = [...sufficientList]
    .sort((a, b) => a.score - b.score)
    .slice(0, 3);

  const formattedDate = lastAnalyzedAt
    ? new Date(lastAnalyzedAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '-';

  // Radar Chart geometry (6 axes, 0-100 scale, 4 levels: 25/50/75/100)
  const rSize = 360;
  const rCx = rSize / 2;
  const rCy = rSize / 2;
  const rMax = 108;
  const rLevels = [25, 50, 75, 100];
  const rCount = competencies.length;

  const getPoint = (idx, val) => {
    const angle = (Math.PI * 2 * idx) / rCount - Math.PI / 2;
    const rad = (Math.max(0, Math.min(100, val)) / 100) * rMax;
    return { x: rCx + rad * Math.cos(angle), y: rCy + rad * Math.sin(angle) };
  };

  const getLabelPoint = (idx) => {
    const angle = (Math.PI * 2 * idx) / rCount - Math.PI / 2;
    const rad = rMax + 34;
    return { x: rCx + rad * Math.cos(angle), y: rCy + rad * Math.sin(angle) };
  };

  // Polygon only stretches to scored axes; insufficient evidence stays at center (0 visually marked dashed)
  const polygonPoints = competencies
    .map((c, i) => {
      const val = c.evidenceStatus === 'sufficient' && c.score !== null ? c.score : 0;
      const p = getPoint(i, val);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const hoveredItem = hoveredIdx !== null ? competencies[hoveredIdx] : null;

  return (
    <section className={`surface-card p-5 sm:p-6 space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-primary)]">
            <Sparkles size={14} aria-hidden="true" />
            <span>AI Evaluation</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)] m-0 mt-0.5">
            CV Competency Analysis
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] m-0 mt-1">
            AI-powered competency assessment based on your uploaded CV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--md-surface-container)] border border-[var(--card-border)] text-[var(--text-secondary)]">
            <Calendar size={13} aria-hidden="true" />
            <span>Last Analysis: {formattedDate}</span>
          </span>
          {showHeaderButton && onOpenAnalyzer && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenAnalyzer();
              }}
              className="btn-tonal text-xs px-4 shrink-0"
            >
              <span>Kelola / Analisis Ulang CV</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: 6-Axis Radar Chart + Dynamic Tooltip */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center relative">
          <svg
            viewBox={`0 0 ${rSize} ${rSize}`}
            className="w-full max-w-[390px] h-auto overflow-visible"
            role="img"
            aria-label="CV Competency Analysis Radar Chart with 6 indicators"
          >
            {rLevels.map((lv) => {
              const pts = competencies
                .map((_, i) => {
                  const p = getPoint(i, lv);
                  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                })
                .join(' ');
              return (
                <polygon
                  key={lv}
                  points={pts}
                  fill="none"
                  stroke="var(--card-border)"
                  strokeWidth={lv === 100 ? 1.2 : 0.8}
                  strokeDasharray={lv === 100 ? undefined : '3 3'}
                />
              );
            })}

            {competencies.map((c, i) => {
              const end = getPoint(i, 100);
              return (
                <line
                  key={c.name}
                  x1={rCx}
                  y1={rCy}
                  x2={end.x}
                  y2={end.y}
                  stroke="var(--card-border)"
                  strokeWidth="0.9"
                />
              );
            })}

            {rLevels.map((lv) => (
              <text
                key={`lv-${lv}`}
                x={rCx + 5}
                y={rCy - (lv / 100) * rMax + 3}
                fontSize="9"
                fill="var(--text-muted)"
              >
                {lv}
              </text>
            ))}

            <polygon
              points={polygonPoints}
              fill="#2563EB"
              fillOpacity="0.14"
              stroke="#2563EB"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {competencies.map((c, i) => {
              const isInsufficient = c.evidenceStatus === 'insufficient' || c.score === null;
              const p = getPoint(i, isInsufficient ? 0 : c.score);
              const isHovered = hoveredIdx === i;
              return (
                <g
                  key={`dot-${c.name}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 6 : 4}
                    fill={isInsufficient ? 'var(--card-bg)' : '#2563EB'}
                    stroke={isInsufficient ? '#94a3b8' : 'var(--card-bg)'}
                    strokeWidth={isInsufficient ? 2 : 1.6}
                    strokeDasharray={isInsufficient ? '2 2' : undefined}
                    pointerEvents="none"
                  >
                    <title>
                      {isInsufficient
                        ? `${c.name}: Insufficient Evidence`
                        : `${c.name}: ${c.score}/100 — ${c.summary}`}
                    </title>
                  </circle>
                </g>
              );
            })}

            {competencies.map((c, i) => {
              const lp = getLabelPoint(i);
              const anchor =
                Math.abs(lp.x - rCx) < 12 ? 'middle' : lp.x > rCx ? 'start' : 'end';
              const isInsufficient = c.evidenceStatus === 'insufficient' || c.score === null;
              const words = c.name.split(' ');
              const line1 = words.length > 2 ? words.slice(0, 2).join(' ') : words[0];
              const line2 = words.length > 2 ? words.slice(2).join(' ') : words.slice(1).join(' ');

              return (
                <g
                  key={`lbl-${c.name}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <text
                    x={lp.x}
                    y={lp.y - (line2 ? 4 : -3)}
                    textAnchor={anchor}
                    fontSize="10.5"
                    fontWeight="600"
                    fill={hoveredIdx === i ? '#2563EB' : isInsufficient ? 'var(--text-muted)' : 'var(--text-primary)'}
                  >
                    {line1}
                  </text>
                  {line2 && (
                    <text
                      x={lp.x}
                      y={lp.y + 9}
                      textAnchor={anchor}
                      fontSize="10.5"
                      fontWeight="600"
                      fill={hoveredIdx === i ? '#2563EB' : isInsufficient ? 'var(--text-muted)' : 'var(--text-primary)'}
                    >
                      {line2}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Interactive Hover Tooltip Box (fixed height prevents SVG layout shift / jitter) */}
          <div className="w-full max-w-sm mt-2 h-[72px] overflow-hidden px-3.5 py-2.5 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)] text-xs flex items-start gap-2">
            <Info size={14} className="text-[var(--md-primary)] shrink-0 mt-0.5" aria-hidden="true" />
            {hoveredItem ? (
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <span className="truncate">{hoveredItem.name}</span>
                  <span
                    className={`tabular-nums px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                      hoveredItem.evidenceStatus === 'insufficient'
                        ? 'bg-slate-500/15 text-[var(--text-secondary)]'
                        : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {hoveredItem.evidenceStatus === 'insufficient'
                      ? 'Insufficient Evidence'
                      : `${hoveredItem.score}/100`}
                  </span>
                </div>
                <p className="text-[var(--text-secondary)] m-0 mt-0.5 leading-snug line-clamp-2">
                  {hoveredItem.summary}
                </p>
              </div>
            ) : (
              <span className="text-[var(--text-muted)] leading-snug">
                Arahkan kursor ke titik atau label indikator untuk melihat skor dan bukti analisis AI.
              </span>
            )}
          </div>
        </div>

        {/* Right: Overall Score + Strengths + Areas to Improve + Summary */}
        <div className="lg:col-span-6 space-y-4">
          {/* Overall Competency Score */}
          <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[var(--text-muted)]">
                Overall Competency Score
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                Rata-rata dari {sufficientList.length} indikator dengan bukti memadai
              </div>
            </div>
            <div className="tabular-nums text-right shrink-0">
              {overallScore !== null ? (
                <>
                  <span className="font-display text-3xl font-bold text-[var(--md-primary)]">
                    {overallScore}
                  </span>
                  <span className="text-xs font-medium text-[var(--text-muted)]">/100</span>
                </>
              ) : (
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  Insufficient Evidence
                </span>
              )}
            </div>
          </div>

          {/* 6 Indicator Score List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {competencies.map((c, idx) => {
              const isInsufficient = c.evidenceStatus === 'insufficient' || c.score === null;
              return (
                <div
                  key={c.name}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors ${
                    hoveredIdx === idx
                      ? 'bg-[var(--md-primary-container)]/35 border-[var(--md-primary)]/40'
                      : 'bg-[var(--card-bg)] border-[var(--card-border)]'
                  }`}
                >
                  <span className="font-medium text-[var(--text-primary)] truncate">{c.name}</span>
                  {isInsufficient ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-500/15 text-[var(--text-muted)] shrink-0">
                      Insufficient
                    </span>
                  ) : (
                    <span className="tabular-nums font-bold text-[var(--md-primary)] shrink-0">
                      {c.score}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Top Strengths & Areas to Improve */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-2">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>Top Strengths</span>
              </div>
              {topStrengths.length > 0 ? (
                <ul className="m-0 p-0 list-none space-y-1.5 text-xs">
                  {topStrengths.map((s) => (
                    <li key={s.name} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-primary)] truncate">{s.name}</span>
                      <span className="tabular-nums font-semibold text-emerald-700 dark:text-emerald-300">
                        {s.score}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-[var(--text-muted)]">Insufficient Evidence</div>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-2">
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle size={14} aria-hidden="true" />
                <span>Areas to Improve</span>
              </div>
              {areasToImprove.length > 0 ? (
                <ul className="m-0 p-0 list-none space-y-1.5 text-xs">
                  {areasToImprove.map((a) => (
                    <li key={a.name} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-primary)] truncate">{a.name}</span>
                      <span className="tabular-nums font-semibold text-amber-700 dark:text-amber-300">
                        {a.score}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-[var(--text-muted)]">No scored gaps yet</div>
              )}
              {insufficientList.length > 0 && (
                <div className="pt-1.5 border-t border-[var(--card-border)] text-[10.5px] text-[var(--text-muted)]">
                  Insufficient Evidence: {insufficientList.map((i) => i.name).join(', ')}
                </div>
              )}
            </div>
          </div>

          {/* AI Analysis Summary */}
          {cv.ai_explanation && (
            <div className="p-3.5 rounded-2xl bg-[var(--md-primary-container)]/35 border border-[var(--md-primary)]/20 space-y-1">
              <div className="text-xs font-semibold text-[var(--md-primary)]">
                AI Analysis Summary
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                {cv.ai_explanation}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
