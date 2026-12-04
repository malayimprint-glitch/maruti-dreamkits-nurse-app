import type { Response } from 'express';
import { db, runInTransaction } from '../db/connection';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { moderateCommunityContent } from '../services/ai.service';
import { addAuditLog, addNotification } from '../services/audit.service';
import { AppError, asyncHandler } from '../utils/errors';
import {
  communityCommentSchema,
  communityPostSchema,
  moderateCommunityPostSchema,
  parseOrThrow,
  reportCommunityPostSchema,
  supportTicketSchema,
} from '../validation/schemas';

export const listCommunityPosts = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const category = String(req.query.category || 'All');
  const rows =
    category && category !== 'All'
      ? db
          .prepare(
            `SELECT p.*, u.role as author_role,
                    COALESCE(b.badge_status, 'Not Applied') as author_badge_status,
                    COALESCE(np.qualification, '') as author_qualification,
                    (SELECT COUNT(*) FROM community_likes cl WHERE cl.post_id = p.id AND cl.user_id = ?) as liked_by_me,
                    (SELECT COUNT(*) FROM community_comments cc WHERE cc.post_id = p.id) as comments_count
             FROM community_posts p
             JOIN users u ON u.id = p.user_id
             LEFT JOIN badge_applications b ON b.user_id = p.user_id
             LEFT JOIN nurse_profiles np ON np.user_id = p.user_id
             WHERE p.category = ? AND p.moderation_status = 'Approved'
             ORDER BY p.created_at DESC`
          )
          .all(req.user!.id, category)
      : db
          .prepare(
            `SELECT p.*, u.role as author_role,
                    COALESCE(b.badge_status, 'Not Applied') as author_badge_status,
                    COALESCE(np.qualification, '') as author_qualification,
                    (SELECT COUNT(*) FROM community_likes cl WHERE cl.post_id = p.id AND cl.user_id = ?) as liked_by_me,
                    (SELECT COUNT(*) FROM community_comments cc WHERE cc.post_id = p.id) as comments_count
             FROM community_posts p
             JOIN users u ON u.id = p.user_id
             LEFT JOIN badge_applications b ON b.user_id = p.user_id
             LEFT JOIN nurse_profiles np ON np.user_id = p.user_id
             WHERE p.moderation_status = 'Approved'
             ORDER BY p.created_at DESC`
          )
          .all(req.user!.id);

  const comments = db
    .prepare(
      `SELECT c.*, u.role as author_role,
              COALESCE(b.badge_status, 'Not Applied') as author_badge_status
       FROM community_comments c
       JOIN users u ON u.id = c.user_id
       LEFT JOIN badge_applications b ON b.user_id = c.user_id
       ORDER BY c.created_at ASC`
    )
    .all() as any[];

  const byPost: Record<number, any[]> = {};
  for (const c of comments) {
    if (!byPost[c.post_id]) byPost[c.post_id] = [];
    byPost[c.post_id].push(c);
  }

  res.json({
    ok: true,
    posts: (rows as any[]).map((p) => ({
      ...p,
      author_name: p.author_first_name,
      comments: byPost[p.id] || [],
    })),
  });
});

export const createCommunityPost = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { category, title, body } = parseOrThrow(communityPostSchema, req.body);

  const moderation = await moderateCommunityContent({ title, body });
  if (!moderation.allowed) {
    throw new AppError(400, moderation.reason, 'MODERATION_BLOCKED');
  }

  const profile = db.prepare('SELECT city FROM nurse_profiles WHERE user_id = ?').get(req.user!.id) as
    | { city: string }
    | undefined;
  const authorFirstName =
    req.user!.role === 'admin'
      ? 'Maruti Dreamkits Team'
      : req.user!.role === 'clinical_reviewer'
        ? `${req.user!.full_name.split(' ')[0]} (Clinical Reviewer)`
        : req.user!.full_name.split(' ')[0];
  const authorCity = profile?.city || 'India';

  const info = db
    .prepare(
      `INSERT INTO community_posts (user_id, author_first_name, author_city, category, title, body, likes_count, moderation_status)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'Approved')`
    )
    .run(req.user!.id, authorFirstName, authorCity, category, title, body);

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

