{
// ===== Dữ liệu và tiện ích =====
const KEY = 'ielts75';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate()+n); return ymd(d); };
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const today = () => ymd(new Date());
const dow = s => parse(s).getDay(); // 0 = CN
const monday = s => addDays(s, -((dow(s)+6)%7));
const vnDate = s => { const d = parse(s); return `${['CN','T2','T3','T4','T5','T6','T7'][d.getDay()]}, ${d.getDate()}/${d.getMonth()+1}`; };
const short = s => { const d = parse(s); return `${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()}`; };

const DEFAULT_REWARDS = [
  {id:'r1', name:'Một ly trà sữa', xp:300},
  {id:'r2', name:'Buổi cà phê cuối tuần', xp:800},
  {id:'r3', name:'Mua một cuốn sách mới', xp:1500},
];

let S;
function load(){
  try { S = JSON.parse(localStorage.getItem(KEY)) || null; } catch { S = null; }
  if (S && !S.since) S.since = Object.keys(S.days || {}).sort()[0] || today();
  if (!S) S = {v:1, setup:false, start:'2026-12-14', band:5.5, mins:90, days:{}, scores:[], rewards:DEFAULT_REWARDS.map(r=>({...r})), claimed:{}};
}
const base = () => (S.since && S.since > S.start) ? S.since : S.start;
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

// ===== Lộ trình =====
const PHASES = [
  {n:'Xây nền', from:0, tg:{L:6.5,R:6.5,W:6.0,S:6.0,O:6.0}, goal:'Nền tảng Nghe Nói: mỗi ngày nghe, chép chính tả và shadowing. Part 2 nói đủ 2 phút. Mỗi tuần 1 đề Listening.'},
  {n:'Tăng tốc', from:3, tg:{L:7.0,R:7.0,W:6.5,S:6.5,O:6.5}, goal:'Listening đều 7.0, Speaking lần 1 đều 6.5. Writing 2 tuần 1 bài có chấm. Kiểm tra mốc tháng 6.'},
  {n:'Luyện đề', from:6, tg:{L:7.5,R:7.5,W:6.5,S:7.0,O:7.0}, goal:'Mỗi tuần 1 đề đầy đủ. Kiểm tra mốc tháng 9. 2 lần thi thử liên tiếp đạt 7.5 thì đăng ký thi.'},
  {n:'Về đích', from:9, tg:{L:8.0,R:8.0,W:7.0,S:7.5,O:7.5}, goal:'Chỉ làm đề, chữa lỗi, ôn từ sai. Thi thật.'},
];
const SK = {L:'Listening', R:'Reading', W:'Writing', S:'Speaking', O:'Overall', V:'Từ vựng'};
const monthAt = m => { const d = parse(S.start); d.setMonth(d.getMonth()+m); return ymd(d); };
const phaseIdx = s => { let i = 0; PHASES.forEach((p, k) => { if (s >= monthAt(p.from)) i = k; }); return i; };
const weekNo = s => Math.floor(diffDays(S.start, s)/7) + 1;

