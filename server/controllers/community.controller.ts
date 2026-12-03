import type { Response } from 'express';
import { db, runInTransaction } from '../db/connection';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { moderateCommunityContent } from '../services/ai.service';
import { addAuditLog } from '../services/audit.service';
import { AppError, asyncHandler } from '../utils/errors';
import { communityCommentSchema, communityPostSchema, parseOrThrow, supportTicketSchema } from '../validation/schemas';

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
