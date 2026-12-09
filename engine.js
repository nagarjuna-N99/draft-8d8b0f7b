/* Voice-drafting engine: command parsing + legal autocorrect. Works in browser and node. */
(function (root) {
  'use strict';

  // ---- 1. Common misspellings / mis-hearings -> correct form -----------------
  const WORDFIX = {
    defendent: 'defendant', defendents: 'defendants', plantiff: 'plaintiff', plantiffs: 'plaintiffs',
    plaintif: 'plaintiff', respondant: 'respondent', respondants: 'respondents', petioner: 'petitioner',
    petetioner: 'petitioner', petitoner: 'petitioner', apellant: 'appellant', appelant: 'appellant',
    complianant: 'complainant', complainent: 'complainant', acused: 'accused', accussed: 'accused',
    afidavit: 'affidavit', affedavit: 'affidavit', affidevit: 'affidavit', afadavit: 'affidavit',
    jurisdication: 'jurisdiction', jurisdiciton: 'jurisdiction', judgement: 'judgment', judgements: 'judgments',
    injuction: 'injunction', injunciton: 'injunction', perminent: 'permanent', permenant: 'permanent',
    prosecuter: 'prosecutor', prosecution: 'prosecution', evidance: 'evidence', evidense: 'evidence',
    wittness: 'witness', witnes: 'witness', agreemnt: 'agreement', agrement: 'agreement',
    contarct: 'contract', contrcat: 'contract', liabilty: 'liability', liablity: 'liability',
    negligance: 'negligence', negligense: 'negligence', compansation: 'compensation', compensaton: 'compensation',
    maintainablity: 'maintainability', maintanable: 'maintainable', maintainible: 'maintainable',
    limitaion: 'limitation', limiation: 'limitation', acknowlegement: 'acknowledgement',
    allegaton: 'allegation', alligation: 'allegation', allegations: 'allegations', alleged: 'alleged',
    docment: 'document', documnt: 'document', documentry: 'documentary', recieve: 'receive', recieved: 'received',
    recipt: 'receipt', occured: 'occurred', occurence: 'occurrence', seperate: 'separate', seperately: 'separately',
    definately: 'definitely', neccessary: 'necessary', necesary: 'necessary', accomodation: 'accommodation',
    sucessful: 'successful', succesful: 'successful', untill: 'until', thier: 'their', teh: 'the', adn: 'and',
    wich: 'which', whcih: 'which', becuase: 'because', beacuse: 'because', therfore: 'therefore',
    hereinabove: 'hereinabove', herein: 'herein', wherein: 'wherein', thereof: 'thereof',
    aforsaid: 'aforesaid', aforesaid: 'aforesaid', aforementoned: 'aforementioned', afore_mentioned: 'aforementioned',
    petion: 'petition', petiton: 'petition', writ: 'writ', mandamous: 'mandamus', mandamas: 'mandamus',
    certioari: 'certiorari', certiorary: 'certiorari', habeus: 'habeas', habious: 'habeas',
    quashing: 'quashing', quahsing: 'quashing', remmand: 'remand', ammend: 'amend', ammendment: 'amendment',
    amendement: 'amendment', adjourment: 'adjournment', adjournement: 'adjournment', adjorn: 'adjourn',
    summons: 'summons', warant: 'warrant', warrent: 'warrant', bailable: 'bailable', anticipatory: 'anticipatory',
    anticipitory: 'anticipatory', conciliaton: 'conciliation', arbitraton: 'arbitration', arbitary: 'arbitrary',
    consideraton: 'consideration', considertion: 'consideration', misrepresention: 'misrepresentation',
    fradulent: 'fraudulent', fraudelent: 'fraudulent', frivilous: 'frivolous', vexacious: 'vexatious',
    prejudise: 'prejudice', prejudic: 'prejudice', irreparible: 'irreparable', irrepairable: 'irreparable',
    bonafide: 'bona fide', prima: 'prima', facie: 'facie', suo: 'suo', moto: 'motu', motu: 'motu',
    sub_judice: 'sub judice', ex_parte: 'ex parte', exparte: 'ex parte', interm: 'interim', intrim: 'interim',
    guardien: 'guardian', guardain: 'guardian', mortage: 'mortgage', mortgagee: 'mortgagee', lessee: 'lessee',
    registerd: 'registered', registeration: 'registration', regsitration: 'registration',
    tenent: 'tenant', tennant: 'tenant', landlord: 'landlord', eviction: 'eviction', evition: 'eviction',
    possesion: 'possession', posession: 'possession', succession: 'succession', sucession: 'succession',
    inheritence: 'inheritance', inheratance: 'inheritance', matrimonial: 'matrimonial', divorse: 'divorce',
    maintanance: 'maintenance', maintainance: 'maintenance', custudy: 'custody', custoday: 'custody',
    govt: 'Government', goverment: 'Government', governmnt: 'Government', advocat: 'advocate',
    counsle: 'counsel', councel: 'counsel', tribunl: 'tribunal', magistrte: 'magistrate', magistrat: 'magistrate',
  };

  // words that must always be capitalised in Indian pleadings
  const CAPWORDS = [
    'petitioner', 'petitioners', 'respondent', 'respondents', 'appellant', 'appellants', 'complainant',
    'plaintiff', 'plaintiffs', 'defendant', 'defendants', 'applicant', 'applicants', 'deponent',
    'government', 'india', 'indian', 'andhra', 'pradesh', 'telangana', 'hyderabad', 'amaravati',
    'vijayawada', 'visakhapatnam', 'guntur', 'tirupati', 'warangal', 'karimnagar', 'nizamabad',
    'constitution', 'parliament',
  ];

  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const capEach = (s) => s.replace(/\b[a-z]/gi, (c) => c.toUpperCase());

  // ---- 2. Phrase-level legal formatting --------------------------------------
  const ABBR_LETTERS = ['wp', 'os', 'ia', 'cc', 'sc', 'as', 'ca', 'cp', 'mp', 'rp', 'sa', 'fa', 'oa', 'lpa'];
  const abbrRegexes = ABBR_LETTERS.map((a) => {
    const re = new RegExp('\\b' + a.split('').map((l) => l + '\\.?').join('\\s?') + '\\s*(?=(?:no\\b|number\\b' + (a === 'as' ? '' : '|\\d') + '))', 'gi');
    return [re, a.toUpperCase().split('').join('.') + '. '];
  });

  const PHRASES = [
    [/\bhon(?:ou?rable|'ble|ble)\b/gi, "Hon'ble"],
    [/\b(high|supreme|district|sessions|magistrate|family|labour|consumer) court\b/gi, (m) => capEach(m)],
    [/\bcity civil court\b/gi, 'City Civil Court'],
    [/\b(?:versus|vs\.?|v\/s)(?=\s)/gi, 'Vs.'],
    [/\b(?:section|sec\.?)\s+(?=\d)/gi, 'Section '],
    [/\b(sub[- ]?section)\s+(?=\d|\()/gi, 'Sub-section '],
    [/\b(article|rule|order|clause|schedule)\s+(?=\d)/gi, (m) => cap(m.toLowerCase())],
    [/\bn\.?\s?i\.?\s+act\b/gi, 'N.I. Act'],
    [/\bcr\.?\s?p\.?\s?c\b\.?/gi, 'Cr.P.C.'],
    [/\bc\.?\s?p\.?\s?c\b\.?/gi, 'C.P.C.'],
    [/\bi\.?\s?p\.?\s?c\b\.?/gi, 'IPC'],
    [/\bb\.?\s?n\.?\s?s\.?\s?s\b\.?/gi, 'BNSS'],
    [/\bb\.?\s?n\.?\s?s\b\.?/gi, 'BNS'],
    [/\bb\.?\s?s\.?\s?a\b\.?(?=\s|$)/gi, 'BSA'],
    [/\bp\.?\s?i\.?\s?l\b\.?/gi, 'PIL'],
    [/\bf\.?\s?i\.?\s?r\b\.?/gi, 'FIR'],
    [/\bs\/o\b/gi, 'S/o'], [/\bd\/o\b/gi, 'D/o'], [/\bw\/o\b/gi, 'W/o'], [/\br\/o\b/gi, 'R/o'],
    [/\bno\.?\s*(?=\d)/gi, 'No. '],
    [/₹\s?/g, 'Rs. '], [/\b(?:rupees?|inr)\s+(?=\d)/gi, 'Rs. '],
    [/\brs\.?\s*(?=\d)/gi, 'Rs. '],
    [/\bmr\.?\s+(?=[a-z])/gi, 'Mr. '], [/\bmrs\.?\s+(?=[a-z])/gi, 'Mrs. '], [/\bsmt\.?\s+(?=[a-z])/gi, 'Smt. '],
    [/\bsri\s+(?=[a-z])/gi, 'Sri '], [/\bshri\s+(?=[a-z])/gi, 'Shri '],
    [/\bpetition er(s?)\b/gi, 'petitioner$1'], [/\bre spondent(s?)\b/gi, 'respondent$1'],
    [/\bprima facie\b/gi, 'prima facie'], [/\bsuo moto\b/gi, 'suo motu'],
    [/\bbona fide\b/gi, 'bona fide'], [/\bmala fide\b/gi, 'mala fide'], [/\bmalafide\b/gi, 'mala fide'],
    [/\bex[- ]?parte\b/gi, 'ex parte'], [/\bsub[- ]?judice\b/gi, 'sub judice'],
    [/\bi\.?e\.?(?=\s)/gi, 'i.e.'], [/\be\.?g\.?(?=\s)/gi, 'e.g.'],
  ];

  // Indian digit grouping: 1500000 -> 15,00,000
  const indian = (d) => {
    const s = d.replace(/,/g, '');
    if (s.length <= 3) return s;
    return s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3);
  };
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The advocate's own words: one per line, either "Name" or "heard = Correct spelling".
  function parseWords(str) {
    return String(str || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const i = l.indexOf('=');
      return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, l];
    }).filter((p) => p[0] && p[1]);
  }
  function applyWords(t, words) {
    for (const [from, to] of words || []) {
      t = t.replace(new RegExp('(^|[^A-Za-z0-9])' + escRe(from) + '(?![A-Za-z0-9])', 'gi'), (m, a) => a + to);
    }
    return t;
  }

  function autocorrect(text, words) {
    let t = String(text || '');
    // order matters: abbreviations first
    for (const [re, rep] of abbrRegexes) t = t.replace(re, rep);
    t = t.replace(/\b((?:[A-Z]\.){2,3}) (?:number|no\.?)\s*(?=\d)/g, '$1 No. ');
    for (const [re, rep] of PHRASES) t = t.replace(re, rep);
    // misspellings (keeps leading capital if the original had one)
    t = t.replace(/[A-Za-z][A-Za-z']*/g, (w) => {
      const k = w.toLowerCase();
      const r = Object.prototype.hasOwnProperty.call(WORDFIX, k) ? WORDFIX[k] : null;
      if (!r || r === k) return w;
      return w[0] !== w[0].toLowerCase() ? cap(r) : r;
    });
    // always-capital legal words
    const capRe = new RegExp('\\b(' + CAPWORDS.join('|') + ')\\b', 'gi');
    t = t.replace(capRe, (w) => cap(w.toLowerCase()));
    // lone "i" -> "I"
    t = t.replace(/\bi\b(?!\.)/g, 'I').replace(/\bi'(m|ll|ve|d)\b/g, "I'$1");
    t = t.replace(/\bRs\. (\d(?:[\d,]*\d)?)/g, (m, d) => 'Rs. ' + indian(d));
    t = applyWords(t, words);
    return t.replace(/\s{2,}/g, ' ').trim();
  }

  // ---- 3. Voice command parsing ---------------------------------------------
  const P = (re, v) => [re, { t: 'punct', v }];
  const C = (re, c, extra) => [re, Object.assign({ t: 'cmd', c }, extra || {})];

  const CMDS = [
    C(/\b(?:next|new|nex|knew) (?:points?|pointer)\b/i, 'point'),
    C(/\b(?:next|new|nex|knew) (?:paragraphs?|para ?graphs?|paras?|pra|parra)\b/i, 'para'),
    C(/\b(?:next|new|nex|knew) lines?\b/i, 'br'),
    C(/\bback ?space\b/i, 'backspace'),
    C(/\b(?:delete|remove|erase) (?:the )?last word\b/i, 'delword'),
    C(/\b(?:delete|remove|erase) (?:the )?last (?:sentence|line)\b/i, 'delsent'),
    C(/\b(?:scratch (?:that|it)|undo that|undo)\b/i, 'undo'),
    C(/\b(?:cent(?:re|er)|center) heading\b/i, 'heading'),
    C(/\b(?:insert|add) (prayer|verification|place and date|affidavit opening|cause title|date line|enclosures?|respectfully submitted|advocate signature)\b/i, 'snippet', { cap: true }),
    C(/\bread (?:it )?back\b/i, 'readback'),
    // page setup by voice
    C(/\b(?:set ?up|set|format|page setup) (?:the )?(?:page |document )?as (?:an? )?(affidavit|petition or pleading|petition|pleading|legal notice|notice|plain document|plain)\b/i, 'setup', { cap: true }),
    C(/\bdouble (?:line )?spac(?:e|ed|ing)\b/i, 'spacing', { v: 2 }),
    C(/\bsingle (?:line )?spac(?:e|ed|ing)\b/i, 'spacing', { v: 1 }),
    C(/\b(?:one and a half|1\.5|one point five) (?:line )?spac(?:e|ed|ing)\b/i, 'spacing', { v: 1.5 }),
    C(/\b(legal)(?: size| sized)? paper\b/i, 'paper', { cap: true }),
    C(/\ba ?4(?: size| sized)? paper\b/i, 'paper', { v: 'a4' }),
    C(/\bfont size (\d{1,2}|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)\b/i, 'fsize', { cap: true }),
    C(/\b(?:use |set )?font (times new roman|arial|calibri|cambria)\b/i, 'fname', { cap: true }),
    C(/\bstop (?:listening|dictation)\b/i, 'stop'),
    P(/\b(?:full[- ]stops?|fullstop)\b/i, '.'), P(/\bcomma\b/i, ','), P(/\bsemi ?colon\b/i, ';'), P(/\bcolon\b/i, ':'),
    P(/\bquestion mark\b/i, '?'), P(/\b(?:open|start) (?:bracket|parenthesis)\b/i, '('),
    P(/\b(?:close|end) (?:bracket|parenthesis)\b/i, ')'), P(/\b(?:open|start) quote\b/i, '“'),
    P(/\b(?:close|end) quote\b/i, '”'), P(/\bhyphen\b/i, '-'), P(/\bslash\b/i, '/'),
  ];

  // Everyday words: commands only when they open an utterance (said after a pause).
  const START_CMDS = [
    C(/^\s*headings?\b/i, 'heading'),
    C(/^\s*first (?:points?|pointer)\b/i, 'point'),
  ];

  function parse(text) {
    const out = [];
    let rest = String(text || '');
    while (rest) {
      let best = null;
      for (const [re, a] of out.length ? CMDS : CMDS.concat(START_CMDS)) {
        const m = re.exec(rest);
        if (m && (!best || m.index < best.m.index)) best = { m, a };
      }
      if (!best) { if (rest.trim()) out.push({ t: 'text', v: rest.trim() }); break; }
      const before = rest.slice(0, best.m.index).trim();
      if (before) out.push({ t: 'text', v: before });
      const node = Object.assign({}, best.a);
      if (node.cap) { node.k = best.m[1].toLowerCase().replace(/^enclosures$/, 'enclosure'); delete node.cap; }
      out.push(node);
      rest = rest.slice(best.m.index + best.m[0].length);
    }
    // Cloud engines add their own punctuation next to spoken commands; drop it.
    for (let i = 0; i < out.length; i++) {
      if (out[i].t !== 'text') continue;
      if (out[i + 1] && out[i + 1].t !== 'text') out[i].v = out[i].v.replace(/[\s.,;:]+$/, '');
      if (out[i - 1] && out[i - 1].t !== 'text') out[i].v = out[i].v.replace(/^[\s.,;:]+/, '');
    }
    return out.filter((x) => x.t !== 'text' || x.v.trim());
  }

  // ---- 4. Standard clauses ----------------------------------------------------
  const SNIPPETS = {
    prayer: [
      { type: 'heading', text: 'PRAYER' },
      { type: 'para', text: "In the circumstances stated above, it is therefore prayed that this Hon'ble Court may be pleased to" },
    ],
    verification: [
      { type: 'heading', text: 'VERIFICATION' },
      { type: 'para', text: 'I, the deponent above named, do hereby verify that the contents of the above paragraphs are true and correct to the best of my knowledge, information and belief, and that nothing material has been concealed therefrom.' },
    ],
    'place and date': [
      { type: 'plain', text: 'Place:' },
      { type: 'plain', text: 'Date:' },
    ],
    'cause title': [
      { type: 'heading', text: 'IN THE HIGH COURT OF ____________' },
      { type: 'plain', text: 'Case No. ______ of 20___' },
      { type: 'plain', text: 'Between:' },
      { type: 'plain', text: '____________ ... Petitioner' },
      { type: 'plain', text: 'And' },
      { type: 'plain', text: '____________ ... Respondent' },
    ],
    'date line': [{ type: 'plain', text: 'Dated this ___ day of ____________, 20___.' }],
    enclosure: [{ type: 'plain', text: 'Enclosures:' }],
    'respectfully submitted': [{ type: 'plain', text: 'Respectfully submitted.' }],
    'advocate signature': [
      { type: 'plain', text: 'Counsel for the Petitioner' },
      { type: 'plain', text: '(____________)' },
      { type: 'plain', text: 'Advocate' },
    ],
    'affidavit opening': [
      { type: 'para', text: 'I, ____________, aged about ___ years, resident of ____________, do hereby solemnly affirm and state on oath as follows:' },
    ],
  };

  // ---- 5. Page-setting presets (cm) -------------------------------------------
  const PRESETS = {
    petition:  { label: 'Petition / Pleading', font: 'Times New Roman', size: 14, spacing: 1.5, left: 3.8, right: 2.5, top: 2.5, bottom: 2.5 },
    affidavit: { label: 'Affidavit',           font: 'Times New Roman', size: 14, spacing: 1.5, left: 3.8, right: 2.5, top: 2.5, bottom: 2.5 },
    notice:    { label: 'Legal Notice',        font: 'Times New Roman', size: 12, spacing: 1.5, left: 2.5, right: 2.5, top: 2.5, bottom: 2.5 },
    plain:     { label: 'Plain Document',      font: 'Times New Roman', size: 12, spacing: 1.15, left: 2.5, right: 2.5, top: 2.5, bottom: 2.5 },
  };

  function detectType(text) {
    const t = String(text || '').slice(0, 400).toLowerCase();
    if (/\baffidavit\b/.test(t)) return 'affidavit';
    if (/\blegal notice\b|\bnotice under\b|\bnotice\b.*\bsection\b/.test(t)) return 'notice';
    if (/\bpetition\b|\bappeal\b|\bwritten statement\b|\bplaint\b|\bcounter\b|\bmemo\b|\bapplication\b|\bcomplaint\b/.test(t)) return 'petition';
    return null;
  }

  // Terms sent to Deepgram Keyterm Prompting so legal words are recognised correctly.
  const KEYTERMS = ["Hon'ble", 'petitioner', 'respondent', 'appellant', 'complainant', 'affidavit', 'mandamus',
    'certiorari', 'habeas corpus', 'prima facie', 'suo motu', 'ex parte', 'sub judice', 'bona fide', 'mala fide',
    'injunction', 'jurisdiction', 'maintainability', 'Cr.P.C.', 'C.P.C.', 'N.I. Act', 'BNSS', 'BNS', 'writ petition',
    'counter affidavit', 'vakalatnama', 'adjournment', 'aforesaid', 'hereinabove', 'prayer', 'quashing', 'anticipatory bail',
    'Telangana', 'Andhra Pradesh', 'Amaravati', 'High Court'];

  // ---- 6. Spell checker (word list in words.txt, most common words first) ------
  const Spell = (() => {
    let rank = null, TOP = 4100; // TOP = how many of the first lines are the commonest words
    const extra = new Set();
    const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
    const LEGAL = ["hon'ble", 'hereinabove', 'hereinafter', 'hereunder', 'hereto', 'thereto', 'thereof', 'whereof', 'whereas',
      'vakalatnama', 'tahsildar', 'mandal', 'ryot', 'patta', 'pattadar', 'khasra', 'decree', 'caveat', 'suo', 'motu',
      'sub', 'judice', 'mala', 'fide', 'bona', 'ex', 'parte', 'inter', 'alia', 'corpus', 'certiorari', 'mandamus',
      'quo', 'warranto', 'habeas', 'prohibition', 'respondents', 'petitioners', 'appellants', 'vakalat', 'cognizable',
      'non', 'bailable', 'anticipatory', 'adjudication', 'pendente', 'lite', 'locus', 'standi', 'res', 'judicata', 'ibid',
      'viz', 'etc', 'vs', 'aforesaid', 'aforementioned', 'ld', 'sr', 'jr', 'dr', 'mr', 'mrs', 'smt', 'sri', 'shri', 'lakh', 'lakhs', 'crore', 'crores'];
    function addWords(list) {
      for (const x of list) for (const w of String(x).toLowerCase().split(/[^a-z']+/)) if (w) extra.add(w);
    }
    function load(text) {
      rank = new Map(); const a = text.split('\n');
      if (a[0].indexOf('#top=') === 0) TOP = +a[0].slice(5) || TOP;
      for (let i = 1; i < a.length; i++) rank.set(a[i], i);
      addWords(LEGAL); addWords(KEYTERMS); addWords(CAPWORDS); addWords(Object.values(WORDFIX));
    }
    const ready = () => !!rank;
    function known(w) {
      w = w.toLowerCase();
      if (rank.has(w) || extra.has(w)) return true;
      return w.endsWith("'s") && (rank.has(w.slice(0, -2)) || extra.has(w.slice(0, -2)));
    }
    const rk = (w) => (rank.has(w) ? rank.get(w) : 5000);
    function edits1(w) {
      const out = new Set();
      for (let i = 0; i <= w.length; i++) {
        const l = w.slice(0, i), r = w.slice(i);
        if (r) out.add(l + r.slice(1));
        if (r.length > 1) out.add(l + r[1] + r[0] + r.slice(2));
        for (const c of LETTERS) { if (r) out.add(l + c + r.slice(1)); out.add(l + c + r); }
      }
      out.delete(w); return out;
    }
    function ranked(set) { return [...set].filter(known).sort((a, b) => rk(a) - rk(b)); }
    function suggest(w, deep) {
      w = w.toLowerCase(); const e1 = edits1(w); let c = ranked(e1);
      if (!c.length && deep && w.length >= 4 && w.length <= 14) {
        const e2 = new Set(); for (const x of e1) for (const y of edits1(x)) e2.add(y);
        c = ranked(e2);
      }
      return c.slice(0, 5);
    }
    // The correction to apply with confidence, or null when unsure.
    // Sure cases only: a single possible word, or a single swap of two neighbouring letters (teh -> the).
    function fix(w) {
      w = w.toLowerCase();
      const c = ranked(edits1(w));
      if (c.length === 1) return c[0];
      const swaps = c.filter((x) => { for (let i = 0; i < w.length - 1; i++) if (w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2) === x) return true; return false; });
      const top = c.filter((x) => rk(x) < TOP);
      return swaps.length === 1 && top.length <= 1 && (top.length === 0 || top[0] === swaps[0]) ? swaps[0] : null;
    }
    const matchCase = (orig, w) => (orig[0] !== orig[0].toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w);
    // Unknown words in a text: [{start, end, word, fix}]. Names, capitals, numbers and codes are left alone.
    function scan(text, skip) {
      const out = []; const re = /[A-Za-z][A-Za-z']*[A-Za-z]/g; let m;
      while ((m = re.exec(text))) {
        const w = m[0], s = m.index, e = s + w.length;
        if (w.length < 3 || w === w.toUpperCase()) continue;
        const before = text[s - 1] || '', after = text[e] || '';
        if (/[\d_./@\\-]/.test(before) || /[\d_/@\\]/.test(after)) continue;
        const start = !/[^\s“"'(\[]/.test(text.slice(0, s)) || /[.?!:]["”')]?\s+$/.test(text.slice(0, s));
        const capital = w[0] !== w[0].toLowerCase();
        if (capital && !start) continue;
        if (known(w) || (skip && skip.has(w.toLowerCase()))) continue;
        const f = capital || w.indexOf("'") >= 0 ? null : fix(w);
        out.push({ start: s, end: e, word: w, fix: f ? matchCase(w, f) : null });
      }
      return out;
    }
    return { load, ready, addWords, known, suggest, fix, scan, matchCase };
  })();

  // ---- 7. Noise handling for the microphone ------------------------------------
  // hp = rumble filter Hz, thr = quietest level counted as speech, k = how far above the room noise,
  // hang = chunks (about 0.13 s each) kept open after speech, conf = lowest word confidence kept.
  // Strength 0-100 from the slider: 0 is off, 40 is the old Normal, 80 the old Strong.
  function noiseFor(level) {
    const v = Math.max(0, Math.min(100, Number(level))); if (!(v > 0)) return { hp: 0, gate: false, thr: 0, k: 0, hang: 0, conf: 0, ns: false };
    const t = v / 100;
    return { hp: Math.round(60 + 120 * t), gate: true, thr: 0.008 + 0.017 * t, k: 1.5 + 3 * t, hang: Math.round(5 - 3 * t), conf: 0.15 + 0.5 * t, ns: true };
  }
  // Tracks the room's steady noise and says whether each chunk of sound is speech.
  function makeGate(cfg) {
    let hang = 0, floor = 0.004, peak = 0;
    return {
      step(rms) {
        floor = rms < floor ? floor * 0.8 + rms * 0.2 : Math.min(0.03, floor * 1.01 + 1e-5);
        const voiced = !cfg.gate || rms > Math.max(cfg.thr, floor * cfg.k);
        hang = voiced ? cfg.hang : Math.max(0, hang - 1);
        if (rms > Math.max(0.012, floor * 2.5)) peak = peak * 0.8 + rms * 0.2; // speech-like level, for the meter note
        return { voiced, open: !cfg.gate || voiced || hang > 0 };
      },
      get floor() { return floor; },
      get peak() { return peak; },
    };
  }
  // Plain-words verdict on the microphone level.
  function levelNote(peak, floor) {
    if (peak < 0.02) return { ok: false, text: 'Your voice is very quiet. Move closer to the microphone.' };
    if (floor > 0.02 || peak / Math.max(floor, 0.001) < 3) return { ok: false, text: 'The room is noisy. Use a headset or move somewhere quieter.' };
    return { ok: true, text: 'Sound level is good.' };
  }
  // Drops words the recogniser was unsure of. Returns {text, dropped}.
  function filterWords(words, min) {
    const keep = (words || []).filter((w) => (w.confidence == null ? 1 : w.confidence) >= min);
    return { text: keep.map((w) => w.punctuated_word || w.word).join(' '), dropped: (words || []).length - keep.length };
  }

  const api = { noiseFor, makeGate, levelNote, filterWords, Spell, autocorrect, parseWords, parse, SNIPPETS, PRESETS, detectType, KEYTERMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