// ===== Việc mỗi ngày =====
const CORE = [
  {id:'listen', t:'Nghe và chép chính tả', m:10, s:'L', d:'Nghe 1 đoạn ngắn (podcast, YouTube hoặc Cam). Chép lại 3–5 câu, so với transcript, gạch chỗ nghe sai.'},
  {id:'shadow', t:'Shadowing', m:10, s:'S', d:'Dùng luôn đoạn vừa nghe. Nghe từng câu rồi nhại theo. Đọc rõ âm cuối -s, -ed, -t và nhấn đúng trọng âm.'},
  {id:'q1', t:'Nói 1 câu hỏi mới', m:10, s:'S', d:'Bốc 1 câu hỏi chưa từng luyện, trả lời ngay rồi nhờ chấm. Ghi điểm lần 1 ở tab Báo cáo.'},
  {id:'vocab', t:'Anki 5 phút', m:5, s:'V', d:'Ôn thẻ đến hạn. Có thể làm lúc đi đường hoặc xếp hàng.'},
];
const TIRED = [
  {id:'t1', t:'Nghe 3 phút', m:3, s:'L', d:'Nghe một đoạn tiếng Anh bất kỳ, không cần chép. Xong là được.'},
  {id:'t2', t:'Shadowing 1 câu', m:2, s:'S', d:'Nghe 1 câu, nhại lại 3 lần.'},
];
const P1T = ['Quê hương','Nơi ở','Công việc hoặc việc học','Thời gian rảnh','Âm nhạc','Đọc sách','Phim ảnh','Đồ ăn','Mua sắm','Thời tiết','Du lịch','Điện thoại','Mạng xã hội','Thể thao','Bạn bè','Gia đình','Ngày lễ','Quần áo','Thiên nhiên','Trường học','Giao thông','Nghệ thuật','Giấc ngủ','Học ngoại ngữ'];
const P2C = ['một người (dùng chuyện về Chanh)','một nơi chốn','một đồ vật','một trải nghiệm hoặc sự kiện','một sở thích hoặc hoạt động','công nghệ hoặc mạng xã hội'];
const T2 = ['Opinion (agree/disagree)','Discussion (both views)','Advantages/disadvantages','Problem/solution','Two-part question'];
const T1 = ['Line graph','Bar chart','Pie chart','Table','Map','Process'];
const SRC = ['BBC 6 Minute English','TED-Ed','một đoạn trong đề Cam đã làm','podcast hoặc kênh YouTube bạn thích'];
const camL = w => w > 40 ? 'một đề Cam bạn chưa làm' : `Cam ${11 + Math.floor((w-1)/4)} Test ${(w-1)%4 + 1}`;
const camR = w => { const k = Math.floor((w-1)/2); return k > 39 ? 'một đề Cam bạn chưa làm' : `Cam ${20 - Math.floor(k/4)} Test ${k%4 + 1}`; };
const CHECKS = [3, 6, 9];
const blockTarget = p => p === 0 ? 4 : 5;
function coreFor(s){
  const i = Math.max(0, diffDays(S.start, s));
  return CORE.map(x => x.id === 'q1' ? {...x, d: `Chủ đề hôm nay: ${P1T[i % P1T.length]}. ` + x.d}
    : x.id === 'listen' ? {...x, d: `Gợi ý nguồn: ${SRC[i % SRC.length]}. ` + x.d} : x);
}
function blockFor(s){
  const p = phaseIdx(s), w = weekNo(s), wd = dow(s);
  const len = w <= 2 ? 30 : ({60:30, 90:45, 120:60})[S.mins] || 45;
  if (wd === 6) for (const m of CHECKS) { const c = monthAt(m), k = diffDays(c, s); if (k >= 0 && k < 7)
    return {id:'block', s:'O', m:150, t:`Thi thử mốc tháng ${m}`, d:`Làm đề đầy đủ như thi thật: Listening, Reading, Writing (Speaking làm hôm sau). Ghi điểm từng kỹ năng và Overall ở tab Báo cáo. Mục tiêu overall ${PHASES[m/3 - 1].tg.O.toFixed(1)}.`}; }
  const prev = w > 1 ? camL(w-1) : 'Cam 10 Test 1';
  const B = {
    1: p === 0 ? {s:'S', t:'Speaking Part 1: 3 câu, 3 vòng', d:`Chủ đề: ${P1T[(w*3) % P1T.length]}. Nói lần 1 → nhờ AI chữa → đọc to bản sửa → nói lại theo 4–3–2. Lưu 3–5 cụm hay vào Anki.`}
      : p === 1 ? {s:'S', t:'Speaking Part 1 + Part 3', d:`Chủ đề: ${P1T[(w*3) % P1T.length]}. 3 câu Part 1 và 2 câu Part 3, mỗi câu 3 vòng. Part 3 dùng khung: quan điểm, giải thích, ví dụ, mặt khác.`}
      : {s:'S', t:'Speaking: thi thử đủ 3 phần', d:'Bốc đề Part 1, 2, 3 chưa luyện, nói liền 12–14 phút và ghi âm. Nhờ chấm, ghi điểm Speaking lần 1, chọn 1 lỗi để sửa trong tuần.'},
    2: p === 3 ? {s:'L', t:'Ôn lỗi sai', d:'Xem lại sổ lỗi sai và các đoạn nghe sai trong tháng. Nghe lại, chép chính tả, shadowing đúng những đoạn đó.'}
      : {s:'L', t:'Listening: 1 video 5–10 phút', d:'Lần 1 không phụ đề, ghi ý chính. Lần 2 có phụ đề, sửa ý. Cuối cùng tóm tắt lại bằng lời và ghi âm.'},
    3: (p >= 1 && w % 2 === 0)
      ? {s:'R', m:60, t:`Đề Reading: ${camR(w)}`, d:'Làm 60 phút như thi thật, chấm điểm. Chữa từng câu sai: đọc lại đoạn chứa đáp án, gạch từ đồng nghĩa (paraphrase). Ghi điểm.'}
      : {s:'L', t:'Nghe kỹ: Section 3–4', d:`Dùng ${prev}. Nghe lại Section 3–4, chép chính tả những câu chứa đáp án sai, rồi shadowing 1 đoạn.`},
    4: {s:'S', t:'Speaking Part 2: 1 câu chuyện', d:`Chuyện về ${P2C[(w-1) % P2C.length]}. Ghi khung 5 ý, nói 2 phút, luyện 4–3–2, rồi thử bẻ chuyện đó cho 1 đề khác.`},
    5: p === 0
      ? (w % 2 ? {s:'R', t:'Reading: 1 bài đọc bấm giờ', d:'Làm 1 passage trong 20 phút. Chữa: vì sao sai, gạch từ mới, tóm mỗi đoạn bằng 1 câu.'}
               : {s:'W', t:'Writing: dịch ngược bài mẫu', d:`Dạng ${T2[(w/2) % T2.length]}. Dịch 1 đoạn bài mẫu 8.0 sang tiếng Việt, lần sau dịch lại sang tiếng Anh và so với bản gốc.`})
      : p >= 2 ? {s:'W', m:60, t:'Writing: Task 1 + Task 2 (60 phút)', d:`Task 1: ${T1[w % T1.length]}. Task 2: ${T2[w % T2.length]}. Viết đúng 60 phút, nhờ chấm, ghi điểm Writing.`}
      : (w % 2 ? {s:'W', t:`Writing Task 2: ${T2[w % T2.length]}`, d:'Lập dàn ý 5 phút, viết 40 phút. Nhờ AI chấm 4 tiêu chí, viết lại đoạn yếu nhất. Mỗi tháng gửi 1 bài cho người thật chấm.'}
               : {s:'W', t:`Writing Task 1: ${T1[w % T1.length]}`, d:'Viết 20 phút: mở bài, tổng quan, 2 đoạn chi tiết. Nhờ AI chấm, viết lại phần tổng quan.'}),
    6: p >= 2
      ? {s:'O', m:100, t:`Thi thử Listening + Reading: ${camL(w)}`, d:'Làm như thi thật, chấm điểm và ghi điểm từng kỹ năng. Chữa câu sai trong tuần.'}
      : {s:'L', m:45, t:`Đề Listening: ${camL(w)}`, d:'Làm như thi thật, chấm điểm, nghe lại câu sai, xem transcript, chép chính tả đoạn sai. Ghi điểm Listening.'},
  }[wd];
  if (!B) return null;
  return {...B, id:'block', m: B.m || len};
}
const weekBlocks = mon => [0,1,2,3,4,5].filter(i => doneSet(addDays(mon, i)).has('block')).length;
function tasksFor(s){
  const day = S.days[s] || {};
  if (dow(s) === 0) return [{id:'review', t:'Xem báo cáo tuần', m:5, s:'-', d:'Mở tab Báo cáo, đọc kết luận và chọn 1 điều cần sửa cho tuần sau. Hôm nay là ngày nghỉ.'}];
  if (day.tired) return TIRED;
  const b = blockFor(s);
  return b ? [...coreFor(s), b] : coreFor(s);
}
const doneSet = s => new Set((S.days[s] || {}).done || []);
function counted(s){ // ngày được tính vào chuỗi
  const d = S.days[s]; if (!d) return false;
  const done = new Set(d.done || []);
  if (dow(s) === 0) return done.has('review');
  if (d.tired) return TIRED.every(t => done.has(t.id));
  return CORE.every(t => done.has(t.id));
}
function xpOf(s){
  const d = S.days[s]; if (!d) return 0;
  const done = new Set(d.done || []);
  const list = dow(s) === 0 ? tasksFor(s) : (d.tired ? TIRED : [...CORE, blockFor(s)].filter(Boolean));
  let x = 0;
  list.forEach(t => { if (done.has(t.id)) x += d.tired ? 5 : t.m; });
  if (counted(s) && !d.tired && dow(s) !== 0) x += 10;
  x += Math.round((d.xl || 0) / 3);
  return x;
}
const totalXP = () => Object.keys(S.days).reduce((a, s) => a + xpOf(s), 0);