export const toggleCommunityLike = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const postId = Number(req.params.postId);
  if (!Number.isInteger(postId) || postId <= 0) {
    throw new AppError(400, 'Invalid post ID.', 'INVALID_ID');
  }

  const post = db.prepare('SELECT id FROM community_posts WHERE id = ?').get(postId);
  if (!post) {
    throw new AppError(404, 'Community post not found.', 'NOT_FOUND');
  }

  const liked = runInTransaction(() => {
    const existing = db
      .prepare('SELECT 1 FROM community_likes WHERE post_id = ? AND user_id = ?')
      .get(postId, req.user!.id);
    if (existing) {
      db.prepare('DELETE FROM community_likes WHERE post_id = ? AND user_id = ?').run(postId, req.user!.id);
      db.prepare('UPDATE community_posts SET likes_count = MAX(0, likes_count - 1) WHERE id = ?').run(postId);
      return false;
    }
    db.prepare('INSERT INTO community_likes (post_id, user_id) VALUES (?, ?)').run(postId, req.user!.id);
    db.prepare('UPDATE community_posts SET likes_count = likes_count + 1 WHERE id = ?').run(postId);
    return true;
  });

  res.json({ ok: true, liked });
});

export const addCommunityComment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const postId = Number(req.params.postId);
  if (!Number.isInteger(postId) || postId <= 0) {
    throw new AppError(400, 'Invalid post ID.', 'INVALID_ID');
  }

  const { body } = parseOrThrow(communityCommentSchema, req.body);
  const post = db.prepare('SELECT id FROM community_posts WHERE id = ?').get(postId);
  if (!post) {
    throw new AppError(404, 'Community post not found.', 'NOT_FOUND');
  }

  const moderation = await moderateCommunityContent({ title: '', body });
  if (!moderation.allowed) {
    throw new AppError(400, moderation.reason, 'MODERATION_BLOCKED');
  }

  const profile = db.prepare('SELECT city FROM nurse_profiles WHERE user_id = ?').get(req.user!.id) as
    | { city: string }
    | undefined;
  const authorFirstName =
    req.user!.role === 'admin'
      ? 'Maruti Dreamkits Team'
      : req.user!.role === 'clinical_reviewer'
        ? `${req.user!.full_name.split(' ')[0]} (Reviewer)`
        : req.user!.full_name.split(' ')[0];
  const authorCity = profile?.city || 'India';

  const info = db
    .prepare(
      'INSERT INTO community_comments (post_id, user_id, author_first_name, author_city, body) VALUES (?, ?, ?, ?, ?)'
    )
    .run(postId, req.user!.id, authorFirstName, authorCity, body);

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

export const listNotifications = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40')
    .all(req.user!.id);
  res.json({ ok: true, notifications });
});

export const markAllNotificationsRead = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

export const listSupportTickets = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const tickets = db
    .prepare('SELECT * FROM support_messages WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id);
  res.json({ ok: true, tickets });
});

export const createSupportTicket = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { subject, category, message } = parseOrThrow(supportTicketSchema, req.body);

  const ticketId = runInTransaction(() => {
    const info = db
      .prepare('INSERT INTO support_messages (user_id, subject, category, message) VALUES (?, ?, ?, ?)')
      .run(req.user!.id, subject, category, message);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      req.user!.role === 'nurse' ? req.user!.id : null,
      'SUPPORT_TICKET_OPENED',
      subject
    );

    return Number(info.lastInsertRowid);
  });

  res.status(201).json({
    ok: true,
    id: ticketId,
    message: 'Your support message has been submitted to the Maruti Dreamkits Helpdesk.',
  });
});

