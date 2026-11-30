export const DOCUMENT_TYPES = [
  {
    key: 'government_id',
    label: 'Government Photo ID',
    subtitle: 'Aadhaar, PAN, Voter ID, or Passport',
    required: true,
    hasExpiry: false,
  },
  {
    key: 'address_proof',
    label: 'Current Address Proof',
    subtitle: 'Aadhaar, Utility Bill, or Rent Agreement',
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
  { id: 'vital_signs', label: 'Vital Signs Monitoring (BP, SpO2, Pulse, Temp)', category: 'Core Clinical', highRisk: false },
  { id: 'medication_mgmt', label: 'Oral & Scheduled Medication Administration', category: 'Core Clinical', highRisk: false },
  { id: 'elderly_care', label: 'Elderly & Mobility Assistance', category: 'Home Care', highRisk: false },
  { id: 'post_surgical', label: 'Post-Surgical Recovery & Wound Dressing', category: 'Clinical Care', highRisk: false },
  { id: 'catheter_care', label: 'Urinary Catheter & Ostomy Care', category: 'Clinical Care', highRisk: false },
  { id: 'mother_newborn', label: 'Mother & Newborn Postnatal Care', category: 'Maternal Care', highRisk: false },
  { id: 'palliative_care', label: 'Palliative & Bedridden Patient Care', category: 'Home Care', highRisk: false },
  { id: 'iv_cannulation', label: 'IV Cannulation & Infusion Monitoring', category: 'Advanced Clinical', highRisk: true },
  { id: 'tracheostomy_care', label: 'Tracheostomy Suctioning & Tube Care', category: 'Advanced Clinical', highRisk: true },
  { id: 'icu_ventilator', label: 'ICU / Home Ventilator & BiPAP Management', category: 'Advanced Clinical', highRisk: true },
  { id: 'ryles_tube', label: 'Ryles Tube (NG) Feeding & Care', category: 'Advanced Clinical', highRisk: true },
] as const;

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
