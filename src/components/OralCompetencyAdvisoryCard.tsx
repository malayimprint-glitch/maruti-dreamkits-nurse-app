import { AlertTriangle, CheckCircle2, FileText, ShieldCheck, Sparkles, Stethoscope } from 'lucide-react';
import { useLanguage } from '@/context/language-context';

export interface OralScenarioBreakdown {
  id: 'oral_suctioning' | 'oral_catheter' | 'oral_ryles_tube' | string;
  title: string;
  covered_steps: string[];
  missed_critical_steps: string[];
  advisory_score: number;
  reviewer_summary: string;
}

export interface OralCompetencyRecord {
  transcripts?: {
    oral_suctioning?: string;
    oral_catheter?: string;
    oral_ryles_tube?: string;
    [key: string]: string | undefined;
  };
  language?: 'en' | 'hi';
  saved_at?: string;
  evaluated_at?: string;
  advisory_label?: string;
  covered_steps?: string[];
  missed_critical_steps?: string[];
  advisory_score?: number;
  reviewer_summary?: string;
  scenarios?: OralScenarioBreakdown[];
}

const SCENARIO_TITLES: Record<string, string> = {
  oral_suctioning: '1. Suctioning Procedure',
  oral_catheter: '2. Urinary Catheter Insertion & Care',
  oral_ryles_tube: '3. Ryles / NG Tube Feeding',
};

interface OralCompetencyAdvisoryCardProps {
  oral: OralCompetencyRecord | null | undefined;
  compact?: boolean;
  showTranscripts?: boolean;
}

