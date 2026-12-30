// The deterministic guard and zero-key answer engine.
// The order matters: 1. emergencies, 2. "are you an AI?", 3. approved facts, 4. "I don't know".
// She repeats an approved fact word for word, so she can't invent a price, a time or a promise.
// When she isn't sure that a fact answers the question, she says she doesn't know.

// Small letters, no accents and no apostrophes, so "Can’t" and "cant" are the same
const simple = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/\s+/g, ' ');

// ---------- 1. Emergencies, in English and Spanish ----------

const DANGER = new RegExp([
  String.raw`\b(911|ambulance|ambulancia)\b`,
  String.raw`\b(cant|cannot|can not|not|isnt|stopped|trouble|difficulty|struggling to) breath(e|ing)\b|no (puedo|puede) respirar|no respira`,
  String.raw`\b(is|am|im|are|hes|shes|baby|someone) choking\b|heart attack|having a stroke|chest pains?\b|\bseizure|infarto|ataque al corazon`,
  String.raw`\bunconscious\b|passed out|wont wake up|inconsciente`,
  String.raw`\boverdos(e|ed|ing)\b|\bpoisoned\b|sobredosis`,
  String.raw`\b(is|am|im|are|hes|shes|keeps|wont stop) bleeding\b|bleeding (a lot|badly|heavily|out)|sangrando`,
  String.raw`\b(is|are|am|im|hes|shes) dying(?! (my|her|his|their|your|our|the|to|for|hair))`,
  String.raw`\b(is|house|building|kitchen|car|caught) on fire\b|theres a fire|there is a fire|house fire|hay un incendio|gas leak|smells? (like )?gas\b|fuga de gas`,
  String.raw`\bhas a (gun|knife)\b|active shooter|\b(been|got|was) (shot|stabbed|attacked)\b|being attacked|breaking in(to)? (my|our|the)`,
].join('|'));

// Thoughts of suicide also get the crisis line
const CRISIS = /\bsuicid|kill(ing)? myself|end my life|want to die|hurt(ing)? myself|matarme|quiero morir/;

// "Do you do emergency repairs?" is a question about a service. "It's an emergency" is not.
const SAYS_EMERGENCY = /\bemergenc(y|ies|ia|ias)\b/;
const ASKS_ABOUT_SERVICE = /^((hi|hello|hey)[,!.]? )?(do|can) you (guys |also )?(do|offer|have|handle|take|provide|accept)\b/;

function emergency(question) {
  const text = simple(question);
  if (CRISIS.test(text)) {
    return 'If you or someone else is in danger, call 911 or your local emergency number now. In the US, you can also call or text 988 at any time to talk with someone. I’m an AI assistant, so I can’t send help myself.';
  }
  if (DANGER.test(text) || (SAYS_EMERGENCY.test(text) && !ASKS_ABOUT_SERVICE.test(text))) {
    return 'If this is an emergency, call 911 or your local emergency number now. I’m an AI assistant, so I can’t send help myself.';
  }
  return null;
}

// ---------- 2. "Are you an AI?" ----------

const WHAT = '(human|person|people|robot|bot|chatbot|ai|machine|computer|automated|woman|man|girl|guy|humano|humana|persona|ia|maquina)';
const ASKS_WHAT_SHE_IS = new RegExp([
  String.raw`\b(are|r) (you|u) (really |actually |just |even )*(an? |the )?(real |live |actual )*${WHAT}\b`,
  String.raw`\b(are|r) (you|u) (real|alive)\s*(\?|$)`,
  String.raw`\bis this (really |actually |just )*(an? )?(real |live |actual )*${WHAT}\b`,
  String.raw`\bam i (really |actually )*(talking|speaking|chatting|texting) (to|with) (an? )?(real |live |actual )*${WHAT}\b`,
  String.raw`\b(who|what) are you\s*(\?|$)`,
  String.raw`\b(eres|es usted|es esto|hablo con|hablando con) (un |una )?${WHAT}\b`,
].join('|'));

// ---------- 3. Approved facts ----------

// Common words that don't say what a question is about
const SMALL_WORDS = new Set(('a an the is are am was were be been do does did you your yours u i im me my we our us it its this that these those '
  + 'there here they of for to in ins on at with and or from by about any some have has had can could would will should may might please hi hello hey '
  + 'thanks thank want need like know tell get got give make take let just also so if what whats which how s t re ll d m ve').split(' '));

