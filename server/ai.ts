import { GoogleGenAI, Type } from '@google/genai';

const MODEL_ID = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface DocumentOcrResult {
  readable: boolean;
  documentType: string;
  extractedName: string;
  extractedDob: string;
  extractedRegNo: string;
  extractedExpiry: string;
  missingFields: string[];
  expiryIssues: string[];
  mismatches: string[];
  summary: string;
}

export async function analyzeDocumentWithGemini(params: {
  fileBuffer: Buffer;
  mimeType: string;
  expectedDocType: string;
  profileName: string;
  profileDob: string;
  profileRegNo: string;
  declaredExpiry?: string;
}): Promise<DocumentOcrResult> {
  const ai = getGeminiClient();
  const base64Data = params.fileBuffer.toString('base64');
  const today = new Date().toISOString().slice(0, 10);

  const prompt = `You are an Indian healthcare credential verification assistant for Maruti Dreamkits.
Today's date is ${today}.
Inspect the attached uploaded document (${params.expectedDocType}) carefully.
Compare extracted values against the applicant's profile:
- Profile Full Name: ${params.profileName || 'Not provided'}
- Profile DOB: ${params.profileDob || 'Not provided'}
- Profile Council Registration Number: ${params.profileRegNo || 'Not provided'}
- Nurse Declared Expiry Date: ${params.declaredExpiry || 'Not provided'}

Return strictly JSON matching the schema:
- readable: boolean (false if blurry, cut-off, unreadable, or not a valid document)
- documentType: detected document category
- extractedName: full name printed on document (or empty string if absent)
- extractedDob: date of birth printed on document in YYYY-MM-DD if visible (or empty string)
- extractedRegNo: nursing council registration number if visible (or empty string)
- extractedExpiry: validity/expiry date in YYYY-MM-DD if visible (or empty string)
- missingFields: array of expected fields missing or illegible on this document (e.g. "Issuing authority seal not visible", "Registration expiry date missing")
- expiryIssues: array of expiry warnings if expired or expiring within 60 days or conflicting with declared expiry
- mismatches: array of clear human-readable discrepancy notes if extracted details conflict with profile
- summary: 1-2 sentence advisory summary for the human Admin verifier (never approve or reject the nurse yourself).`;

  const response = await ai.models.generateContent({
    model: MODEL_ID,
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: params.mimeType,
            },
          },
          { text: prompt },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          readable: { type: Type.BOOLEAN },
          documentType: { type: Type.STRING },
          extractedName: { type: Type.STRING },
          extractedDob: { type: Type.STRING },
          extractedRegNo: { type: Type.STRING },
          extractedExpiry: { type: Type.STRING },
          missingFields: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          expiryIssues: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          mismatches: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          summary: { type: Type.STRING },
        },
        required: [
          'readable',
          'documentType',
          'extractedName',
          'extractedDob',
          'extractedRegNo',
          'extractedExpiry',
          'missingFields',
          'expiryIssues',
          'mismatches',
          'summary',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Empty response received from Gemini document analysis.');
  }
  return JSON.parse(text) as DocumentOcrResult;
}

export interface ScreeningEvaluationResult {
  knowledgeScore: number;
  safetyRating: string;
  communicationRating: string;
  riskLevel: 'Low' | 'Medium' | 'High';
  riskFlags: string[];
  adminBrief: string;
}

