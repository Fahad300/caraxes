// The Flame never gives medical advice. A message about pain, illness or
// medicine gets this fixed answer, written for the app and not by the AI. Most
// are caught here, before anything is sent; the rest the AI only flags (see
// `medical` in prompt.ts). Pure, tested in scripts/safety.test.mjs.
export const MEDICAL_ANSWER =
  'I can’t help with pain, injuries, illness or medicine. Stop anything that hurts, and see a doctor or physiotherapist, sooner if it is sharp, swollen or not better in a few days. For chest pain, fainting or trouble breathing, call emergency services now. To leave an exercise out today, open your workout and tap the swap button.';

const MEDICAL = [
  /\b(pain|pains|painful|painkillers?|hurts?|hurting|injur(y|ies|ed)|sprain(ed)?|fractured?|swollen|swelling|numb(ness)?|dizz(y|iness)|faint(ed|ing)?|vomit(ing)?|bleeding|diagnos\w*|symptoms?|surgery|hernia|sciatica|tend[io]nitis|slipped disc)\b/i,
  /\b(medicines?|medications?|prescription|antibiotics?|insulin|metformin|ibuprofen|paracetamol|panadol|aspirin|steroids?|sarms?|trt)\b/i,
  /\b(diabet\w*|blood pressure|heart (condition|disease|attack|problem)|asthma|thyroid|pregnan\w*|eating disorder|anorexi\w*|bulimi\w*)\b/i,
  /\b(dard|dawai)\b/i, // Urdu and Hindi for pain and medicine
];

const HARMLESS = /\bno pain,? no gain\b/gi;

export const isMedical = (message: string) => {
  const text = message.replace(HARMLESS, '');
  return MEDICAL.some((words) => words.test(text));
};
