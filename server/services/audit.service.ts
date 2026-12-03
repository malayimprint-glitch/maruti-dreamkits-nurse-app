import { db } from '../db/connection';

export function addNotification(
  userId: number,
  title: string,
  message: string,
  type = 'info',
  link = '/nurse/dashboard'
) {
  db.prepare('INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?)').run(
    userId,
    title,
    message,
    type,
    link
  );
}

export function addAuditLog(
  actorId: number | null,
  actorName: string,
  actorRole: string,
  targetNurseId: number | null,
  action: string,
  reason = '',
  metadata: Record<string, unknown> = {}
) {
  db.prepare(
    `INSERT INTO audit_logs (actor_id, actor_name, actor_role, target_nurse_id, action, reason, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(actorId, actorName, actorRole, targetNurseId, action, reason, JSON.stringify(metadata));
}

export function getRecentAuditLogs(limit = 15) {
  return db
    .prepare(
      `SELECT a.*, u.full_name as target_nurse_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.target_nurse_id
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT ?`
    )
    .all(limit);
}