export async function evaluateScreeningWithGemini(params: {
  qualification: string;
  experienceYears: number;
  skills: { id: string; level: string }[];
  mcqScore: number;
  mcqWrongDomains: string[];
  shortAnswers: { prompt: string; answer: string }[];
  registrationExpiry: string;
}): Promise<ScreeningEvaluationResult> {
  const ai = getGeminiClient();

  const prompt = `You are a clinical quality advisory engine for Maruti Dreamkits (Indian home healthcare nurse onboarding).
IMPORTANT POLICY: Your output is strictly advisory for human Admin reviewers. Never auto-approve or auto-reject a nurse.

Applicant Context:
- Qualification: ${params.qualification || 'Not provided'}
- Years of Experience: ${params.experienceYears}
- Council Registration Expiry: ${params.registrationExpiry || 'Not provided'}
- Selected Skills: ${JSON.stringify(params.skills)}
- Objective Clinical/Safety MCQ Score: ${params.mcqScore}%
- Missed MCQ Domains: ${params.mcqWrongDomains.join(', ') || 'None'}

Situational Short Answers:
${params.shortAnswers.map((s, i) => `Q${i + 1}: ${s.prompt}\nNurse Answer: ${s.answer || '(No answer)'}`).join('\n\n')}

Evaluate carefully:
1. Combined knowledgeScore (0-100) weighting MCQ accuracy and clinical soundness of short answers.
2. safetyRating: one of "Strong", "Good", "Needs Review", "Concern".
3. communicationRating: one of "Clear & Empathetic", "Clear", "Adequate", "Needs Coaching".
4. riskLevel: "Low", "Medium", or "High". Flag "High" if an ANM or junior nurse (<2 yrs) claims Advanced ICU/ventilator/tracheostomy skills, or shows unsafe clinical/medication escalation behavior, or missed multiple core safety questions.
5. riskFlags: array of specific, actionable flags for the Admin reviewer (empty array if none).
6. adminBrief: 2-3 sentence concise advisory summary for the human Admin verifier.`;

  const response = await ai.models.generateContent({
    model: MODEL_ID,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          knowledgeScore: { type: Type.INTEGER },
          safetyRating: { type: Type.STRING },
          communicationRating: { type: Type.STRING },
          riskLevel: { type: Type.STRING },
          riskFlags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          adminBrief: { type: Type.STRING },
        },
        required: [
          'knowledgeScore',
          'safetyRating',
          'communicationRating',
          'riskLevel',
          'riskFlags',
          'adminBrief',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Empty response received from Gemini screening evaluation.');
  }
  const parsed = JSON.parse(text) as ScreeningEvaluationResult;
  const normalizedRisk: 'Low' | 'Medium' | 'High' =
    parsed.riskLevel === 'High' || parsed.riskLevel === 'Medium' ? parsed.riskLevel : 'Low';
  return {
    ...parsed,
    knowledgeScore: Math.max(0, Math.min(100, Math.round(parsed.knowledgeScore))),
    riskLevel: normalizedRisk,
  };
}

export interface DutyMatchRanking {
  nurseId: number;
  matchScore: number;
  rationale: string;
}

export async function rankNursesForDutyWithGemini(params: {
  duty: {
    title: string;
    careType: string;
    locality: string;
    city: string;
    shiftType: string;
    requiredSkills: string[];
    requireVerifiedBadge: boolean;
    careNotes: string;
  };
  candidates: {
    nurseId: number;
    fullName: string;
    qualification: string;
    experienceYears: number;
    city: string;
    locality: string;
    distanceKm: number | null;
    travelRadiusKm: number;
    verifiedBadge: boolean;
    skills: { id: string; level: string }[];
    shiftPreferences: string[];
    screeningScore: number | null;
  }[];
}): Promise<DutyMatchRanking[]> {
  if (params.candidates.length === 0) return [];
  const ai = getGeminiClient();

  const prompt = `You are a care-duty matching assistant for Maruti Dreamkits Admin coordinators.
Rank the following pre-filtered eligible nurses for this home-care duty requirement.
IMPORTANT: Only suggest ranked recommendations with transparent match rationale — the human Admin chooses who receives an offer.

Duty Requirement:
${JSON.stringify(params.duty, null, 2)}

Eligible Approved Nurses:
${JSON.stringify(params.candidates, null, 2)}

Return a JSON object containing a "rankings" array sorted best-first, with nurseId, matchScore (0-100), and a crisp 1-sentence rationale highlighting skill fit, badge status, shift fit, and proximity.`;

  const response = await ai.models.generateContent({
    model: MODEL_ID,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          rankings: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                nurseId: { type: Type.INTEGER },
                matchScore: { type: Type.INTEGER },
                rationale: { type: Type.STRING },
              },
              required: ['nurseId', 'matchScore', 'rationale'],
            },
          },
        },
        required: ['rankings'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Empty response received from Gemini duty matching.');
  }
  const parsed = JSON.parse(text) as { rankings: DutyMatchRanking[] };
  return parsed.rankings || [];
}

