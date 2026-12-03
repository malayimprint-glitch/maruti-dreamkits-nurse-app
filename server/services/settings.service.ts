import { DEFAULT_MATCHING_WEIGHTS, LEGACY_SKILL_LABELS, SKILL_CATALOG } from '../config/constants';
import { db } from '../db/connection';
import { formatDocRow, safeJsonParse } from '../utils/helpers';

export interface PlatformSettings {
  verified_badge_fee_inr: number;
  verified_badge_validity_days: number;
}

export interface MatchingWeights {
  experience: number;
  skill_evidence: number;
  qualifications: number;
  location: number;
  availability: number;
  performance: number;
}

export function getMatchingWeights(): MatchingWeights {
  const row = db
    .prepare("SELECT value FROM platform_settings WHERE key = 'matching_weights_json'")
    .get() as { value: string } | undefined;
  const parsed = safeJsonParse<Partial<MatchingWeights>>(row?.value, {});
  return {
    experience: Number.isFinite(Number(parsed.experience)) ? Number(parsed.experience) : DEFAULT_MATCHING_WEIGHTS.experience,
    skill_evidence: Number.isFinite(Number(parsed.skill_evidence))
      ? Number(parsed.skill_evidence)
      : DEFAULT_MATCHING_WEIGHTS.skill_evidence,
    qualifications: Number.isFinite(Number(parsed.qualifications))
      ? Number(parsed.qualifications)
      : DEFAULT_MATCHING_WEIGHTS.qualifications,
    location: Number.isFinite(Number(parsed.location)) ? Number(parsed.location) : DEFAULT_MATCHING_WEIGHTS.location,
    availability: Number.isFinite(Number(parsed.availability))
      ? Number(parsed.availability)
      : DEFAULT_MATCHING_WEIGHTS.availability,
    performance: Number.isFinite(Number(parsed.performance))
      ? Number(parsed.performance)
      : DEFAULT_MATCHING_WEIGHTS.performance,
  };
}

export function saveMatchingWeights(weights: MatchingWeights, actorId: number): MatchingWeights {
  db.prepare(`
    INSERT INTO platform_settings (key, value, updated_by, updated_at)
    VALUES ('matching_weights_json', ?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_by = excluded.updated_by,
      updated_at = datetime('now')
  `).run(JSON.stringify(weights), actorId);
  return getMatchingWeights();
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