export function OralCompetencyAdvisoryCard({
  oral,
  compact = false,
  showTranscripts = true,
}: OralCompetencyAdvisoryCardProps) {
  const { tr } = useLanguage();

  if (!oral) return null;

  const hasEvaluation = typeof oral.advisory_score === 'number' || Boolean(oral.evaluated_at);
  const transcripts = oral.transcripts || {};
  const hasAnyTranscript = Object.values(transcripts).some((v) => Boolean(String(v || '').trim()));

  if (!hasEvaluation && !hasAnyTranscript) return null;

  const score = typeof oral.advisory_score === 'number' ? oral.advisory_score : null;
  const label = oral.advisory_label || 'AI Advisory — Pending Human Clinical Reviewer Sign-Off';
  const coveredSteps = Array.isArray(oral.covered_steps) ? oral.covered_steps : [];
  const missedSteps = Array.isArray(oral.missed_critical_steps) ? oral.missed_critical_steps : [];
  const scenarios = Array.isArray(oral.scenarios) ? oral.scenarios : [];

  const scoreTone =
    score === null
      ? 'border-[#DCE8DF] bg-[#F8F7F1] text-[#29332D]'
      : score >= 75
        ? 'border-[#C5DEC9] bg-[#E4F1E7] text-[#214C38]'
        : score >= 50
          ? 'border-amber-300 bg-amber-50 text-amber-900'
          : 'border-red-300 bg-red-50 text-red-900';

  return (
    <div className="rounded-xl border border-[#C5DEC9] bg-white p-4 space-y-4">
      {/* Mandatory Advisory Banner */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6EFE8] pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              {label}
            </span>
          </div>
          <h4 className="mt-2 flex items-center gap-1.5 text-sm font-bold text-[#29332D]">
            <Stethoscope className="h-4 w-4 text-[#214C38]" />
            {tr('Oral Clinical Competency Breakdown', 'मौखिक क्लिनिकल दक्षता मूल्यांकन')}
          </h4>
          {oral.evaluated_at ? (
            <p className="mt-0.5 text-[11px] text-[#5A6C62]">
              {tr('Evaluated:', 'मूल्यांकन समय:')} {new Date(oral.evaluated_at).toLocaleString()}
            </p>
          ) : oral.saved_at ? (
            <p className="mt-0.5 text-[11px] text-[#5A6C62]">
              {tr('Transcripts saved:', 'उत्तर सहेजे गए:')} {new Date(oral.saved_at).toLocaleString()} ·{' '}
              {tr('Awaiting AI evaluation or manual Clinical Reviewer scoring', 'AI मूल्यांकन या क्लिनिकल समीक्षक की प्रतीक्षा')}
            </p>
          ) : null}
        </div>

        {score !== null && (
          <div className={`shrink-0 rounded-xl border px-3.5 py-2 text-center ${scoreTone}`}>
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
              {tr('Advisory Score', 'सलाहकार स्कोर')}
            </p>
            <p className="font-mono text-2xl font-extrabold tabular-nums">{score}/100</p>
          </div>
        )}
      </div>

      {/* Reviewer Summary */}
      {oral.reviewer_summary && (
        <div className="rounded-lg border border-[#DCE8DF] bg-[#F8F7F1] p-3 text-xs leading-relaxed text-[#29332D]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#214C38]">
            {tr('Clinical Reviewer Advisory Summary', 'क्लिनिकल समीक्षक सारांश')}
          </p>
          <p className="mt-1">{oral.reviewer_summary}</p>
        </div>
      )}

      {/* Overall Covered vs Missed Critical Steps */}
      {(coveredSteps.length > 0 || missedSteps.length > 0) && (
        <div className={`grid grid-cols-1 gap-3 ${compact ? '' : 'md:grid-cols-2'}`}>
          <div className="rounded-lg border border-[#C5DEC9] bg-[#E4F1E7]/45 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#214C38]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {tr('Covered Safety Steps', 'सही बताए गए सुरक्षा चरण')} ({coveredSteps.length})
            </p>
            {coveredSteps.length === 0 ? (
              <p className="mt-1.5 text-xs text-[#5A6C62]">
                {tr('None verified in current transcript.', 'वर्तमान उत्तर में सत्यापित नहीं।')}
              </p>
            ) : (
              <ul className="mt-2 space-y-1 text-xs text-[#29332D]">
                {coveredSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-0.5 text-[#214C38]">•</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-amber-300 bg-amber-50/70 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              {tr('Missed Critical Safety Steps', 'छूटे हुए महत्वपूर्ण सुरक्षा चरण')} ({missedSteps.length})
            </p>
            {missedSteps.length === 0 ? (
              <p className="mt-1.5 text-xs text-[#214C38]">
                {tr('No critical safety omissions flagged.', 'कोई गंभीर सुरक्षा चूक नहीं मिली।')}
              </p>
            ) : (
              <ul className="mt-2 space-y-1 text-xs text-amber-950">
                {missedSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-0.5 text-amber-700">•</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Per-Scenario Breakdown */}
      {scenarios.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6C62]">
            {tr('Per-Scenario Clinical Safety Evaluation', 'प्रत्येक परिदृश्य का मूल्यांकन')}
          </p>
          <div className="space-y-2">
            {scenarios.map((sc) => (
              <div key={sc.id} className="rounded-lg border border-[#DCE8DF] bg-[#F8F7F1]/70 p-3 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#29332D]">{sc.title || SCENARIO_TITLES[sc.id] || sc.id}</span>
                  <span className="rounded-md bg-white border border-[#DCE8DF] px-2 py-0.5 font-mono text-xs font-bold text-[#214C38] tabular-nums">
                    {sc.advisory_score}/100
                  </span>
                </div>
                {sc.reviewer_summary && <p className="text-[#4A5A52]">{sc.reviewer_summary}</p>}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {sc.covered_steps?.length > 0 && (
                    <div className="rounded border border-[#C5DEC9] bg-white p-2">
                      <p className="text-[11px] font-bold text-[#214C38]">
                        {tr('Covered', 'कवर किए गए')} ({sc.covered_steps.length})
                      </p>
                      <ul className="mt-1 space-y-0.5 text-[11px] text-[#29332D]">
                        {sc.covered_steps.map((item, idx) => (
                          <li key={idx}>✓ {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {sc.missed_critical_steps?.length > 0 && (
                    <div className="rounded border border-amber-200 bg-amber-50/50 p-2">
                      <p className="text-[11px] font-bold text-amber-900">
                        {tr('Missed Critical', 'छूटे महत्वपूर्ण चरण')} ({sc.missed_critical_steps.length})
                      </p>
                      <ul className="mt-1 space-y-0.5 text-[11px] text-amber-950">
                        {sc.missed_critical_steps.map((item, idx) => (
                          <li key={idx}>! {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dictated Transcripts (Collapsible in compact admin panel, open/inspectable in full dossier) */}
      {showTranscripts && hasAnyTranscript && (
        <details className="rounded-lg border border-[#DCE8DF] bg-[#F8F7F1]/60 p-3" open={!compact}>
          <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#214C38]">
            <FileText className="h-3.5 w-3.5" />
            {tr('View Nurse Dictated Transcripts (3 Scenarios)', 'नर्स के बोले गए उत्तर देखें (3 परिदृश्य)')}
          </summary>
          <div className="mt-3 space-y-2.5">
            {(['oral_suctioning', 'oral_catheter', 'oral_ryles_tube'] as const).map((key) => {
              const text = String(transcripts[key] || '').trim();
              return (
                <div key={key} className="rounded-lg border border-[#DCE8DF] bg-white p-2.5 text-xs">
                  <p className="font-bold text-[#29332D]">{SCENARIO_TITLES[key]}</p>
                  <p className="mt-1 whitespace-pre-wrap text-[#4A5A52]">
                    {text || tr('No response provided yet.', 'अभी कोई उत्तर दर्ज नहीं है।')}
                  </p>
                </div>
              );
            })}
          </div>
        </details>
      )}

      <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#5A6C62]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#214C38]" />
        {tr(
          'Advisory Only: Final competency sign-off must be recorded by a human Clinical Reviewer or Admin.',
          'केवल सलाहकार मूल्यांकन: अंतिम क्लिनिकल स्वीकृति मानव क्लिनिकल समीक्षक / एडमिन द्वारा दी जाएगी।'
        )}
      </p>
    </div>
  );
}