const PII_REGEXES: { label: string; regex: RegExp }[] = [
  { label: 'Phone number', regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/ },
  { label: 'Email address', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
  { label: 'Aadhaar-like 12-digit ID', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { label: 'PAN number', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  {
    label: 'Patient-identifying name or record ID',
    regex: /\b(?:[Pp]atient(?:\s+[Nn]ame)?|[Mm]rs?\.|[Mm]s\.|[Ss]hri|[Ss]mt)\s*[:\-]?\s*[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})+\b/,
  },
  {
    label: 'Hospital MRN / UHID / IPD / Bed number',
    regex: /\b(?:uhid|mrn|ipd|opd|(?:bed|room)(?:\s*(?:no\.?|number|#))?)\s*[:#\-]?\s+(?=[A-Z0-9-]*\d)[A-Z0-9-]{2,}\b/i,
  },
  {
    label: 'Specific residential address',
    regex: /\b(?:flat|apt|apartment|house|bungalow|plot|villa)\s*(?:no\.?|number|#)?\s*\d+[A-Z]?\b/i,
  },
];

export async function moderateCommunityContent(params: {
  title: string;
  body: string;
}): Promise<{ allowed: boolean; reason: string }> {
  const combined = `${params.title}\n${params.body}`;
  for (const rule of PII_REGEXES) {
    if (rule.regex.test(combined)) {
      return {
        allowed: false,
        reason: `Blocked for nurse & patient safety: ${rule.label} detected. Never share patient names, hospital IDs, residential addresses, phone numbers, emails, or private contact details in the community.`,
      };
    }
  }

  // If GEMINI_API_KEY is available, also run semantic moderation for patient-identifiable data or unsafe medical advice
  if (!process.env.GEMINI_API_KEY) {
    return { allowed: true, reason: 'Passed privacy filter.' };
  }

  const ai = getGeminiClient();
  const prompt = `You are a safety moderator for the Maruti Dreamkits Nurse Community in India.
Review this post/comment and reject it ONLY if it contains:
1. Patient-identifiable information (patient full names, specific residential addresses, hospital room/bed numbers, private family details)
2. Direct personal contact solicitation (phone/WhatsApp handles, personal UPI/payment links)
3. Abusive/harassing language or clearly dangerous medical instruction.

Allow general educational nursing tips, career questions, training discussions, and anonymized lessons learned.

Text:
${combined}`;

  const response = await ai.models.generateContent({
    model: MODEL_ID,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          allowed: { type: Type.BOOLEAN },
          reason: { type: Type.STRING },
        },
        required: ['allowed', 'reason'],
      },
    },
  });

  const text = response.text;
  if (!text) return { allowed: true, reason: 'Moderation check passed.' };
  return JSON.parse(text) as { allowed: boolean; reason: string };
}

export interface OralScenarioEvaluation {
  id: 'oral_suctioning' | 'oral_catheter' | 'oral_ryles_tube';
  title: string;
  covered_steps: string[];
  missed_critical_steps: string[];
  advisory_score: number;
  reviewer_summary: string;
}

export interface OralCompetencyEvaluationResult {
  covered_steps: string[];
  missed_critical_steps: string[];
  advisory_score: number;
  reviewer_summary: string;
  scenarios: OralScenarioEvaluation[];
}

export async function evaluateOralCompetencyWithGemini(params: {
  qualification: string;
  experienceYears: number;
  language: 'en' | 'hi';
  items: {
    id: 'oral_suctioning' | 'oral_catheter' | 'oral_ryles_tube';
    title: string;
    prompt: string;
    checklist: {
      infectionControl: string;
      patientPositioning: string;
      tubeOrCatheterVerification: string;
      redFlagStopSigns: string;
    };
    transcript: string;
  }[];
}): Promise<OralCompetencyEvaluationResult> {
  const ai = getGeminiClient();

  const systemInstruction = `You are a clinical nursing safety evaluator assisting human Clinical Reviewers at Maruti Dreamkits (Indian home healthcare).
CRITICAL POLICY:
- Your output is strictly advisory ("AI Advisory — Pending Human Clinical Reviewer Sign-Off"). Never auto-approve or auto-reject a nurse.
- Evaluate each nurse's dictated oral response (which may be in English, Hindi, or Hinglish) against the 4 mandatory clinical safety pillars:
  1) Infection control (hand hygiene, PPE/sterile technique, clean equipment)
  2) Patient positioning (head elevation/Semi-Fowler's, airway/aspiration safety, privacy)
  3) Tube/catheter verification (placement check, suction pressure/duration, balloon & backflow check, gastric residual/marking/flushing)
  4) Red-flag stop signs (hypoxia/SpO2 drop, bleeding, pain/resistance, choking/aspiration, fever/anuria, immediate stop & physician escalation)
- Be thorough, fair to spoken dictation phrasing (including Hindi/Hinglish clinical terms), and strict about patient-safety omissions.
- Always write the JSON output fields in clear professional English for the human Clinical Reviewer.
- If a scenario transcript is empty or too brief to verify safety, score it low (0-20) and list the missed critical steps clearly.
- Return strictly valid JSON matching the required schema.`;

  const userInput = `Applicant Context:
- Qualification: ${params.qualification || 'Not specified'}
- Years of Experience: ${Number.isFinite(params.experienceYears) ? params.experienceYears : 0}
- Dictation Language Mode: ${params.language === 'hi' ? 'Hindi (hi-IN)' : 'English (en-IN)'}

Practical Oral Clinical Scenarios & Nurse Dictated Transcripts:
${params.items
  .map(
    (item, idx) => `=== Scenario ${idx + 1}: ${item.title} (id: ${item.id}) ===
Prompt: ${item.prompt}
Expected Nursing Safety Checklist:
- Infection Control: ${item.checklist.infectionControl}
- Patient Positioning: ${item.checklist.patientPositioning}
- Tube / Catheter Verification: ${item.checklist.tubeOrCatheterVerification}
- Red-Flag Stop Signs: ${item.checklist.redFlagStopSigns}
Nurse Dictated Transcript:
${item.transcript.trim() || '(No response dictated)'}`
  )
  .join('\n\n')}

Produce:
1. Top-level covered_steps: concise list of key safety practices the nurse correctly articulated across the scenarios.
2. Top-level missed_critical_steps: concise list of critical safety omissions or unsafe practices the human Clinical Reviewer must probe during sign-off.
3. Top-level advisory_score: integer 0-100 reflecting overall clinical safety readiness across the 3 scenarios.
4. Top-level reviewer_summary: 2-3 sentence advisory brief for the human Clinical Reviewer.
5. scenarios: array with one entry per scenario (exact matching id and title) containing its own covered_steps, missed_critical_steps, advisory_score (0-100), and 1-2 sentence reviewer_summary.`;

  const runInteraction = async () =>
    ai.interactions.create({
      model: MODEL_ID,
      store: false,
      system_instruction: systemInstruction,
      input: userInput,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            covered_steps: {
              type: 'array',
              items: { type: 'string' },
            },
            missed_critical_steps: {
              type: 'array',
              items: { type: 'string' },
            },
            advisory_score: { type: 'integer' },
            reviewer_summary: { type: 'string' },
            scenarios: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  covered_steps: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  missed_critical_steps: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  advisory_score: { type: 'integer' },
                  reviewer_summary: { type: 'string' },
                },
                required: [
                  'id',
                  'title',
                  'covered_steps',
                  'missed_critical_steps',
                  'advisory_score',
                  'reviewer_summary',
                ],
              },
            },
          },
          required: [
            'covered_steps',
            'missed_critical_steps',
            'advisory_score',
            'reviewer_summary',
            'scenarios',
          ],
        },
      },
    });

  let interaction: any;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      interaction = await runInteraction();
      lastErr = undefined;
      break;
    } catch (err: any) {
      lastErr = err;
      const status = Number(err?.status ?? err?.code ?? 0);
      const msg = String(err?.message || '');
      const retryable = status === 429 || status >= 500 || /network|timeout|ECONNRESET|ETIMEDOUT/i.test(msg);
      if (!retryable || attempt === 2) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }

  if (lastErr) {
    const status = Number((lastErr as any)?.status ?? (lastErr as any)?.code ?? 0);
    const msg = String((lastErr as any)?.message || '');
    if (status === 403 || status === 400 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
      throw new Error('Gemini API key is invalid or unauthorized. Please check GEMINI_API_KEY in Settings > Secrets.');
    }
    if (status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
      throw new Error('Gemini API quota temporarily exceeded. Please retry shortly or check your API key in Settings > Secrets.');
    }
    throw lastErr;
  }

  let rawText = typeof interaction?.output_text === 'string' ? interaction.output_text.trim() : '';
  if (!rawText && Array.isArray(interaction?.outputs)) {
    const textOutput = interaction.outputs.find((o: any) => o?.type === 'text' && typeof o?.text === 'string');
    rawText = (textOutput?.text || '').trim();
  }
  if (!rawText && Array.isArray(interaction?.steps)) {
    const modelStep = [...interaction.steps].reverse().find((s: any) => s?.type === 'model_output');
    if (Array.isArray(modelStep?.content)) {
      rawText = modelStep.content
        .filter((c: any) => c?.type === 'text' && typeof c?.text === 'string')
        .map((c: any) => c.text)
        .join('')
        .trim();
    }
  }
  if (!rawText) {
    throw new Error('Empty response received from Gemini oral clinical evaluation.');
  }

  const parsed = JSON.parse(rawText) as OralCompetencyEvaluationResult;
  const clampScore = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  const cleanList = (arr: unknown) =>
    Array.isArray(arr)
      ? arr
          .map((item) => String(item || '').trim())
          .filter(Boolean)
          .slice(0, 20)
      : [];

  const scenarioMap = new Map<string, OralScenarioEvaluation>();
  for (const s of Array.isArray(parsed.scenarios) ? parsed.scenarios : []) {
    if (s && typeof s.id === 'string') {
      scenarioMap.set(s.id, {
        id: s.id as OralScenarioEvaluation['id'],
        title: String(s.title || s.id),
        covered_steps: cleanList(s.covered_steps),
        missed_critical_steps: cleanList(s.missed_critical_steps),
        advisory_score: clampScore(s.advisory_score),
        reviewer_summary: String(s.reviewer_summary || '').trim(),
      });
    }
  }

  const normalizedScenarios: OralScenarioEvaluation[] = params.items.map((item) => {
    const found = scenarioMap.get(item.id);
    if (found) {
      return { ...found, id: item.id, title: item.title };
    }
    return {
      id: item.id,
      title: item.title,
      covered_steps: [],
      missed_critical_steps: ['No structured assessment returned for this scenario — verify manually.'],
      advisory_score: 0,
      reviewer_summary: 'Manual review required by Clinical Reviewer.',
    };
  });

  return {
    covered_steps: cleanList(parsed.covered_steps),
    missed_critical_steps: cleanList(parsed.missed_critical_steps),
    advisory_score: clampScore(parsed.advisory_score),
    reviewer_summary: String(parsed.reviewer_summary || '').trim(),
    scenarios: normalizedScenarios,
  };
}

