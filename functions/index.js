/**
 * =========================================================================
 * CLOUD FUNCTIONS v2 — EDUMATH TBS UNIFIED v5.0 (asia-southeast1)
 * =========================================================================
 * 1. `submitAndGradeExam`: Authoritative server-side GDPT 2018 4-part grading
 *    with Safe Recursive-Descent AST math equivalence (zero eval/Function!),
 *    TT22 classification, Part IV Essay storage, and secret ExamAnswerKeys.
 * 2. `verifyPinAndIssueToken`: Verifies Teacher PIN via SHA-256 against
 *    Firestore `AdminSecrets/TeacherPin` (ZERO hardcoded phone backdoor!).
 * 3. `authenticateStudent` & `changeStudentPassword`: Hardened SHA-256
 *    student credential verification & custom token issuance.
 * =========================================================================
 */

const crypto = require('crypto');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

const SUPER_ADMIN_EMAILS = ['hungtoan135@gmail.com', 'tailieutoantbs@gmail.com'];

function isSuperAdminToken(token) {
  if (!token) return false;
  if (token.admin === true) return true;
  if (token.email_verified === true && typeof token.email === 'string') {
    return SUPER_ADMIN_EMAILS.includes(token.email.toLowerCase());
  }
  return false;
}

// ==================== SAFE RECURSIVE-DESCENT MATH EVALUATOR ====================
function preprocessServerMath(raw) {
  if (raw === null || raw === undefined) return '';
  let s = String(raw).trim().replace(/^\$+|\$+$/g, '').trim();
  s = s
    .replace(/−|–|—/g, '-')
    .replace(/×|·|\\cdot|\\times/g, '*')
    .replace(/÷/g, '/')
    .replace(/\\pi\b|π/g, 'pi')
    .replace(/\\left|\\right/g, '')
    .replace(/\*\*/g, '^')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√([0-9]+(?:\.[0-9]+)?)/g, 'sqrt($1)');
  for (let i = 0; i < 6 && /\\d?frac\s*\{/.test(s); i++) {
    s = s.replace(/\\d?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))');
  }
  for (let i = 0; i < 6 && /\\sqrt\s*\{/.test(s); i++) {
    s = s.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)');
  }
  s = s.replace(/\\(sin|cos|tan|ln|log|exp|abs)\b/g, '$1').replace(/\{([^{}]+)\}/g, '($1)');
  s = s.replace(/(\d),(\d)/g, '$1.$2');
  return s;
}