// Chuỗi ngày: CN không học thì không tính và không làm đứt chuỗi. Mỗi tuần được đóng băng 1 ngày bỏ lỡ.
function streakInfo(){
  const t = today(); let cur = 0, best = 0, run = 0; const frozen = {}; const missed = [];
  if (base() > t) return {cur:0, best:0, frozen, missed};
  for (let s = base(); s <= t; s = addDays(s, 1)) {
    if (counted(s)) { run++; }
    else if (s === t || dow(s) === 0) { /* trung tính */ }
    else if (!frozen[monday(s)]) { frozen[monday(s)] = s; }
    else { missed.push(s); run = 0; }
    best = Math.max(best, run);
  }
  cur = run;
  return {cur, best, frozen, missed};
}

// ===== Điều hướng =====
const TABS = [
  ['today','Hôm nay','<path d="M4 12l5 5L20 6"/>'],
  ['plan','Lộ trình','<path d="M5 20V4M5 5h11l-2 4 2 4H5"/>'],
  ['report','Báo cáo','<path d="M4 20h16M7 16V10M12 16V5M17 16v-4"/>'],
  ['reward','Thưởng','<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'],
  ['set','Cài đặt','<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'],
];
let tab = 'today', viewDay = today(), openTask = null;
function nav(){
  $('#tabs').innerHTML = TABS.map(([id, n, ic]) => `<button data-tab="${id}" aria-current="${tab===id}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic}</svg>${n}</button>`).join('');
}
function render(){ nav(); $('#app').innerHTML = S.setup ? VIEWS[tab]() : setupView(); window.scrollTo(0, 0); }

// ===== Thiết lập lần đầu =====
function setupView(){
  return `<h1>Chào bạn</h1>
  <p class="mut">3 câu hỏi nhanh để app lên việc cần làm mỗi ngày. Sau này đổi được trong Cài đặt.</p>
  <form id="setup" class="card">
    <label for="st">Ngày bắt đầu lộ trình</label><input id="st" type="date" value="${esc(S.start)}" required>
    <label for="bd">Band hiện tại (ước lượng)</label>
    <select id="bd">${[5,5.5,6,6.5].map(b => `<option ${b==S.band?'selected':''}>${b.toFixed(1)}</option>`).join('')}</select>
    <label for="mn">Thời gian học mỗi ngày</label>
    <select id="mn">${[[60,'Khoảng 1 tiếng'],[90,'Khoảng 1,5 tiếng'],[120,'Khoảng 2 tiếng']].map(([v,n]) => `<option value="${v}" ${v==S.mins?'selected':''}>${n}</option>`).join('')}</select>
    <p class="mut" style="margin-top:12px">Mục tiêu: IELTS 7.5 trong 12 tháng, kiểm tra ở tháng 6 và tháng 9.</p>
    <button class="btn pri" style="width:100%;margin-top:10px">Bắt đầu</button>
  </form>`;
}

