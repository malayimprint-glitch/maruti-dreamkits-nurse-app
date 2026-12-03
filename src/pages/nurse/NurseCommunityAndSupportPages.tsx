import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  Bell,
  CheckCheck,
  Heart,
  HelpCircle,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';

export function NurseCommunityPage() {
  const { meta } = useAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  const [newCategory, setNewCategory] = useState('Nursing Tips');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [commentBusyId, setCommentBusyId] = useState<number | null>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const q = category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
      const res = await apiRequest(`/api/community/posts${q}`);
      setPosts(res.posts || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load community feed.' });
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    setPosting(true);
    setNotice(null);
    try {
      await apiRequest('/api/community/posts', {
        method: 'POST',
        body: { category: newCategory, title: newTitle, body: newBody },
      });
      setNewTitle('');
      setNewBody('');
      setNotice({ tone: 'success', text: 'Your post passed safety moderation and is now live.' });
      await loadPosts();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Post could not be published.' });
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (postId: number) => {
    await apiRequest(`/api/community/posts/${postId}/like`, { method: 'POST' });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, liked: !p.liked, likes_count: p.liked ? Math.max(0, p.likes_count - 1) : p.likes_count + 1 }
          : p
      )
    );
  };

  const handleAddComment = async (postId: number) => {
    const body = (commentDrafts[postId] || '').trim();
    if (!body) return;
    setCommentBusyId(postId);
    setNotice(null);
    try {
      const res = await apiRequest(`/api/community/posts/${postId}/comments`, {
        method: 'POST',
        body: { body },
      });
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, comments: [...(p.comments || []), res.comment] } : p))
      );
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Comment blocked by safety filter.' });
    } finally {
      setCommentBusyId(null);
    }
  };

  const categories = ['All', ...(meta?.communityCategories || ['Nursing Tips', 'Career Guidance', 'Training', 'Safety', 'General Discussion'])];

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Nurse Community"
          subtitle="Peer learning, training tips, and home-care safety insights across India. Only first names and cities are displayed."
        />

        <InlineNotice tone="info" title="Community Privacy & Patient Confidentiality Rule">
          To protect nurses and families, all posts pass automated PII & safety checks. Never post phone numbers, email addresses, Aadhaar/ID numbers, patient names, or residential addresses.
        </InlineNotice>

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {/* Composer */}
        <SurfaceCard className="p-5">
          <form onSubmit={(e) => void handleCreatePost(e)} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                {(meta?.communityCategories || ['Nursing Tips', 'Career Guidance', 'Training', 'Safety', 'General Discussion']).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Write a clear clinical tip or discussion headline..."
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm sm:col-span-2"
              />
            </div>
            <textarea
              rows={3}
              required
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Share anonymized nursing guidance, assessment prep tips, or career questions..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-[#1BA39C]" /> Protected by automated PII & patient-safety moderation
              </span>
              <button
                type="submit"
                disabled={posting}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-semibold text-white hover:bg-[#0F487D] disabled:opacity-60"
              >
                {posting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Publish Post
              </button>
            </div>
          </form>
        </SurfaceCard>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`h-8 rounded-lg border px-3 text-xs font-semibold ${
                category === cat
                  ? 'border-[#145DA0] bg-[#145DA0] text-white'
                  : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Feed */}
        {loading ? (
          <div className="flex h-40 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading discussions...
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <SurfaceCard key={post.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500">
                    <span className="font-bold text-[#172B4D]">{post.author_first_name}</span> • {post.author_city} •{' '}
                    {new Date(post.created_at).toLocaleDateString()}
                  </div>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#145DA0]">
                    {post.category}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-bold text-[#172B4D]">{post.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4A5D75]">{post.body}</p>

                <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      post.liked ? 'text-red-600' : 'text-slate-500 hover:text-[#172B4D]'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${post.liked ? 'fill-current' : ''}`} />
                    <span className="tabular-nums">{post.likes_count}</span> Helpful
                  </button>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <MessageCircle className="h-4 w-4" />
                    <span className="tabular-nums">{post.comments?.length || 0}</span> Replies
                  </span>
                </div>

                {/* Comments */}
                {post.comments?.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                    {post.comments.map((c: any) => (
                      <div key={c.id} className="rounded-lg bg-slate-50 px-3 py-2 text-xs">
                        <span className="font-bold text-[#172B4D]">{c.author_first_name}</span>{' '}
                        <span className="text-slate-400">({c.author_city})</span>
                        <p className="mt-0.5 text-[#4A5D75]">{c.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={commentDrafts[post.id] || ''}
                    onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                    placeholder="Write a helpful reply (no phone numbers or patient details)..."
                    className="h-9 flex-1 rounded-lg border border-slate-300 px-3 text-xs"
                  />
                  <button
                    type="button"
                    disabled={commentBusyId === post.id}
                    onClick={() => void handleAddComment(post.id)}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
                  >
                    Reply
                  </button>
                </div>
              </SurfaceCard>
            ))}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}

export function NurseNotificationsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [adminMessages, setAdminMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [notifRes, msgRes] = await Promise.all([
        apiRequest('/api/notifications'),
        apiRequest('/api/nurse/messages'),
      ]);
      setItems(notifRes.notifications || []);
      setAdminMessages(msgRes.messages || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const markMessageRead = async (messageId: number) => {
    await apiRequest(`/api/nurse/messages/${messageId}/read`, { method: 'POST' });
    setAdminMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, is_read: 1, read_at: new Date().toISOString() } : m))
    );
  };

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Notifications & Admin Messages"
          subtitle="Structured messages from Maruti Dreamkits Admin alongside updates on your profile, verification, assessments, and formal duty offers."
          action={
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
            >
              <CheckCheck className="h-4 w-4 text-[#145DA0]" /> Mark all alerts read
            </button>
          }
        />

        {/* Structured Messages from Maruti Dreamkits Admin */}
        <SurfaceCard className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#172B4D]">
                Structured Messages from Maruti Dreamkits Admin ({adminMessages.length})
              </h2>
              <p className="text-xs text-[#4A5D75]">
                Official requests for additional documents, profile corrections, verification updates, assessments, or duty offers.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex h-24 items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#145DA0]" /> Loading messages...
            </div>
          ) : adminMessages.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              No direct messages from Maruti Dreamkits Admin yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {adminMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg border p-3.5 text-xs ${
                    m.is_read ? 'border-slate-200 bg-white' : 'border-[#145DA0]/30 bg-[#F0F7FC]/70'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={m.category} />
                      <span className="font-bold text-[#172B4D]">{m.subject}</span>
                      {m.duty_code && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1BA39C]">
                          {m.duty_code}
                          {m.duty_locality ? ` • ${m.duty_locality}` : ''}
                        </span>
                      )}
                      {!m.is_read && (
                        <span className="rounded bg-[#145DA0] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          UNREAD
                        </span>
                      )}
                    </div>
                    {!m.is_read && (
                      <button
                        type="button"
                        onClick={() => void markMessageRead(m.id)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[#145DA0] bg-white px-2.5 text-[11px] font-semibold text-[#145DA0] hover:bg-[#E8F4FB]"
                      >
                        <CheckCheck className="h-3 w-3" /> Mark Read
                      </button>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[#4A5D75]">{m.body}</p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    From {m.sender_name || 'Maruti Dreamkits Admin'} • {new Date(m.created_at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        {/* Portal Activity Alerts */}
        {loading ? (
          <div className="flex h-40 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading notifications...
          </div>
        ) : items.length === 0 ? (
          <SurfaceCard className="p-10 text-center text-sm text-slate-500">
            <Bell className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 font-semibold text-[#172B4D]">No notifications yet</p>
          </SurfaceCard>
        ) : (
          <SurfaceCard className="divide-y divide-slate-100">
            {items.map((n) => (
              <Link
                key={n.id}
                href={n.link || '/nurse/dashboard'}
                className={`flex items-start justify-between gap-4 p-4 transition-colors hover:bg-slate-50 ${
                  n.is_read ? '' : 'bg-[#F0F7FC]/60'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-[#172B4D]">{n.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#4A5D75]">{n.message}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
                {!n.is_read && <span className="mt-1 rounded bg-[#145DA0] px-2 py-0.5 text-[10px] font-bold text-white">NEW</span>}
              </Link>
            ))}
          </SurfaceCard>
        )}
      </div>
    </WorkspaceShell>
  );
}

export function NurseHelpPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Document Verification');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadTickets = useCallback(async () => {
    const res = await apiRequest('/api/support');
    setTickets(res.tickets || []);
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiRequest('/api/support', { method: 'POST', body: { subject, category, message } });
      setSubject('');
      setMessage('');
      setNotice({ tone: 'success', text: 'Your support message has been sent to the Maruti Dreamkits Admin team.' });
      await loadTickets();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to submit message.' });
    } finally {
      setBusy(false);
    }
  };

  const faqs = [
    {
      q: 'Is there any fee to register and submit my nurse profile?',
      a: 'No. Nurse registration, profile review, document verification, and police consent tracking are completely free.',
    },
    {
      q: 'When does the ₹500 Maruti Dreamkits Verified Badge unlock?',
      a: 'It unlocks only after Admin marks your Nurse Profile Approved. The ₹500 fee covers physical original document check and an in-person clinical skills assessment.',
    },
    {
      q: 'Why are my Nursing Council fields locked after submitting?',
      a: 'To protect verification integrity while Admin reviews your credentials. If a correction is needed, Admin unlocks those fields via Correction Required.',
    },
    {
      q: 'Who can view my uploaded ID and nursing certificates?',
      a: 'Only you and authorised Maruti Dreamkits verification staff. Documents are stored privately and are never published publicly or in the Nurse Community.',
    },
  ];

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Help & Admin Support"
          subtitle="Answers to common onboarding questions and direct messaging to our Nurse Support Desk."
        />

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SurfaceCard className="p-6 lg:col-span-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#172B4D]">
              <HelpCircle className="h-4 w-4 text-[#145DA0]" /> Frequently Asked Questions
            </h2>
            <div className="mt-4 divide-y divide-slate-100">
              {faqs.map((f) => (
                <div key={f.q} className="py-3.5">
                  <p className="text-sm font-bold text-[#172B4D]">{f.q}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#4A5D75]">{f.a}</p>
                </div>
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard className="p-6 lg:col-span-6">
            <h2 className="text-base font-bold text-[#172B4D]">Contact Maruti Dreamkits Admin</h2>
            <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Topic</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option>Document Verification</option>
                  <option>Police Clearance</option>
                  <option>₹500 Verified Badge & Slot</option>
                  <option>Care Duty Offer</option>
                  <option>Account & Profile Lock</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Subject *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary of your question"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Message *</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe how our verification or care coordination team can help..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Send Support Request
              </button>
            </form>

            {tickets.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Your Support Requests</h3>
                <div className="mt-2.5 space-y-2.5">
                  {tickets.map((t) => (
                    <div key={t.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#172B4D]">{t.subject}</span>
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="mt-1 text-[#4A5D75]">{t.message}</p>
                      {t.admin_reply && (
                        <p className="mt-2 rounded bg-white p-2 text-[#145DA0]">
                          <strong>Admin Reply:</strong> {t.admin_reply}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </WorkspaceShell>
  );
}
