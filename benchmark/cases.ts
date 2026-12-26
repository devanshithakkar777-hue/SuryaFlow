/**
 * Definitions of the synthetic cases. Each value here is printed on a document, and the
 * expected result is written by hand next to it. Nothing here is produced by the extraction
 * or the rules being measured.
 *
 * All people, addresses, numbers and the bank are invented. Identity numbers start with 0,
 * which no Aadhaar number does, and the bank code EXMP is not an issued IFSC code.
 */
import type { ExtractableType } from "../src/modules/document-intelligence/extraction-contract";

export const DATASET_VERSION = "v1";
/** The date the cases are judged on, so results do not change as real time passes. */
export const REFERENCE_DATE = "2026-12-26";

/** clean: digital PDF. scan: grey, slightly rotated. photo: phone picture, tilted, soft, uneven light. */
export type Quality = "clean" | "scan" | "photo";

type Bill = {
  kind: "electricity_bill";
  consumer_name: string;
  consumer_number: string;
  service_address: string;
  utility_name: string;
  sanctioned_load_kw: string;
  /** null leaves the date off the bill. */
  bill_date: string | null;
};
type Identity = { kind: "identity_proof"; holder_name: string; id_kind: string; id_number: string; address: string };
type Bank = {
  kind: "bank_proof";
  account_holder_name: string;
  account_number: string;
  ifsc: string;
  bank_name: string;
  branch: string;
};
export type Printed = Bill | Identity | Bank;

export type CaseDefinition = {
  code: string;
  pair: number;
  quality: Quality;
  record: {
    customerName: string;
    consumerNumber: string;
    utilityCode: string;
    utilityName: string;
    sitePincode: string;
  };
  /** Keyed by the type chosen at upload. A missing key is a missing document. */
  documents: Partial<Record<ExtractableType, Printed>>;
  /** Problems a careful reviewer should report, as code:document. */
  expectedFindings: string[];
};

const MGVCL = { utilityCode: "MGVCL", utilityName: "Madhya Gujarat Vij Company Ltd" };
const PGVCL = { utilityCode: "PGVCL", utilityName: "Paschim Gujarat Vij Company Ltd" };
const UGVCL = { utilityCode: "UGVCL", utilityName: "Uttar Gujarat Vij Company Ltd" };
const DGVCL = { utilityCode: "DGVCL", utilityName: "Dakshin Gujarat Vij Company Ltd" };
const BANK = "Example Sahakari Bank";
const ID = "Synthetic Identity Card";

