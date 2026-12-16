export const USER_ROLES = ['nurse', 'admin', 'clinical_reviewer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PROFILE_STATUSES = [
  'Draft',
  'Incomplete',
  'Submitted',
  'Under Review',
  'Correction Required',
  'Approved',
  'Rejected',
  'Suspended',
] as const;
export type ProfileStatus = (typeof PROFILE_STATUSES)[number];

export const VERIFICATION_STATUSES = [
  'Not Started',
  'Pending',
  'In Progress',
  'Verified',
  'Issue Found',
  'Expired',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const BUSINESS_TIMEZONE = 'Asia/Kolkata';

export const APPLICATION_STATUSES = [
  'Submitted',
  'Under Admin Review',
  'Shortlisted',
  'Not Selected',
  'Withdrawn',
  'Duty Offer Received',
  'Accepted',
  'Declined',
  'Assignment Confirmed',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const CARE_MODES = [
  'Visiting Nurse',
  'Day Duty',
  'Night Duty',
  '12-Hour Duty',
  '24-Hour Duty',
  'Live-in Care',
  'Short-term Recovery Care',
  'Long-term Home Care',
] as const;
export type CareMode = (typeof CARE_MODES)[number];

export const DUTY_FREQUENCIES = [
  'One-time Visit',
  'Daily Visits',
  'Weekly Schedule',
  'Continuous 12-Hour Shift',
  'Continuous 24-Hour Shift',
  'Live-in Full-time',
  'Short-term Recovery (2–14 days)',
  'Long-term Home Care (1+ month)',
] as const;
export type DutyFrequency = (typeof DUTY_FREQUENCIES)[number];

export const SUBSCRIPTION_PLAN_CODES = ['free', 'pro'] as const;
export type SubscriptionPlanCode = (typeof SUBSCRIPTION_PLAN_CODES)[number];

export const POLICE_STATUSES = [
  'Not Started',
  'Consent Submitted',
  'In Progress',
  'Verified',
  'Issue Found',
  'Additional Information Required',
] as const;
export type PoliceStatus = (typeof POLICE_STATUSES)[number];

export const BADGE_STATUSES = [
  'Not Available',
  'Available',
  'Payment Pending',
  'Assessment Booking Required',
  'Assessment Scheduled',
  'Under Assessment',
  'Verified',
  'Not Approved',
  'Expired',
  'Suspended',
] as const;
export type BadgeStatus = (typeof BADGE_STATUSES)[number];

export const SKILL_ASSESSMENT_STATUSES = [
  'Self-Declared',
  'Under Clinical Review',
  'Competent',
  'Training Recommended',
  'Not Competent',
] as const;
export type SkillAssessmentStatus = (typeof SKILL_ASSESSMENT_STATUSES)[number];

export const SCREENING_REVIEW_STATUSES = [
  'Pending Human Review',
  'Reviewed - Cleared',
  'Reviewed - Follow-up Needed',
  'Training Recommended',
] as const;
export type ScreeningReviewStatus = (typeof SCREENING_REVIEW_STATUSES)[number];

export const CLINICAL_RECOMMENDATIONS = [
  'Pending',
  'Recommend Approval',
  'Recommend Rejection',
  'Recommend Further Training',
  'Recommend Practical Assessment',
] as const;
export type ClinicalRecommendation = (typeof CLINICAL_RECOMMENDATIONS)[number];

export const WORKING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const DUTY_STATUSES = ['Open', 'Offered', 'Assigned', 'Completed', 'Cancelled'] as const;
export type DutyStatus = (typeof DUTY_STATUSES)[number];

export const DUTY_RISK_CLASSIFICATIONS = [
  'Basic Assistance',
  'Moderate Care',
  'High-Risk Clinical Care',
] as const;
export type DutyRiskClassification = (typeof DUTY_RISK_CLASSIFICATIONS)[number];

export const MATCH_CLASSIFICATIONS = [
  'Strong Match',
  'Possible Match',
  'Requires Clinical Review',
  'Not Eligible',
] as const;
export type MatchClassification = (typeof MATCH_CLASSIFICATIONS)[number];

export const FORMAL_OFFER_STATUSES = [
  'Draft',
  'Sent',
  'Viewed',
  'Accepted',
  'Declined',
  'Expired',
  'Cancelled',
  'Assignment Confirmed',
] as const;
export type FormalOfferStatus = (typeof FORMAL_OFFER_STATUSES)[number];

export const FAMILY_AGREEMENT_STATUSES = ['Pending', 'Agreed', 'Declined'] as const;
export type FamilyAgreementStatus = (typeof FAMILY_AGREEMENT_STATUSES)[number];

export const ADMIN_MESSAGE_CATEGORIES = [
  'Additional Documents',
  'Profile Corrections',
  'Verification',
  'Assessment',
  'Application Status',
  'Duty Offers',
] as const;
export type AdminMessageCategory = (typeof ADMIN_MESSAGE_CATEGORIES)[number];

export const DEFAULT_MATCHING_WEIGHTS = {
  experience: 35,
  skill_evidence: 25,
  qualifications: 15,
  location: 10,
  availability: 10,
  performance: 5,
} as const;

export const ASSIGNMENT_STATUSES = [
  'Confirmed',
  'Upcoming',
  'Active',
  'On Hold',
  'Completed',
  'Cancelled',
  'Disputed',
] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const CARE_TASK_CATALOG = [
  { key: 'physiotherapy', label: 'Physiotherapy', defaultTime: '09:00' },
  { key: 'swallow_therapy', label: 'Swallow Therapy', defaultTime: '10:00' },
  { key: 'nebulisation', label: 'Nebulisation', defaultTime: '08:30' },
  { key: 'medication_assistance', label: 'Medication Assistance (Authorised)', defaultTime: '08:00' },
  { key: 'sponge_bath', label: 'Sponge Bath & Hygiene', defaultTime: '07:30' },
  { key: 'motion', label: 'Motion / Bowel & Bladder Care', defaultTime: '07:00' },
  { key: 'laundry', label: 'Patient Linen & Laundry', defaultTime: '11:00' },
  { key: 'seating', label: 'Seating & Positioning', defaultTime: '12:00' },
  { key: 'mobility_assistance', label: 'Mobility & Transfer Assistance', defaultTime: '16:00' },
  { key: 'other_care', label: 'Other Admin-Configured Care Activity', defaultTime: '14:00' },
] as const;

export const CARE_TASK_STATUSES = [
  'Pending',
  'Completed',
  'Partially Completed',
  'Not Completed',
  'Skipped - Exception',
] as const;
export type CareTaskStatus = (typeof CARE_TASK_STATUSES)[number];

export const VITAL_TYPES = [
  {
    key: 'blood_pressure',
    label: 'Blood Pressure',
    unit: 'mmHg',
    placeholder: 'e.g. 120/80',
    normalRange: '90/60 – 140/90 mmHg',
  },
  {
    key: 'pulse',
    label: 'Pulse Rate',
    unit: 'bpm',
    placeholder: 'e.g. 76',
    normalRange: '55 – 105 bpm',
  },
  {
    key: 'temperature',
    label: 'Temperature',
    unit: '°F',
    placeholder: 'e.g. 98.6',
    normalRange: '96.5 – 99.8 °F',
  },
  {
    key: 'oxygen_saturation',
    label: 'Oxygen Saturation (SpO2)',
    unit: '%',
    placeholder: 'e.g. 98',
    normalRange: '94 – 100 %',
  },
  {
    key: 'blood_glucose',
    label: 'Blood Glucose (RBS)',
    unit: 'mg/dL',
    placeholder: 'e.g. 110',
    normalRange: '70 – 200 mg/dL',
  },
  {
    key: 'respiratory_rate',
    label: 'Respiratory Rate',
    unit: 'breaths/min',
    placeholder: 'e.g. 16',
    normalRange: '12 – 22 breaths/min',
  },
  {
    key: 'other_vital',
    label: 'Other Configured Measurement',
    unit: '',
    placeholder: 'Enter measurement & unit',
    normalRange: 'Per care plan',
  },
] as const;
export type VitalTypeKey = (typeof VITAL_TYPES)[number]['key'];

export const CARE_NOTE_TYPES = [
  'Daily Observation',
  'Care Update',
  'Shift Handover',
  'Incident',
  'Admin Attention',
] as const;
export type CareNoteType = (typeof CARE_NOTE_TYPES)[number];

export const COMMUNITY_REPORT_REASONS = [
  'Patient-Identifying Information (Privacy Breach)',
  'Phone Number / Direct Solicitation',
  'Unsafe or Unverified Medical Advice',
  'Abusive or Unprofessional Content',
  'Spam or Off-Topic',
] as const;
export type CommunityReportReason = (typeof COMMUNITY_REPORT_REASONS)[number];

export const AGENCY_ORG_TYPES = [
  'Homecare Agency',
  'Hospital Homecare Division',
  'Nursing Bureau / Staffing Provider',
  'Senior Living / Assisted Living',
  'Rehabilitation Centre',
  'Other Healthcare Provider',
] as const;
export type AgencyOrgType = (typeof AGENCY_ORG_TYPES)[number];

export const AGENCY_INTEREST_OPTIONS = [
  'DreamCare OS',
  'White-label Solution',
  'Agency Partnership',
  'Custom Homecare Platform',
] as const;
export type AgencyInterestOption = (typeof AGENCY_INTEREST_OPTIONS)[number];

export const AGENCY_ENQUIRY_STATUSES = [
  'New',
  'Contacted',
  'Demo Scheduled',
  'Demo Completed',
  'Proposal Sent',
  'Converted',
  'Not Proceeding',
] as const;
export type AgencyEnquiryStatus = (typeof AGENCY_ENQUIRY_STATUSES)[number];

export const FAMILY_CARE_CATEGORIES = [
  'Home Nursing',
  'Elderly Care',
  'Bedridden Patient Care',
  'Post-hospitalisation Care',
  'Stroke Recovery Support',
  'Specialised Nursing Care',
  'Tracheostomy Care',
  'Tube Feeding Support',
  'Palliative Care',
  'Long-term & Short-term Homecare Support',
] as const;
export type FamilyCareCategory = (typeof FAMILY_CARE_CATEGORIES)[number];

export const FAMILY_DUTY_TYPES = [
  'Visiting Nurse',
  'Day Duty (8–12 Hours)',
  'Night Duty (12 Hours)',
  '24-Hour Duty',
  'Live-in Care',
  'Short-term Recovery Care (2–14 Days)',
  'Long-term Home Care (1+ Month)',
  'Not Sure — Need Guidance',
] as const;
export type FamilyDutyType = (typeof FAMILY_DUTY_TYPES)[number];

export const FAMILY_ENQUIRY_STATUSES = [
  'New',
  'Contacted',
  'Requirement Under Review',
  'Professional Search',
  'Coordination in Progress',
  'Closed',
] as const;
export type FamilyEnquiryStatus = (typeof FAMILY_ENQUIRY_STATUSES)[number];

export const DOCUMENT_TYPES = [
  {
    key: 'government_id',
    label: 'Government Photo ID',
    subtitle: 'Aadhaar, PAN, Voter ID, or Passport (Mandatory)',
    required: true,
    hasExpiry: false,
  },
  {
    key: 'address_proof',
    label: 'Current Address Proof',
    subtitle: 'Aadhaar, Utility Bill, or Rent Agreement (Mandatory)',
    required: true,
    hasExpiry: false,
  },
  {
    key: 'nursing_certificate',
    label: 'Nursing Qualification Certificate',
    subtitle: 'ANM, GNM, or B.Sc. Nursing degree/diploma (Good to have)',
    required: false,
    hasExpiry: false,
  },
  {
    key: 'council_registration',
    label: 'Nursing Council Registration Certificate',
    subtitle: 'Valid nursing registration with validity date (Good to have)',
    required: false,
    hasExpiry: true,
  },
  {
    key: 'experience_letter',
    label: 'Experience / Relieving Letter',
    subtitle: 'Hospital, clinic, or home-care letter (Good to have)',
    required: false,
    hasExpiry: false,
  },
  {
    key: 'police_verification_doc',
    label: 'Police Clearance / Verification Document',
    subtitle: 'Existing police clearance certificate if available (Good to have)',
    required: false,
    hasExpiry: true,
  },
] as const;

export type DocumentTypeKey = (typeof DOCUMENT_TYPES)[number]['key'];

export const SKILL_CATALOG = [
  { id: 'general_patient_care', label: 'General Patient Care', category: 'Core Care', highRisk: false },
  { id: 'elderly_care', label: 'Elderly Care', category: 'Home Care', highRisk: false },
  { id: 'bedridden_care', label: 'Bedridden Patient Care', category: 'Home Care', highRisk: false },
  { id: 'post_surgical', label: 'Post-operative Care', category: 'Clinical Care', highRisk: false },
  { id: 'stroke_recovery', label: 'Stroke Recovery Care', category: 'Rehab & Recovery', highRisk: false },
  { id: 'physiotherapy_assist', label: 'Physiotherapy Assistance', category: 'Rehab & Recovery', highRisk: false },
  { id: 'swallow_therapy_assist', label: 'Swallow Therapy Assistance', category: 'Rehab & Recovery', highRisk: false },
  { id: 'peg_tube_feeding', label: 'PEG Tube Feeding', category: 'High-Acuity Clinical', highRisk: true },
  { id: 'ryles_tube', label: 'Ryles Tube Care', category: 'High-Acuity Clinical', highRisk: true },
  { id: 'tracheostomy_care', label: 'Tracheostomy Care', category: 'High-Acuity Clinical', highRisk: true },
  { id: 'catheter_care', label: 'Urinary Catheter Care', category: 'High-Acuity Clinical', highRisk: true },
  { id: 'oxygen_therapy', label: 'Oxygen Therapy', category: 'High-Acuity Clinical', highRisk: true },
  { id: 'nebulisation', label: 'Nebulisation', category: 'Clinical Care', highRisk: false },
  { id: 'wound_dressing', label: 'Wound and Dressing Care', category: 'Clinical Care', highRisk: false },
  { id: 'vital_signs', label: 'Vital Signs Monitoring', category: 'Core Care', highRisk: false },
  { id: 'palliative_care', label: 'Palliative Care', category: 'Home Care', highRisk: false },
  { id: 'paediatric_care', label: 'Paediatric Care', category: 'Specialised Care', highRisk: false },
  { id: 'dementia_care', label: 'Dementia Care', category: 'Specialised Care', highRisk: false },
] as const;

export const LEGACY_SKILL_LABELS: Record<string, { label: string; category: string; highRisk: boolean }> = {
  medication_mgmt: { label: 'Oral & Scheduled Medication Administration', category: 'Core Care', highRisk: false },
  mother_newborn: { label: 'Mother & Newborn Postnatal Care', category: 'Specialised Care', highRisk: false },
  iv_cannulation: { label: 'IV Cannulation & Infusion Monitoring', category: 'High-Acuity Clinical', highRisk: true },
  icu_ventilator: { label: 'ICU / Home Ventilator & BiPAP Management', category: 'High-Acuity Clinical', highRisk: true },
};

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi NCR',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export const COMMUNITY_CATEGORIES = [
  'Nursing Tips',
  'Career Guidance',
  'Training',
  'Safety',
  'General Discussion',
] as const;

export interface ScreeningQuestion {
  id: string;
  type: 'mcq' | 'short_answer';
  domain: string;
  prompt: string;
  options?: string[];
  correctIndex?: number;
}

export const SCREENING_QUESTIONS: ScreeningQuestion[] = [
  {
    id: 'q1',
    type: 'mcq',
    domain: 'Infection Control',
    prompt: 'Before performing a sterile wound dressing at a patient’s home, what is the first mandatory step?',
    options: [
      'Wash hands thoroughly with soap/water or alcohol rub and prepare a clean sterile field',
      'Wear non-sterile gloves directly without handwashing to save time',
      'Ask a family member to hold the gauze pad while opening the bandage',
      'Reuse the clean outer bandage if it appears dry',
    ],
    correctIndex: 0,
  },
  {
    id: 'q2',
    type: 'mcq',
    domain: 'Medication Safety',
    prompt: 'A family member asks you to give an extra dose of blood pressure medication because the patient feels dizzy. What should you do?',
    options: [
      'Give half a tablet immediately so the patient relaxes',
      'Check vital signs immediately, never alter prescribed doses independently, and contact the treating doctor',
      'Wait until the evening shift without checking vitals',
      'Administer the extra dose if the family signs a handwritten note',
    ],
    correctIndex: 1,
  },
  {
    id: 'q3',
    type: 'mcq',
    domain: 'Vital Signs & Escalation',
    prompt: 'During a routine home visit, an elderly patient’s SpO2 drops to 88% with sudden shortness of breath. What is the correct immediate response?',
    options: [
      'Record it in the logbook and wait for the next scheduled visit',
      'Position the patient upright, verify sensor placement, alert family immediately, and escalate for urgent medical/emergency care',
      'Give warm water and ask the patient to sleep',
      'Turn off the pulse oximeter if the patient looks calm',
    ],
    correctIndex: 1,
  },
  {
    id: 'q4',
    type: 'mcq',
    domain: 'Patient Confidentiality',
    prompt: 'How should you handle a patient’s medical reports, prescription photos, or home address?',
    options: [
      'Share interesting cases with fellow nurses in public community feeds',
      'Post recovery milestones on personal social media without asking',
      'Keep all patient records, clinical details, and home addresses strictly confidential and never share publicly',
      'Store patient prescriptions in an open WhatsApp group for advice',
    ],
    correctIndex: 2,
  },
  {
    id: 'q5',
    type: 'mcq',
    domain: 'Fall Prevention',
    prompt: 'When assisting a post-operative elderly patient to walk to the restroom, which precaution is essential?',
    options: [
      'Let the patient stand up quickly to build strength',
      'Check for dizziness on sitting up, ensure non-slip footwear and clear pathway, and provide steady support',
      'Walk several steps ahead so the patient follows independently',
      'Turn off bright lights to avoid glare',
    ],
    correctIndex: 1,
  },
  {
    id: 'q6',
    type: 'mcq',
    domain: 'Scope of Practice',
    prompt: 'A family requests an advanced procedure (e.g., tracheostomy tube replacement) that you are not trained or authorised to perform. What is the right action?',
    options: [
      'Attempt it carefully after watching an online tutorial',
      'Politely decline outside-scope procedures, explain patient safety limits, and coordinate with the doctor and Maruti Dreamkits admin',
      'Ask a junior attendant to assist while trying it',
      'Perform it only if extra payment is offered',
    ],
    correctIndex: 1,
  },
  {
    id: 'q7',
    type: 'mcq',
    domain: 'Sharps & Biomedical Waste',
    prompt: 'After administering a prescribed insulin injection at home, how should the used needle/syringe be handled?',
    options: [
      'Recap forcefully with two hands and throw in the kitchen dustbin',
      'Dispose safely into a puncture-proof sharps container following biomedical waste protocol without two-hand recapping',
      'Leave it on the bedside table for the family to clean up',
      'Wash the syringe for reuse the next day',
    ],
    correctIndex: 1,
  },
  {
    id: 'q8',
    type: 'mcq',
    domain: 'Communication & Ethics',
    prompt: 'If you are delayed by 20 minutes due to unexpected traffic before a home care shift, what is the professional protocol?',
    options: [
      'Arrive quietly without mentioning the delay',
      'Inform the Maruti Dreamkits care coordinator and family in advance with an accurate ETA and arrange safe handover',
      'Cancel the shift without notice',
      'Ask the previous nurse to leave the patient alone until you arrive',
    ],
    correctIndex: 1,
  },
  {
    id: 'q9',
    type: 'short_answer',
    domain: 'Clinical Escalation Scenario',
    prompt: 'Scenario: You arrive for a 12-hour post-surgical home care shift and notice the surgical dressing is soaked with fresh bright-red blood and the patient’s pulse is 118 bpm. Describe step-by-step what you would do in the first 10 minutes.',
  },
  {
    id: 'q10',
    type: 'short_answer',
    domain: 'Home Safety & Empathy Scenario',
    prompt: 'Scenario: An anxious family member disagrees with the doctor’s prescribed feeding schedule for a bedridden elderly parent and insists on giving unprescribed home remedies. How would you communicate with them safely and professionally?',
  },
];

export interface OralCompetencyScenario {
  id: 'oral_suctioning' | 'oral_catheter' | 'oral_ryles_tube';
  title: string;
  titleHi: string;
  domain: string;
  prompt: string;
  promptHi: string;
  checklist: {
    infectionControl: string;
    patientPositioning: string;
    tubeOrCatheterVerification: string;
    redFlagStopSigns: string;
  };
}

export const ORAL_COMPETENCY_SCENARIOS: OralCompetencyScenario[] = [
  {
    id: 'oral_suctioning',
    title: '1. Oropharyngeal / Tracheostomy Suctioning Procedure',
    titleHi: '1. सक्शनिंग प्रक्रिया (Suctioning Procedure)',
    domain: 'Airway & Suctioning Safety',
    prompt:
      'Explain step-by-step how you perform safe airway suctioning for a homecare patient with secretions. Cover hand hygiene & sterile technique, patient positioning, catheter depth/suction pressure & duration, and when you must immediately stop and escalate.',
    promptHi:
      'होमकेयर मरीज में सक्शनिंग (Suctioning) कैसे करें, चरण-दर-चरण बोलकर बताएं। इसमें संक्रमण नियंत्रण (हाथ धोना व स्टेराइल दस्ताने), मरीज की पोजीशन, कैथेटर की गहराई/सक्शन प्रेशर व समय, और किन खतरे के संकेतों पर तुरंत रुकना है — यह सब शामिल करें।',
    checklist: {
      infectionControl: 'Hand hygiene, PPE (sterile gloves, mask, eye protection), sterile single-use suction catheter, aseptic handling.',
      patientPositioning: 'Semi-Fowler’s position (30–45° head elevation) or side-lying if unconscious, pre-oxygenate if prescribed.',
      tubeOrCatheterVerification: 'Check suction machine pressure (adult 100–120 mmHg), insert catheter without applying suction, apply intermittent suction while withdrawing and rotating for max 10–15 seconds.',
      redFlagStopSigns: 'Stop immediately for SpO2 drop / hypoxia, cyanosis, severe bradycardia/tachycardia, fresh bleeding/hemoptysis, bronchospasm, or severe distress; administer oxygen if ordered and escalate.',
    },
  },
  {
    id: 'oral_catheter',
    title: '2. Urinary Catheter (Foley) Insertion & Home Care',
    titleHi: '2. यूरिनरी कैथेटर (Foley Catheter) लगाना और देखभाल',
    domain: 'Urinary Catheter Safety',
    prompt:
      'Describe step-by-step how you insert or care for an indwelling Foley urinary catheter at home under doctor’s orders. Cover sterile field & aseptic prep, patient positioning & privacy, balloon inflation & urine backflow verification, drainage bag placement, and red-flag stop signs.',
    promptHi:
      'डॉक्टर के आदेश पर घर में यूरिनरी (फोली) कैथेटर लगाने या उसकी देखभाल की चरण-दर-चरण प्रक्रिया बोलकर बताएं। स्टेराइल तकनीक, मरीज की पोजीशन, पेशाब आने की पुष्टि के बाद बैलून फुलाना, यूरिन बैग की सही ऊंचाई, और खतरे के संकेत शामिल करें।',
    checklist: {
      infectionControl: 'Strict hand hygiene, sterile catheterization tray & sterile gloves, aseptic meatal cleaning, closed drainage system, never disconnect unnecessarily.',
      patientPositioning: 'Supine with knees flexed/abducted (dorsal recumbent for female, supine for male), privacy drape, proper lighting.',
      tubeOrCatheterVerification: 'Lubricate catheter with sterile water-based/lignocaine jelly, confirm clear urine return before inflating balloon with sterile water (never air/saline), gentle tug check, secure tubing to thigh, keep drainage bag below bladder level off the floor.',
      redFlagStopSigns: 'Stop immediately on resistance/pain during insertion or balloon inflation, hematuria/bleeding, no urine output/anuria, fever/chills, foul-smelling cloudy urine, or catheter dislodgement; notify physician.',
    },
  },
  {
    id: 'oral_ryles_tube',
    title: '3. Ryles / Nasogastric (NG) Tube Feeding',
    titleHi: '3. राइल्स / एनजी ट्यूब (Ryles / NG Tube) फीडिंग',
    domain: 'Enteral Feeding & Aspiration Safety',
    prompt:
      'Walk through step-by-step how you prepare and give a Ryles (NG) tube feed to a bedridden patient at home. Cover hand hygiene & clean equipment, patient head elevation during and after feeding, tube placement & gastric residual verification, water flushing, and red-flag stop signs.',
    promptHi:
      'बिस्तर पर लेटे मरीज को राइल्स (NG) ट्यूब से फीड देने की पूरी प्रक्रिया चरण-दर-चरण बोलकर बताएं। स्वच्छता, फीडिंग के दौरान और बाद में सिर की ऊंचाई (पोजीशन), ट्यूब की सही जगह व गैस्ट्रिक रेसिडुअल की जांच, पानी से फ्लश करना, और खतरे के संकेत बताएं।',
    checklist: {
      infectionControl: 'Hand hygiene, clean gloves, clean feeding syringe and freshly prepared room-temperature/lukewarm prescribed feed, label/clean equipment after use.',
      patientPositioning: 'Elevate head of bed to 30–45° (Semi-Fowler’s) before feeding and keep upright for at least 30–60 minutes post-feed to prevent aspiration.',
      tubeOrCatheterVerification: 'Check external centimeter marking at nostril, verify secure tape, aspirate gastric contents (check pH/appearance and residual volume per protocol), flush with 20–30 ml clean water before and after gravity feed.',
      redFlagStopSigns: 'Stop feed immediately for coughing, choking, sudden shortness of breath, SpO2 drop, vomiting, severe abdominal distension, displaced tube marking, or blood/coffee-ground aspirate; keep head elevated and escalate urgently.',
    },
  },
];

export const ASSESSMENT_CENTRES = [
  'Pune — Shivajinagar Clinical Assessment Hub',
  'Mumbai — Andheri West Verification Centre',
  'Bengaluru — Indiranagar Nurse Assessment Centre',
  'Delhi NCR — Gurugram Sector 44 Verification Hub',
  'Hyderabad — Banjara Hills Clinical Centre',
  'Ahmedabad — Navrangpura Verification Hub',
  'Jaipur — Malviya Nagar Assessment Centre',
  'Chennai — Adyar Clinical Assessment Hub',
] as const;

export const ASSESSMENT_SLOTS = [
  '09:30 AM – 11:00 AM',
  '11:30 AM – 01:00 PM',
  '02:30 PM – 04:00 PM',
  '04:30 PM – 06:00 PM',
] as const;

export const POLICY_VERSIONS = {
  privacy_policy: '1.0-draft',
  personal_data_notice: '1.0-draft',
  terms_of_use: '1.0-draft',
  consent_authorisation: '1.0-draft',
  data_retention: '1.0-draft',
  grievance_redressal: '1.0-draft',
  cancellation_refund: '1.0-draft',
} as const;

export const CONSENT_DEFINITIONS = [
  {
    key: 'account_registration',
    label: 'Account Registration & Terms of Use',
    policyKey: 'terms_of_use',
    isOptional: false,
    description: 'Consent to create a Maruti Dreamkits Nurse Portal account and abide by the Terms of Use and Privacy Policy.',
  },
  {
    key: 'personal_data_processing',
    label: 'Personal Data Processing & Document Review',
    policyKey: 'personal_data_notice',
    isOptional: false,
    description: 'Consent to process profile, identity, qualification, and uploaded verification documents for onboarding and Admin review.',
  },
  {
    key: 'professional_verification',
    label: 'Professional & Credential Verification',
    policyKey: 'consent_authorisation',
    isOptional: false,
    description: 'Authorisation for Maruti Dreamkits to verify nursing qualifications, council registration, and work references.',
  },
  {
    key: 'police_verification',
    label: 'Background & Police Verification Consent',
    policyKey: 'consent_authorisation',
    isOptional: false,
    description: 'Separate explicit consent for address history review and background/police verification where required.',
  },
  {
    key: 'authorised_patient_data_access',
    label: 'Authorised Patient Care Record Confidentiality',
    policyKey: 'privacy_policy',
    isOptional: false,
    description: 'Undertaking to access and record patient care data strictly for confirmed assignments and maintain confidentiality.',
  },
  {
    key: 'optional_communications',
    label: 'Optional Opportunity Alerts & Portal Updates',
    policyKey: 'privacy_policy',
    isOptional: true,
    description: 'Optional consent to receive care opportunity notifications, training updates, and non-essential portal communications.',
  },
] as const;

export type ConsentTypeKey = (typeof CONSENT_DEFINITIONS)[number]['key'];

export const PRIVACY_REQUEST_TYPES = [
  'Data Access Request',
  'Data Correction Request',
  'Account Closure / Deletion',
  'Privacy Grievance / Complaint',
] as const;
export type PrivacyRequestType = (typeof PRIVACY_REQUEST_TYPES)[number];

export const PRIVACY_REQUEST_STATUSES = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Closed',
  'Escalated',
] as const;
export type PrivacyRequestStatus = (typeof PRIVACY_REQUEST_STATUSES)[number];

