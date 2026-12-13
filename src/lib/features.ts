/**
 * Minimal Launch Scope feature gate.
 * Unfinished Phase 7 modules (Community, Rewards, Referrals, Learning Centre, Network CRM)
 * remain hidden while ENABLE_EXTRAS=false.
 */
export const ENABLE_EXTRAS: boolean =
  String(import.meta.env.VITE_ENABLE_EXTRAS ?? 'false').toLowerCase() === 'true';
