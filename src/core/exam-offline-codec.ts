/**
 * =========================================================================
 * ZERO-SERVER #examz= GZIP CODEC + SELF-CONTAINED OFFLINE HTML + .tbsres.json
 * =========================================================================
 * Merges ExTest ExamHub's offline delivery channels with TBS Unified v5
 * 4-part exams (including Part IV Essay text + compressed JPEG photo upload!)
 * =========================================================================
 */

import katex from 'katex';
import { classifyTT22, resolveCorrectOptionIndex } from './grading-engine';
import { stripOptionPrefix } from '@math/math-renderer';
import type { EssaySubmissionItem, SubmissionRecord, TBSExamPackage } from './types';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(token: string): Uint8Array {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const full = padded + '='.repeat(padLen);
  if (typeof atob === 'function') {
    const binary = atob(full);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  return new Uint8Array(Buffer.from(full, 'base64'));
}

export interface CompactExamLinkPayload {
  v: 2;
  exam: TBSExamPackage;
  roomCode?: string;
}

/** Encode an exam package into a Gzip-compressed `#examz=...` (or `#exam=...` fallback) hash token. */
export async function encodeExamToHashLink(
  exam: TBSExamPackage,
  roomCode?: string
): Promise<{ prefix: '#examz=' | '#exam='; token: string }> {
  const payload: CompactExamLinkPayload = { v: 2, exam, roomCode };
  const rawBytes = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream === 'undefined' || typeof ReadableStream === 'undefined') {
    return { prefix: '#exam=', token: bytesToBase64Url(rawBytes) };
  }
  try {
    const srcStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(rawBytes);
        controller.close();
      },
    });
    const gzStream = srcStream.pipeThrough(new CompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>);
    const reader = gzStream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    const gzBuf = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      gzBuf.set(c, offset);
      offset += c.byteLength;
    }
    return { prefix: '#examz=', token: bytesToBase64Url(gzBuf) };
  } catch {
    return { prefix: '#exam=', token: bytesToBase64Url(rawBytes) };
  }
}

/** Decode `#examz=...` or `#exam=...` hash string back into a `TBSExamPackage`. */
export async function decodeExamFromHashLink(hash: string): Promise<CompactExamLinkPayload | null> {
  try {
    const clean = (hash || '').trim();
    if (clean.startsWith('#examz=')) {
      if (typeof DecompressionStream === 'undefined' || typeof ReadableStream === 'undefined') return null;
      const gzBytes = base64UrlToBytes(clean.slice('#examz='.length));
      const srcStream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(gzBytes);
          controller.close();
        },
      });
      const outStream = srcStream.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>);
      const reader = outStream.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          total += value.byteLength;
        }
      }
      const outBuf = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        outBuf.set(c, offset);
        offset += c.byteLength;
      }
      const json = new TextDecoder().decode(outBuf);
      const obj = JSON.parse(json) as CompactExamLinkPayload;
      if (obj && obj.exam && Array.isArray(obj.exam.round1)) return obj;
      return null;
    }
    if (clean.startsWith('#exam=')) {
      const bytes = base64UrlToBytes(clean.slice('#exam='.length));
      const json = new TextDecoder().decode(bytes);
      const obj = JSON.parse(json) as CompactExamLinkPayload;
      if (obj && obj.exam && Array.isArray(obj.exam.round1)) return obj;
      return null;
    }
  } catch {
    return null;
  }
  return null;
}

function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLatexInlineToHtml(raw: string): string {
  const input = String(raw || '').normalize('NFC');
  const tokenRe = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$(?:\\.|[^$\\])+\$|\\\([\s\S]+?\\\))/g;
  let last = 0;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(input)) !== null) {
    if (m.index > last) out.push(escapeHtml(input.slice(last, m.index)).replace(/\n/g, '<br/>'));
    const tok = m[0];
    const disp = tok.startsWith('$$') || tok.startsWith('\\[');
    const body = tok.startsWith('$$') || tok.startsWith('\\[') || tok.startsWith('\\(') ? tok.slice(2, -2) : tok.slice(1, -1);
    try {
      out.push(katex.renderToString(body.trim(), { displayMode: disp, throwOnError: false }));
    } catch {
      out.push(escapeHtml(tok));
    }
    last = tokenRe.lastIndex;
  }
  if (last < input.length) out.push(escapeHtml(input.slice(last)).replace(/\n/g, '<br/>'));
  return out.join('');
}

