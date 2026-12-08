import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { apiRequest } from '@/lib/api';

export function NursePrivacySettingsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyConsent, setBusyConsent] = useState('');

  // New privacy request / grievance form
  const [requestType, setRequestType] = useState('Data Access Request');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/privacy/me');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Privacy & Settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleConsentChange = async (consentType: string, consentGiven: boolean) => {
    setBusyConsent(consentType);
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest('/api/privacy/consents', {
        method: 'POST',
        body: { consent_type: consentType, consent_given: consentGiven },
      });
      setFeedback(res.message || 'Consent updated.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not update consent.');
    } finally {
      setBusyConsent('');
    }
  };

  const handleSubmitRequest = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest('/api/privacy/requests', {
        method: 'POST',
        body: { request_type: requestType, subject, details },
      });
      setFeedback(res.message || 'Request submitted.');
      setSubject('');
      setDetails('');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not submit privacy request.');
    } finally {
      setSubmitting(false);
    }
  };

  const consents = data?.consents || [];
  const history = data?.consentHistory || [];
  const requests = data?.requests || [];
  const requestTypes: string[] = data?.requestTypes || [
    'Data Access Request',
    'Data Correction Request',
    'Account Closure / Deletion',
    'Privacy Grievance / Complaint',
  ];

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title="Privacy & Consent Settings"
          subtitle="Review your accepted policies, manage optional communication preferences, and submit tracked data or grievance requests."
          action={
            <Link
              href="/legal"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#8EAA91]/60 bg-[#E4F1E7] px-4 text-xs font-bold text-[#214C38] hover:bg-[#d5ead9]"
            >
              <FileText className="h-4 w-4" />
              View All 7 Legal Documents
            </Link>
          }
        />

        {error && <InlineNotice tone="error">{error}</InlineNotice>}
        {feedback && <InlineNotice tone="success">{feedback}</InlineNotice>}

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-[#29332D]/70">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#214C38]" />
            Loading privacy controls...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Column: Granular Consent Controls */}
            <div className="space-y-5 lg:col-span-7">
              <SurfaceCard className="p-5">
                <div className="flex items-center justify-between gap-2 border-b border-[#E4F1E7] pb-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-[#214C38]" />
                    <h2 className="font-display text-base font-bold text-[#29332D]">
                      Your Consents & Policy Versions
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-[#29332D]/60">
                    Append-only audit trail
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {consents.map((c: any) => (
                    <div
                      key={c.key}
                      className="rounded-xl border border-[#8EAA91]/35 bg-[#F8F7F1]/70 p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#29332D]">{c.label}</p>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                c.isOptional
                                  ? 'bg-[#E4F1E7] text-[#214C38]'
                                  : 'bg-[#214C38]/10 text-[#214C38]'
                              }`}
                            >
                              {c.isOptional ? 'Optional' : 'Required for Service'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#29332D]/75">{c.description}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#29332D]/60">
                            <span>Current Version: v{c.currentPolicyVersion}</span>
                            {c.lastUpdatedAt && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {c.lastAction} on {String(c.lastUpdatedAt).slice(0, 16)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {c.isOptional ? (
                            <button
                              type="button"
                              disabled={busyConsent === c.key}
                              onClick={() => void handleConsentChange(c.key, !c.consentGiven)}
                              className={`h-9 rounded-xl px-3.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                                c.consentGiven
                                  ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                  : 'bg-[#214C38] text-white hover:bg-[#1a3d2d]'
                              }`}
                            >
                              {busyConsent === c.key ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : c.consentGiven ? (
                                'Withdraw Opt-In'
                              ) : (
                                'Enable Opt-In'
                              )}
                            </button>
                          ) : c.needsRenewal ? (
                            <button
                              type="button"
                              disabled={busyConsent === c.key}
                              onClick={() => void handleConsentChange(c.key, true)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#214C38] px-3 text-xs font-bold text-white hover:bg-[#1a3d2d] cursor-pointer"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Renew Consent
                            </button>
                          ) : c.consentGiven ? (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-[#E4F1E7] px-2.5 py-1 text-xs font-bold text-[#214C38]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Recorded
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busyConsent === c.key}
                              onClick={() => void handleConsentChange(c.key, true)}
                              className="h-9 rounded-xl border border-[#214C38] bg-white px-3 text-xs font-bold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer"
                            >
                              Record Consent
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </SurfaceCard>

              {/* Consent Audit Log */}
              <SurfaceCard className="p-5">
                <h3 className="font-display text-sm font-bold text-[#29332D]">
                  Consent History ({history.length})
                </h3>
                <p className="mt-0.5 text-xs text-[#29332D]/65">
                  Previous consent records are never overwritten; each change creates a new timestamped entry.
                </p>
                {history.length === 0 ? (
                  <p className="mt-3 text-xs text-[#29332D]/60">No consent events logged yet.</p>
                ) : (
                  <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                    {history.map((h: any) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E4F1E7] bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#29332D] truncate">
                            {h.consent_type.replace(/_/g, ' ')}
                          </p>
                          <p className="text-[11px] text-[#29332D]/60">
                            v{h.policy_version} • {String(h.created_at).slice(0, 19)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            h.action === 'withdrawn'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-[#E4F1E7] text-[#214C38]'
                          }`}
                        >
                          {h.action}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>

            {/* Right Column: Submit Data Request / Account Closure / Grievance + Tracker */}
            <div className="space-y-5 lg:col-span-5">
              <SurfaceCard className="p-5">
                <div className="flex items-center gap-2 border-b border-[#E4F1E7] pb-3">
                  <Lock className="h-5 w-5 text-[#214C38]" />
                  <div>
                    <h2 className="font-display text-base font-bold text-[#29332D]">
                      Data Rights & Grievance Request
                    </h2>
                    <p className="text-xs text-[#29332D]/65">
                      Logged with a unique tracking reference for Maruti Dreamkits review.
                    </p>
                  </div>
                </div>

                <form onSubmit={(e) => void handleSubmitRequest(e)} className="mt-4 space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#29332D]">Request Type *</label>
                    <select
                      value={requestType}
                      onChange={(e) => setRequestType(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#8EAA91]/60 bg-white px-3 text-sm text-[#29332D] focus:border-[#214C38] focus:outline-none"
                    >
                      {requestTypes.map((rt) => (
                        <option key={rt} value={rt}>
                          {rt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#29332D]">Subject *</label>
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Brief summary of your request or concern"
                      className="h-10 w-full rounded-xl border border-[#8EAA91]/60 bg-white px-3 text-sm text-[#29332D] focus:border-[#214C38] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#29332D]">Details *</label>
                    <textarea
                      rows={4}
                      required
                      minLength={15}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Please describe what personal data you want to access/correct, account closure request details, or your privacy grievance..."
                      className="w-full rounded-xl border border-[#8EAA91]/60 bg-white px-3 py-2 text-sm text-[#29332D] focus:border-[#214C38] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#214C38] text-xs font-bold text-white hover:bg-[#1a3d2d] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Submit Tracked Request
                  </button>
                </form>
              </SurfaceCard>

              <SurfaceCard className="p-5">
                <h3 className="font-display text-sm font-bold text-[#29332D]">
                  My Privacy & Grievance Requests ({requests.length})
                </h3>
                {requests.length === 0 ? (
                  <p className="mt-3 text-xs text-[#29332D]/60">
                    You have not submitted any privacy or grievance requests yet.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {requests.map((r: any) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-[#8EAA91]/35 bg-[#F8F7F1]/70 p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#214C38]">{r.request_ref}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="font-bold text-[#29332D]">{r.request_type} — {r.subject}</p>
                        <p className="text-[#29332D]/75">{r.details}</p>
                        {r.admin_response && (
                          <div className="rounded-lg bg-[#E4F1E7] p-2.5 text-[#214C38]">
                            <p className="font-bold text-[11px]">Admin / Grievance Officer Response:</p>
                            <p className="mt-0.5">{r.admin_response}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