function evalSafeConstant(raw) {
  const s = preprocessServerMath(raw);
  if (!s || s.length > 160) return NaN;
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      tokens.push({ t: 'num', v: Number(s.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9]/.test(s[j])) j++;
      tokens.push({ t: 'id', v: s.slice(i, j).toLowerCase() });
      i = j;
      continue;
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ t: ch, v: ch });
      i++;
      continue;
    }
    return NaN;
  }

  // Insert implicit multiplication (e.g. 2pi, 2sqrt(3), 2(3))
  const expanded = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    expanded.push(cur);
    const nxt = tokens[k + 1];
    if (!nxt) continue;
    const isFn = cur.t === 'id' && ['sqrt', 'abs', 'sin', 'cos', 'tan', 'ln', 'log', 'exp'].includes(cur.v);
    const curVal = cur.t === 'num' || cur.t === ')' || (cur.t === 'id' && !isFn);
    const nxtStart = nxt.t === 'num' || nxt.t === '(' || nxt.t === 'id';
    if (curVal && nxtStart) expanded.push({ t: '*', v: '*' });
  }

  let pos = 0;
  const peek = () => expanded[pos];
  const take = () => expanded[pos++];

  function parseAdd() {
    let left = parseMul();
    while (peek() && (peek().t === '+' || peek().t === '-')) {
      const op = take().t;
      const right = parseMul();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseMul() {
    let left = parseUnary();
    while (peek() && (peek().t === '*' || peek().t === '/')) {
      const op = take().t;
      const right = parseUnary();
      left = op === '*' ? left * right : right === 0 ? NaN : left / right;
    }
    return left;
  }
  function parseUnary() {
    if (peek() && (peek().t === '+' || peek().t === '-')) {
      const op = take().t;
      const v = parseUnary();
      return op === '-' ? -v : v;
    }
    return parsePow();
  }
  function parsePow() {
    const base = parsePrim();
    if (peek() && peek().t === '^') {
      take();
      return Math.pow(base, parseUnary());
    }
    return base;
  }
  function parsePrim() {
    const cur = peek();
    if (!cur) return NaN;
    if (cur.t === 'num') {
      take();
      return cur.v;
    }
    if (cur.t === '(') {
      take();
      const v = parseAdd();
      if (!peek() || peek().t !== ')') return NaN;
      take();
      return v;
    }
    if (cur.t === 'id') {
      take();
      if (cur.v === 'pi') return Math.PI;
      if (cur.v === 'e') return Math.E;
      if (peek() && peek().t === '(') {
        take();
        const arg = parseAdd();
        if (!peek() || peek().t !== ')') return NaN;
        take();
        const fns = {
          sqrt: Math.sqrt,
          abs: Math.abs,
          sin: Math.sin,
          cos: Math.cos,
          tan: Math.tan,
          ln: Math.log,
          log: Math.log10,
          exp: Math.exp,
        };
        return fns[cur.v] ? fns[cur.v](arg) : NaN;
      }
      return NaN;
    }
    return NaN;
  }

  const out = parseAdd();
  return pos === expanded.length && Number.isFinite(out) ? out : NaN;
}

function isMathEquivalentServer(userVal, officialVal, tol = 1e-3) {
  const uRaw = String(userVal ?? '').trim();
  const oRaw = String(officialVal ?? '').trim();
  if (!uRaw || !oRaw) return false;

  const normStr = (x) => x.toLowerCase().replace(/\s+/g, '').replace(/,/g, '.').replace(/−/g, '-');
  if (normStr(uRaw) === normStr(oRaw)) return true;

  const uNum = evalSafeConstant(uRaw);
  const oNum = evalSafeConstant(oRaw);
  if (Number.isFinite(uNum) && Number.isFinite(oNum)) {
    return Math.abs(uNum - oNum) <= Math.max(tol, Math.abs(oNum) * 1e-4);
  }
  return false;
}

function classifyTT22Server(score) {
  if (score >= 8.0) return 'Tốt';
  if (score >= 6.5) return 'Khá';
  if (score >= 5.0) return 'Đạt';
  return 'Chưa đạt';
}

function gradeSubmissionServer(answerKey, userChoices = {}) {
  let scoreR1 = 0;
  const r1Breakdown = (answerKey.round1 || []).map((q, idx) => {
    const c = userChoices[`round1_${q.id}`];
    const userVal = c && typeof c === 'object' ? (c.userIndex ?? c.index ?? null) : (c ?? null);
    let officialIdx = typeof q.correctIndex === 'number' ? q.correctIndex : -1;
    if (officialIdx < 0 && typeof q.answer === 'string') {
      officialIdx = ['A', 'B', 'C', 'D'].indexOf(q.answer.trim().toUpperCase().replace(/\.$/, ''));
    }
    const isCorrect = userVal !== null && Number(userVal) === officialIdx;
    const pts = isCorrect ? 0.25 : 0;
    scoreR1 += pts;
    return {
      index: idx + 1,
      id: q.id,
      userChoice: userVal,
      officialAnswer: ['A', 'B', 'C', 'D'][officialIdx] || q.answer,
      isCorrect,
      points: pts,
    };
  });

  let scoreR2 = 0;
  const r2Breakdown = (answerKey.round2 || []).map((q, idx) => {
    let correctCount = 0;
    const stmts = q.statements || [];
    const stmtBreakdown = [0, 1, 2, 3].map((j) => {
      const c = userChoices[`round2_${q.id}_${j}`];
      const uVal = c && typeof c === 'object' ? c.userChoice : c;
      const offVal = Boolean(stmts[j]?.isTrue);
      const isMatch = uVal !== null && uVal !== undefined && Boolean(uVal) === offVal;
      if (isMatch) correctCount++;
      return { statementIndex: j, userChoice: uVal ?? null, isCorrect: isMatch };
    });
    const pts =
      correctCount === 1 ? 0.1 : correctCount === 2 ? 0.25 : correctCount === 3 ? 0.5 : correctCount === 4 ? 1.0 : 0;
    scoreR2 += pts;
    return {
      index: idx + 1,
      id: q.id,
      correctCount,
      isCorrect: correctCount === 4,
      points: pts,
      statements: stmtBreakdown,
    };
  });

  let scoreR3 = 0;
  const r3Breakdown = (answerKey.round3 || []).map((q, idx) => {
    const c = userChoices[`round3_${q.id}`];
    const uVal = c && typeof c === 'object' ? c.userVal : c;
    const variants = String(q.answer || '')
      .split(/\s*(?:\||;|hoặc)\s*/i)
      .filter(Boolean);
    const tol = typeof q.tolerance === 'number' ? q.tolerance : 1e-3;
    const isCorrect = variants.some((v) => isMathEquivalentServer(uVal, v, tol));
    const pts = isCorrect ? 0.5 : 0;
    scoreR3 += pts;
    return {
      index: idx + 1,
      id: q.id,
      userChoice: uVal ?? '',
      officialAnswer: q.answer,
      isCorrect,
      points: pts,
    };
  });

  // Auto-rescale objective parts if max exceeds 10 (leaving room for Part IV essay if present)
  const r4Max = (answerKey.round4 || []).reduce((s, q) => s + Number(q.maxScore || q.points || 1), 0);
  const objCap = Math.max(0, 10 - r4Max);
  const maxPossibleObj = r1Breakdown.length * 0.25 + r2Breakdown.length * 1.0 + r3Breakdown.length * 0.5;
  if (maxPossibleObj > objCap && objCap > 0) {
    const factor = objCap / maxPossibleObj;
    scoreR1 *= factor;
    scoreR2 *= factor;
    scoreR3 *= factor;
    [r1Breakdown, r2Breakdown, r3Breakdown].forEach((list) =>
      list.forEach((b) => {
        b.points = Math.round(b.points * factor * 100) / 100;
      })
    );
  }

  scoreR1 = Math.round(scoreR1 * 100) / 100;
  scoreR2 = Math.round(scoreR2 * 100) / 100;
  scoreR3 = Math.round(scoreR3 * 100) / 100;
  const totalScore = Math.min(10, Math.round((scoreR1 + scoreR2 + scoreR3) * 100) / 100);

  return {
    totalScore,
    scoreR1,
    scoreR2,
    scoreR3,
    scoreR4: 0,
    tt22Tier: classifyTT22Server(totalScore),
    breakdown: { round1: r1Breakdown, round2: r2Breakdown, round3: r3Breakdown },
  };
}

exports.submitAndGradeExam = onCall({ region: 'asia-southeast1' }, async (request) => {
  const {
    examCode,
    studentId,
    studentName,
    studentClass,
    grade = '12',
    userChoices = {},
    essayItems = [],
    startedAt,
    attemptCount = 1,
    clientViolationCount = 0,
  } = request.data || {};
  if (!examCode || !studentId) {
    throw new HttpsError('invalid-argument', 'Thiếu mã đề thi hoặc mã học sinh!');
  }

  const cleanCode = String(examCode).trim().toUpperCase();
  const gameSnap = await db.collection('SharedGames').doc(cleanCode).get();
  if (!gameSnap.exists) {
    throw new HttpsError('not-found', 'Đề thi không tồn tại!');
  }

  const gameData = gameSnap.data();
  const settings = gameData.settings || {};
  if (settings.closeTime && Date.now() > new Date(settings.closeTime).getTime() + 60000) {
    throw new HttpsError('deadline-exceeded', 'Đề thi đã hết hạn nộp bài!');
  }

  const keySnap = await db.collection('ExamAnswerKeys').doc(cleanCode).get();
  const answerKey = keySnap.exists ? keySnap.data() : gameData.data;
  if (!answerKey) {
    throw new HttpsError('failed-precondition', 'Không tìm thấy bảng đáp án!');
  }

  const isVerifiedAccount = Boolean(
    request.auth &&
      (request.auth.token?.studentId === studentId ||
        request.auth.uid === studentId ||
        request.auth.token?.role === 'teacher' ||
        isSuperAdminToken(request.auth.token))
  );
  if (settings.requireAccount && !isVerifiedAccount) {
    throw new HttpsError('permission-denied', 'Đề thi này yêu cầu đăng nhập tài khoản học sinh do Giáo viên cấp.');
  }

  const graded = gradeSubmissionServer(answerKey, userChoices);
  const subRecord = {
    id: `SUB_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    examCode: cleanCode,
    examTitle: settings.title || settings.name || cleanCode,
    studentId,
    studentName: studentName || studentId,
    studentClass: studentClass || 'Tự do',
    grade: String(grade),
    examMode: settings.examMode || 'exam',
    source: 'online',
    attempt: attemptCount,
    score: graded.totalScore,
    scoreR1: graded.scoreR1,
    scoreR2: graded.scoreR2,
    scoreR3: graded.scoreR3,
    scoreR4: 0,
    tt22Tier: graded.tt22Tier,
    violations: Number(clientViolationCount || 0),
    verifiedAccount: isVerifiedAccount,
    startedAt: startedAt ? new Date(startedAt) : null,
    submittedAt: admin.firestore.FieldValue.serverTimestamp(),
    essayItems: Array.isArray(essayItems) ? essayItems.slice(0, 20) : [],
    breakdown: graded.breakdown,
  };

  const docRef = await db.collection('Submissions').add(subRecord);
  return {
    success: true,
    submissionId: docRef.id,
    score: graded.totalScore,
    scoreR1: graded.scoreR1,
    scoreR2: graded.scoreR2,
    scoreR3: graded.scoreR3,
    scoreR4: 0,
    tt22Tier: graded.tt22Tier,
    verifiedAccount: isVerifiedAccount,
    breakdown: graded.breakdown,
  };
});

exports.verifyPinAndIssueToken = onCall({ region: 'asia-southeast1' }, async (request) => {
  const pin = String(request.data?.pin || '').trim();
  if (!pin || pin.length < 4) {
    throw new HttpsError('invalid-argument', 'Mã PIN không hợp lệ.');
  }
  const pinHash = crypto.createHash('sha256').update(pin).digest('hex');

  const secretSnap = await db.collection('AdminSecrets').doc('TeacherPin').get();
  const expectedHash = secretSnap.exists ? secretSnap.data().sha256 : process.env.TEACHER_PIN_SHA256;
  if (!expectedHash || pinHash !== expectedHash) {
    throw new HttpsError('permission-denied', 'Mã PIN Giáo viên không chính xác.');
  }

  const uid = `teacher_pin_${pinHash.slice(0, 12)}`;
  const token = await admin.auth().createCustomToken(uid, { role: 'teacher' });
  return { token, role: 'teacher' };
});

async function findStudentDoc(cleanId) {
  let snap = await db.collection('Students').doc(cleanId).get();
  if (!snap.exists) {
    snap = await db.collection('Students').doc(cleanId.toUpperCase()).get();
  }
  if (!snap.exists) {
    const qs = await db.collection('Students').where('id', '==', cleanId).limit(1).get();
    if (!qs.empty) snap = qs.docs[0];
  }
  return snap && snap.exists ? snap : null;
}

exports.authenticateStudent = onCall({ region: 'asia-southeast1' }, async (request) => {
  const cleanId = String(request.data?.studentId || '').trim();
  const cleanPass = String(request.data?.password || '').trim();
  if (!cleanId || !cleanPass) {
    throw new HttpsError('invalid-argument', 'Vui lòng nhập đầy đủ Mã học sinh và Mật khẩu.');
  }

  const snap = await findStudentDoc(cleanId);
  if (!snap) {
    throw new HttpsError('not-found', 'Mã học sinh không tồn tại trong danh sách lớp.');
  }
  const data = snap.data() || {};
  if (data.active === false) {
    throw new HttpsError('permission-denied', 'Tài khoản học sinh này đang bị tạm khóa.');
  }

  const inputHash = crypto.createHash('sha256').update(cleanPass).digest('hex');
  const valid =
    (data.passwordHash && data.passwordHash === inputHash) ||
    (!data.passwordHash && data.password && String(data.password) === cleanPass) ||
    (!data.passwordHash && !data.password && (cleanPass === '123456' || cleanPass === 'hungtbs'));

  if (!valid) {
    throw new HttpsError('permission-denied', 'Mật khẩu học sinh không chính xác.');
  }

  const cls = String(data.cls || data.className || '12A1');
  const gradeMatch = cls.match(/^(1[0-2]|[6-9])/);
  const student = {
    id: snap.id,
    name: String(data.name || snap.id),
    cls,
    grade: String(data.grade || (gradeMatch ? gradeMatch[1] : '12')),
    mustChangePassword: Boolean(data.mustChangePassword || cleanPass === '123456' || cleanPass === 'hungtbs'),
  };

  const token = await admin.auth().createCustomToken(snap.id, { role: 'student', studentId: snap.id });
  return { token, student };
});

exports.changeStudentPassword = onCall({ region: 'asia-southeast1' }, async (request) => {
  const cleanId = String(request.data?.studentId || '').trim();
  const currentPassword = String(request.data?.currentPassword || '').trim();
  const newPassword = String(request.data?.newPassword || '').trim();

  if (!cleanId || newPassword.length < 6) {
    throw new HttpsError('invalid-argument', 'Mật khẩu mới cần tối thiểu 6 ký tự.');
  }
  if (newPassword === '123456' || newPassword === 'hungtbs') {
    throw new HttpsError('invalid-argument', 'Vui lòng chọn mật khẩu khác mật khẩu mặc định.');
  }

  const snap = await findStudentDoc(cleanId);
  if (!snap) {
    throw new HttpsError('not-found', 'Không tìm thấy tài khoản học sinh.');
  }
  const data = snap.data() || {};
  const isSelfToken =
    request.auth && (request.auth.uid === snap.id || request.auth.token?.studentId === snap.id);

  if (currentPassword) {
    const curHash = crypto.createHash('sha256').update(currentPassword).digest('hex');
    const valid =
      (data.passwordHash && data.passwordHash === curHash) ||
      (!data.passwordHash && data.password && String(data.password) === currentPassword) ||
      (!data.passwordHash && !data.password && (currentPassword === '123456' || currentPassword === 'hungtbs'));
    if (!valid) {
      throw new HttpsError('permission-denied', 'Mật khẩu hiện tại không chính xác.');
    }
  } else if (!isSelfToken) {
    throw new HttpsError('permission-denied', 'Vui lòng nhập mật khẩu hiện tại để xác nhận.');
  }

  const newHash = crypto.createHash('sha256').update(newPassword).digest('hex');
  await snap.ref.set(
    {
      passwordHash: newHash,
      mustChangePassword: false,
      password: admin.firestore.FieldValue.delete(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return { success: true };
});

exports._internal = { evalSafeConstant, isMathEquivalentServer, gradeSubmissionServer, classifyTT22Server };