/**
 * Generates an XSS-hardened, self-contained single-file Offline HTML exam supporting
 * ALL 4 parts (MC, TF, SA, AND Part IV Essay with JPEG camera upload) + `.tbsres.json` receipt!
 */
export function generateOfflineExamHtml(
  exam: TBSExamPackage,
  opts: { roomCode?: string; showScoreAfterSubmit?: boolean } = {}
): string {
  const roomCode = opts.roomCode || exam.meta.code || 'OFFLINE_TBS';
  const showScore = opts.showScoreAfterSubmit ?? exam.meta.showScoreAfterSubmit ?? true;

  const payload = {
    meta: {
      title: exam.meta.title,
      grade: exam.meta.grade,
      timeLimit: exam.meta.timeLimit || 90,
      roomCode,
      showScore,
    },
    round1: (exam.round1 || []).map((q, i) => ({
      idx: i,
      id: q.id,
      html: renderLatexInlineToHtml(q.text),
      options: (q.options || []).map((o) => renderLatexInlineToHtml(stripOptionPrefix(o))),
      correctIndex: resolveCorrectOptionIndex(q),
    })),
    round2: (exam.round2 || []).map((q, i) => ({
      idx: i,
      id: q.id,
      html: renderLatexInlineToHtml(q.text),
      statements: (q.statements || []).map((s, si) => ({
        idx: si,
        label: ['a)', 'b)', 'c)', 'd)'][si] || `${si + 1})`,
        html: renderLatexInlineToHtml(s.text),
        isTrue: Boolean(s.isTrue),
      })),
    })),
    round3: (exam.round3 || []).map((q, i) => ({
      idx: i,
      id: q.id,
      html: renderLatexInlineToHtml(q.text),
      answer: String(q.answer ?? '').trim(),
    })),
    round4: (exam.round4 || []).map((q, i) => ({
      idx: i,
      id: q.id,
      html: renderLatexInlineToHtml(q.text),
      maxScore: q.maxScore ?? q.points ?? 1,
    })),
  };

  const safeJson = JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  const safeTitle = escapeHtml(exam.meta.title);

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${safeTitle} — Đề Offline TBS</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"/>
<style>
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#f1f5f9;color:#0f172a}
.bar{position:sticky;top:0;background:#1e3a8a;color:#fff;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;z-index:20}
.wrap{max-width:860px;margin:20px auto;padding:0 14px 60px}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:16px 18px;margin-bottom:14px;box-shadow:0 1px 3px rgba(15,23,42,.05)}
.btn{padding:9px 14px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;font-weight:700;cursor:pointer}
.btn-p{background:#2563eb;border-color:#2563eb;color:#fff}
.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.opt{display:flex;gap:8px;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;background:#f8fafc;cursor:pointer;text-align:left;width:100%}
.opt.sel{background:#eff6ff;border-color:#2563eb}
input[type=text],textarea{width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;box-sizing:border-box;font-size:14px}
@media(max-width:640px){.grid2{grid-template-columns:1fr}}
</style>
</head>
<body>
<div class="bar"><div><strong>${safeTitle}</strong> <span style="opacity:.8">· ${escapeHtml(roomCode)}</span></div><div id="timer" style="font-weight:800">--:--</div></div>
<div class="wrap" id="app"></div>
<script>
const EXAM = ${safeJson};
const esc = (v) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const st = { started:false, done:false, name:'', sbd:'', cls:'', startedAt:0, tabs:0, choices:{}, essays:{}, receipt:null };
document.addEventListener('visibilitychange', ()=>{ if(st.started && !st.done && document.hidden) st.tabs++; });
let tid=null;
function startTimer(){
  let left=(EXAM.meta.timeLimit||90)*60;
  const tick=()=>{ const m=String(Math.floor(left/60)).padStart(2,'0'), s=String(left%60).padStart(2,'0'); document.getElementById('timer').textContent=m+':'+s; if(left<=0){ clearInterval(tid); submit(); return; } left--; };
  tick(); tid=setInterval(tick,1000);
}
function normAns(s){ return String(s||'').trim().replace(/\\s+/g,'').replace(/,/g,'.').toLowerCase(); }
function submit(){
  if(st.done) return; st.done=true; if(tid) clearInterval(tid);
  const tfScale=[0,0.1,0.25,0.5,1.0];
  let s1=0,s2=0,s3=0;
  EXAM.round1.forEach((q)=>{ if(st.choices['r1_'+q.idx]===q.correctIndex) s1+=0.25; });
  EXAM.round2.forEach((q)=>{ let m=0; q.statements.forEach((p)=>{ if(st.choices['r2_'+q.idx+'_'+p.idx]===p.isTrue) m++; }); s2+=tfScale[Math.min(4,m)]||0; });
  EXAM.round3.forEach((q)=>{ const alts=q.answer.split(/[|;]/).map(normAns).filter(Boolean); const got=normAns(st.choices['r3_'+q.idx]); if(got && alts.includes(got)) s3+=0.5; });
  const maxScore = Math.round((EXAM.round1.length*0.25 + EXAM.round2.length + EXAM.round3.length*0.5 + EXAM.round4.reduce((a,q)=>a+(q.maxScore||1),0))*100)/100;
  const total = Math.round((s1+s2+s3)*100)/100;
  st.receipt = {
    format:'tbsres/v5', id:'off_'+Date.now(), examCode:EXAM.meta.roomCode, examTitle:EXAM.meta.title,
    studentId:st.sbd||'OFFLINE', studentName:st.name, studentClass:st.cls,
    score:total, maxScore, s1:Math.round(s1*100)/100, s2:Math.round(s2*100)/100, s3:Math.round(s3*100)/100,
    violations:st.tabs, durationSec:Math.round((Date.now()-st.startedAt)/1000),
    choices:st.choices, essays:Object.values(st.essays), submittedAt:new Date().toISOString()
  };
  render();
}
function downloadReceipt(){
  const b=new Blob([JSON.stringify(st.receipt,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(b);
  a.download=(st.sbd||'hs')+'_'+(EXAM.meta.roomCode||'exam')+'.tbsres.json'; a.click();
}
function render(){
  const el=document.getElementById('app');
  if(!st.started){
    el.innerHTML='<div class="card"><h2>'+esc(EXAM.meta.title)+' (Offline)</h2><div class="grid2"><div><label>Họ và tên *</label><input id="fn" type="text" placeholder="Nguyễn Văn A"/></div><div><label>Mã HS / SBD</label><input id="fs" type="text" placeholder="120001"/></div><div><label>Lớp</label><input id="fc" type="text" placeholder="12A1"/></div></div><p style="font-size:13px;color:#64748b">Thời gian: '+EXAM.meta.timeLimit+' phút • Làm bài hoàn toàn ngoại tuyến, tải tệp <code>.tbsres.json</code> nộp giáo viên.</p><button class="btn btn-p" id="go">Bắt đầu làm bài</button></div>';
    document.getElementById('go').onclick=()=>{ const n=document.getElementById('fn').value.trim(); if(!n){alert('Nhập họ và tên!');return;} st.name=n; st.sbd=document.getElementById('fs').value.trim(); st.cls=document.getElementById('fc').value.trim(); st.started=true; st.startedAt=Date.now(); startTimer(); render(); };
    return;
  }
  if(st.done && st.receipt){
    const r=st.receipt;
    el.innerHTML='<div class="card"><h2>✅ Đã hoàn thành bài thi Offline!</h2><p>Thí sinh: <strong>'+esc(r.studentName)+'</strong> ('+esc(r.studentId)+') · Lớp: '+esc(r.studentClass)+' · Chuyển tab: '+r.violations+'</p>'+(EXAM.meta.showScore?'<p style="font-size:24px;font-weight:900;color:#2563eb">Điểm TN/ĐS/TLN: '+r.score.toFixed(2)+' / '+r.maxScore.toFixed(2)+'</p>':'')+'<button class="btn btn-p" id="dl">⬇ Tải tệp biên lai (.tbsres.json) gửi Giáo viên</button></div>';
    document.getElementById('dl').onclick=downloadReceipt;
    return;
  }
  let h='';
  if(EXAM.round1.length){
    h+='<h3>PHẦN I. Trắc nghiệm nhiều lựa chọn</h3>';
    EXAM.round1.forEach((q)=>{
      h+='<div class="card"><div><strong>Câu '+(q.idx+1)+'.</strong> '+q.html+'</div><div class="grid2" style="margin-top:10px">';
      q.options.forEach((o,oi)=>{ const sel=st.choices['r1_'+q.idx]===oi?' sel':''; h+='<button class="opt'+sel+'" data-r1="'+q.idx+'" data-o="'+oi+'"><strong>'+['A','B','C','D'][oi]+'.</strong> <span>'+o+'</span></button>'; });
      h+='</div></div>';
    });
  }
  if(EXAM.round2.length){
    h+='<h3>PHẦN II. Đúng / Sai</h3>';
    EXAM.round2.forEach((q)=>{
      h+='<div class="card"><div><strong>Câu '+(q.idx+1)+'.</strong> '+q.html+'</div>';
      q.statements.forEach((p)=>{ const cur=st.choices['r2_'+q.idx+'_'+p.idx]; h+='<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-top:1px solid #f1f5f9"><div><strong>'+esc(p.label)+'</strong> '+p.html+'</div><div style="display:flex;gap:4px"><button class="btn'+(cur===true?' btn-p':'')+'" data-r2="'+q.idx+'" data-s="'+p.idx+'" data-v="1">Đúng</button><button class="btn'+(cur===false?' btn-p':'')+'" data-r2="'+q.idx+'" data-s="'+p.idx+'" data-v="0">Sai</button></div></div>'; });
      h+='</div>';
    });
  }
  if(EXAM.round3.length){
    h+='<h3>PHẦN III. Trả lời ngắn</h3>';
    EXAM.round3.forEach((q)=>{ h+='<div class="card"><div><strong>Câu '+(q.idx+1)+'.</strong> '+q.html+'</div><input style="margin-top:8px" type="text" data-r3="'+q.idx+'" value="'+esc(st.choices['r3_'+q.idx]||'')+'" placeholder="Nhập đáp số..."/></div>'; });
  }
  if(EXAM.round4.length){
    h+='<h3>PHẦN IV. Tự luận (nhập lời giải hoặc đính kèm ảnh giấy làm bài)</h3>';
    EXAM.round4.forEach((q)=>{ const cur=st.essays[q.id]||{questionId:q.id,textAnswer:'',imageDataUrls:[]}; h+='<div class="card"><div><strong>Câu '+(q.idx+1)+' ('+q.maxScore+'đ).</strong> '+q.html+'</div><textarea rows="4" style="margin-top:8px" data-r4t="'+esc(q.id)+'" placeholder="Trình bày lời giải...">' + esc(cur.textAnswer) + '</textarea><div style="margin-top:6px"><input type="file" accept="image/*" data-r4f="'+esc(q.id)+'"/> <span style="font-size:12px;color:#059669">'+(cur.imageDataUrls.length?('✓ Đã đính kèm '+cur.imageDataUrls.length+' ảnh'):'')+'</span></div></div>'; });
  }
  h+='<div style="text-align:center"><button class="btn btn-p" id="sub" style="padding:12px 30px;font-size:15px">Nộp bài &amp; xuất biên lai</button></div>';
  el.innerHTML=h;
  el.querySelectorAll('[data-r1]').forEach((b)=>b.onclick=()=>{ st.choices['r1_'+b.dataset.r1]=Number(b.dataset.o); render(); });
  el.querySelectorAll('[data-r2]').forEach((b)=>b.onclick=()=>{ st.choices['r2_'+b.dataset.r2+'_'+b.dataset.s]=b.dataset.v==='1'; render(); });
  el.querySelectorAll('[data-r3]').forEach((i)=>i.oninput=()=>{ st.choices['r3_'+i.dataset.r3]=i.value; });
  el.querySelectorAll('[data-r4t]').forEach((t)=>t.oninput=()=>{ const id=t.dataset.r4t; st.essays[id]=st.essays[id]||{questionId:id,textAnswer:'',imageDataUrls:[]}; st.essays[id].textAnswer=t.value; });
  el.querySelectorAll('[data-r4f]').forEach((f)=>f.onchange=()=>{ const id=f.dataset.r4f; const file=f.files&&f.files[0]; if(!file) return; const r=new FileReader(); r.onload=()=>{ st.essays[id]=st.essays[id]||{questionId:id,textAnswer:'',imageDataUrls:[]}; st.essays[id].imageDataUrls=[String(r.result||'')]; render(); }; r.readAsDataURL(file); });
  document.getElementById('sub').onclick=()=>{ if(confirm('Xác nhận nộp bài?')) submit(); };
}
render();
</script>
</body>
</html>`;
}

/** Parse one or more `.tbsres.json` / `.json` receipt files uploaded by teacher into `SubmissionRecord[]`. */
export function parseReceiptJsonText(rawText: string, fallbackExamCode = 'OFFLINE'): SubmissionRecord[] {
  const parsed = JSON.parse(rawText);
  const arr = Array.isArray(parsed) ? parsed : [parsed];
  const out: SubmissionRecord[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const score = Number(item.score ?? item.totalPoints ?? 0);
    const maxScore = Number(item.maxScore ?? item.maxPoints ?? 10);
    const rawEssays = Array.isArray(item.essayItems)
      ? item.essayItems
      : Array.isArray(item.essays)
        ? item.essays.map((e: Record<string, unknown>) => ({
            questionId: String(e.questionId || ''),
            text: String(e.text ?? e.textAnswer ?? ''),
            photos: Array.isArray(e.photos)
              ? e.photos.map(String)
              : Array.isArray(e.imageDataUrls)
                ? e.imageDataUrls.map(String)
                : [],
          }))
        : undefined;
    const rec: SubmissionRecord = {
      id: String(item.id || `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
      examCode: String(item.examCode || item.roomCode || fallbackExamCode),
      examTitle: String(item.examTitle || 'Bài nộp Offline'),
      studentId: String(item.studentId || 'OFFLINE'),
      studentName: String(item.studentName || 'Thí sinh'),
      studentClass: String(item.studentClass || item.className || ''),
      grade: String(item.grade || '12'),
      examMode: 'exam',
      source: 'offline-import',
      attempt: 1,
      score,
      scoreR1: Number(item.scoreR1 ?? item.s1 ?? (item.mcqCorrect ? item.mcqCorrect * 0.25 : 0)),
      scoreR2: Number(item.scoreR2 ?? item.s2 ?? item.tfPoints ?? 0),
      scoreR3: Number(item.scoreR3 ?? item.s3 ?? (item.shortCorrect ? item.shortCorrect * 0.5 : 0)),
      scoreR4: Number(item.scoreR4 ?? item.s4 ?? 0),
      tt22Tier: classifyTT22(score, maxScore),
      violations: Number(item.violations ?? item.tabSwitches ?? 0),
      userChoices: (item.userChoices || item.choices || item.answers || {}) as Record<string, unknown>,
      essayItems: rawEssays as EssaySubmissionItem[] | undefined,
      submittedAt: String(item.submittedAt || new Date().toISOString()),
    };
    out.push(rec);
  }
  return out;
}

/** Client-side image compressor (resizes essay photos to max 1280px JPEG q=0.74 to keep storage tiny). */
export async function compressEssayPhotoFile(file: File, maxDim = 1280, quality = 0.74): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('Không đọc được ảnh bài làm.'));
    r.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const ratio = Math.min(1, maxDim / Math.max(w, h, 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * ratio));
      canvas.height = Math.max(1, Math.round(h * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(rawDataUrl);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