// ===== Hôm nay =====
function checkBanner(s){
  if (s !== today()) return '';
  for (const m of CHECKS) { const c = monthAt(m), k = diffDays(s, c);
    if (k > 0 && k <= 7) return `<div class="banner"><b>Còn ${k} ngày đến mốc tháng ${m} (${short(c)}).</b> Thứ 7 đầu tiên từ ngày đó là buổi thi thử đầy đủ. Tuần này ngủ đủ, ôn lỗi sai, không học thêm nội dung mới.</div>`;
    if (k <= 0 && k > -7 && !S.scores.some(x => x.k === 'O' && x.d >= addDays(c, -7))) return `<div class="banner"><b>Tuần thi thử mốc tháng ${m}.</b> Làm đề đầy đủ vào thứ 7 rồi ghi điểm Overall ở tab Báo cáo.</div>`; }
  return '';
}
function todayView(){
  const t = today(), s = viewDay, list = tasksFor(s), done = doneSet(s), day = S.days[s] || {};
  const st = streakInfo(), xp = totalXP(), lv = Math.floor(xp/300) + 1, lvp = (xp % 300) / 3;
  const p = phaseIdx(s), w = weekNo(s), y = addDays(t, -1);
  const wb = weekBlocks(monday(s)), bt = blockTarget(p), xl = day.xl || 0;
  const doneMin = list.filter(x => done.has(x.id)).reduce((a, x) => a + x.m, 0), allMin = list.reduce((a, x) => a + x.m, 0);
  let banner = '';
  if (s === t && counted(t)) banner = `<div class="banner ok"><b>Xong phần cam kết hôm nay.</b> ${list.length > 3 && !done.has('block') ? 'Còn sức thì làm thêm khối học sâu để lấy thêm XP.' : 'Nghỉ ngơi thôi.'}</div>`;
  else if (s === t && base() < t && dow(y) !== 0 && !counted(y)) banner = `<div class="banner"><b>Hôm qua bạn nghỉ.</b> Không sao, chỉ đừng nghỉ 2 ngày liền. Mệt thì bật "Ngày mệt", 5 phút là đủ.</div>`;
  const canPrev = diffDays(s, t) < 3 && s > base(), canNext = s < t;
  return `<div class="top"><div>
      <p class="mut">Tuần ${w} · Giai đoạn ${p+1}: ${PHASES[p].n}</p>
      <h1>${s === t ? 'Hôm nay' : vnDate(s)}</h1></div>
    <div class="daynav"><button data-day="-1" ${canPrev?'':'disabled'} aria-label="Ngày trước">‹</button><button data-day="1" ${canNext?'':'disabled'} aria-label="Ngày sau">›</button></div></div>
  <div class="stat">
    <div><b>${st.cur}</b><span>ngày liên tiếp</span></div>
    <div><b>${xp}</b><span>XP · cấp ${lv}</span></div>
    <div><b>${doneMin}/${allMin}</b><span>phút hôm nay</span></div>
  </div>
  <div class="bar" title="Tiến tới cấp ${lv+1}"><i style="width:${lvp}%"></i></div>
  ${banner}${checkBanner(s)}
  <div class="card"><div class="row" style="justify-content:space-between"><b>Khối thêm tuần này</b><b>${wb}/${bt}</b></div>
    <div class="bar" style="margin-top:8px"><i style="width:${Math.min(100, wb/bt*100)}%;background:var(--ok)"></i></div>
    <p class="mut" style="margin-top:6px">${wb >= bt ? 'Đạt mục tiêu tuần. Rất tốt!' : `Còn ${bt - wb} khối nữa để đạt mục tiêu tuần.`}</p></div>
  ${dow(s) !== 0 ? `<label class="switch"><span><b>Ngày mệt</b><br><span class="mut">Chỉ 2 việc nhỏ, vẫn giữ chuỗi</span></span><input type="checkbox" id="tired" ${day.tired?'checked':''}></label>` : ''}
  <div id="list">${list.map((x, i) => taskHTML(x, done.has(x.id), i)).join('')}</div>
  <div class="card"><b>Nghe thêm lúc rảnh tay</b><p class="mut">Podcast, YouTube khi đi đường hay nấu ăn. Cứ 3 phút được 1 XP.</p>
    <div class="row" style="margin-top:8px"><button class="btn" data-xl="15">+15 phút</button><button class="btn" data-xl="30">+30 phút</button>${xl ? `<button class="btn" data-xl="-15" aria-label="Bớt 15 phút">−15</button>` : ''}</div>
    ${xl ? `<p style="margin-top:8px"><b>Hôm nay đã nghe thêm ${xl} phút.</b></p>` : ''}</div>
  ${s !== t ? `<p class="mut">Bạn đang xem ${vnDate(s)}. Có thể tick bù việc đã làm trong 3 ngày gần nhất.</p>` : ''}`;
}
function taskHTML(x, d, i){
  const core = CORE.some(c => c.id === x.id) || TIRED.some(c => c.id === x.id);
  return `<div class="task ${d?'done':''} ${openTask===x.id?'open':''}">
    <button class="chk" data-tick="${x.id}" aria-label="Đánh dấu xong: ${esc(x.t)}">${d?'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5L19 7"/></svg>':''}</button>
    <div style="flex:1" data-open="${x.id}" role="button" tabindex="0">
      <div class="tt">${esc(x.t)}</div>
      <div class="tm">${x.m} phút${x.s && SK[x.s] ? ' · ' + SK[x.s] : ''}${core && dow(viewDay) !== 0 ? ' · <span style="color:var(--acc)">cam kết</span>' : (x.id === 'block' ? ' · thêm' : '')}</div>
      <div class="td">${esc(x.d)}</div>
    </div></div>`;
}

