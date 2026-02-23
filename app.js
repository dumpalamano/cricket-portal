// ============================================================
//  app.js  —  Shared Firebase logic, auth & Firestore helpers
//  U16–U18 Cricket County Players Portal
// ============================================================

// ── Firebase SDK (loaded via CDN in HTML) ───────────────────
let db, auth, currentUser, currentRole;

// ── Initialise Firebase ──────────────────────────────────────
function initFirebase() {
  if (!firebase.apps.length) {
    firebase.initializeApp(FIREBASE_CONFIG);
  }
  db   = firebase.firestore();
  auth = firebase.auth();
}

// ── Google Sign-In ───────────────────────────────────────────
async function signInWithGoogle() {
  const provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await auth.signInWithPopup(provider);
    return result.user;
  } catch (err) {
    console.error('Sign-in error:', err);
    throw err;
  }
}

async function signOut() {
  await auth.signOut();
  window.location.href = 'index.html';
}

// ── Auth state & role resolution ─────────────────────────────
function onAuthReady(callback) {
  auth.onAuthStateChanged(async user => {
    if (!user) { callback(null, null); return; }
    currentUser = user;
    const role = await resolveRole(user);
    currentRole = role;
    callback(user, role);
  });
}

async function resolveRole(user) {
  // Check Firestore first
  const docRef = db.collection('users').doc(user.uid);
  const snap   = await docRef.get();

  if (snap.exists) {
    return snap.data().role || 'player';
  }

  // New user — determine initial role
  const isAdmin = ADMIN_EMAILS.map(e => e.toLowerCase()).includes(user.email.toLowerCase());
  const role    = isAdmin ? 'admin' : 'player';

  // Create user document
  await docRef.set({
    uid:       user.uid,
    email:     user.email,
    name:      user.displayName || user.email.split('@')[0],
    photoURL:  user.photoURL || null,
    role,
    phase:     1,
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    lastSeen:  firebase.firestore.FieldValue.serverTimestamp(),
  });

  return role;
}

// ── Route user to correct portal after sign-in ───────────────
function routeByRole(role) {
  const routes = {
    admin:  'admin.html',
    player: 'player.html',
    parent: 'parent.html',
  };
  const target = routes[role] || 'player.html';
  if (!window.location.href.includes(target)) {
    window.location.href = target;
  }
}

