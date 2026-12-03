import { LEGACY_SKILL_LABELS, SKILL_CATALOG } from '../config/constants';
import { db } from '../db/connection';
import { formatDocRow } from '../utils/helpers';

export interface PlatformSettings {
  verified_badge_fee_inr: number;
  verified_badge_validity_days: number;
}

export function getPlatformSettings(): PlatformSettings {
  const rows = db.prepare('SELECT key, value FROM platform_settings').all() as { key: string; value: string }[];
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const fee = Number(map.get('verified_badge_fee_inr') ?? 500);
  const validity = Number(map.get('verified_badge_validity_days') ?? 365);
  return {
    verified_badge_fee_inr: Number.isFinite(fee) && fee >= 0 ? fee : 500,
    verified_badge_validity_days: Number.isFinite(validity) && validity >= 30 ? validity : 365,
  };
}

export function savePlatformSettings(settings: PlatformSettings, actorId: number): PlatformSettings {
  const upsert = db.prepare(`
    INSERT INTO platform_settings (key, value, updated_by, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_by = excluded.updated_by,
      updated_at = datetime('now')
  `);
  upsert.run('verified_badge_fee_inr', String(settings.verified_badge_fee_inr), actorId);
  upsert.run('verified_badge_validity_days', String(settings.verified_badge_validity_days), actorId);
  return getPlatformSettings();
}

export function resolveSkillMeta(skillId: string): { label: string; category: string; highRisk: boolean } {
  const catalogMatch = SKILL_CATALOG.find((s) => s.id === skillId);
  if (catalogMatch) {
    return { label: catalogMatch.label, category: catalogMatch.category, highRisk: catalogMatch.highRisk };
  }
  if (LEGACY_SKILL_LABELS[skillId]) {
    return LEGACY_SKILL_LABELS[skillId];
  }
  return {
    label: skillId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    category: 'Clinical Care',
    highRisk: false,
  };
}

export function getNurseSkillsWithDetails(userId: number) {
  const rows = db
    .prepare(
      `SELECT ns.*, u.full_name as reviewer_name
       FROM nurse_skills ns
       LEFT JOIN users u ON u.id = ns.reviewed_by
       WHERE ns.user_id = ?
       ORDER BY ns.id ASC`
    )
    .all(userId) as any[];

  return rows.map((r) => {
    const meta = resolveSkillMeta(r.skill_id);
    return {
      ...r,
      id: r.skill_id,
      record_id: r.id,
      level: r.self_declared_level,
      label: meta.label,
      category: meta.category,
      high_risk: meta.highRisk,
    };
  });
}

export function getDocumentsWithHistory(userId: number) {
  const docsRaw = db
    .prepare('SELECT * FROM nurse_documents WHERE user_id = ? ORDER BY uploaded_at DESC')
    .all(userId) as any[];

  const versionsRaw = db
    .prepare('SELECT * FROM document_versions WHERE user_id = ? ORDER BY replaced_at DESC, id DESC')
    .all(userId) as any[];

  const historyByDoc: Record<number, any[]> = {};
  for (const v of versionsRaw) {
    if (!historyByDoc[v.document_id]) historyByDoc[v.document_id] = [];
    historyByDoc[v.document_id].push(v);
  }

  return docsRaw.map((d) => formatDocRow(d, historyByDoc[d.id] || []));
}

export function getVerificationRules() {
  return db
    .prepare(
      `SELECT * FROM verification_rules
       ORDER BY entity_type ASC,
         CASE risk_level WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END,
         display_name ASC`
    )
    .all() as any[];
}
