import { type MatchClassification } from '../config/constants';
import { db } from '../db/connection';
import { haversineKm, safeJsonParse } from '../utils/helpers';
import {
  buildVerificationRulesMap,
  getMinimumRequiredQualificationRank,
  getQualificationRank,
} from './marketplace.service';
import {
  type MatchingWeights,
  getMatchingWeights,
  getNurseSkillsWithDetails,
  resolveSkillMeta,
} from './settings.service';

export interface CandidateMatchResult {
  nurseId: number;
  nurse_id: number;
  fullName: string;
  full_name: string;
  applicationId: string;
  mobile: string;
  email: string;
  city: string;
  locality: string;
  qualification: string;
  experienceYears: number;
  availabilityType: string;
  shiftPreferences: string[];
  applicationStatus: string;
  verificationStatus: string;
  badgeStatus: string;
  verifiedBadge: boolean;
  policeStatus: string;
  distanceKm: number | null;
  distance_km: number | null;
  travelRadiusKm: number;
  locationCompatibility: string;
  withinRadius: boolean;
  skills: {
    skill_id: string;
    label: string;
    assessment_status: string;
    supporting_evidence: string;
    experience_duration: string;
    high_risk: boolean;
    requiredForDuty: boolean;
  }[];
  matchedSkills: string[];
  missingSkills: string[];
  classification: MatchClassification;
  stageAPassed: boolean;
  hardBlockers: string[];
  outstandingReviewRequirements: string[];
  matchingExplanation: string[];
  rationale: string;
  advisoryNote: string;
  /** Internal ordering key only — UI renders classifications & explanations rather than precision scores */
  rankOrder: number;
  factorSummary: {
    experience: string;
    skill_evidence: string;
    qualifications: string;
    location: string;
    availability: string;
    performance: string;
  };
  adminDecision: {
    admin_status: string;
    admin_remarks: string;
    override_applied: boolean;
    override_reason: string;
    clinical_review_status: string;
    clinical_reviewer_remarks: string;
    clinical_reviewer_name: string;
    clinical_reviewed_at: string | null;
  };
  existingOffer: {
    id: number;
    status: string;
    offer_status: string | null;
    family_agreement_status: string;
    offer_sent_at: string | null;
    offer_viewed_at: string | null;
    offer_responded_at: string | null;
  } | null;
}

