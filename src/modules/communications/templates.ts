import type { MessageFacts, ApplicationFacts } from "./facts";
import { isLiveStatus } from "@/modules/applications/labels";
import { languagesFor, type MessageCategory, type MessageLanguage } from "./labels";

/** Saved with every message. Change it whenever any wording below changes. */
export const TEMPLATE_VERSION = "2026-12-27.2";

type Actor = NonNullable<ApplicationFacts["next"]>["actor"];

/**
 * The words of one language. Text in square brackets is for staff to fill in; a message cannot be
 * saved while any is left. Stage and document names stay as recorded, in every language, so a
 * translation cannot change what a status says.
 */
type Phrases = {
  greeting: (name: string) => string;
  about: (reference: string) => string;
  aboutEnquiry: string;
  recorded: (stage: string, date: string | null) => string;
  ownRecord: string;
  allDone: string;
  closed: string;
  onHold: string;
  nextStep: (stage: string) => string;
  nextBy: Record<Actor, string>;
  willUpdate: string;
  inReview: string;
  stillNeed: string;
  needAgain: string;
  whatWasWrong: string;
  howToSend: string;
  noOtp: string;
  proposeVisit: string;
  visitIsProposal: string;
  installationRecorded: (date: string | null) => string;
  tellUsProblems: string;
  laterSteps: string;
  sorry: string;
  needInformation: string;
  followUp: string;
  callUs: (phone: string) => string;
};

const DATE_LOCALES: Record<MessageLanguage, string> = { en: "en-IN", hi: "hi-IN", gu: "gu-IN" };

