/**
 * Synthetic demo applications. Names, numbers and addresses are invented. Dates are written as
 * "days ago" so the demo looks current whenever it is seeded.
 */
export type DemoDocument = {
  type: string;
  uploadedDaysAgo: number;
  /** Left out: still waiting for review. */
  verifiedDaysAgo?: number;
  /** The office refused the file and still needs a new copy. */
  rejected?: { daysAgo: number; reason: string };
};

export type DemoTask = {
  title: string;
  instructions?: string;
  assignee: "coordinator" | "office_admin" | "field";
  dueInDays: number;
  doneDaysAgo?: number;
  category?: "site_visit" | "installation" | "inspection";
  visit?: { inDays: number; from: string; to: string };
  /** The name of one of the example checklists. */
  checklist?: "Installation" | "Inspection visit";
  /** Finished field work the office has not checked yet, with the technician's note. */
  waitingForCheck?: string;
  /** Work the technician could not do, with the reason sent to the office. */
  blocked?: { why: "customer_away"; note: string };
};

/** A message that staff reviewed and recorded as sent. SuryaFlow itself sends nothing. */
export type DemoMessage = { category: "document_replacement"; sentDaysAgo: number; lines: (reference: string) => string[] };

export type DemoApplication = {
  customer: string;
  phone: string;
  utility: string;
  consumerNumber: string;
  address: string;
  city: string;
  pincode: string;
  capacityKwp: number;
  financing?: "self" | "loan";
  status?: "open" | "on_hold" | "completed";
  /** Stage code and how many days ago it was reached, oldest first. */
  stages: [code: string, daysAgo: number][];
  documents: DemoDocument[];
  tasks?: DemoTask[];
  messages?: DemoMessage[];
};

const onboardingDocuments = (uploaded: number, verified: number): DemoDocument[] =>
  ["electricity_bill", "identity_proof", "bank_proof"].map((type) => ({
    type,
    uploadedDaysAgo: uploaded,
    verifiedDaysAgo: verified,
  }));

const installationDocuments = (uploaded: number, verified: number): DemoDocument[] =>
  ["site_photo_before", "site_photo_after", "dcr_certificate"].map((type) => ({
    type,
    uploadedDaysAgo: uploaded,
    verifiedDaysAgo: verified,
  }));