export const reportCommunityPost = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const postId = Number(req.params.postId);
  if (!Number.isInteger(postId) || postId <= 0) {
    throw new AppError(400, 'Invalid post ID.', 'INVALID_ID');
  }

  const { reason, details } = parseOrThrow(reportCommunityPostSchema, req.body);
  const post = db.prepare('SELECT id, title, user_id, moderation_status FROM community_posts WHERE id = ?').get(postId) as any;
  if (!post) {
    throw new AppError(404, 'Community post not found.', 'NOT_FOUND');
  }

  const existingOpen = db
    .prepare("SELECT id FROM community_reports WHERE post_id = ? AND reporter_id = ? AND status = 'Open'")
    .get(postId, req.user!.id);
  if (existingOpen) {
    throw new AppError(409, 'You have already reported this post. Maruti Dreamkits Admin is reviewing it.', 'DUPLICATE_REPORT');
  }

  const reportId = runInTransaction(() => {
    const info = db
      .prepare(
        `INSERT INTO community_reports (post_id, reporter_id, reporter_name, reason, details, status)
         VALUES (?, ?, ?, ?, ?, 'Open')`
      )
      .run(postId, req.user!.id, req.user!.full_name, reason, details);

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      post.user_id,
      'COMMUNITY_POST_REPORTED',
      `Reported post #${postId} ("${post.title}") for: ${reason}`,
      { postId, reportId: Number(info.lastInsertRowid), reason }
    );

    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1").all() as { id: number }[];
    for (const a of admins) {
      addNotification(
        a.id,
        `Community Post Reported (#${postId})`,
        `${req.user!.full_name} flagged "${post.title}" for: ${reason}. Review in Community Moderation.`,
        'warning',
        '/admin/community'
      );
    }

    return Number(info.lastInsertRowid);
  });

  res.status(201).json({
    ok: true,
    id: reportId,
    message: 'Thank you. This post has been flagged for Maruti Dreamkits Admin moderation.',
  });
});

export const listCommunityReports = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const reports = db
    .prepare(
      `SELECT r.*, p.title as post_title, p.body as post_body, p.category as post_category,
              p.author_first_name as post_author, p.moderation_status as post_moderation_status,
              u.full_name as reviewed_by_name
       FROM community_reports r
       JOIN community_posts p ON p.id = r.post_id
       LEFT JOIN users u ON u.id = r.reviewed_by
       ORDER BY CASE r.status WHEN 'Open' THEN 0 ELSE 1 END, r.created_at DESC`
    )
    .all();

  const hiddenPosts = db
    .prepare(
      `SELECT p.*, u.full_name as author_full_name
       FROM community_posts p
       JOIN users u ON u.id = p.user_id
       WHERE p.moderation_status != 'Approved'
       ORDER BY p.created_at DESC`
    )
    .all();

  res.json({ ok: true, reports, hiddenPosts });
});

export const moderateCommunityPost = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const postId = Number(req.params.postId);
  if (!Number.isInteger(postId) || postId <= 0) {
    throw new AppError(400, 'Invalid post ID.', 'INVALID_ID');
  }

  const { action, notes } = parseOrThrow(moderateCommunityPostSchema, req.body);
  const post = db.prepare('SELECT id, user_id, title, moderation_status FROM community_posts WHERE id = ?').get(postId) as any;
  if (!post) {
    throw new AppError(404, 'Community post not found.', 'NOT_FOUND');
  }

  const nextModerationStatus = action === 'hide' ? 'Hidden' : 'Approved';
  const nextReportStatus =
    action === 'hide' ? 'Reviewed - Hidden' : action === 'approve' ? 'Reviewed - Kept' : 'Dismissed';

  runInTransaction(() => {
    if (action === 'hide' || action === 'approve') {
      db.prepare('UPDATE community_posts SET moderation_status = ? WHERE id = ?').run(nextModerationStatus, postId);
    }

    db.prepare(
      `UPDATE community_reports SET
        status = ?,
        reviewed_by = ?,
        moderator_notes = ?,
        reviewed_at = datetime('now')
       WHERE post_id = ? AND status = 'Open'`
    ).run(nextReportStatus, req.user!.id, notes, postId);

    if (action === 'hide') {
      addNotification(
        post.user_id,
        'Community Post Moderated',
        `Your post "${post.title}" was hidden by Maruti Dreamkits moderation. Reason: ${notes}`,
        'warning',
        '/nurse/community'
      );
    }

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      post.user_id,
      'COMMUNITY_POST_MODERATED',
      `Moderation action "${action}" on post #${postId} ("${post.title}"). Notes: ${notes}`,
      { postId, action, nextModerationStatus, nextReportStatus }
    );
  });

  res.json({ ok: true, postId, moderationStatus: nextModerationStatus, reportStatus: nextReportStatus });
});