export const PHRASES: Record<MessageLanguage, Phrases> = {
  en: {
    greeting: (name) => `Hello ${name},`,
    about: (reference) => `This is about your rooftop solar application ${reference} with us.`,
    aboutEnquiry: "This is about your rooftop solar enquiry with us.",
    recorded: (stage, date) => `It is currently recorded as "${stage}"${date ? `, dated ${date}` : ""}.`,
    ownRecord: "This update comes from our own records.",
    allDone: "All steps on our record are complete.",
    closed: "The application is closed on our record. Please contact us if you have a question about it.",
    onHold: "The application is on hold at the moment.",
    nextStep: (stage) => `The next step on our record is "${stage}".`,
    nextBy: {
      installer: "Our team does this step.",
      customer: "This step needs you, and we will help you with it.",
      discom: "The electricity company does this step, so we cannot promise a date.",
      government: "The government does this step, so we cannot promise a date.",
    },
    willUpdate: "Our team will update you when the next confirmed status is available.",
    inReview: "We have received these and our team is checking them:",
    stillNeed: "We still need these documents from you:",
    needAgain: "Please send these documents again, because we could not accept the copy we have:",
    whatWasWrong: "What to correct: [say what was wrong with the copy]",
    howToSend: "Please send a clear photo or scan that shows the full page. We will tell you once we have checked it.",
    noOtp: "Please do not send us any OTP or password.",
    proposeVisit: "We would like to visit your home for the installation on [date] at [time].",
    visitIsProposal:
      "Please reply to confirm that this suits you, or suggest another day. The visit is fixed only once we have both confirmed it.",
    installationRecorded: (date) => `Our team has recorded the installation at your home as done${date ? `, dated ${date}` : ""}.`,
    tellUsProblems: "Please tell us if any work is unfinished or something does not look right.",
    laterSteps: "Inspection, metering and approvals are separate steps. We will update you as each one is confirmed.",
    sorry: "We are sorry that we did not update you sooner.",
    needInformation: "To continue, we need this information from you: [say what you need to know]",
    followUp: "[write your question or update here]",
    callUs: (phone) => `If you have a question, please call us on ${phone}.`,
  },
  hi: {
    greeting: (name) => `नमस्ते ${name},`,
    about: (reference) => `यह संदेश हमारे पास दर्ज आपके रूफटॉप सोलर आवेदन ${reference} के बारे में है।`,
    aboutEnquiry: "यह संदेश रूफटॉप सोलर के बारे में आपकी पूछताछ से जुड़ा है।",
    recorded: (stage, date) => `हमारे रिकॉर्ड में इसकी मौजूदा स्थिति "${stage}" है${date ? `, दिनांक ${date}` : ""}।`,
    ownRecord: "यह जानकारी हमारे अपने रिकॉर्ड से है।",
    allDone: "हमारे रिकॉर्ड के सभी चरण पूरे हो चुके हैं।",
    closed: "हमारे रिकॉर्ड में यह आवेदन बंद है। कोई सवाल हो तो कृपया हमसे संपर्क करें।",
    onHold: "यह आवेदन अभी रुका हुआ है।",
    nextStep: (stage) => `हमारे रिकॉर्ड में अगला चरण "${stage}" है।`,
    nextBy: {
      installer: "यह चरण हमारी टीम करती है।",
      customer: "इस चरण में आपकी ज़रूरत है, और हम आपकी मदद करेंगे।",
      discom: "यह चरण बिजली कंपनी करती है, इसलिए हम कोई तारीख़ नहीं बता सकते।",
      government: "यह चरण सरकार करती है, इसलिए हम कोई तारीख़ नहीं बता सकते।",
    },
    willUpdate: "अगली पक्की जानकारी मिलने पर हमारी टीम आपको बताएगी।",
    inReview: "ये दस्तावेज़ हमें मिल गए हैं और हमारी टीम इन्हें जाँच रही है:",
    stillNeed: "हमें आपसे ये दस्तावेज़ अभी चाहिए:",
    needAgain: "कृपया ये दस्तावेज़ दोबारा भेजें, क्योंकि हमारे पास जो कॉपी है उसे हम स्वीकार नहीं कर सके:",
    whatWasWrong: "क्या ठीक करना है: [कॉपी में क्या कमी थी, लिखें]",
    howToSend: "कृपया साफ़ फ़ोटो या स्कैन भेजें जिसमें पूरा पेज दिखे। जाँच के बाद हम आपको बताएँगे।",
    noOtp: "कृपया हमें कोई OTP या पासवर्ड न भेजें।",
    proposeVisit: "हम इंस्टॉलेशन के लिए [तारीख़] को [समय] बजे आपके घर आना चाहते हैं।",
    visitIsProposal:
      "कृपया जवाब देकर बताएँ कि यह समय ठीक है, या कोई दूसरा दिन बताएँ। दोनों तरफ़ से पुष्टि होने पर ही समय पक्का माना जाएगा।",
    installationRecorded: (date) => `हमारी टीम ने आपके घर का इंस्टॉलेशन पूरा दर्ज किया है${date ? `, दिनांक ${date}` : ""}।`,
    tellUsProblems: "अगर कोई काम बाकी है या कुछ ठीक नहीं लग रहा है, तो कृपया हमें बताएँ।",
    laterSteps: "निरीक्षण, मीटर और मंज़ूरी अलग चरण हैं। हर चरण की पुष्टि होने पर हम आपको बताएँगे।",
    sorry: "आपको पहले जानकारी न दे पाने के लिए हमें खेद है।",
    needInformation: "आगे बढ़ने के लिए हमें आपसे यह जानकारी चाहिए: [कौन सी जानकारी चाहिए, लिखें]",
    followUp: "[अपना सवाल या जानकारी यहाँ लिखें]",
    callUs: (phone) => `कोई सवाल हो तो कृपया हमें ${phone} पर कॉल करें।`,
  },
  gu: {
    greeting: (name) => `નમસ્તે ${name},`,
    about: (reference) => `આ સંદેશ અમારી પાસે નોંધાયેલી તમારી રૂફટોપ સોલર અરજી ${reference} વિશે છે.`,
    aboutEnquiry: "આ સંદેશ રૂફટોપ સોલર વિશેની તમારી પૂછપરછ અંગે છે.",
    recorded: (stage, date) => `અમારા રેકોર્ડમાં તેની હાલની સ્થિતિ "${stage}" છે${date ? `, તારીખ ${date}` : ""}.`,
    ownRecord: "આ માહિતી અમારા પોતાના રેકોર્ડમાંથી છે.",
    allDone: "અમારા રેકોર્ડના બધા તબક્કા પૂરા થયા છે.",
    closed: "અમારા રેકોર્ડમાં આ અરજી બંધ છે. કોઈ પ્રશ્ન હોય તો કૃપા કરીને અમારો સંપર્ક કરો.",
    onHold: "આ અરજી હાલમાં રોકાયેલી છે.",
    nextStep: (stage) => `અમારા રેકોર્ડમાં આગળનો તબક્કો "${stage}" છે.`,
    nextBy: {
      installer: "આ તબક્કો અમારી ટીમ કરે છે.",
      customer: "આ તબક્કામાં તમારી જરૂર છે, અને અમે તમને મદદ કરીશું.",
      discom: "આ તબક્કો વીજ કંપની કરે છે, તેથી અમે કોઈ તારીખ આપી શકતા નથી.",
      government: "આ તબક્કો સરકાર કરે છે, તેથી અમે કોઈ તારીખ આપી શકતા નથી.",
    },
    willUpdate: "આગળની પાકી માહિતી મળે ત્યારે અમારી ટીમ તમને જણાવશે.",
    inReview: "આ દસ્તાવેજો અમને મળી ગયા છે અને અમારી ટીમ તેને તપાસી રહી છે:",
    stillNeed: "અમને તમારી પાસેથી આ દસ્તાવેજો હજી જોઈએ છે:",
    needAgain: "કૃપા કરીને આ દસ્તાવેજો ફરીથી મોકલો, કારણ કે અમારી પાસેની નકલ અમે સ્વીકારી શક્યા નથી:",
    whatWasWrong: "શું સુધારવું: [નકલમાં શું ખામી હતી તે લખો]",
    howToSend: "કૃપા કરીને આખું પાનું દેખાય તેવો સ્પષ્ટ ફોટો અથવા સ્કેન મોકલો. તપાસ્યા પછી અમે તમને જણાવીશું.",
    noOtp: "કૃપા કરીને અમને કોઈ OTP અથવા પાસવર્ડ મોકલશો નહીં.",
    proposeVisit: "અમે ઇન્સ્ટોલેશન માટે [તારીખ] ના રોજ [સમય] વાગ્યે તમારા ઘરે આવવા માંગીએ છીએ.",
    visitIsProposal:
      "કૃપા કરીને જવાબ આપીને જણાવો કે આ સમય અનુકૂળ છે, અથવા બીજો દિવસ સૂચવો. બંને તરફથી પુષ્ટિ થાય પછી જ મુલાકાત નક્કી ગણાશે.",
    installationRecorded: (date) => `અમારી ટીમે તમારા ઘરનું ઇન્સ્ટોલેશન પૂરું થયાનું નોંધ્યું છે${date ? `, તારીખ ${date}` : ""}.`,
    tellUsProblems: "જો કોઈ કામ બાકી હોય અથવા કંઈ બરાબર ન લાગે, તો કૃપા કરીને અમને જણાવો.",
    laterSteps: "નિરીક્ષણ, મીટર અને મંજૂરી અલગ તબક્કા છે. દરેક તબક્કાની પુષ્ટિ થાય ત્યારે અમે તમને જણાવીશું.",
    sorry: "તમને વહેલી જાણ ન કરી શક્યા તે બદલ અમે દિલગીર છીએ.",
    needInformation: "આગળ વધવા માટે અમને તમારી પાસેથી આ માહિતી જોઈએ છે: [કઈ માહિતી જોઈએ છે તે લખો]",
    followUp: "[તમારો પ્રશ્ન અથવા માહિતી અહીં લખો]",
    callUs: (phone) => `કોઈ પ્રશ્ન હોય તો કૃપા કરીને અમને ${phone} પર કૉલ કરો.`,
  },
};