// ===== Lộ trình =====
function planView(){
  const t = today(), p = phaseIdx(t), w = weekNo(t), end = addDays(monthAt(12), -1);
  const pct = Math.max(0, Math.min(100, diffDays(S.start, t) / diffDays(S.start, end) * 100));
  return `<p class="mut">Từ band ${S.band.toFixed(1)} đến 7.5</p><h1>Lộ trình 12 tháng</h1>
  <p class="mut">${short(S.start)} → ${short(end)} · đang ở tuần ${Math.max(w,1)}/52</p>
  <div class="bar" style="margin:12px 0 6px"><i style="width:${pct}%"></i></div>
  ${PHASES.map((ph, i) => {
    const a = monthAt(ph.from), b = addDays(monthAt(ph.from + 3), -1);
    const cls = i < p ? 'past' : i === p ? 'now' : '';
    return `<div class="ph ${cls}"><div class="dot"></div><div>
      <b>Giai đoạn ${i+1}: ${ph.n}</b> <span class="mut">· tháng ${ph.from+1}–${ph.from+3}</span>
      <div class="mut">${short(a)} → ${short(b)}</div>
      <p style="font-size:15px">${ph.goal}</p>
      <div class="tg">${['L','R','W','S'].map(k => `<span>${SK[k]} ${ph.tg[k].toFixed(1)}</span>`).join('')}<span><b>Overall ${ph.tg.O.toFixed(1)}</b></span></div>
    </div></div>`; }).join('')}
  <h2>Mốc kiểm tra</h2>
  <div class="card"><b>Tháng 6 · ${short(monthAt(6))}</b><p class="mut">Thi thử đầy đủ. Mục tiêu overall 6.5. Chậm hơn mốc thì dồn thêm thời gian cho kỹ năng yếu nhất.</p></div>
  <div class="card"><b>Tháng 9 · ${short(monthAt(9))}</b><p class="mut">Thi thử đầy đủ. Mục tiêu overall 7.0. Nếu 2 lần thi thử liên tiếp đạt 7.5 thì đăng ký thi thật.</p></div>
  <h2>Lịch tuần</h2>
  <div class="card" style="font-size:15px">
    <p><b>Mỗi ngày (cam kết, 35 phút):</b> nghe và chép chính tả, shadowing, nói 1 câu hỏi mới, Anki 5 phút.</p>
    <p><b>Khối thêm, mục tiêu ${blockTarget(p)} khối mỗi tuần:</b></p>
    <ul class="ol">${[
      ['T2', ['Speaking Part 1','Speaking Part 1 + 3','Thi thử Speaking','Thi thử Speaking'][p]],
      ['T3', p === 3 ? 'Ôn lỗi sai' : 'Listening qua video'],
      ['T4', p === 0 ? 'Nghe kỹ Section 3–4' : 'Nghe kỹ / đề Reading (xen kẽ tuần)'],
      ['T5', 'Speaking Part 2'],
      ['T6', p === 0 ? 'Reading / dịch ngược Writing (xen kẽ)' : p === 1 ? 'Writing Task 2 / Task 1 (xen kẽ)' : 'Writing Task 1 + 2 (60 phút)'],
      ['T7', p >= 2 ? 'Thi thử Listening + Reading' : 'Đề Listening Cam'],
    ].map(([d, x]) => `<li><b>${d}:</b> ${x}</li>`).join('')}</ul>
    <p class="mut">Tuần 1–2 khối thêm chỉ 30 phút. Khoảng 70% thời gian dành cho Nghe và Nói. Thứ 7 sau mốc tháng 3, 6, 9 là buổi thi thử đầy đủ.</p>
  </div>`;
}