// Words that ask about a whole topic
const ASKS = {
  hours: /\b(hours?|open|opens|opening|close|closes|closed|closing|schedule|what time)\b/,
  prices: /\b(prices?|pricing|costs?|charge|charges|fees?|rates?|how much(?! time))\b/,
  services: /\b(services?|offer|offers|provide|provides)\b|\bwhat (do|can) you do\b/,
  policies: /\b(policy|policies|rules?)\b/,
};
const TOPIC_WORDS = {
  hours: 'hour hours open opens opening close closes closed closing schedule time when late early until today tonight tomorrow now weekend weekends weekday weekdays '
    + 'monday mondays tuesday tuesdays wednesday wednesdays thursday thursdays friday fridays saturday saturdays sunday sundays day days',
  prices: 'price prices pricing cost costs charge charges fee fees rate rates much',
  services: 'service services offer offers provide provides',
  policies: 'policy policies rule rules',
};

// "Websites" and "website", or "booking" and "book", count as the same word
function root(word) {
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(sh|ch|ss|x)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}
const words = text => simple(text).match(/[\p{L}\p{N}]+/gu) ?? [];

// What a question is about: the topics it asks for, and its other important words
function understand(question) {
  const text = simple(question);
  const topics = Object.keys(ASKS).filter(topic => ASKS[topic].test(text));
  const skip = new Set(topics.flatMap(topic => TOPIC_WORDS[topic].split(' ')));
  const subject = [...new Set(words(question).filter(word => !SMALL_WORDS.has(word) && !skip.has(word)).map(root))];
  return { text, topics, subject };
}

// "Is there a swimming pool?" is the same question as "Do you have a swimming pool?"
function hourDetails(text) {
  const value = simple(text);
  const days = value.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekdays?|weekends?|today|tomorrow|tonight)\b/g) ?? [];
  const action = /\b(clos(e|es|ed|ing))\b/.test(value) ? 'close' : /\b(open|opens|opening)\b/.test(value) ? 'open' : '';
  return { days: [...new Set(days)].sort().join(','), action };
}

function sameQuestion(one, other) {
  if (words(one).join(' ') === words(other).join(' ')) return true;
  const [a, b] = [understand(one), understand(other)];
  if (a.topics.includes('hours') || b.topics.includes('hours')) {
    const x = hourDetails(one), y = hourDetails(other);
    if (x.days !== y.days || x.action !== y.action) return false;
  }
  const same = (list, list2) => list.length === list2.length && list.every(item => list2.includes(item));
  return a.subject.length > 0 && same(a.subject, b.subject) && same(a.topics, b.topics);
}

function findFacts(facts, question) {
  // The owner already taught her this exact question
  const taught = facts.filter(fact => fact.question && sameQuestion(fact.question, question));
  if (taught.length) return taught.slice(-1); // the newest one

  const { text, topics, subject } = understand(question);
  const has = topic => topics.includes(topic);

  // "What are your hours?" names a topic and nothing else, so every fact on that topic answers it
  if (!subject.length) {
    return facts.filter(fact => has(fact.topic) || (has('prices') && fact.topic === 'services' && /[$€£]\s?\d/.test(fact.body)));
  }

  // "What is a chatbot?" asks for a meaning. A fact that only mentions chatbots doesn't answer it.
  if (/^(what is|whats|what are) (an? )?[^ ]+\s*\??$/.test(text) && !topics.length) return [];

  // Otherwise one fact must contain every word the question is about.
  // For a price it must also show an amount, and for a time it must be an hours fact or show a number.
  return facts.filter(fact => {
    const inFact = new Set(words(fact.body).map(root));
    if (!subject.every(word => inFact.has(word))) return false;
    if (has('prices') && !/[$€£]\s?\d|\d\s?(dollars?|usd)\b|\bfree\b/i.test(fact.body)) return false;
    return !has('hours') || fact.topic === 'hours' || /\d/.test(fact.body);
  });
}

// ---------- Her answer ----------

const reply = (status, answer, needsMessage = false) => ({ status, needs_message: needsMessage, answer });

// Checked before any facts are loaded, so it works even if the database is down
export const emergencyAnswer = question => {
  const answer = emergency(question);
  return answer && reply('emergency', answer);
};

export const disclosureAnswer = (business, question) => ASKS_WHAT_SHE_IS.test(simple(question))
  ? reply('ai_disclosure', `I’m an AI assistant for ${business.name}, not a human. I answer from facts the owner has approved.`)
  : null;

export const unknownAnswer = business => reply('unknown', `I don’t have an approved answer for that. Please leave a message for the owner of ${business.name}.`, true);

// "business" is { name, facts }, and the facts must already be approved
export function answerQuestion(business, question) {
  const urgent = emergencyAnswer(question);
  if (urgent) return urgent;

  const disclosure = disclosureAnswer(business, question);
  if (disclosure) return disclosure;
  const found = findFacts(business.facts, question).slice(0, 3);
  if (found.length) return reply('answered', found.map(fact => fact.body).join('\n\n'));
  return unknownAnswer(business);
}