/** English only until a person who reads the other languages has checked a translation. See languagesFor. */
export const ESCALATION = {
  passedTo: "We have passed your application to [name of the person], a senior member of our office, who now looks after it.",
  scope:
    "They will check what is open on our side. Some steps are done by the electricity company or the government, so we cannot promise a date for those.",
};

const isLive = (application: ApplicationFacts) => isLiveStatus(application.status);
const list = (names: string[]) => names.map((name) => `- ${name}`).join("\n");

/** Why this kind of message does not fit the case right now, or null when it does. */
export function whyUnavailable(category: MessageCategory, { application }: MessageFacts): string | null {
  if (category === "general_follow_up" || category === "information_request") return null;
  if (!application) return "Needs an application.";
  if (category === "progress_update") return null;
  if (category === "installation_follow_up") {
    return application.installed ? null : "The installation is not recorded as done yet.";
  }
  if (!isLive(application)) return "The application is closed.";
  if (category === "document_request" && application.documentsMissing.length === 0) {
    return "Nothing the customer provides is missing at this stage.";
  }
  if (category === "document_replacement" && application.documentsToReplace.length === 0) {
    return "No document from the customer was rejected.";
  }
  if (category === "installation_schedule" && application.installed) return "The installation is already recorded.";
  return null;
}

/** The message that best fits the recorded state. Staff can choose another. */
export function suggestedCategory(facts: MessageFacts): MessageCategory {
  if (!facts.application) return "general_follow_up";
  for (const category of ["document_replacement", "document_request"] as const) {
    if (!whyUnavailable(category, facts)) return category;
  }
  return "progress_update";
}