// ===== Báo cáo =====
let repWeek = null;
function latest(k, before){ const l = S.scores.filter(x => x.k === k && (!before || x.d <= before)).sort((a, b) => a.d < b.d ? -1 : 1); return l[l.length-1]; }
function weekStats(mon){
  const t = today(); let planned = 0, done = 0, days = 0, active = 0, extra = 0; const mins = {L:0,R:0,W:0,S:0,V:0,O:0};
  for (let i = 0; i < 7; i++) {
    const s = addDays(mon, i); if (s > t || s < base()) continue;
    if (s === t && !counted(s) && !doneSet(s).size) continue;
    const dset = doneSet(s); const list = tasksFor(s);
    if (dow(s) !== 0) { active++; planned += list.filter(x => x.id !== 'block').length; }
    list.forEach(x => { if (dset.has(x.id)) { if (dow(s) !== 0 && x.id !== 'block') done++; if (x.id === 'block') extra++; if (mins[x.s] !== undefined) mins[x.s] += x.m; } });
    if (dow(s) !== 0 && counted(s)) days++;
    mins.L += (S.days[s] || {}).xl || 0;
  }
  const pct = planned ? Math.round(done / planned * 100) : 0;
  return {planned, done, days, active, pct, mins, extra};
}
function reportView(){
  const t = today(); const mon = repWeek || monday(t); const sun = addDays(mon, 6);
  const W = weekStats(mon), p = phaseIdx(t), tg = PHASES[p].tg;
  const gaps = ['L','R','W','S'].map(k => { const l = latest(k, sun); return {k, v: l ? l.b : null, gap: l ? tg[k] - l.b : null}; });
  const known = gaps.filter(g => g.v !== null).sort((a, b) => b.gap - a.gap);
  let verdict, tip = [];
  if (!W.active) verdict = 'Tuần này chưa bắt đầu';
  else if (W.pct >= 80) verdict = 'Đúng tiến độ';
  else if (W.pct >= 50) verdict = 'Hơi chậm';
  else verdict = 'Cần điều chỉnh';
  if (W.active && W.pct < 50) tip.push('Tuần sau chỉ giữ phần cam kết 30 phút mỗi ngày. Làm đều quan trọng hơn làm nhiều.');
  const tiredN = [...Array(7)].filter((_, i) => (S.days[addDays(mon, i)] || {}).tired).length;
  if (tiredN >= 3) tip.push(`Có ${tiredN} ngày mệt. Thử học vào buổi sáng, hoặc giảm thời gian học trong Cài đặt.`);
  if (known.length && known[0].gap > 0) tip.push(`Kỹ năng cần ưu tiên: ${SK[known[0].k]} (đang ${known[0].v.toFixed(1)}, mốc giai đoạn ${tg[known[0].k].toFixed(1)}).`);
  const wbk = weekBlocks(mon), btg = blockTarget(p);
  if (W.active >= 5 && wbk < btg) tip.push(`Tuần này làm ${wbk}/${btg} khối thêm. Các khối thêm là phần quyết định band, thử cố định giờ cho chúng (ví dụ 19:30 các ngày T2–T5).`);
  const tot = Object.values(W.mins).reduce((a, b) => a + b, 0);
  if (tot >= 60 && (W.mins.L + W.mins.S) / tot < 0.6) tip.push('Nghe và Nói đang dưới 60% thời gian học. Tuần sau ưu tiên các khối Listening và Speaking.');
  if (!S.scores.some(x => x.d >= mon && x.d <= sun)) tip.push('Tuần này chưa ghi điểm nào. Ghi ít nhất 1 điểm Speaking lần 1 để theo dõi band thật.');
  if (W.active && W.pct >= 80 && !W.extra) tip.push('Bạn giữ cam kết rất đều. Tuần sau thử làm thêm 2–3 khối học sâu.');
  if (W.active && W.pct >= 80 && !tip.length) tip.push(`Giữ nhịp này. Tuần này đã làm thêm ${W.extra} khối học sâu.`);
  const maxM = Math.max(30, ...Object.values(W.mins));
  const canNext = mon < monday(t);
  const scoreRows = [...S.scores].sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 12);
  return `<div class="top"><div><p class="mut">Báo cáo tuần · ${vnDate(mon)} – ${vnDate(sun)}</p><h1>${verdict}</h1></div>
    <div class="daynav"><button data-week="-1" aria-label="Tuần trước">‹</button><button data-week="1" ${canNext?'':'disabled'} aria-label="Tuần sau">›</button></div></div>
  <div class="stat">
    <div><b>${W.days}/${W.active || 6}</b><span>ngày giữ cam kết</span></div>
    <div><b>${W.pct}%</b><span>cam kết · ${weekBlocks(mon)}/${blockTarget(p)} khối thêm</span></div>
    <div><b>${Object.values(W.mins).reduce((a, b) => a + b, 0)}</b><span>phút học</span></div>
  </div>
  ${tip.length ? `<div class="card"><b>Gợi ý cho tuần sau</b><ul class="ol">${tip.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  <h2>Thời gian theo kỹ năng</h2>
  ${['S','L','R','W','V','O'].filter(k => W.mins[k]).map(k => `<div class="sk"><span>${SK[k]}</span><div class="bar"><i style="width:${W.mins[k]/maxM*100}%"></i></div><span>${W.mins[k]}′</span></div>`).join('') || '<p class="mut">Chưa có phút học nào trong tuần này.</p>'}
  <h2>Điểm so với mốc giai đoạn ${p+1}</h2>
  <p class="mut">Vạch đen là mốc cần đạt. Dùng điểm lần 1 và điểm đề thi, không dùng điểm sau khi đã luyện.</p>
  ${gaps.map(g => `<div class="sk"><span>${SK[g.k]}</span><div class="bar"><i style="width:${(g.v||0)/9*100}%"></i><em style="left:${tg[g.k]/9*100}%"></em></div><span>${g.v !== null ? g.v.toFixed(1) : '–'}</span></div>`).join('')}
  <h2>Ghi điểm</h2>
  <form id="score" class="card">
    <div class="row">
      <div><label for="sk">Kỹ năng</label><select id="sk">${['S','L','R','W','O'].map(k => `<option value="${k}">${SK[k]}</option>`).join('')}</select></div>
      <div><label for="sb">Band</label><select id="sb">${[4,4.5,5,5.5,6,6.5,7,7.5,8,8.5,9].map(b => `<option ${b===6?'selected':''}>${b.toFixed(1)}</option>`).join('')}</select></div>
    </div>
    <label for="sn">Ghi chú (không bắt buộc)</label><input id="sn" placeholder="Ví dụ: Part 1, lần 1 / Cam 15 Test 2">
    <button class="btn pri" style="width:100%;margin-top:12px">Lưu điểm</button>
  </form>
  ${scoreRows.length ? `<div class="hist">${scoreRows.map(x => `<div><span>${short(x.d)} · <b>${SK[x.k]}</b> ${esc(x.n || '')}</span><span><b>${x.b.toFixed(1)}</b> <button class="btn sm" data-del="${esc(x.id)}" aria-label="Xóa điểm">Xóa</button></span></div>`).join('')}</div>` : ''}
  <h2>Gửi báo cáo cho Claude</h2>
  <p class="mut">Muốn được tư vấn kỹ hơn? Sao chép báo cáo rồi dán vào Claude.</p>
  <button class="btn" id="copyrep" style="width:100%">Sao chép báo cáo tuần</button>`;
}
function reportText(){
  const mon = repWeek || monday(today()), W = weekStats(mon), p = phaseIdx(today());
  const sc = ['L','R','W','S','O'].map(k => { const l = latest(k); return `${SK[k]}: ${l ? l.b.toFixed(1) : 'chưa có'} (mốc ${PHASES[p].tg[k].toFixed(1)})`; }).join('; ');
  return `Báo cáo IELTS tuần ${vnDate(mon)}–${vnDate(addDays(mon, 6))}, tuần ${weekNo(mon)}/52, giai đoạn ${p+1} (${PHASES[p].n}).
Giữ cam kết ${W.days}/${W.active} ngày, hoàn thành ${W.pct}% việc cam kết, ${weekBlocks(mon)}/${blockTarget(p)} khối thêm, ${Object.values(W.mins).reduce((a, b) => a + b, 0)} phút học (${Object.entries(W.mins).filter(([, v]) => v).map(([k, v]) => SK[k] + ' ' + v + "'").join(', ')}).
Điểm gần nhất: ${sc}.
Chuỗi hiện tại: ${streakInfo().cur} ngày. Hãy nhận xét và gợi ý kế hoạch tuần sau giúp mình.`;
}

// ===== Thưởng =====
const BADGES = [
  ['s3','Khởi động','3 ngày liên tiếp', st => st.best >= 3],
  ['s7','Một tuần trọn','7 ngày liên tiếp', st => st.best >= 7],
  ['s14','Hai tuần','14 ngày liên tiếp', st => st.best >= 14],
  ['s30','Một tháng','30 ngày liên tiếp', st => st.best >= 30],
  ['s60','Hai tháng','60 ngày liên tiếp', st => st.best >= 60],
  ['s100','100 ngày','100 ngày liên tiếp', st => st.best >= 100],
  ['gold','Tuần vàng','Giữ cam kết 6/6 ngày trong một tuần', () => goldWeeks() >= 1],
  ['gold4','4 tuần vàng','Có 4 tuần vàng', () => goldWeeks() >= 4],
  ['sc1','Biết mình ở đâu','Ghi điểm đầu tiên', () => S.scores.length >= 1],
  ['sc10','Người theo dõi','Ghi 10 điểm', () => S.scores.length >= 10],
  ['b65','Chạm 6.5','Một điểm Speaking lần 1 đạt 6.5', () => S.scores.some(x => x.k === 'S' && x.b >= 6.5)],
  ['b75','Chạm 7.5','Một điểm overall đạt 7.5', () => S.scores.some(x => x.k === 'O' && x.b >= 7.5)],
];
function goldWeeks(){ let n = 0; const t = today(); for (let m = monday(base()); m <= t; m = addDays(m, 7)) { let c = 0; for (let i = 0; i < 6; i++) if (counted(addDays(m, i))) c++; if (c >= 6) n++; } return n; }
function rewardView(){
  const st = streakInfo(), xp = totalXP(), lv = Math.floor(xp/300) + 1;
  return `<p class="mut">Cấp ${lv} · ${xp} XP · chuỗi dài nhất ${st.best} ngày</p><h1>Phần thưởng</h1>
  <p class="mut">Việc cam kết: 1 phút = 1 XP, xong cả phần cam kết +10 XP. Ngày mệt: 5 XP mỗi việc. Mỗi tuần được bỏ lỡ 1 ngày mà không mất chuỗi.</p>
  <h2>Phần thưởng của bạn</h2>
  ${S.rewards.map(r => { const ok = xp >= r.xp, c = S.claimed[r.id];
    return `<div class="rw"><div><b>${esc(r.name)}</b><div class="mut">${r.xp} XP${c ? ' · đã nhận ' + short(c) : ok ? ' · đã mở khóa' : ' · còn ' + (r.xp - xp) + ' XP'}</div></div>
    ${c ? '' : `<button class="btn sm ${ok?'pri':''}" data-claim="${esc(r.id)}" ${ok?'':'disabled'}>Nhận</button>`}
    <button class="btn sm" data-rdel="${esc(r.id)}" aria-label="Xóa phần thưởng">Xóa</button></div>`; }).join('')}
  <form id="addr" class="card"><b>Thêm phần thưởng</b>
    <div class="row"><div><label for="rn">Tên</label><input id="rn" placeholder="Ví dụ: Xem phim cuối tuần" required></div>
    <div style="flex:.6"><label for="rx">Cần bao nhiêu XP</label><input id="rx" type="number" min="50" step="50" value="500" required></div></div>
    <button class="btn" style="width:100%;margin-top:12px">Thêm</button></form>
  <h2>Huy hiệu</h2>
  <div class="badges">${BADGES.map(([id, n, d, f]) => `<div class="badge ${f(st)?'got':''}"><b>${n}</b><span class="mut">${d}</span></div>`).join('')}</div>`;
}

// ===== Cài đặt =====
function setView(){
  return `<h1>Cài đặt</h1>
  <form id="cfg" class="card">
    <label for="st">Ngày bắt đầu lộ trình</label><input id="st" type="date" value="${esc(S.start)}">
    <label for="bd">Band lúc bắt đầu</label><select id="bd">${[5,5.5,6,6.5].map(b => `<option ${b==S.band?'selected':''}>${b.toFixed(1)}</option>`).join('')}</select>
    <label for="mn">Thời gian học mỗi ngày</label><select id="mn">${[[60,'Khoảng 1 tiếng'],[90,'Khoảng 1,5 tiếng'],[120,'Khoảng 2 tiếng']].map(([v,n]) => `<option value="${v}" ${v==S.mins?'selected':''}>${n}</option>`).join('')}</select>
    <button class="btn pri" style="width:100%;margin-top:12px">Lưu</button>
  </form>
  <h2>Nhắc học hằng ngày trên iPhone</h2>
  <div class="card"><ol class="ol">
    <li>Mở app <b>Phím tắt</b> (Shortcuts), chọn tab <b>Tự động hóa</b>, bấm <b>+</b>.</li>
    <li>Chọn <b>Thời gian trong ngày</b>, đặt giờ (ví dụ 19:30), chọn <b>Hằng ngày</b>, rồi chọn <b>Chạy ngay lập tức</b>.</li>
    <li>Bấm <b>Tác vụ trống mới</b>, tìm và thêm tác vụ <b>Mở URL</b>, dán địa chỉ app này vào.</li>
    <li>Bấm <b>Xong</b>. Đến giờ, iPhone sẽ báo và mở app.</li>
  </ol><p class="mut">Muốn nhắc cả buổi sáng thì tạo thêm một tự động hóa nữa, ví dụ 6:30.</p>
  <button class="btn" id="copyurl" style="width:100%">Sao chép địa chỉ app</button></div>
  <h2>Sao lưu tiến độ</h2>
  <div class="card"><p class="mut">Tiến độ lưu trên máy này. Thỉnh thoảng sao chép mã sao lưu và cất vào Ghi chú để phòng khi đổi máy hoặc xóa dữ liệu Safari.</p>
    <button class="btn" id="backup" style="width:100%">Sao chép mã sao lưu</button>
    <label for="rs">Khôi phục từ mã</label><textarea id="rs" placeholder="Dán mã sao lưu vào đây"></textarea>
    <button class="btn" id="restore" style="width:100%;margin-top:10px">Khôi phục</button>
  </div>
  <p id="msg" class="mut" role="status"></p>`;
}
const VIEWS = {today: todayView, plan: planView, report: reportView, reward: rewardView, set: setView};

// ===== Sự kiện =====
function flash(t){ const m = $('#msg') || Object.assign(document.createElement('p'), {id:'msg'}); m.textContent = t; if (!m.isConnected) $('#app').append(m); setTimeout(() => { if (m.textContent === t) m.textContent = ''; }, 3000); }
async function copy(t){
  try { await navigator.clipboard.writeText(t); return true; }
  catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; }
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-open]'); if (!b) return;
  const d = b.dataset;
  if (d.tab) { tab = d.tab; if (tab === 'today') viewDay = today(); repWeek = null; render(); return; }
  if (d.tick) {
    const day = S.days[viewDay] || (S.days[viewDay] = {done:[]}); const set = new Set(day.done || []);
    const before = counted(viewDay);
    set.has(d.tick) ? set.delete(d.tick) : set.add(d.tick); day.done = [...set]; save();
    const y = window.scrollY; render(); window.scrollTo(0, y);
    if (!before && counted(viewDay)) navigator.vibrate?.(30);
    return;
  }
  if (d.xl) { const day = S.days[viewDay] || (S.days[viewDay] = {done:[]}); day.xl = Math.max(0, (day.xl || 0) + (+d.xl)); save(); const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  if (d.open) { openTask = openTask === d.open ? null : d.open; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  if (d.day) { viewDay = addDays(viewDay, +d.day); if (viewDay > today()) viewDay = today(); render(); return; }
  if (d.week) { const m = addDays(repWeek || monday(today()), 7 * d.week); repWeek = m > monday(today()) ? null : m; render(); return; }
  if (d.del) { S.scores = S.scores.filter(x => x.id !== d.del); save(); render(); return; }
  if (d.claim) { S.claimed[d.claim] = today(); save(); render(); return; }
  if (d.rdel) { S.rewards = S.rewards.filter(r => r.id !== d.rdel); delete S.claimed[d.rdel]; save(); render(); return; }
  if (b.id === 'copyrep') { b.textContent = (await copy(reportText())) ? 'Đã sao chép. Dán vào Claude nhé' : 'Không sao chép được'; return; }
  if (b.id === 'copyurl') { b.textContent = (await copy(location.href.split('#')[0])) ? 'Đã sao chép địa chỉ' : location.href.split('#')[0]; return; }
  if (b.id === 'backup') { const code = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); b.textContent = (await copy(code)) ? 'Đã sao chép mã. Cất vào Ghi chú nhé' : 'Không sao chép được'; return; }
  if (b.id === 'restore') {
    try { const o = JSON.parse(decodeURIComponent(escape(atob($('#rs').value.trim())))); if (!o || !o.days || !o.start) throw 0; S = o; save(); flash('Đã khôi phục tiến độ.'); render(); }
    catch { flash('Mã không đúng. Kiểm tra lại đã dán đủ chưa.'); }
  }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.open) { e.preventDefault(); e.target.click(); } });
document.addEventListener('change', e => {
  if (e.target.id === 'tired') { const day = S.days[viewDay] || (S.days[viewDay] = {done:[]}); day.tired = e.target.checked; save(); render(); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target.id;
  if (f === 'setup' || f === 'cfg') {
    S.start = $('#st').value || S.start; S.band = +$('#bd').value; S.mins = +$('#mn').value;
    if (f === 'setup') { S.setup = true; S.since = today(); if (!S.scores.length) S.scores.push({id:'s0', d:'2026-12-17', k:'S', b:5.5, n:'Full test (lần 1)'}); }
    save(); if (f === 'cfg') { render(); flash('Đã lưu.'); } else render();
  }
  if (f === 'score') { S.scores.push({id: 's' + Date.now(), d: today(), k: $('#sk').value, b: +$('#sb').value, n: $('#sn').value.trim().slice(0, 80)}); save(); render(); flash('Đã lưu điểm.'); }
  if (f === 'addr') { const n = $('#rn').value.trim().slice(0, 60), x = Math.max(50, +$('#rx').value || 500); if (n) { S.rewards.push({id: 'r' + Date.now(), name: n, xp: x}); S.rewards.sort((a, b) => a.xp - b.xp); save(); render(); } }
});
// Sang ngày mới khi app mở lại
document.addEventListener('visibilitychange', () => { if (!document.hidden && tab === 'today' && viewDay !== today()) { viewDay = today(); render(); } });

load(); render();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}
}