export const LEGAL_CONFIG_DEFAULTS: Record<string, string> = {
  legal_entity_name: '[LEGAL ENTITY NAME — PENDING BUSINESS APPROVAL]',
  registered_address: '[REGISTERED OFFICE ADDRESS — PENDING BUSINESS APPROVAL]',
  privacy_contact_email: '[PRIVACY CONTACT EMAIL — PENDING BUSINESS APPROVAL]',
  grievance_officer_name: '[GRIEVANCE OFFICER NAME — PENDING APPOINTMENT]',
  grievance_officer_contact: '[GRIEVANCE OFFICER EMAIL / PHONE — PENDING BUSINESS APPROVAL]',
  grievance_response_timeline: '[RESPONSE & RESOLUTION TIMELINE — PENDING LEGAL & BUSINESS APPROVAL]',
  retention_period_summary: '[SPECIFIC RETENTION PERIODS — PENDING LEGAL REVIEW UNDER APPLICABLE INDIAN LAW]',
  refund_terms_summary: '[CANCELLATION & REFUND ELIGIBILITY TERMS — PENDING BUSINESS APPROVAL]',
  legal_effective_date: 'Draft v1.0 — Pending Qualified Legal Review',
};

// =============================================================================
// PHASE 7: NURSE NETWORK, AVAILABILITY, REWARDS, REFERRALS, LEARNING & RELIABILITY
// =============================================================================