/** What staff should check before they use this draft. Shown to staff only. */
export function draftWarnings(category: MessageCategory, { application, contactPhone }: MessageFacts): string[] {
  const warnings: string[] = [];
  if (!contactPhone) {
    warnings.push("No office number is set, so the message has none. An owner can add it in Settings.");
  }
  if (!application) return warnings;
  const statesProgress =
    category === "progress_update" || category === "delay_acknowledgement" || category === "escalation";
  if (statesProgress && isLive(application) && application.stage.isOfficial && !application.stage.hasEvidence) {
    warnings.push(`"${application.stage.label}" has no evidence attached. Confirm it before you tell the customer.`);
  }
  if (statesProgress && isLive(application) && application.documentsInConflict.length > 0) {
    warnings.push(
      `A verified document no longer matches our record: ${application.documentsInConflict.join(", ")}. The message does not mention it. Resolve it first.`,
    );
  }
  if (statesProgress && !application.stage.reachedOn) {
    warnings.push("The date of the current stage is not recorded.");
  }
  if (category === "installation_schedule") {
    if (application.status === "on_hold") warnings.push("The application is on hold.");
    if (!application.readyToInstall) {
      warnings.push("Steps before installation are not recorded yet. Check them before you propose a visit.");
    }
  }
  if (category === "installation_follow_up" && !application.installed?.on) {
    warnings.push("The installation date is not recorded.");
  }
  if (category === "escalation") {
    warnings.push("Use this only after the person you name has agreed to take the application.");
  }
  if (category === "delay_acknowledgement") {
    warnings.push("This apologises for a late update and gives no reason. Add a reason only if you know it is true.");
  }
  return warnings;
}

export function longDate(value: string, language: MessageLanguage): string {
  return new Intl.DateTimeFormat(DATE_LOCALES[language], {
    day: "numeric",
    month: "long",
    year: "numeric",
    numberingSystem: "latn",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${value}T00:00:00+05:30`));
}

function paragraphs(category: MessageCategory, application: ApplicationFacts | null, language: MessageLanguage) {
  const say = PHRASES[language];
  const date = (value: string | null) => value && longDate(value, language);

  const about = application ? say.about(application.reference) : say.aboutEnquiry;
  if (category === "information_request") return [about, say.needInformation, say.noOtp];
  if (category === "general_follow_up" || !application) return [about, say.followUp];

  const recorded = say.recorded(application.stage.label, date(application.stage.reachedOn));
  const next =
    application.status === "on_hold"
      ? say.onHold
      : application.next && `${say.nextStep(application.next.label)} ${say.nextBy[application.next.actor]}`;
  const missing =
    application.documentsMissing.length > 0 && `${say.stillNeed}\n${list(application.documentsMissing)}`;
  const replace =
    application.documentsToReplace.length > 0 && `${say.needAgain}\n${list(application.documentsToReplace)}`;

  switch (category) {
    case "document_request":
      return [about, missing, say.howToSend, say.noOtp];
    case "document_replacement":
      return [about, replace, say.whatWasWrong, say.howToSend, say.noOtp];
    case "installation_schedule":
      return [about, say.proposeVisit, say.visitIsProposal];
    case "installation_follow_up":
      return [
        about,
        say.installationRecorded(date(application.installed?.on ?? null)),
        say.tellUsProblems,
        application.next && say.laterSteps,
      ];
    case "delay_acknowledgement":
      return [about, say.sorry, `${recorded} ${say.ownRecord}`, next, say.willUpdate];
    case "escalation":
      return [about, `${recorded} ${say.ownRecord}`, ESCALATION.passedTo, ESCALATION.scope];
    case "progress_update": {
      if (application.status === "completed") return [about, `${recorded} ${say.ownRecord}`, say.allDone];
      if (!isLive(application)) return [about, say.closed, say.ownRecord];
      const checking =
        application.documentsInReview.length > 0 && `${say.inReview}\n${list(application.documentsInReview)}`;
      return [about, `${recorded} ${say.ownRecord}`, next, checking, missing, replace, say.willUpdate];
    }
  }
}

/**
 * A draft built only from recorded facts. No model is involved. Null when the message does not fit the
 * case, or is not offered in this language.
 */
export function renderDraft(category: MessageCategory, language: MessageLanguage, facts: MessageFacts): string | null {
  if (whyUnavailable(category, facts) || !languagesFor(category).includes(language)) return null;
  const say = PHRASES[language];
  return [
    say.greeting(facts.customerFirstName),
    ...paragraphs(category, facts.application, language),
    facts.contactPhone && say.callUs(facts.contactPhone),
    facts.installerName,
  ]
    .filter(Boolean)
    .join("\n\n");
}