export const DEMO_APPLICATIONS: DemoApplication[] = [
  {
    customer: "Asha Demo Patel", phone: "9000000001", utility: "MGVCL", consumerNumber: "90000000001",
    address: "12 Sample Society, Station Road", city: "Anand", pincode: "388001", capacityKwp: 3.24,
    stages: [["onboarded", 2]],
    documents: [{ type: "electricity_bill", uploadedDaysAgo: 1 }],
    tasks: [{ title: "Collect identity and bank proof", assignee: "office_admin", dueInDays: 2 }],
  },
  {
    customer: "Bharat Demo Shah", phone: "9000000002", utility: "MGVCL", consumerNumber: "90000000002",
    address: "4 Example Park, Alkapuri", city: "Vadodara", pincode: "390007", capacityKwp: 2.16,
    stages: [["onboarded", 16]],
    documents: [{ type: "electricity_bill", uploadedDaysAgo: 14, verifiedDaysAgo: 13 }],
    tasks: [{ title: "Call customer about bank proof", assignee: "coordinator", dueInDays: -5 }],
  },
  {
    customer: "Chetna Demo Desai", phone: "9000000003", utility: "DGVCL", consumerNumber: "90000000003",
    address: "21 Placeholder Nagar", city: "Navsari", pincode: "396445", capacityKwp: 3.24,
    stages: [["onboarded", 5]],
    documents: [
      { type: "electricity_bill", uploadedDaysAgo: 3 },
      { type: "identity_proof", uploadedDaysAgo: 3 },
      { type: "bank_proof", uploadedDaysAgo: 3 },
    ],
  },
  {
    customer: "Dinesh Demo Rana", phone: "9000000004", utility: "PGVCL", consumerNumber: "90000000004",
    address: "8 Specimen Street, Kalavad Road", city: "Rajkot", pincode: "360005", capacityKwp: 4.32,
    stages: [["onboarded", 14], ["documents_ready", 8], ["applied", 5]],
    documents: onboardingDocuments(12, 9),
  },
  {
    customer: "Esha Demo Trivedi", phone: "9000000005", utility: "UGVCL", consumerNumber: "90000000005",
    address: "30 Mock Residency", city: "Mehsana", pincode: "384002", capacityKwp: 3.24,
    stages: [["onboarded", 20], ["documents_ready", 13], ["applied", 9], ["vendor_selected", 5]],
    documents: onboardingDocuments(18, 14),
    tasks: [{ title: "Get the agreement signed", assignee: "coordinator", dueInDays: -1 }],
  },
  {
    customer: "Farhan Demo Shaikh", phone: "9000000006", utility: "TPL-AHD", consumerNumber: "90000000006",
    address: "5 Test Apartments, Paldi", city: "Ahmedabad", pincode: "380007", capacityKwp: 2.16,
    stages: [["onboarded", 24], ["documents_ready", 18], ["applied", 15], ["vendor_selected", 13], ["agreement_uploaded", 9]],
    documents: [
      ...onboardingDocuments(22, 19),
      { type: "vendor_agreement", uploadedDaysAgo: 10, verifiedDaysAgo: 9 },
    ],
    tasks: [{ title: "Remind customer to approve the agreement", assignee: "coordinator", dueInDays: 1 }],
  },
  {
    customer: "Gita Demo Solanki", phone: "9000000007", utility: "MGVCL", consumerNumber: "90000000007",
    address: "17 Dummy Tenement, Karelibaug", city: "Vadodara", pincode: "390018", capacityKwp: 3.24,
    stages: [
      ["onboarded", 30], ["documents_ready", 26], ["applied", 22], ["vendor_selected", 18],
      ["agreement_uploaded", 16], ["agreement_approved", 4],
    ],
    documents: [
      ...onboardingDocuments(28, 27),
      { type: "vendor_agreement", uploadedDaysAgo: 17, verifiedDaysAgo: 16 },
      { type: "site_photo_before", uploadedDaysAgo: 2 },
    ],
    tasks: [
      {
        title: "Take photos before installation", assignee: "field", dueInDays: -3, doneDaysAgo: 2,
        instructions: "Full roof and meter board, with location turned on.",
      },
      {
        title: "Install structure and panels", assignee: "field", dueInDays: 3, category: "installation",
        instructions: "3.24 kWp. Terrace access from the rear staircase.",
      },
      {
        title: "Measure the roof for the structure", assignee: "field", dueInDays: -2, doneDaysAgo: 2, category: "site_visit",
        waitingForCheck: "Measured the terrace. The water tank shades the north corner in the morning.",
      },
    ],
  },
  {
    customer: "Hitesh Demo Joshi", phone: "9000000008", utility: "PGVCL", consumerNumber: "90000000008",
    address: "2 Trial Bungalows", city: "Jamnagar", pincode: "361001", capacityKwp: 5.4, financing: "loan",
    stages: [
      ["onboarded", 44], ["documents_ready", 40], ["applied", 38], ["vendor_selected", 34],
      ["agreement_uploaded", 31], ["agreement_approved", 28], ["installed", 6],
    ],
    documents: [
      ...onboardingDocuments(42, 41),
      { type: "vendor_agreement", uploadedDaysAgo: 32, verifiedDaysAgo: 31 },
      { type: "site_photo_before", uploadedDaysAgo: 8, verifiedDaysAgo: 6 },
      { type: "site_photo_after", uploadedDaysAgo: 6 },
    ],
    tasks: [
      {
        title: "Photograph inverter serial number", assignee: "field", dueInDays: -2,
        instructions: "The label is on the right side of the inverter. The whole number must be readable.",
      },
    ],
  },
  {
    customer: "Ila Demo Chauhan", phone: "9000000009", utility: "DGVCL", consumerNumber: "90000000009",
    address: "9 Fictional Row House, Adajan", city: "Surat", pincode: "395009", capacityKwp: 3.24,
    stages: [
      ["onboarded", 48], ["documents_ready", 44], ["applied", 41], ["vendor_selected", 37],
      ["agreement_uploaded", 34], ["agreement_approved", 32], ["installed", 14], ["installation_submitted", 11],
    ],
    documents: [
      ...onboardingDocuments(46, 45),
      { type: "vendor_agreement", uploadedDaysAgo: 35, verifiedDaysAgo: 34 },
      ...installationDocuments(13, 12),
    ],
    tasks: [
      {
        title: "Check the system before the DISCOM inspection", assignee: "field", dueInDays: 1, category: "inspection",
        instructions: "Our own check. Note anything that should be fixed first.",
        visit: { inDays: 1, from: "10:00", to: "12:00" }, checklist: "Inspection visit",
      },
    ],
  },
  {
    customer: "Jayesh Demo Mehta", phone: "9000000010", utility: "UGVCL", consumerNumber: "90000000010",
    address: "14 Pretend Colony", city: "Palanpur", pincode: "385001", capacityKwp: 2.16,
    stages: [
      ["onboarded", 60], ["documents_ready", 56], ["applied", 52], ["vendor_selected", 48], ["agreement_uploaded", 45],
      ["agreement_approved", 43], ["installed", 25], ["installation_submitted", 23], ["meter_installed", 5],
    ],
    documents: [
      ...onboardingDocuments(58, 57),
      { type: "vendor_agreement", uploadedDaysAgo: 46, verifiedDaysAgo: 45 },
      ...installationDocuments(24, 23),
    ],
  },
  {
    customer: "Kavita Demo Parmar", phone: "9000000011", utility: "TPL-SUR", consumerNumber: "90000000011",
    address: "6 Invented Heights, Athwa", city: "Surat", pincode: "395007", capacityKwp: 3.24,
    stages: [
      ["onboarded", 70], ["documents_ready", 66], ["applied", 62], ["vendor_selected", 58], ["agreement_uploaded", 55],
      ["agreement_approved", 53], ["installed", 34], ["installation_submitted", 32], ["meter_installed", 27],
      ["discom_approved", 24], ["cfa_requested", 23],
    ],
    documents: [
      ...onboardingDocuments(68, 67),
      { type: "vendor_agreement", uploadedDaysAgo: 56, verifiedDaysAgo: 55 },
      ...installationDocuments(33, 32),
    ],
    tasks: [{ title: "Check subsidy status with customer", assignee: "coordinator", dueInDays: 0 }],
  },
  {
    customer: "Lalit Demo Vora", phone: "9000000012", utility: "PGVCL", consumerNumber: "90000000012",
    address: "25 Imaginary Plot", city: "Bhavnagar", pincode: "364001", capacityKwp: 3.24, status: "on_hold",
    stages: [["onboarded", 35], ["documents_ready", 30]],
    documents: onboardingDocuments(33, 31),
  },
  {
    customer: "Meena Demo Amin", phone: "9000000013", utility: "MGVCL", consumerNumber: "90000000013",
    address: "3 Sample Vihar", city: "Nadiad", pincode: "387001", capacityKwp: 2.16,
    stages: [["onboarded", 6], ["documents_ready", 1]],
    documents: onboardingDocuments(4, 1),
  },
  {
    customer: "Nilesh Demo Dave", phone: "9000000014", utility: "MGVCL", consumerNumber: "90000000014",
    address: "19 Example Enclave", city: "Anand", pincode: "388001", capacityKwp: 2.16, status: "completed",
    stages: [
      ["onboarded", 120], ["documents_ready", 115], ["applied", 110], ["vendor_selected", 107], ["agreement_uploaded", 104],
      ["agreement_approved", 102], ["installed", 88], ["installation_submitted", 86], ["meter_installed", 78],
      ["discom_approved", 75], ["cfa_requested", 74], ["cfa_received", 58], ["state_topup_claimed", 55], ["handed_over", 50],
    ],
    documents: [
      ...onboardingDocuments(118, 116),
      { type: "vendor_agreement", uploadedDaysAgo: 105, verifiedDaysAgo: 104 },
      ...installationDocuments(87, 86),
    ],
  },
  {
    customer: "Ojas Demo Raval", phone: "9000000015", utility: "UGVCL", consumerNumber: "90000000015",
    address: "11 Sample Greens", city: "Himatnagar", pincode: "383001", capacityKwp: 3.24,
    stages: [["onboarded", 6]],
    documents: [
      { type: "electricity_bill", uploadedDaysAgo: 5, verifiedDaysAgo: 4 },
      { type: "identity_proof", uploadedDaysAgo: 5, verifiedDaysAgo: 4 },
      {
        type: "bank_proof", uploadedDaysAgo: 5,
        rejected: { daysAgo: 4, reason: "The account number is cut off at the edge of the photo." },
      },
    ],
    messages: [
      {
        category: "document_replacement", sentDaysAgo: 3,
        lines: (reference) => [
          "Hello Ojas,",
          `This is about your rooftop solar application ${reference} with us.`,
          "Please send this document again, because we could not accept the copy we have:\n- Bank proof",
          "What to correct: the account number is cut off at the edge of the photo.",
          "Please send a clear photo or scan that shows the full page. We will tell you once we have checked it.",
          "Please do not send us any OTP or password.",
          "Demo Solar Installer (synthetic)",
        ],
      },
    ],
  },
  {
    customer: "Pooja Demo Thakor", phone: "9000000016", utility: "MGVCL", consumerNumber: "90000000016",
    address: "28 Example Terrace, Gotri", city: "Vadodara", pincode: "390021", capacityKwp: 4.32,
    stages: [
      ["onboarded", 26], ["documents_ready", 22], ["applied", 18], ["vendor_selected", 14],
      ["agreement_uploaded", 11], ["agreement_approved", 6],
    ],
    documents: [
      ...onboardingDocuments(24, 23),
      { type: "vendor_agreement", uploadedDaysAgo: 12, verifiedDaysAgo: 11 },
    ],
    tasks: [
      {
        title: "Install structure and panels", assignee: "field", dueInDays: 1, category: "installation",
        instructions: "4.32 kWp. Call the customer before leaving.",
        blocked: { why: "customer_away", note: "Terrace door is locked. The customer is back on Tuesday." },
      },
    ],
  },
];