export const CASES: CaseDefinition[] = [
  // Pair 1: nothing wrong.
  {
    code: "A1", pair: 1, quality: "clean",
    record: { customerName: "Harshad Maganlal Suthar", consumerNumber: "10482075316", ...MGVCL, sitePincode: "388001" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Harshad Maganlal Suthar", consumer_number: "10482075316", service_address: "14 Shreeji Park Society, Vidyanagar Road, Anand 388001", utility_name: MGVCL.utilityName, sanctioned_load_kw: "3.00", bill_date: "2026-12-04" },
      identity_proof: { kind: "identity_proof", holder_name: "Harshad Maganlal Suthar", id_kind: ID, id_number: "0417 2265 8093", address: "14 Shreeji Park Society, Vidyanagar Road, Anand 388001" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Harshad Maganlal Suthar", account_number: "000041826075", ifsc: "EXMP0000417", bank_name: BANK, branch: "Anand" },
    },
    expectedFindings: [],
  },
  {
    code: "B1", pair: 1, quality: "clean",
    record: { customerName: "Nilesh Jayantilal Vyas", consumerNumber: "30617294850", ...PGVCL, sitePincode: "360005" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Nilesh Jayantilal Vyas", consumer_number: "30617294850", service_address: "7 Gokuldham Society, Kalavad Road, Rajkot 360005", utility_name: PGVCL.utilityName, sanctioned_load_kw: "4.00", bill_date: "2026-12-09" },
      identity_proof: { kind: "identity_proof", holder_name: "Nilesh Jayantilal Vyas", id_kind: ID, id_number: "0932 7714 5068", address: "7 Gokuldham Society, Kalavad Road, Rajkot 360005" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Nilesh Jayantilal Vyas", account_number: "000073590264", ifsc: "EXMP0000932", bank_name: BANK, branch: "Rajkot" },
    },
    expectedFindings: [],
  },
  // Pair 2: no bank proof, and no date on the bill.
  {
    code: "A2", pair: 2, quality: "photo",
    record: { customerName: "Bhavna Dineshbhai Rathod", consumerNumber: "21750948362", ...DGVCL, sitePincode: "396445" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Bhavnaben Dineshbhai Rathod", consumer_number: "21750948362", service_address: "22 Sagar Row House, Station Road, Navsari 396445", utility_name: DGVCL.utilityName, sanctioned_load_kw: "2.00", bill_date: null },
      identity_proof: { kind: "identity_proof", holder_name: "Bhavna Dinesh Rathod", id_kind: ID, id_number: "0258 6301 9476", address: "22 Sagar Row House, Station Road, Navsari 396445" },
    },
    expectedFindings: ["missing_document:bank_proof", "missing_field:electricity_bill"],
  },
  {
    code: "B2", pair: 2, quality: "photo",
    record: { customerName: "Kiritbhai Ramanlal Solanki", consumerNumber: "42906138757", ...UGVCL, sitePincode: "384002" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Kiritbhai Ramanlal Solanki", consumer_number: "42906138757", service_address: "5 Ambika Nagar, Radhanpur Road, Mehsana 384002", utility_name: UGVCL.utilityName, sanctioned_load_kw: "5.00", bill_date: null },
      identity_proof: { kind: "identity_proof", holder_name: "Kirit Ramanlal Solanki", id_kind: ID, id_number: "0641 9082 3357", address: "5 Ambika Nagar, Radhanpur Road, Mehsana 384002" },
    },
    expectedFindings: ["missing_document:bank_proof", "missing_field:electricity_bill"],
  },
  // Pair 3: bank account belongs to a family member, and the bill abbreviates the name.
  {
    code: "A3", pair: 3, quality: "scan",
    record: { customerName: "Rajesh Kantilal Patel", consumerNumber: "11839462057", ...MGVCL, sitePincode: "390019" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Rajesh K Patel", consumer_number: "11839462057", service_address: "B-31 Sundaram Duplex, Waghodia Road, Vadodara 390019", utility_name: MGVCL.utilityName, sanctioned_load_kw: "3.50", bill_date: "2026-11-21" },
      identity_proof: { kind: "identity_proof", holder_name: "Rajesh Kantilal Patel", id_kind: ID, id_number: "0386 5520 7149", address: "B-31 Sundaram Duplex, Waghodia Road, Vadodara 390019" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Meena Rajesh Patel", account_number: "000028407193", ifsc: "EXMP0000386", bank_name: BANK, branch: "Vadodara" },
    },
    expectedFindings: ["name_variant:electricity_bill", "name_mismatch:bank_proof"],
  },
  {
    code: "B3", pair: 3, quality: "scan",
    record: { customerName: "Sanjay Vinodrai Joshi", consumerNumber: "33274051869", ...PGVCL, sitePincode: "364002" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "S V Joshi", consumer_number: "33274051869", service_address: "18 Hill Drive Lane, Waghawadi Road, Bhavnagar 364002", utility_name: PGVCL.utilityName, sanctioned_load_kw: "2.50", bill_date: "2026-11-17" },
      identity_proof: { kind: "identity_proof", holder_name: "Sanjay Vinodrai Joshi", id_kind: ID, id_number: "0579 1438 6620", address: "18 Hill Drive Lane, Waghawadi Road, Bhavnagar 364002" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Alpa Sanjay Joshi", account_number: "000065913842", ifsc: "EXMP0000579", bank_name: BANK, branch: "Bhavnagar" },
    },
    expectedFindings: ["name_variant:electricity_bill", "name_mismatch:bank_proof"],
  },
  // Pair 4: two digits swapped in the consumer number. The name order and endings differ harmlessly.
  {
    code: "A4", pair: 4, quality: "photo",
    record: { customerName: "Mukesh Chhaganlal Prajapati", consumerNumber: "20561837494", ...DGVCL, sitePincode: "392001" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Prajapati Mukeshbhai Chhaganlal", consumer_number: "20561873494", service_address: "9 Narmada Kunj, Link Road, Bharuch 392001", utility_name: DGVCL.utilityName, sanctioned_load_kw: "3.00", bill_date: "2026-12-01" },
      identity_proof: { kind: "identity_proof", holder_name: "Mukesh Chhaganlal Prajapati", id_kind: ID, id_number: "0713 4896 2205", address: "9 Narmada Kunj, Link Road, Bharuch 392001" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Mr Mukesh Chhaganlal Prajapati", account_number: "000050271638", ifsc: "EXMP0000713", bank_name: BANK, branch: "Bharuch" },
    },
    expectedFindings: ["consumer_number_mismatch:electricity_bill"],
  },
  {
    code: "B4", pair: 4, quality: "photo",
    record: { customerName: "Hansa Bharat Chaudhari", consumerNumber: "41085276390", ...UGVCL, sitePincode: "385001" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Chaudhari Hansaben Bharatbhai", consumer_number: "41085726390", service_address: "33 Umiya Nagar, Abu Highway, Palanpur 385001", utility_name: UGVCL.utilityName, sanctioned_load_kw: "4.50", bill_date: "2026-12-06" },
      identity_proof: { kind: "identity_proof", holder_name: "Hansa Bharat Chaudhari", id_kind: ID, id_number: "0864 3017 9552", address: "33 Umiya Nagar, Abu Highway, Palanpur 385001" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Smt Hansa Bharat Chaudhari", account_number: "000019638507", ifsc: "EXMP0000864", bank_name: BANK, branch: "Palanpur" },
    },
    expectedFindings: ["consumer_number_mismatch:electricity_bill"],
  },
  // Pair 5: an old bill, and the identity card uploaded again as bank proof.
  {
    code: "A5", pair: 5, quality: "scan",
    record: { customerName: "Pravin Ishwarlal Desai", consumerNumber: "22094715683", ...DGVCL, sitePincode: "394210" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Pravin Ishwarlal Desai", consumer_number: "22094715683", service_address: "41 Tapi Nagar, Udhna Main Road, Surat 394210", utility_name: DGVCL.utilityName, sanctioned_load_kw: "6.00", bill_date: "2026-08-12" },
      identity_proof: { kind: "identity_proof", holder_name: "Pravin Ishwarlal Desai", id_kind: ID, id_number: "0195 6748 3021", address: "41 Tapi Nagar, Udhna Main Road, Surat 394210" },
      bank_proof: { kind: "identity_proof", holder_name: "Pravin Ishwarlal Desai", id_kind: ID, id_number: "0195 6748 3021", address: "41 Tapi Nagar, Udhna Main Road, Surat 394210" },
    },
    expectedFindings: ["stale_bill:electricity_bill", "type_mismatch:bank_proof"],
  },
  {
    code: "B5", pair: 5, quality: "scan",
    record: { customerName: "Geeta Mansukhlal Thakor", consumerNumber: "12750386941", ...MGVCL, sitePincode: "387001" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Geeta Mansukhlal Thakor", consumer_number: "12750386941", service_address: "6 Santram Society, College Road, Nadiad 387001", utility_name: MGVCL.utilityName, sanctioned_load_kw: "2.00", bill_date: "2026-08-19" },
      identity_proof: { kind: "identity_proof", holder_name: "Geeta Mansukhlal Thakor", id_kind: ID, id_number: "0427 8153 6690", address: "6 Santram Society, College Road, Nadiad 387001" },
      bank_proof: { kind: "identity_proof", holder_name: "Geeta Mansukhlal Thakor", id_kind: ID, id_number: "0427 8153 6690", address: "6 Santram Society, College Road, Nadiad 387001" },
    },
    expectedFindings: ["stale_bill:electricity_bill", "type_mismatch:bank_proof"],
  },
  // Pair 6: no identity proof, and an IFSC with a character missing.
  {
    code: "A6", pair: 6, quality: "photo",
    record: { customerName: "Ashok Natvarlal Panchal", consumerNumber: "31468092575", ...PGVCL, sitePincode: "361008" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Ashok Natvarlal Panchal", consumer_number: "31468092575", service_address: "12 Patel Colony, Pandit Nehru Marg, Jamnagar 361008", utility_name: PGVCL.utilityName, sanctioned_load_kw: "3.00", bill_date: "2026-11-28" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Ashok Natvarlal Panchal", account_number: "000087340216", ifsc: "EXMP000314", bank_name: BANK, branch: "Jamnagar" },
    },
    expectedFindings: ["missing_document:identity_proof", "invalid_format:bank_proof"],
  },
  {
    code: "B6", pair: 6, quality: "photo",
    record: { customerName: "Rekha Prabhudas Gohil", consumerNumber: "43517820964", ...UGVCL, sitePincode: "383001" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Rekha Prabhudas Gohil", consumer_number: "43517820964", service_address: "27 Mahavir Nagar, Station Road, Himmatnagar 383001", utility_name: UGVCL.utilityName, sanctioned_load_kw: "4.00", bill_date: "2026-11-24" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Rekha Prabhudas Gohil", account_number: "000034762958", ifsc: "EXMP000435", bank_name: BANK, branch: "Himmatnagar" },
    },
    expectedFindings: ["missing_document:identity_proof", "invalid_format:bank_proof"],
  },
];

/** Not part of the benchmark: two cases for trying the review screen without spoiling it. */
export const DEMO_CASES: CaseDefinition[] = [
  {
    code: "D1", pair: 0, quality: "photo",
    record: { customerName: "Jignesh Harilal Parmar", consumerNumber: "10935728461", ...MGVCL, sitePincode: "388120" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Parmar Jigneshbhai H", consumer_number: "10935728461", service_address: "3 Karamsad Greens, Vidyanagar 388120", utility_name: MGVCL.utilityName, sanctioned_load_kw: "3.00", bill_date: "2026-12-02" },
      identity_proof: { kind: "identity_proof", holder_name: "Jignesh Harilal Parmar", id_kind: ID, id_number: "0605 1927 4438", address: "3 Karamsad Greens, Vidyanagar 388120" },
      bank_proof: { kind: "bank_proof", account_holder_name: "Harilal Somabhai Parmar", account_number: "000092715604", ifsc: "EXMP0000605", bank_name: BANK, branch: "Vidyanagar" },
    },
    expectedFindings: ["name_variant:electricity_bill", "name_mismatch:bank_proof"],
  },
  {
    code: "D2", pair: 0, quality: "clean",
    record: { customerName: "Varsha Kanubhai Modi", consumerNumber: "20387164925", ...DGVCL, sitePincode: "395007" },
    documents: {
      electricity_bill: { kind: "electricity_bill", consumer_name: "Varsha Kanubhai Modi", consumer_number: "20387169425", service_address: "Flat 402 Silver Heights, City Light, Surat 395007", utility_name: DGVCL.utilityName, sanctioned_load_kw: "4.00", bill_date: "2026-12-11" },
      identity_proof: { kind: "identity_proof", holder_name: "Varsha Kanubhai Modi", id_kind: ID, id_number: "0746 3381 5092", address: "Flat 402 Silver Heights, City Light, Surat 395007" },
    },
    expectedFindings: ["consumer_number_mismatch:electricity_bill", "missing_document:bank_proof"],
  },
];