// ── Update last seen ─────────────────────────────────────────
async function touchLastSeen(uid) {
  try {
    await db.collection('users').doc(uid).update({
      lastSeen: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch(e) {}
}

// ── Firestore user helpers ───────────────────────────────────
async function getUser(uid) {
  const snap = await db.collection('users').doc(uid).get();
  return snap.exists ? { id: snap.id, ...snap.data() } : null;
}

async function getAllUsers() {
  const snap = await db.collection('users').orderBy('name').get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function updateUserRole(uid, role) {
  await db.collection('users').doc(uid).update({ role });
}

async function updateUserPhase(uid, phase) {
  await db.collection('users').doc(uid).update({ phase });
}

async function linkParentToPlayer(parentUid, playerUid) {
  await db.collection('users').doc(parentUid).update({ linkedPlayerId: playerUid });
  await db.collection('users').doc(playerUid).update({
    parentId: parentUid,
    parentLinked: true
  });
}

// ── Checklist Firestore helpers ──────────────────────────────
function getWeekKey() {
  const d = new Date(), day = d.getDay();
  const mon = new Date(d); mon.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return `wk_${mon.getFullYear()}_${String(mon.getMonth()+1).padStart(2,'0')}_${String(mon.getDate()).padStart(2,'0')}`;
}

async function saveChecklistState(uid, weekKey, stateObj) {
  await db.collection('checklists').doc(`${uid}_${weekKey}`).set({
    uid, weekKey,
    state: stateObj,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
}

async function loadChecklistState(uid, weekKey) {
  const snap = await db.collection('checklists').doc(`${uid}_${weekKey}`).get();
  return snap.exists ? (snap.data().state || {}) : {};
}

function listenChecklistState(uid, weekKey, callback) {
  return db.collection('checklists').doc(`${uid}_${weekKey}`)
    .onSnapshot(snap => {
      callback(snap.exists ? (snap.data().state || {}) : {});
    });
}

// ── Subjects Firestore helpers ───────────────────────────────
async function saveSubjects(uid, subjects) {
  await db.collection('subjects').doc(uid).set({ uid, subjects, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
}

async function loadSubjects(uid) {
  const snap = await db.collection('subjects').doc(uid).get();
  return snap.exists ? (snap.data().subjects || []) : [];
}

function listenSubjects(uid, callback) {
  return db.collection('subjects').doc(uid).onSnapshot(snap => {
    callback(snap.exists ? (snap.data().subjects || []) : []);
  });
}

// ── Custom tasks Firestore helpers ───────────────────────────
async function saveCustomTasks(uid, tasks) {
  await db.collection('customTasks').doc(uid).set({ uid, tasks, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
}

async function loadCustomTasks(uid) {
  const snap = await db.collection('customTasks').doc(uid).get();
  return snap.exists ? (snap.data().tasks || {}) : {};
}

// ── Progress summary (for admin + parent) ───────────────────
async function getPlayerSummary(uid) {
  const weekKey = getWeekKey();
  const [user, clSnap, subjSnap] = await Promise.all([
    getUser(uid),
    db.collection('checklists').doc(`${uid}_${weekKey}`).get(),
    db.collection('subjects').doc(uid).get()
  ]);

  const state    = clSnap.exists ? (clSnap.data().state || {}) : {};
  const subjects = subjSnap.exists ? (subjSnap.data().subjects || []) : [];

  const totalItems = Object.keys(state).length;
  const doneItems  = Object.values(state).filter(Boolean).length;
  const pct        = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

  // Gap analysis
  const gaps = [];
  if (pct < 40)  gaps.push({ type: 'critical', msg: 'Completion below 40% — needs immediate attention' });
  else if (pct < 60) gaps.push({ type: 'warn', msg: 'Completion below 60% — falling behind target' });

  // Check cricket vs study balance
  const cricketDone = Object.entries(state).filter(([k,v]) => k.startsWith('cricket') && v).length;
  const studyDone   = Object.entries(state).filter(([k,v]) => k.startsWith('english') && v).length;
  if (studyDone === 0 && totalItems > 0) gaps.push({ type: 'warn', msg: 'No study tasks completed this week' });
  if (cricketDone === 0 && totalItems > 0) gaps.push({ type: 'warn', msg: 'No cricket tasks completed this week' });

  return {
    user,
    weekKey,
    pct,
    doneItems,
    totalItems,
    subjects,
    gaps,
    lastSeen: user?.lastSeen?.toDate?.() || null,
    phase: user?.phase || 1
  };
}

// ── All players summaries (admin view) ──────────────────────
async function getAllPlayerSummaries() {
  const users   = await getAllUsers();
  const players = users.filter(u => u.role === 'player');
  return Promise.all(players.map(p => getPlayerSummary(p.uid || p.id)));
}

// ── Format helpers ───────────────────────────────────────────
function fmtDate(date) {
  if (!date) return '—';
  return date.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
}

function fmtRelative(date) {
  if (!date) return 'Never';
  const diff = Date.now() - date.getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins < 2)   return 'Just now';
  if (mins < 60)  return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7)   return `${days}d ago`;
  return fmtDate(date);
}

function getPhaseBadge(phase) {
  const p = APP_META.phases.find(x => x.id === phase) || APP_META.phases[0];
  return `<span class="phase-badge phase-${p.id}">${p.label}</span>`;
}

function getGapPill(pct) {
  if (pct >= 80) return `<span class="gap-pill gap-ok">✓ On Track ${pct}%</span>`;
  if (pct >= 60) return `<span class="gap-pill gap-warn">⚠ ${pct}% — Watch</span>`;
  return `<span class="gap-pill gap-alert">✗ ${pct}% — Gap Alert</span>`;
}

// ── Subject DB (shared with player portal) ──────────────────
const SUBJECT_DB = {
  maths:     { emoji:'🔢', color:'#7c9bde', tags:['Problem Solving','Calculator','Non-Calculator'], overview:'Maths rewards practice over passive revision. Work through problems daily.', keyTechniques:['Past papers under timed conditions','Topic-by-topic targeting using mark schemes','Formula drill: know every formula by heart','Show all working — method marks win'], weeklyPlan:['Mon: Algebra & equations','Tue: Number & fractions','Wed: Geometry + trig','Thu: Statistics & probability','Fri: Full past paper section','Sat: Review mistakes + redo wrong answers','Sun: Light formula review'], examTips:['Circle Qs you\'re unsure of — come back','If stuck: write what you know and attempt','Draw diagrams for geometry','Check units in every calculation'], resources:['CGP Maths Guide','Corbettmaths (free)','MyMaths / Sparx','AQA past papers'] },
  biology:   { emoji:'🧬', color:'#52b788', tags:['Memory Based','Diagrams','6-Markers'], overview:'Biology is content-heavy — use active recall and spaced repetition.', keyTechniques:['Flashcard everything: definitions, processes, terms','Draw and label diagrams from memory','Use "explain how/why" stems for 6-mark answers','Link biology to real examples'], weeklyPlan:['Mon: Cell biology','Tue: Organisation & digestion','Wed: Infection and response','Thu: Bioenergetics','Fri: Past paper questions','Sat: Ecosystems & inheritance','Sun: Flashcard review'], examTips:['State → explain → example structure','6-mark Qs: plan 6 points before writing','Include units and spell keywords correctly','Read Qs carefully — marks lost on misread Qs'], resources:['BBC Bitesize Biology','Seneca Learning','Freesciencelessons YouTube','AQA Biology past papers'] },
  chemistry: { emoji:'⚗️', color:'#e8c96a', tags:['Calculations','Equations','Required Practicals'], overview:'Chemistry needs a balance of memorisation and understanding.', keyTechniques:['Know all required practicals','Balance equations and understand moles','Flashcards for all symbols + reactivity series','Practise calculation chains (moles → mass → concentration)'], weeklyPlan:['Mon: Atomic structure & periodic table','Tue: Bonding','Wed: Required practicals review','Thu: Calculation practice','Fri: Organic chemistry + reactions','Sat: Past paper questions','Sun: Equation balancing drill'], examTips:['Show every step in calculations','Write half-equations clearly','Draw dot-and-cross diagrams accurately','Quote evidence from data when analysing graphs'], resources:['Freesciencelessons YouTube','CGP Chemistry guide','BBC Bitesize Chemistry','RSC resources'] },
  physics:   { emoji:'⚡', color:'#e87c82', tags:['Equations','Graphs','Required Practicals'], overview:'Physics combines memory with application.', keyTechniques:['Memorise all equations + know how to rearrange','Practise graph drawing and interpretation','Know all required practicals: method, variables, errors','Unit conversions — make these automatic'], weeklyPlan:['Mon: Forces & motion','Tue: Electricity','Wed: Waves','Thu: Energy & power','Fri: Past paper timed','Sat: Atomic physics & space','Sun: Equation rearrangement drill'], examTips:['Write equation before substituting','Quote precise graph values','Double-check significant figures','If stuck: estimate using known quantities'], resources:['Freesciencelessons YouTube','Isaac Physics','CGP Physics guide','AQA Physics past papers'] },
  history:   { emoji:'📜', color:'#c8a84b', tags:['Source Analysis','Essays','Interpretations'], overview:'History is about building evidence-based arguments.', keyTechniques:['Event timeline per topic','3 strong examples per cause/consequence question','Source analysis: infer meaning, don\'t just describe','Essay: argument → evidence → significance'], weeklyPlan:['Mon: Key dates for one topic','Tue: 12-mark essay plan','Wed: Source interpretation (NOP)','Thu: Cause/consequence drill','Fri: Past paper timed','Sat: Mark scheme errors review','Sun: Rewrite weak paragraphs'], examTips:['Direct answer in opening sentence','Named examples or dates in every point','NOP: Nature, Origin, Purpose','Interpretations: contrast two views'], resources:['BBC Bitesize History','Seneca Learning','Mr Allsop History YouTube','Spec + past papers'] },
  geography: { emoji:'🌍', color:'#52b788', tags:['Case Studies','Data Response','6-Markers'], overview:'Geography needs place-specific case studies applied to frameworks.', keyTechniques:['Master 6–8 case studies (name, date, facts, impacts)','Always quote precise figures in answers','6-mark Qs: PEEL with geographical terminology','Learn command words: describe/explain/assess/evaluate'], weeklyPlan:['Mon: Tectonic hazards','Tue: Coasts/rivers','Wed: Urban issues','Thu: Resource management','Fri: Case study flashcard drill','Sat: Past paper data response','Sun: Fieldwork + B section prep'], examTips:['Reference case study by name','Include actual statistics','Balanced evaluative answers + conclusion','Sketch maps add marks'], resources:['BBC Bitesize Geography','Cool Geography website','Seneca Learning','AQA/Edexcel past papers'] },
  french:    { emoji:'🇫🇷', color:'#7c9bde', tags:['Speaking','Listening','Writing','Reading'], overview:'French requires daily exposure. Little and often beats cramming.', keyTechniques:['10 new words per day via Anki/Quizlet','Tense mastery: present, passé composé, future, conditional','Record yourself answering photo card Qs','10 high-value opinion phrases + connectives'], weeklyPlan:['Mon: Vocab drill','Tue: Grammar — tenses','Wed: Speaking prep (record 2 min)','Thu: Reading comprehension','Fri: Listening practice','Sat: Writing task','Sun: Vocab review'], examTips:['Opinion phrases throughout','Complex sentences: subordinate + relative clauses','Range of tenses in writing','Listening: skim questions before audio'], resources:['Duolingo','Quizlet French decks','Language Angels','AQA French past papers'] },
  spanish:   { emoji:'🇪🇸', color:'#c1121f', tags:['Speaking','Listening','Writing','Reading'], overview:'Daily exposure, tense mastery, practised opinion phrases get the marks.', keyTechniques:['10 words per day via flashcard apps','Ser vs estar: understand rules not just examples','Practise all 4 skills equally','5–6 complex opinion sentences for speaking'], weeklyPlan:['Mon: Vocab drill','Tue: Grammar — irregular verbs','Wed: Speaking: photo card + topics','Thu: Reading comprehension','Fri: Listening practice','Sat: Writing practice','Sun: Full vocab review'], examTips:['Full sentences — never fragments','Use connectives: sin embargo, aunque, además','In speaking: keep talking','Reading: identify cognates'], resources:['Languagenut','Quizlet Spanish sets','BBC Bitesize Spanish','AQA/Edexcel Spanish past papers'] },
  english:   { emoji:'📖', color:'#e87c82', tags:['Language','Literature','Creative Writing'], overview:'English rewards analytical precision and confident written voice.', keyTechniques:['Annotate as you read — note techniques and effects','Quote bank: 5–8 quotes per text, memorised','PEEL structure: Point → Evidence → Explain → Link','Creative writing: 3 different openings, learn your best'], weeklyPlan:['Mon: Literature — analyse key extract','Tue: Language — unseen text practice','Wed: Creative writing (30 min timed)','Thu: Quote bank + technique labelling','Fri: Past paper timed question','Sat: Mark scheme review + improve','Sun: Free reading'], examTips:['Conceptual point — not plot summary','Embed quotes — don\'t drop them in isolation','Zoom in on single words for effect','Plan before writing — even 2 minutes'], resources:['AQA English past papers','GCSE Pod','Seneca Learning','Mr Bruff YouTube'] },
  rs:        { emoji:'🕊️', color:'#a78bfa', tags:['Quotes','Ethics','Beliefs & Teachings'], overview:'RS rewards structured arguments and key quotes from religious texts.', keyTechniques:['Flashcard key quotes per topic','12-mark Qs: 3 for, 3 against, clear conclusion','2 contrasting religious views per ethical issue','Specialist vocabulary: omnipotent, sanctity of life, agape'], weeklyPlan:['Mon: Christianity beliefs','Tue: Islam beliefs','Wed: Crime & punishment','Thu: Peace & conflict','Fri: 12-mark question practice','Sat: Quote revision + mark scheme','Sun: Philosophy of religion'], examTips:['State argument clearly in opening sentence','12-mark: balanced + conclusion — don\'t sit on the fence','Reference specific teachings','Avoid vague language — use technical terms'], resources:['BBC Bitesize RS','Seneca Learning RS','CGP RS Revision Guide','AQA RS past papers'] },
  art:       { emoji:'🎨', color:'#fb923c', tags:['Portfolio','Coursework','Exam Piece'], overview:'Art GCSE is 60% coursework. Portfolio and research skills are key.', keyTechniques:['Artist research: analyse technique, context, influence','Document your process — annotate every step','Practise exam piece technique before the real thing','Range of media: pencil, paint, mixed media, collage'], weeklyPlan:['Mon: Artist research + annotation','Tue: Develop 1 sketchbook page','Wed: Technique practice','Thu: Develop another page','Fri: Review and annotate','Sat: Larger development piece','Sun: Mood board / inspiration'], examTips:['Analytical annotations — not just descriptions','Compare your work to artist inspiration','Clear development from ideas to final piece','In 10-hour exam: plan first, don\'t rush'], resources:['Your teacher\'s feedback','Pinterest boards','AQA Art & Design papers','Tate Modern + V&A online'] }
};

function getSubjectData(name) {
  const key = name.toLowerCase().replace(/[\s-]+/g,'').replace(/[^a-z]/g,'');
  for (const [k, v] of Object.entries(SUBJECT_DB)) {
    if (key.includes(k) || k.includes(key) || (k==='rs' && (key.includes('religion') || key.includes('religious')))) {
      return { ...v, name };
    }
  }
  return { emoji:'📖', color:'#7c9bde', name, tags:['Revision','Practice','Past Papers'], overview:'A structured approach works for any subject: active recall, spaced repetition, and timed past paper practice.', keyTechniques:['Create a topic list from your specification','Active recall: flashcards, mind maps, teach-back','Past papers under timed conditions, then mark scheme','Target weak areas, not topics you already know'], weeklyPlan:['Mon: Core topic 1 — notes + flashcards','Tue: Core topic 2 — notes + flashcards','Wed: Practice questions','Thu: Past paper section (timed)','Fri: Mark scheme review + find gaps','Sat: Weak area targeted revision','Sun: Flashcard review'], examTips:['Read the question twice','Plan longer answers first','Leave 5 mins to check answers','Show your thinking — partial working earns marks'], resources:['BBC Bitesize','Seneca Learning','Your exam board\'s past papers','CGP Revision Guides'] };
}

const BASE_CHECKLIST_GROUPS = [
  { id:'cricket', title:'🏏 Cricket', color:'#52b788', tasks:['3 batting drill sessions completed','Fielding & agility session x2','Academy training attended','Visualisation done (5 mins x3)','Cricket journal entry written','Watched/reviewed 1 innings analytically'] },
  { id:'english', title:'📚 English GCSE', color:'#e87c82', tasks:['Daily reading (20 mins x5)','5 new vocabulary words learned','1 PEEL paragraph written','Past paper question practised','Quote bank updated with 3+ new quotes','Reviewed mark scheme for 1 answer'] },
  { id:'mental',  title:'🧠 Mental & Wellbeing', color:'#c8a84b', tasks:['8+ hours sleep x5 nights','Pre-session routine used every time','Box breathing practised x3','Screens off 30 mins before bed x4'] },
  { id:'physical',title:'⚡ Physical', color:'#6b7a99', tasks:['Sprint / speed work session done','Agility drills x2 this week','Ate well around training days','Hydration — 2L water daily x5'] }
];

function buildChecklistGroups(subjects) {
  const groups = [...BASE_CHECKLIST_GROUPS];
  (subjects || []).forEach(s => {
    groups.push({
      id: 'subj_' + s.id,
      title: `📖 ${s.name}`,
      color: s.color || '#7c9bde',
      tasks: [
        `${s.name}: 30 min revision session done`,
        `${s.name}: Flashcard / active recall practice`,
        `${s.name}: Past paper question attempted`,
        `${s.name}: Weak topic identified and revisited`
      ]
    });
  });
  return groups;
}

function hexToRgb(hex) {
  if (!hex || hex.length < 7) return '107,122,153';
  return `${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)}`;
}