export interface TwoStageMatchingReport {
  dutyId: number;
  dutyCode: string;
  riskClassification: string;
  weights: MatchingWeights;
  summary: {
    totalCandidatesInspected: number;
    totalEligible: number;
    strongMatches: number;
    possibleMatches: number;
    clinicalReviewRequired: number;
    notEligible: number;
    shortlistedCount: number;
  };
  candidates: CandidateMatchResult[];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function evaluateTwoStageMatchesForDuty(duty: any): TwoStageMatchingReport {
  const weights = getMatchingWeights();
  const rulesMap = buildVerificationRulesMap();
  const requiredSkills = safeJsonParse<string[]>(duty.required_skills_json, []);
  const categoryRule = rulesMap.get(`duty_category:${duty.care_type}`);
  const skillRules = requiredSkills.map((sk) => ({
    sk,
    meta: resolveSkillMeta(sk),
    rule: rulesMap.get(`skill:${sk}`),
  }));

  const isHighRiskDuty =
    duty.risk_classification === 'High-Risk Clinical Care' ||
    Boolean(duty.require_competency_assessment) ||
    skillRules.some((sr) => sr.meta.highRisk || Boolean(sr.rule?.requires_competency_assessment));

  const requireSkillEvidence =
    Boolean(duty.require_skill_evidence) ||
    Boolean(categoryRule?.requires_skill_evidence) ||
    isHighRiskDuty;

  const requireCompetencyAssessment =
    Boolean(duty.require_competency_assessment) ||
    Boolean(categoryRule?.requires_competency_assessment);

  const badgeRequired =
    Boolean(duty.require_verified_badge) ||
    Boolean(categoryRule?.requires_verified_badge) ||
    skillRules.some((sr) => Boolean(sr.rule?.requires_verified_badge));

  const policeRequired =
    Boolean(duty.require_police_verified) ||
    Boolean(categoryRule?.requires_police_verified) ||
    skillRules.some((sr) => Boolean(sr.rule?.requires_police_verified));

  const councilRequired =
    Boolean(duty.require_council_registration) ||
    Boolean(categoryRule?.requires_council_registration) ||
    skillRules.some((sr) => Boolean(sr.rule?.requires_council_registration));

  const maxRequiredQualRank = Math.max(
    0,
    getMinimumRequiredQualificationRank(duty.min_qualification),
    getMinimumRequiredQualificationRank(categoryRule?.min_qualification),
    ...skillRules.map((sr) => getMinimumRequiredQualificationRank(sr.rule?.min_qualification))
  );

  const maxRequiredExp = Math.max(
    Number(duty.min_experience_years || 0),
    Number(categoryRule?.min_experience_years || 0),
    ...skillRules.map((sr) => Number(sr.rule?.min_experience_years || 0))
  );

  // Load all nurses so Admin & Clinical Reviewer see complete bucket counts (Eligible, Clinical Review, Not Eligible)
  const nurseRows = db
    .prepare(
      `SELECT u.id as nurse_id, u.full_name, u.mobile, u.email, u.is_active,
              p.application_id, p.application_status, p.verification_status,
              p.city, p.locality, p.state, p.qualification, p.experience_years,
              p.registration_number, p.lat, p.lng, p.travel_radius_km,
              p.availability_type, p.skills_json, p.shift_preferences_json,
              COALESCE(b.badge_status, 'Not Available') as badge_status,
              COALESCE(pv.status, 'Not Started') as police_status,
              s.knowledge_score, s.risk_level as screening_risk_level, s.reviewer_status as screening_reviewer_status,
              (SELECT COUNT(*) FROM duty_offers o WHERE o.nurse_id = u.id AND o.status = 'Assignment Confirmed') as confirmed_assignments_count
       FROM users u
       JOIN nurse_profiles p ON p.user_id = u.id
       LEFT JOIN badge_applications b ON b.user_id = u.id
       LEFT JOIN police_verifications pv ON pv.user_id = u.id
       LEFT JOIN ai_screenings s ON s.user_id = u.id
       WHERE u.role = 'nurse'
       ORDER BY u.id ASC`
    )
    .all() as any[];

  const decisionRows = db
    .prepare(
      `SELECT d.*, u.full_name as clinical_reviewer_name
       FROM duty_candidate_decisions d
       LEFT JOIN users u ON u.id = d.clinical_reviewed_by
       WHERE d.duty_id = ?`
    )
    .all(duty.id) as any[];
  const decisionMap = new Map(decisionRows.map((d) => [d.nurse_id, d]));

  const offerRows = db
    .prepare(
      `SELECT id, nurse_id, status, offer_status, family_agreement_status,
              offer_sent_at, offer_viewed_at, offer_responded_at
       FROM duty_offers
       WHERE duty_id = ?`
    )
    .all(duty.id) as any[];
  const offerMap = new Map(offerRows.map((o) => [o.nurse_id, o]));

  const dutyLat = duty.lat !== null && duty.lat !== undefined ? Number(duty.lat) : null;
  const dutyLng = duty.lng !== null && duty.lng !== undefined ? Number(duty.lng) : null;
  const dutyCity = String(duty.city || '')
    .trim()
    .toLowerCase();
  const isLiveInDuty = String(duty.care_mode || duty.shift_type || '')
    .toLowerCase()
    .includes('live-in');

  const candidates: CandidateMatchResult[] = nurseRows.map((n) => {
    const decision = decisionMap.get(n.nurse_id);
    const existingOffer = offerMap.get(n.nurse_id) || null;
    const structuredSkills = getNurseSkillsWithDetails(n.nurse_id);
    const skillsMap = new Map<
      string,
      {
        skill_id: string;
        label: string;
        assessment_status: string;
        supporting_evidence: string;
        experience_duration: string;
        high_risk: boolean;
      }
    >();

    for (const s of structuredSkills) {
      skillsMap.set(s.skill_id, {
        skill_id: s.skill_id,
        label: s.label,
        assessment_status: s.assessment_status || 'Self-Declared',
        supporting_evidence: s.supporting_evidence || '',
        experience_duration: s.experience_duration || '',
        high_risk: Boolean(s.high_risk),
      });
    }
    const legacySkills = safeJsonParse<{ id: string }[]>(n.skills_json, []);
    for (const ls of legacySkills) {
      if (ls?.id && !skillsMap.has(ls.id)) {
        const meta = resolveSkillMeta(ls.id);
        skillsMap.set(ls.id, {
          skill_id: ls.id,
          label: meta.label,
          assessment_status: 'Self-Declared',
          supporting_evidence: '',
          experience_duration: '',
          high_risk: meta.highRisk,
        });
      }
    }

    const docs = db
      .prepare(
        "SELECT doc_type, status, verification_status FROM nurse_documents WHERE user_id = ? AND status NOT IN ('Rejected', 'Expired', 'Issue Found')"
      )
      .all(n.nurse_id) as { doc_type: string; status: string; verification_status: string }[];
    const hasCouncilDoc = docs.some((d) => d.doc_type === 'council_registration');
    const hasExpOrCertDoc = docs.some(
      (d) => d.doc_type === 'experience_letter' || d.doc_type === 'nursing_certificate'
    );

    const shifts = safeJsonParse<string[]>(n.shift_preferences_json, []);
    const nurseLat = n.lat !== null && n.lat !== undefined ? Number(n.lat) : null;
    const nurseLng = n.lng !== null && n.lng !== undefined ? Number(n.lng) : null;
    const distKm = haversineKm(nurseLat, nurseLng, dutyLat, dutyLng);
    const radiusKm = Number(n.travel_radius_km || 15);
    const allowedRadius = isLiveInDuty ? Math.max(radiusKm, 35) : radiusKm;
    const nurseCity = String(n.city || '')
      .trim()
      .toLowerCase();
    const withinRadius =
      distKm !== null ? distKm <= allowedRadius : !nurseCity || !dutyCity || nurseCity === dutyCity;

    const locationCompatibility =
      distKm !== null
        ? withinRadius
          ? `~${distKm} km away (within ${allowedRadius} km radius)`
          : `~${distKm} km away (outside ${allowedRadius} km radius)`
        : nurseCity && dutyCity
          ? nurseCity === dutyCity
            ? `Same city (${n.city})`
            : `Different city (${n.city} vs ${duty.city})`
          : 'City match pending coordinates';

    // =========================================================================
    // STAGE A: HARD ELIGIBILITY FILTERS & CLINICAL REVIEW DETECTION
    // =========================================================================
    const hardBlockers: string[] = [];
    const outstandingReviewRequirements: string[] = [];
    const matchedSkills: string[] = [];
    const missingSkills: string[] = [];

    // Gate 1 & 9: Active, not suspended, profile Approved
    if (n.is_active !== 1 || n.application_status === 'Suspended') {
      hardBlockers.push('Nurse account is suspended or inactive.');
    }
    if (n.application_status !== 'Approved') {
      hardBlockers.push(`Profile is not Approved (current status: ${n.application_status}).`);
    }

    // Admin explicit exclusion
    if (decision?.admin_status === 'Excluded') {
      hardBlockers.push(
        `Excluded by Admin${decision.admin_remarks ? `: ${decision.admin_remarks}` : '.'}`
      );
    }

    // Clinical Reviewer explicitly rejected candidate for this duty
    if (decision?.clinical_review_status === 'Not Cleared') {
      hardBlockers.push(
        `Not cleared by Clinical Reviewer${decision.clinical_reviewer_remarks ? `: ${decision.clinical_reviewer_remarks}` : '.'}`
      );
    }

    // Gate 2: Appropriate qualification
    const nurseQualRank = getQualificationRank(n.qualification);
    if (maxRequiredQualRank > 0 && nurseQualRank < maxRequiredQualRank) {
      hardBlockers.push(
        `Qualification (${n.qualification || 'Not stated'}) is below required minimum (${duty.min_qualification || categoryRule?.min_qualification || 'GNM / B.Sc.'}).`
      );
    }

    // Gate 3: Applicable professional registration
    if (councilRequired && !String(n.registration_number || '').trim() && !hasCouncilDoc) {
      hardBlockers.push('Missing mandatory Nursing Council Registration number or certificate.');
    }

    // Gate 6: Risk-based verification requirements (Badge & Police)
    if (badgeRequired && n.badge_status !== 'Verified') {
      hardBlockers.push(`Requires active Maruti Dreamkits Verified Badge (current: ${n.badge_status}).`);
    }
    if (policeRequired && n.police_status !== 'Verified') {
      hardBlockers.push(`Requires Verified Police Clearance (current: ${n.police_status}).`);
    }

    // Minimum experience check
    const expYears = Number(n.experience_years || 0);
    if (maxRequiredExp > 0 && expYears < maxRequiredExp) {
      hardBlockers.push(`Requires at least ${maxRequiredExp} year(s) of experience (profile has ${expYears} yrs).`);
    }

    // Gate 7: Availability
    if (String(n.availability_type || '').toLowerCase() === 'not available') {
      hardBlockers.push('Nurse availability is currently set to Not Available.');
    }

    // Gate 8: Location compatibility
    if (!withinRadius) {
      hardBlockers.push(`Location outside travel compatibility (${locationCompatibility}).`);
    }

    // Gate 4 & 5: Required skills, supporting evidence & clinical competency assessment
    const clinicalClearedForDuty = decision?.clinical_review_status === 'Recommend Approval';

    for (const { sk, meta, rule } of skillRules) {
      const nurseSkill = skillsMap.get(sk);
      if (!nurseSkill) {
        missingSkills.push(meta.label);
        hardBlockers.push(`Missing required clinical skill: ${meta.label}.`);
        continue;
      }

      if (nurseSkill.assessment_status === 'Not Competent') {
        hardBlockers.push(`Skill "${meta.label}" was assessed as Not Competent.`);
        continue;
      }

      const skillNeedsCompetency =
        requireCompetencyAssessment || Boolean(rule?.requires_competency_assessment) || meta.highRisk;
      const skillNeedsEvidence =
        requireSkillEvidence || Boolean(rule?.requires_skill_evidence) || meta.highRisk;

      const isCompetent = nurseSkill.assessment_status === 'Competent';
      const hasEvidenceText = Boolean(nurseSkill.supporting_evidence.trim());
      const hasEvidenceProof = hasEvidenceText || hasExpOrCertDoc;

      if (isCompetent) {
        matchedSkills.push(sk);
        continue;
      }

      // Skill is self-declared / under review / training recommended:
      // Selecting a high-risk skill (e.g., tracheostomy) MUST NOT automatically qualify the nurse.
      if (skillNeedsCompetency || skillNeedsEvidence) {
        if (clinicalClearedForDuty) {
          matchedSkills.push(sk);
        } else if (nurseSkill.assessment_status === 'Training Recommended') {
          outstandingReviewRequirements.push(
            `Skill "${meta.label}" is marked Training Recommended — Clinical Reviewer sign-off required before assignment.`
          );
        } else if (skillNeedsCompetency && !isCompetent) {
          outstandingReviewRequirements.push(
            `Skill "${meta.label}" is ${nurseSkill.assessment_status} without Clinical Reviewer competency sign-off${!hasEvidenceProof ? ' or supporting evidence' : ''}.`
          );
        } else if (skillNeedsEvidence && !hasEvidenceProof) {
          outstandingReviewRequirements.push(
            `Skill "${meta.label}" lacks supporting experience evidence or hospital certificate — flagged for Clinical Review.`
          );
        } else {
          matchedSkills.push(sk);
        }
      } else {
        matchedSkills.push(sk);
      }
    }

    // Check explicit referral or pending clinical review flag
    if (
      decision?.admin_status === 'Referred to Clinical Review' ||
      decision?.clinical_review_status === 'Pending Clinical Review' ||
      decision?.clinical_review_status === 'Further Assessment Needed'
    ) {
      if (!clinicalClearedForDuty) {
        outstandingReviewRequirements.push(
          decision.clinical_review_status === 'Further Assessment Needed'
            ? `Clinical Reviewer requested further assessment${decision.clinical_reviewer_remarks ? `: ${decision.clinical_reviewer_remarks}` : '.'}`
            : `Case flagged for Clinical Reviewer evaluation${decision.admin_remarks ? `: ${decision.admin_remarks}` : '.'}`
        );
      }
    }

    if (decision?.admin_status === 'Evidence Requested' && !clinicalClearedForDuty) {
      outstandingReviewRequirements.push(
        `Additional supporting evidence requested by Admin${decision.admin_remarks ? `: ${decision.admin_remarks}` : '.'}`
      );
    }

    if (n.screening_risk_level === 'High' && n.screening_reviewer_status !== 'Reviewed - Cleared' && !clinicalClearedForDuty) {
      outstandingReviewRequirements.push('Safety screening flagged High Risk and awaits Clinical Reviewer clearance.');
    }

    // Determine Stage A outcome & Classification
    let classification: MatchClassification = 'Not Eligible';
    let stageAPassed = false;
    let rankOrder = 0;

    // =========================================================================
    // STAGE B: WEIGHTED FACTOR EVALUATION (ONLY FOR STAGE-A ELIGIBLE NURSES)
    // =========================================================================
    const expTarget = Math.max(maxRequiredExp + 3, 5);
    const expNorm = clamp01(expYears / expTarget);

    let competentCount = 0;
    let evidencedCount = 0;
    for (const sk of requiredSkills) {
      const ns = skillsMap.get(sk);
      if (!ns) continue;
      if (ns.assessment_status === 'Competent') competentCount += 1;
      else if (ns.supporting_evidence.trim() || hasExpOrCertDoc) evidencedCount += 1;
    }
    const skillNorm =
      requiredSkills.length === 0
        ? 0.85
        : clamp01((competentCount * 1.0 + evidencedCount * 0.65 + (matchedSkills.length - competentCount - evidencedCount) * 0.45) / requiredSkills.length);

    const qualNorm = clamp01(nurseQualRank / 4); // B.Sc. / M.Sc. = 1.0, GNM = 0.75, ANM = 0.5
    const locNorm =
      distKm !== null
        ? withinRadius
          ? clamp01(1 - distKm / Math.max(allowedRadius * 1.25, 10))
          : 0
        : withinRadius
          ? 0.75
          : 0;

    const shiftLower = `${duty.care_mode || ''} ${duty.shift_type || ''}`.toLowerCase();
    const shiftAligned =
      shifts.length > 0 &&
      shifts.some((sh) => {
        const token = sh.toLowerCase().split(/[\s-]+/)[0];
        return token && shiftLower.includes(token);
      });
    const availNorm =
      String(n.availability_type || '').toLowerCase() === 'not available'
        ? 0
        : shiftAligned
          ? 1.0
          : n.availability_type
            ? 0.65
            : 0.5;

    const perfNorm = clamp01(
      (n.badge_status === 'Verified' ? 0.4 : 0) +
        (Number(n.confirmed_assignments_count || 0) > 0 ? 0.35 : 0.1) +
        (n.screening_reviewer_status === 'Reviewed - Cleared' || Number(n.knowledge_score || 0) >= 80 ? 0.25 : 0.1)
    );

    const weightedTotal =
      expNorm * weights.experience +
      skillNorm * weights.skill_evidence +
      qualNorm * weights.qualifications +
      locNorm * weights.location +
      availNorm * weights.availability +
      perfNorm * weights.performance;

    if (hardBlockers.length > 0) {
      classification = 'Not Eligible';
      stageAPassed = false;
      rankOrder = 0;
    } else if (outstandingReviewRequirements.length > 0) {
      // NEVER ranked as Strong/Possible Match until Clinical Review clears it!
      classification = 'Requires Clinical Review';
      stageAPassed = false;
      rankOrder = 100 + Math.round(weightedTotal * 0.5);
    } else {
      stageAPassed = true;
      classification = weightedTotal >= 68 ? 'Strong Match' : 'Possible Match';
      rankOrder = (classification === 'Strong Match' ? 300 : 200) + Math.round(weightedTotal);
    }

    const factorSummary = {
      experience: `${expYears} yrs clinical experience (weight ${weights.experience}%)`,
      skill_evidence:
        requiredSkills.length === 0
          ? `General care scope aligned (weight ${weights.skill_evidence}%)`
          : `${competentCount} clinically assessed Competent, ${matchedSkills.length}/${requiredSkills.length} required skills matched (weight ${weights.skill_evidence}%)`,
      qualifications: `${n.qualification || 'Qualification not specified'}${n.registration_number ? ' • Registered' : ''} (weight ${weights.qualifications}%)`,
      location: `${locationCompatibility} (weight ${weights.location}%)`,
      availability: `${n.availability_type || 'Flexible'}${shiftAligned ? ' • Shift preference aligned' : ' • Confirm shift timing'} (weight ${weights.availability}%)`,
      performance: `${n.badge_status === 'Verified' ? 'Verified Badge Active' : 'Standard Verified'} • ${Number(n.confirmed_assignments_count || 0)} confirmed assignment(s) (weight ${weights.performance}%)`,
    };

    const matchingExplanation: string[] = [];
    if (stageAPassed) {
      matchingExplanation.push(
        `Passed all mandatory eligibility gates (Approved profile, qualification, verification, availability, and locality).`
      );
      matchingExplanation.push(`${expYears} yrs experience with ${n.qualification || 'nursing credentials'}.`);
      if (requiredSkills.length > 0) {
        matchingExplanation.push(
          competentCount === requiredSkills.length
            ? `All ${requiredSkills.length} required skill(s) clinically assessed Competent.`
            : `${matchedSkills.length}/${requiredSkills.length} required skill(s) matched (${competentCount} formally assessed Competent).`
        );
      }
      matchingExplanation.push(`Location: ${locationCompatibility}.`);
      matchingExplanation.push(
        shiftAligned
          ? `Shift preference aligns with ${duty.care_mode || duty.shift_type}.`
          : `Confirm shift timing (${duty.shift_type}) during coordinator call.`
      );
      if (n.badge_status === 'Verified') {
        matchingExplanation.push('Holds active Maruti Dreamkits Verified Badge.');
      }
    } else if (classification === 'Requires Clinical Review') {
      matchingExplanation.push(
        'Meets baseline profile, qualification, verification, and locality requirements, but cannot be ranked eligible until clinical review clears outstanding items.'
      );
      for (const reqItem of outstandingReviewRequirements) {
        matchingExplanation.push(reqItem);
      }
    } else {
      for (const blocker of hardBlockers) {
        matchingExplanation.push(blocker);
      }
    }

    const advisoryNote =
      classification === 'Strong Match'
        ? 'Advisory: Strong alignment across clinical experience, assessed skills, qualification, and locality. Admin holds final shortlisting and offer authority.'
        : classification === 'Possible Match'
          ? 'Advisory: Meets all mandatory eligibility gates with moderate secondary fit. Confirm shift timing or experience depth before sending a formal offer.'
          : classification === 'Requires Clinical Review'
            ? 'Advisory: Clinical Reviewer sign-off or additional supporting skill evidence is required before this nurse can be offered this care duty.'
            : 'Advisory: Does not meet mandatory eligibility requirements for this care opportunity.';

    const allSkillsDisplay = Array.from(skillsMap.values()).map((s) => ({
      ...s,
      requiredForDuty: requiredSkills.includes(s.skill_id),
    }));

    return {
      nurseId: n.nurse_id,
      nurse_id: n.nurse_id,
      fullName: n.full_name,
      full_name: n.full_name,
      applicationId: n.application_id || `MDK-${n.nurse_id}`,
      mobile: n.mobile,
      email: n.email,
      city: n.city || '',
      locality: n.locality || '',
      qualification: n.qualification || '—',
      experienceYears: expYears,
      availabilityType: n.availability_type || 'Not specified',
      shiftPreferences: shifts,
      applicationStatus: n.application_status,
      verificationStatus: n.verification_status || 'Not Started',
      badgeStatus: n.badge_status,
      verifiedBadge: n.badge_status === 'Verified',
      policeStatus: n.police_status,
      distanceKm: distKm,
      distance_km: distKm,
      travelRadiusKm: radiusKm,
      locationCompatibility,
      withinRadius,
      skills: allSkillsDisplay,
      matchedSkills,
      missingSkills,
      classification,
      stageAPassed,
      hardBlockers,
      outstandingReviewRequirements,
      matchingExplanation,
      rationale: matchingExplanation.join(' • '),
      advisoryNote,
      rankOrder,
      factorSummary,
      adminDecision: {
        admin_status: decision?.admin_status || 'None',
        admin_remarks: decision?.admin_remarks || '',
        override_applied: Boolean(decision?.override_applied),
        override_reason: decision?.override_reason || '',
        clinical_review_status: decision?.clinical_review_status || 'Not Required',
        clinical_reviewer_remarks: decision?.clinical_reviewer_remarks || '',
        clinical_reviewer_name: decision?.clinical_reviewer_name || '',
        clinical_reviewed_at: decision?.clinical_reviewed_at || null,
      },
      existingOffer: existingOffer
        ? {
            id: existingOffer.id,
            status: existingOffer.status,
            offer_status: existingOffer.offer_status || null,
            family_agreement_status: existingOffer.family_agreement_status || 'Pending',
            offer_sent_at: existingOffer.offer_sent_at || null,
            offer_viewed_at: existingOffer.offer_viewed_at || null,
            offer_responded_at: existingOffer.offer_responded_at || null,
          }
        : null,
    };
  });

  // Sort strictly by tier: Strong Match -> Possible Match -> Requires Clinical Review -> Not Eligible
  candidates.sort((a, b) => b.rankOrder - a.rankOrder || b.experienceYears - a.experienceYears);

  const strongMatches = candidates.filter((c) => c.classification === 'Strong Match').length;
  const possibleMatches = candidates.filter((c) => c.classification === 'Possible Match').length;
  const clinicalReviewRequired = candidates.filter((c) => c.classification === 'Requires Clinical Review').length;
  const notEligible = candidates.filter((c) => c.classification === 'Not Eligible').length;
  const shortlistedCount = candidates.filter(
    (c) => c.adminDecision.admin_status === 'Shortlisted' || c.existingOffer?.status === 'Shortlisted'
  ).length;

  return {
    dutyId: duty.id,
    dutyCode: duty.duty_code,
    riskClassification: duty.risk_classification || 'Basic Assistance',
    weights,
    summary: {
      totalCandidatesInspected: candidates.length,
      totalEligible: strongMatches + possibleMatches,
      strongMatches,
      possibleMatches,
      clinicalReviewRequired,
      notEligible,
      shortlistedCount,
    },
    candidates,
  };
}