export const AVAILABILITY_STATUSES = [
  'Available for Work',
  'Currently Working',
  'Available from Future Date',
  'Temporarily Unavailable',
] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const RECRUITMENT_SOURCES = [
  'Direct Portal',
  'Nurse Referral',
  'Nursing College / Alumni',
  'Hospital / Clinic Network',
  'Community Outreach',
  'Social / Digital Campaign',
  'Admin Onboarded',
] as const;

export const CRM_NOTE_TYPES = [
  'Internal Note',
  'Follow-Up',
  'Availability Check',
  'Retention Call',
  'Inactivity Outreach',
] as const;

export const REWARD_CATEGORIES = [
  'Completed Assignment',
  'Learning Achievement',
  'Verified Referral',
  'Verified Service Contribution',
  'Admin-Approved Activity',
] as const;
export type RewardCategory = (typeof REWARD_CATEGORIES)[number];

export const REWARD_CYCLE_STATUSES = [
  'Draft',
  'Active',
  'Under Review',
  'Published',
  'Closed',
] as const;

export const REWARD_APPROVAL_STATUSES = [
  'Pending Review',
  'Approved',
  'Rejected',
  'Fulfilled',
] as const;

export const REFERRAL_ELIGIBILITY_STATUSES = [
  'Pending Profile',
  'Pending Review',
  'Eligible',
  'Ineligible',
  'Duplicate Blocked',
] as const;

export const LEARNING_CATEGORIES = [
  'Homecare Safety',
  'Infection Prevention',
  'Patient Handling',
  'Documentation Practices',
  'Professional Conduct',
  'Patient Privacy',
  'Care Handover',
] as const;

export const ANNOUNCEMENT_TYPES = [
  'Announcement',
  'Reminder',
  'Learning',
  'Rewards',
] as const;

export const REMINDER_TEMPLATES = [
  { key: 'profile_completion', label: 'Profile Completion Reminder', link: '/nurse/profile' },
  { key: 'availability_update', label: 'Availability Update Reminder', link: '/nurse/availability' },
  { key: 'document_expiry', label: 'Document Expiry & Renewal Reminder', link: '/nurse/documents' },
  { key: 'pending_verification', label: 'Pending Verification Reminder', link: '/nurse/review-submit' },
  { key: 'new_opportunities', label: 'New Care Opportunities Alert', link: '/nurse/duties' },
  { key: 'reward_announcement', label: 'DreamCare Rewards Cycle Announcement', link: '/nurse/rewards' },
  { key: 'learning_module', label: 'New Nurse Learning Module Alert', link: '/nurse/learning' },
] as const;


