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
  if (!S) S = {v:1, setup:false, start:'2026-12-14', band:6, mins:90, days:{}, scores:[], rewards:DEFAULT_REWARDS.map(r=>({...r})), claimed:{}};
  migrate();
}
const base = () => (S.since && S.since > S.start) ? S.since : S.start;
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

// ===== Lộ trình =====
const PHASES = [
  {n:'Xây nền', from:0, tg:{L:6.5,R:7.0,W:6.0,S:6.0,O:6.5}, goal:'Chữa kỹ Listening mỗi tuần, hết bí từ khi nói. Mỗi tuần viết 1 đoạn Task 2.'},
  {n:'Tăng tốc', from:3, tg:{L:7.0,R:7.5,W:6.5,S:6.5,O:7.0}, goal:'Mỗi tuần 1 đề Listening và 1 đề Reading, đều có buổi chữa lỗi. Mỗi tuần viết 1 bài Writing và viết lại sau khi chấm. Speaking thêm Part 3.'},
  {n:'Luyện đề', from:6, tg:{L:8.0,R:8.0,W:6.5,S:6.5,O:7.5}, goal:'Mỗi tuần 1 đề Listening + Reading liền nhau, 1 bài nói đủ 3 phần, 1 bài viết 60 phút và viết lại sau khi chấm.'},
  {n:'Về đích', from:9, tg:{L:8.5,R:8.5,W:7.5,S:7.5,O:8.0}, goal:'Luyện đến mức an toàn, cao hơn điểm cần khoảng 0.5 band, để hôm thi có tụt vẫn đạt.'},
];
const SK = {L:'Listening', R:'Reading', W:'Writing', S:'Speaking', O:'Overall', V:'Từ vựng'};
const monthAt = m => { const d = parse(S.start); d.setMonth(d.getMonth()+m); return ymd(d); };
const phaseIdx = s => { let i = 0; PHASES.forEach((p, k) => { if (s >= monthAt(p.from)) i = k; }); return i; };
const weekNo = s => Math.floor(diffDays(S.start, s)/7) + 1;

// ===== Việc mỗi ngày =====
const OLD_CORE = [
  {id:'listen', t:'Nghe và chép chính tả', m:10, s:'L', d:'Nghe 1 đoạn ngắn (podcast, YouTube hoặc Cam). Chép lại 3–5 câu, so với transcript, gạch chỗ nghe sai.'},
  {id:'shadow', t:'Shadowing', m:10, s:'S', d:'Dùng luôn đoạn vừa nghe. Nghe từng câu rồi nhại theo. Đọc rõ âm cuối -s, -ed, -t và nhấn đúng trọng âm.'},
  {id:'q1', t:'Nói 1 câu hỏi mới', m:10, s:'S', d:'Bốc 1 câu hỏi chưa từng luyện, trả lời ngay rồi nhờ chấm. Ghi điểm lần 1 ở tab Báo cáo.'},
  {id:'vocab', t:'Anki 5 phút', m:5, s:'V', d:'Ôn thẻ đến hạn. Có thể làm lúc đi đường hoặc xếp hàng.'},
];
const CORE = [
  {id:'listen', t:'Nghe, chép và nhại lại', m:15, s:'L', d:'Chọn đoạn khoảng 1 phút. Nghe và chép 3–5 câu, so với transcript, gạch chỗ nghe sai. Rồi shadowing đúng những câu đó, đọc rõ âm cuối -s, -ed, -t.'},
  {id:'q1', t:'Nói 1 câu hỏi mới', m:15, s:'S', d:'Bốc 1 câu hỏi chưa từng luyện và trả lời ngay. Sửa 1 lỗi rồi nói lại.'},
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
const camR = w => { const k = Math.max(0, w - 14); return `Cam ${11 + Math.floor(k/4)} Test ${k%4 + 1}`; };
const CHECKS = [3, 6, 9];
const blockTarget = p => p === 0 ? 4 : 6;
function coreFor(s){
  const i = Math.max(0, diffDays(S.start, s)), old = isOld(s), k = old ? null : talkFor(s);
  return coreOf(s).map(x => x.id === 'q1' ? (k ? {...x, t:k.t, d:`${k.d} Cuối cùng trả lời nhanh 1 câu Part 1 về ${P1T[i % P1T.length].toLowerCase()}, sửa đúng 1 lỗi rồi nói lại.`} : {...x, d:`Chủ đề hôm nay: ${P1T[i % P1T.length]}. ` + x.d})
    : x.id === 'listen' ? {...x, d: `Gợi ý nguồn: ${SRC[i % SRC.length]}. ` + x.d} : x);
}
// Gửi bài cho người thật chấm: mỗi tháng 1 lần ở giai đoạn 1, 2 lần từ giai đoạn 2.
const humanWeek = s => { const d = parse(s).getDate(); return d <= 7 || (phaseIdx(s) > 0 && d >= 15 && d <= 21); };
const passage = w => w > 12 ? 'Cam 9 Test 1, Passage 1' : `Cam 10 Test ${Math.floor((w-1)/3) + 1}, Passage ${(w-1)%3 + 1}`;
function blockFor(s){
  if (isOld(s)) return oldBlock(s);
  const p = phaseIdx(s), w = Math.max(1, weekNo(s)), wd = dow(s);
  const len = ({60:30, 90:45, 120:60})[S.mins] || 45;
  const human = x => humanWeek(s) ? ` Tuần này gửi ${x} cho người thật chấm.` : '';
  if (wd === 6) for (const m of CHECKS) { const c = monthAt(m), k = diffDays(c, s); if (k >= 0 && k < 7)
    return {id:'block', s:'O', m:150, t:`Thi thử mốc tháng ${m}`, d:`Làm đề đầy đủ như thi thật: Listening, Reading, Writing (Speaking làm hôm sau). Ghi điểm từng kỹ năng và Overall ở tab Báo cáo. Mục tiêu overall ${PHASES[m/3 - 1].tg.O.toFixed(1)}.`}; }
  const B = {
    1: p === 0 ? null
      : p === 1 ? {s:'R', m:60, t:`Đề Reading: ${camR(w)}`, d:'Làm 60 phút như thi thật, chấm và ghi điểm. Chọn 5 câu sai, tìm lại đoạn chứa đáp án và gạch từ đồng nghĩa (paraphrase).'}
      : {s:'R', t:'Chữa Reading thứ 7', d:'Với mỗi câu sai của đề thứ 7: tìm đoạn chứa đáp án, gạch từ đồng nghĩa, ghi lý do sai. Xong thì làm lại các câu đó.'},
    2: {s:'L', t:'Chữa Listening thứ 7', d:'Mở lại đề thứ 7 tuần trước, ưu tiên Section 3–4. Với mỗi câu sai: nghe lại, chép đúng câu chứa đáp án, ghi lý do sai (không nghe ra âm, không hiểu từ hay bị bẫy), rồi shadowing câu đó 3 lần.'},
    4: p === 0 ? {s:'S', t:'Speaking Part 2: 1 câu chuyện', d:`Chuyện về ${P2C[(w-1) % P2C.length]}. Ghi khung 5 ý, nói 2 phút, sửa 2 lỗi, rồi luyện 4–3–2.${human('1 bài nói')}`}
      : p === 1 ? {s:'S', t:'Speaking Part 2 + Part 3', d:`Chuyện về ${P2C[(w-1) % P2C.length]}, nói 2 phút. Sau đó 3 câu Part 3 theo khung: quan điểm, giải thích, ví dụ, mặt khác. Sửa 2 lỗi rồi nói lại.${human('1 bài nói')}`}
      : {s:'S', t:'Speaking: thi thử đủ 3 phần', d:`Bốc đề chưa luyện, nói liền 12–14 phút và ghi âm. Ghi điểm lần 1, chọn 2 lỗi để sửa rồi nói lại.${human('bản ghi âm')}`},
    3: p === 0 ? null : {s:'W', m:30, t:'Viết lại bài Writing', d:'Lấy bài T6 tuần trước đã được chấm. Viết lại 2 đoạn yếu nhất, sửa hết lỗi ngữ pháp, thay từ lặp. Ghi 2 lỗi hay gặp để tránh ở bài sau.'},
    5: p === 0
        ? {s:'W', t:'Reading 1 passage + viết 1 đoạn', d:`${passage(w)}, 20 phút. Sau đó viết 1 đoạn thân bài Task 2 dạng ${T2[w % T2.length]} trong 20 phút, sửa 2 lỗi.${human('đoạn viết')}`}
      : p === 1 ? (w % 3 ? {s:'W', t:`Writing Task 2: ${T2[w % T2.length]}`, d:`Lập dàn ý 5 phút, viết 40 phút. Nhờ AI chấm 4 tiêu chí, viết lại đoạn yếu nhất.${human('bài viết')}`}
        : {s:'W', t:`Writing Task 1: ${T1[(w/3) % T1.length]}`, d:`Viết 20 phút: mở bài, tổng quan, 2 đoạn chi tiết. Thời gian còn lại nhờ AI chấm và viết lại phần tổng quan.${human('bài viết')}`})
      : {s:'W', m:60, t:'Writing: Task 1 + Task 2 (60 phút)', d:`Task 1: ${T1[w % T1.length]}. Task 2: ${T2[w % T2.length]}. Viết đúng 60 phút, nhờ chấm, ghi điểm Writing.${human('bài viết')}`},
    6: p >= 2
      ? {s:'O', m:100, t:`Thi thử Listening + Reading: ${camL(w)}`, d:'Làm như thi thật, chấm và ghi điểm từng kỹ năng. T2 chữa Reading, T3 chữa Listening.'}
      : {s:'L', m:45, t:`Đề Listening: ${camL(w)}`, d:'Làm một lượt như thi thật, chấm và ghi điểm. Đánh dấu câu sai, để T3 chữa kỹ.'},
  }[wd];
  return B ? {...B, id:'block', m: B.m || len} : null;
}
// Việc của các ngày trước khi đổi lộ trình: giữ nguyên để XP và báo cáo cũ không thay đổi.
const isOld = s => !!S.cut && s < S.cut;
const coreOf = s => isOld(s) ? OLD_CORE : CORE;
function oldBlock(s){
  const w = weekNo(s), len = w <= 2 ? 30 : ({60:30, 90:45, 120:60})[S.mins] || 45;
  const B = [null, ['S','Speaking Part 1: 3 câu, 3 vòng'], ['L','Listening: 1 video 5–10 phút'], ['L','Nghe kỹ: Section 3–4'], ['S','Speaking Part 2: 1 câu chuyện'],
    w % 2 ? ['R','Reading: 1 bài đọc bấm giờ'] : ['W','Writing: dịch ngược bài mẫu'], ['L',`Đề Listening: ${camL(w)}`]][dow(s)];
  return B && {id:'block', s:B[0], t:B[1], d:'Khối học theo lộ trình cũ.', m: dow(s) === 6 ? 45 : len};
}
// Chuyển sang lộ trình mới một lần, không đụng đến dữ liệu cũ.
function migrate(){
  ensureTalk();
  if (!S.setup || S.cut) return;
  S.cut = today(); if (S.band === 5.5) S.band = 6;
  const d = S.days[S.cut];
  if (d && d.done && d.done.includes('talk') && !d.done.includes('q1')) d.done.push('q1');
  Object.entries({L:6, R:6.5, W:6, S:5.5, O:6}).forEach(([k, b]) => { if (!S.scores.some(x => x.k === k)) S.scores.push({id:'in' + k, d:S.cut, k, b, n:'Điểm đầu vào'}); });
  save();
}
const weekBlocks = mon => [0,1,2,3,4,5].filter(i => doneSet(addDays(mon, i)).has('block')).length;
// ===== Ngày cày: việc thêm khi nhiều năng lượng =====
const isBoost = id => /^x[LRWS]$/.test(id);
// Chọn 3 kỹ năng cách mốc xa nhất; kỹ năng trùng với khối thêm hôm đó xếp cuối.
function boostPick(s){
  const tg = PHASES[phaseIdx(s)].tg, b = dow(s) ? blockFor(s) : null;
  return ['L','S','W','R'].map((k, i) => { const l = latest(k, s); return {k, v: (l ? tg[k] - l.b : 0) - i*0.01 - (b && b.s === k ? 5 : 0)}; })
    .sort((a, b) => b.v - a.v).slice(0, 3).map(x => x.k);
}
function boostTask(k, s){
  const n = Object.keys(S.days).filter(d => d < s && (S.days[d].done || []).includes('x' + k)).length, c = Math.floor(n/4), tt = n%4 + 1;
  const B = {
    L: {m:45, t: c < 6 ? `Listening: Cam ${10-c} Test ${tt}, Section 3–4` : 'Listening: Section 3–4 của 1 đề chưa làm', d:'Làm 15 phút như thi thật rồi chấm. 30 phút còn lại chữa kỹ: nghe lại câu sai, chép câu chứa đáp án, shadowing 3 lần.'},
    S: {m:30, t:'Speaking: 1 đề Part 2 + 3 câu Part 3', d:`Chuyện về ${P2C[n % P2C.length]}. Nói một lượt và ghi âm, nghe lại, sửa 2 lỗi, rồi nói lại cả bài.`},
    W: {m:45, t:`Writing Task 2: ${T2[n % T2.length]}`, d:'Lập dàn ý cho 2 đề (10 phút), chọn 1 đề viết mở bài và 1 đoạn thân bài (25 phút), sửa lỗi và viết lại câu yếu (10 phút).'},
    R: {m:30, t: c < 4 ? `Reading: Cam ${8-c} Test ${tt}, Passage 3` : 'Reading: 1 Passage 3 chưa làm', d:'Làm trong 20 phút. 10 phút chữa câu sai và gạch từ đồng nghĩa.'},
  }[k];
  return {...B, id:'x' + k, s:k};
}
function boostFor(s){
  const d = S.days[s] || {}, done = d.done || [];
  return (d.boost || []).filter(k => (d.cay && !d.tired) || done.includes('x' + k)).map(k => boostTask(k, s));
}
function tasksFor(s){ return [...baseTasks(s), ...boostFor(s)]; }
function baseTasks(s){
  const day = S.days[s] || {};
  if (dow(s) === 0) return [{id:'review', t:'Xem báo cáo tuần', m:5, s:'-', d:'Mở tab Báo cáo, đọc kết luận và chọn 1 điều cần sửa cho tuần sau. Hôm nay là ngày nghỉ.'}];
  if (day.tired) return TIRED;
  return [...coreFor(s), isOld(s) ? talkFor(s) : null, blockFor(s)].filter(Boolean);
}
const doneSet = s => new Set((S.days[s] || {}).done || []);
function counted(s){ // ngày được tính vào chuỗi
  const d = S.days[s]; if (!d) return false;
  const done = new Set(d.done || []);
  if (dow(s) === 0) return done.has('review');
  if (d.tired) return TIRED.every(t => done.has(t.id));
  return coreOf(s).every(t => done.has(t.id));
}
function xpOf(s){
  const d = S.days[s]; if (!d) return 0;
  const done = new Set(d.done || []);
  const list = dow(s) === 0 ? tasksFor(s) : (d.tired ? [...TIRED, ...boostFor(s)] : [...coreOf(s), isOld(s) ? talkFor(s) : null, blockFor(s), ...boostFor(s)].filter(Boolean));
  let x = 0;
  list.forEach(t => { if (done.has(t.id)) x += d.tired && !isBoost(t.id) ? 5 : t.m; });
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

// ===== Lộ trình giao tiếp 24 tuần =====
// Mỗi tuần: [chủ đề, câu để nói 4–3–2, tình huống đóng vai, 3 thứ tả không gọi tên, 4 cụm kèm nghĩa]
const TALK = [
  {n:'Hết bí từ', lv:'B1+', goal:'Khi quên từ vẫn nói tiếp được: nói vòng, dùng từ đơn giản hơn, câu giờ tự nhiên.', check:'Tả 5 đồ vật không gọi tên, mỗi thứ 30 giây, không dừng quá 3 giây.', w:[
    ['Đồ vật trong nhà','Món đồ bạn dùng nhiều nhất trong nhà','Vào cửa hàng hỏi mua một món mà bạn quên tên',['quạt máy','ổ khóa','cái rây'],[["It's something you use to…",'Nó là thứ dùng để…'],["What's the word for…?",'Từ để chỉ… là gì nhỉ?'],["It's a kind of…",'Nó là một loại…'],['It looks like…','Trông nó giống…']]],
    ['Ăn uống','Món bạn có thể ăn cả tuần','Gọi món và hỏi kỹ món ăn có gì',['bánh xèo','nước mắm','đũa'],[["It's made with…",'Món này làm từ…'],["I'm in the mood for…",'Mình đang thèm…'],["It's a bit too… for me",'Hơi quá… với mình'],['How can I put this?','Nói thế nào nhỉ?']]],
    ['Một ngày của bạn','Một ngày nghỉ bình thường của bạn','Hẹn bạn đi cà phê, phải đổi giờ hai lần',['báo thức','áo mưa','kẹt xe'],[['I usually end up + V-ing','Rốt cuộc mình thường…'],['It depends on…','Còn tùy vào…'],["Let me think for a second",'Để mình nghĩ một chút'],['Does … work for you?','… có tiện cho bạn không?']]],
    ['Người quanh bạn','Một người bạn rất quý','Giới thiệu hai người bạn với nhau',['hàng xóm','người hướng nội','bạn thân từ nhỏ'],[['We get along really well','Bọn mình rất hợp nhau'],["She's the kind of person who…",'Cô ấy là kiểu người mà…'],['What I mean is…','Ý mình là…'],['We go way back','Bọn mình quen nhau lâu lắm rồi']]],
  ]},
  {n:'Kể chuyện', lv:'B2 đầu', goal:'Kể chuyện đã xảy ra, giữ đúng thì quá khứ, có mở đầu, cao trào và kết.', check:'Kể 1 chuyện có thật trong 2 phút. Nghe lại: sai thì quá khứ tối đa 3 lần.', w:[
    ['Chuyện vui','Một lần bạn cười không ngừng được','Kể cho bạn nghe chuyện vừa xảy ra hôm qua',['rạp xiếc','trò đùa','ảnh dìm hàng'],[['You won\'t believe what happened','Bạn sẽ không tin chuyện này đâu'],['It turned out that…','Hóa ra là…'],['Out of nowhere,…','Tự nhiên…'],["I couldn't stop laughing",'Mình cười không ngừng được']]],
    ['Chuyến đi','Một chuyến đi bạn nhớ mãi','Mất hành lý ở sân bay, nhờ nhân viên giúp',['vali','hướng dẫn viên','đèo'],[['I was about to … when…','Mình đang định… thì…'],['We ended up + V-ing','Cuối cùng bọn mình…'],['It was totally worth it','Rất đáng'],['The best part was…','Phần hay nhất là…']]],
    ['Sự cố','Một lần mọi thứ đi sai kế hoạch','Trả lại món hàng bị lỗi',['thủng lốp','mất điện','hóa đơn'],[['To make matters worse,…','Tệ hơn nữa là…'],['Luckily,…','May mà…'],["There's something wrong with…",'… có vấn đề'],['I learned my lesson','Mình rút ra bài học rồi']]],
    ['Ngày xưa và bây giờ','Bạn đã thay đổi thế nào trong 5 năm','Gặp lại bạn cũ sau nhiều năm',['trò ô ăn quan','album ảnh','đồng phục'],[['I used to…, but now…','Trước đây mình…, giờ thì…'],['Back then,…','Hồi đó…'],["It's been ages!",'Lâu quá rồi!'],["I've grown to like…",'Dần dần mình thấy thích…']]],
  ]},
  {n:'Hội thoại hai chiều', lv:'B2', goal:'Không chỉ trả lời: biết phản ứng, hỏi lại, chuyển chủ đề và giữ câu chuyện tiếp diễn.', check:'Nói chuyện 10 phút với người thật hoặc AI giọng nói, tự đặt ít nhất 6 câu hỏi.', w:[
    ['Làm quen','Giới thiệu bản thân mà không nhắc đến công việc','Bắt chuyện với người lạ ở một buổi tiệc',['danh thiếp','sự im lặng ngại ngùng','câu lạc bộ'],[['How do you know…?','Sao bạn quen…?'],['Same here!','Mình cũng vậy!'],['How about you?','Còn bạn thì sao?'],['It was lovely talking to you','Rất vui được nói chuyện với bạn']]],
    ['Phim, nhạc, mạng xã hội','Thứ gần đây bạn xem và muốn giới thiệu','Rủ bạn xem phim, hai người khác gu',['phụ đề','phim truyền hình dài tập','người có ảnh hưởng trên mạng'],[["I'm really into…",'Mình rất mê…'],["It's not really my thing",'Không hợp gu mình lắm'],['You should check it out','Bạn nên xem thử'],['Speaking of which,…','Nhắc mới nhớ,…']]],
    ['Sức khỏe và thói quen','Một thói quen bạn muốn bỏ','Khuyên một người bạn đang ngủ ít',['thảm tập yoga','nếp ngủ','vitamin'],[['Have you tried + V-ing?','Bạn thử… chưa?'],["I've been trying to…",'Dạo này mình đang cố…'],['Easier said than done','Nói thì dễ, làm mới khó'],['That makes sense','Nghe hợp lý đấy']]],
    ['Nhờ vả và từ chối','Một lần bạn khó nói "không"','Từ chối lời mời mà không làm bạn buồn',['lời hứa','cái cớ','món nợ ân tình'],[['Would you mind + V-ing?','Bạn có phiền… không?'],["I'd love to, but…",'Mình rất muốn, nhưng…'],['Can I take a rain check?','Hẹn dịp khác nhé?'],['I owe you one','Mình nợ bạn lần này nhé']]],
  ]},
  {n:'Nêu ý kiến', lv:'B2 vững', goal:'Nói rõ quan điểm, lý do, ví dụ, và phản đối lịch sự mà không bị khựng.', check:'Mốc tháng 4: thi thử Speaking, Fluency lần 1 từ 6.0. Đây là dấu hiệu B2 đã chắc.', w:[
    ['Thành phố hay nông thôn','Nơi bạn muốn sống 10 năm nữa','Chọn nhà thuê với bạn cùng phòng',['ngoại ô','tiền đặt cọc','khu dân cư yên tĩnh'],[['If you ask me,…','Theo mình thì…'],['The main reason is…','Lý do chính là…'],['I see your point, but…','Mình hiểu ý bạn, nhưng…'],['On top of that,…','Thêm vào đó,…']]],
    ['Công nghệ','Ứng dụng bạn không thể thiếu','Tranh luận: có nên cai điện thoại cuối tuần',['mật khẩu','trợ lý ảo','tin giả'],[["I can't live without…",'Mình không thể thiếu…'],['The downside is…','Mặt trái là…'],["I'm not so sure about that",'Mình không chắc lắm về điều đó'],['For instance,…','Ví dụ,…']]],
    ['Tiền và mua sắm','Món đồ đáng tiền nhất bạn từng mua','Mặc cả hoặc xin giảm giá',['hàng giảm giá','tiền tiết kiệm','mua theo cảm hứng'],[["It's good value for money",'Rất đáng tiền'],['It cost me a fortune','Tốn của mình cả đống tiền'],['Is there any way you could…?','Bạn có thể… được không?'],["It's a waste of money",'Phí tiền']]],
    ['Môi trường','Một thay đổi bạn muốn thấy ở nơi mình sống','Thuyết phục bạn chuyển sang xe điện',['rác tái chế','trạm sạc','khói bụi'],[['In the long run,…','Về lâu dài,…'],['The thing is,…','Vấn đề là…'],["It's better than nothing",'Có còn hơn không'],['That said,…','Dù vậy,…']]],
  ]},
  {n:'Nói dài, có sắc thái', lv:'B2+', goal:'Nói 2–3 phút mạch lạc, thêm mức độ chắc chắn, so sánh và giả định.', check:'Nói 3 phút về một chủ đề chưa chuẩn bị, chỉ có 1 phút nghĩ.', w:[
    ['Quyết định lớn','Một quyết định bạn vẫn còn nghĩ đến','Giúp bạn cân nhắc hai lựa chọn khó',['ngã rẽ','sự hối tiếc','trực giác'],[['If I had known,…','Nếu lúc đó mình biết…'],['Looking back,…','Nhìn lại thì…'],['It was a tough call','Đó là quyết định khó'],['Weigh up the pros and cons','Cân nhắc được và mất']]],
    ['Văn hóa Việt Nam','Giải thích ngày Tết cho người nước ngoài','Giúp khách nước ngoài tránh một lỗi văn hóa',['lì xì','bàn thờ tổ tiên','xông đất'],[['The closest thing would be…','Gần giống nhất là…'],["It's considered rude to…",'… bị coi là bất lịch sự'],['It symbolises…','Nó tượng trưng cho…'],['People tend to…','Mọi người thường…']]],
    ['Cảm xúc','Một điều nhỏ làm bạn vui cả ngày','An ủi một người bạn vừa thi trượt',['sự ghen tị','lòng biết ơn','nỗi nhớ nhà'],[['I can imagine how you feel','Mình hiểu cảm giác của bạn'],['It means a lot to me','Điều đó rất có ý nghĩa với mình'],['I have mixed feelings about…','Mình có cảm xúc lẫn lộn về…'],['Look on the bright side','Hãy nhìn vào mặt tích cực']]],
    ['Giả sử','Nếu có một năm nghỉ hoàn toàn, bạn sẽ làm gì','Lên kế hoạch chuyến đi trong mơ với ngân sách có hạn',['cỗ máy thời gian','đảo hoang','vé số'],[['If it were up to me,…','Nếu được quyết định, mình sẽ…'],['Chances are…','Nhiều khả năng là…'],["I'd probably…",'Có lẽ mình sẽ…'],["Let's say…",'Giả sử…']]],
  ]},
  {n:'Hướng tới C1', lv:'B2+ → C1', goal:'Nói về chủ đề trừu tượng, diễn đạt một ý nhiều cách, phản xạ nhanh với người thật.', check:'Mốc tháng 6: thi thử Speaking. Từ 6.5 là B2 cao, từ 7.0 là đã chạm C1.', w:[
    ['Thành công','Thế nào là một cuộc sống thành công','Tranh luận: may mắn hay nỗ lực quan trọng hơn',['tham vọng','áp lực đồng trang lứa','sự kiên trì'],[['It boils down to…','Cốt lõi là…'],['To some extent,…','Ở một mức độ nào đó,…'],["There's no one-size-fits-all answer",'Không có câu trả lời chung cho tất cả'],['We often take it for granted','Ta thường coi đó là điều hiển nhiên']]],
    ['Khoảng cách thế hệ','Điều bố mẹ nghĩ khác bạn','Giải thích một xu hướng mới cho người lớn tuổi',['định kiến','lời khuyên không ai hỏi','trào lưu'],[["We don't see eye to eye on…",'Bọn mình không cùng quan điểm về…'],['From their point of view,…','Từ góc nhìn của họ,…'],['Times have changed','Thời thế thay đổi rồi'],['Meet halfway','Mỗi bên nhường một chút']]],
    ['Tin tức và sự thật','Một điều nhiều người tin nhưng bạn không tin','Hỏi lại khi ai đó nói điều thiếu căn cứ',['tin đồn','thuật toán','nguồn đáng tin'],[['Take it with a grain of salt','Đừng tin hoàn toàn'],['What makes you say that?','Sao bạn nghĩ vậy?'],['There\'s more to it than that','Chuyện không chỉ có vậy'],['As far as I can tell,…','Theo mình thấy thì…']]],
    ['Nhìn lại 24 tuần','Bạn nói tiếng Anh khác thế nào so với tuần 1','Trò chuyện tự do 20 phút, không chuẩn bị',['sự tiến bộ','vùng an toàn','bước ngoặt'],[["I've come a long way",'Mình đã tiến bộ nhiều'],['I still struggle with…','Mình vẫn chật vật với…'],['What worked for me was…','Điều hiệu quả với mình là…'],['Step out of my comfort zone','Bước ra khỏi vùng an toàn']]],
  ]},
];
const TALK_WEEKS = 24;
function ensureTalk(){ if (!S.talk || !S.talk.start) { S.talk = {start: today()}; } }
// Bắt đầu từ thứ 5 trở đi thì tuần 1 kéo dài đến hết tuần kế tiếp.
const talkMon = () => { const m = monday(S.talk.start); return diffDays(m, S.talk.start) >= 3 ? addDays(m, 7) : m; };
const talkWeek = s => Math.max(1, Math.floor(diffDays(talkMon(), s)/7) + 1);
const talkOf = w => { const i = Math.min(w, TALK_WEEKS) - 1; return {p: Math.floor(i/4), x: TALK[Math.floor(i/4)].w[i%4]}; };
function talkFor(s){
  const wd = dow(s), w = talkWeek(s); if (wd === 0 || s < S.talk.start || w > TALK_WEEKS) return null;
  const {p, x:[topic, say, role, things, ph]} = talkOf(w);
  const T = [null,
    ['Học 4 cụm của tuần', `${ph.map(c => `${c[0]} (${c[1]})`).join(' · ')}. Đọc to, rồi đặt 2 câu về chính bạn với mỗi cụm.`],
    p < 3 ? ['Tả mà không gọi tên', `Tả bằng tiếng Anh: ${things.join(', ')}. Mỗi thứ nói 4 ý: nó là gì, để làm gì, ở đâu hoặc trông thế nào, dùng ra sao.`]
          : ['Một ý, ba cách nói', `Chọn 3 câu từ "${say}". Nói mỗi câu theo 3 cách khác nhau. Rồi giải thích bằng tiếng Anh: ${things.join(', ')}.`],
    ['4–3–2', `"${say}". Nói 4 phút, nói lại trong 3 phút, rồi 2 phút. Bí từ thì nói vòng, không dừng lại tra.`],
    ['Đóng vai', `${role}. Làm với AI giọng nói hoặc tự đóng cả hai vai. Dùng ít nhất 2 cụm của tuần.`],
    ['Gỡ chỗ bí', 'Xem lại những chỗ bí trong tuần. Tra, đặt 2 câu về mình cho mỗi ý, nói to, rồi đưa 3–5 cụm vào Anki.'],
    ['Trò chuyện thật', `Nói chuyện về "${topic}" với bạn bè, người nước ngoài hoặc AI giọng nói. Không chuẩn bị trước. Sau đó ghi lại 3 chỗ bị bí.`],
  ][wd];
  return {id:'talk', s:'S', m: wd === 6 ? 15 : 10, t:`Nói: ${T[0].toLowerCase()}`, d:`Tuần ${w}, ${topic}. ${T[1]}`};
}
const weekTalks = mon => [0,1,2,3,4,5].filter(i => doneSet(addDays(mon, i)).has(isOld(addDays(mon, i)) ? 'talk' : 'q1') && !(S.days[addDays(mon, i)] || {}).tired).length;
let planTab = 'ielts';
const planSwitch = () => `<div class="seg" role="group" aria-label="Chọn lộ trình">${[['ielts','IELTS 7.5'],['talk','Giao tiếp']].map(([k, n]) => `<button data-plan="${k}" aria-pressed="${planTab===k}">${n}</button>`).join('')}</div>`;
function talkView(){
  const t = today(), raw = talkWeek(t), w = Math.min(raw, TALK_WEEKS), {p, x} = talkOf(w), fin = raw > TALK_WEEKS;
  const end = addDays(talkMon(), TALK_WEEKS*7 - 1), n = weekTalks(monday(t));
  return `${planSwitch()}<h1>Giao tiếp 24 tuần</h1>
  <p class="mut">${short(S.talk.start)} → ${short(end)} · ${fin ? 'đã xong 24 tuần' : `đang ở tuần ${w}/24`}</p>
  <div class="bar" style="margin:12px 0 6px"><i style="width:${fin ? 100 : (w-1)/TALK_WEEKS*100}%"></i></div>
  <div class="card"><b>Mục tiêu thực tế</b><p style="font-size:15px">Tháng 4: B2 vững. Tháng 6: B2 cao, bắt đầu chạm C1. C1 ổn định thường cần thêm 6 tháng trở lên, gần với đích Speaking ở cuối lộ trình IELTS.</p></div>
  ${fin ? '' : `<h2>Tuần này: ${esc(x[0])}</h2>
  <div class="card"><div class="row" style="justify-content:space-between"><b>Buổi giao tiếp tuần này</b><b style="text-align:right">${n}/6</b></div>
    <div class="bar" style="margin:8px 0 12px"><i style="width:${n/6*100}%;background:var(--ok)"></i></div>
    ${x[4].map(c => `<p><b>${esc(c[0])}</b><br><span class="mut">${esc(c[1])}</span></p>`).join('')}</div>`}
  <h2>6 chặng</h2>
  ${TALK.map((g, i) => `<div class="ph ${fin || i < p ? 'past' : i === p ? 'now' : ''}"><div class="dot"></div><div>
      <b>Chặng ${i+1}: ${g.n}</b> <span class="mut">· tuần ${i*4+1}–${i*4+4} · ${g.lv}</span>
      <p style="font-size:15px">${g.goal}</p>
      <p class="mut">${g.w.map((y, k) => `Tuần ${i*4+k+1}: ${y[0]}`).join(' · ')}</p>
      <p style="font-size:15px"><b>Tự kiểm tra:</b> ${g.check}</p>
    </div></div>`).join('')}
  <h2>Lịch tuần</h2>
  <div class="card" style="font-size:15px"><ul class="ol">
    <li><b>T2:</b> học 4 cụm của tuần</li>
    <li><b>T3:</b> ${p < 3 ? 'tả mà không gọi tên' : 'một ý, ba cách nói'}</li>
    <li><b>T4:</b> nói 4–3–2</li><li><b>T5:</b> đóng vai</li><li><b>T6:</b> gỡ chỗ bí</li>
    <li><b>T7:</b> trò chuyện thật</li></ul>
    <p class="mut">Mỗi buổi 15 phút, chính là việc Nói trong tab Hôm nay: khoảng 10 phút giao tiếp và 1 câu IELTS Part 1.</p></div>`;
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
    <p class="mut" style="margin-top:12px">Mục tiêu: IELTS 7.5 trong 12 tháng, không kỹ năng nào dưới 7.0, kiểm tra ở tháng 3, 6 và 9.</p>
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
  if (s === t && counted(t)) banner = `<div class="banner ok"><b>Xong phần cam kết hôm nay.</b> ${list.some(x => x.id === 'block') && !done.has('block') ? 'Còn sức thì làm thêm khối học sâu để lấy thêm XP.' : 'Nghỉ ngơi thôi.'}</div>`;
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
  ${day.tired ? '' : `<label class="switch"><span><b>Ngày cày</b><br><span class="mut">${[1,2].every(k => (S.days[addDays(s, -k)] || {}).cay) ? 'Bạn đã cày 2 ngày liền. Hôm nay nên học nhẹ cho lại sức' : 'Thêm 3 việc cho kỹ năng cần nhất'}</span></span><input type="checkbox" id="cay" ${day.cay?'checked':''}></label>`}
  ${day.cay && !day.tired ? '<p class="mut">Làm lần lượt từ trên xuống, xong 1–2 việc cày đã rất tốt. Cứ 45 phút nghỉ 10 phút, mệt thì dừng. Không làm hết cũng không mất gì.</p>' : ''}
  <div id="list">${list.map((x, i) => taskHTML(x, done.has(x.id), i)).join('')}</div>
  <div class="card"><b>Nghe thêm lúc rảnh tay</b><p class="mut">Podcast, YouTube khi đi đường hay nấu ăn. Cứ 3 phút được 1 XP.</p>
    <div class="row" style="margin-top:8px"><button class="btn" data-xl="15">+15 phút</button><button class="btn" data-xl="30">+30 phút</button>${xl ? `<button class="btn" data-xl="-15" aria-label="Bớt 15 phút">−15</button>` : ''}</div>
    ${xl ? `<p style="margin-top:8px"><b>Hôm nay đã nghe thêm ${xl} phút.</b></p>` : ''}</div>
  ${s !== t ? `<p class="mut">Bạn đang xem ${vnDate(s)}. Có thể tick bù việc đã làm trong 3 ngày gần nhất.</p>` : ''}`;
}
function taskHTML(x, d, i){
  const core = [...CORE, ...OLD_CORE, ...TIRED].some(c => c.id === x.id);
  return `<div class="task ${d?'done':''} ${openTask===x.id?'open':''}">
    <button class="chk" data-tick="${x.id}" aria-label="Đánh dấu xong: ${esc(x.t)}">${d?'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5L19 7"/></svg>':''}</button>
    <div style="flex:1" data-open="${x.id}" role="button" tabindex="0">
      <div class="tt">${esc(x.t)}</div>
      <div class="tm">${x.m} phút${x.s && SK[x.s] ? ' · ' + SK[x.s] : ''}${core && dow(viewDay) !== 0 ? ' · <span style="color:var(--acc)">cam kết</span>' : (x.id === 'block' || x.id === 'talk' ? ' · thêm' : isBoost(x.id) ? ' · ngày cày' : '')}</div>
      <div class="td">${esc(x.d)}</div>
    </div></div>`;
}

// ===== Lộ trình =====
function planView(){
  if (planTab === 'talk') return talkView();
  const t = today(), p = phaseIdx(t), w = weekNo(t), end = addDays(monthAt(12), -1);
  const pct = Math.max(0, Math.min(100, diffDays(S.start, t) / diffDays(S.start, end) * 100));
  return `${planSwitch()}<p class="mut">Từ band ${S.band.toFixed(1)} đến 7.5</p><h1>Lộ trình 12 tháng</h1>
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
  ${CHECKS.map(m => `<div class="card"><b>Tháng ${m} · ${short(monthAt(m))}</b><p class="mut">Thi thử đầy đủ. Mục tiêu overall ${PHASES[m/3 - 1].tg.O.toFixed(1)}. Chậm hơn mốc thì dồn khối thêm cho kỹ năng yếu nhất.</p></div>`).join('')}
  <h2>Khi nào đăng ký thi</h2>
  <div class="card" style="font-size:15px">
    <p><b>Mức an toàn:</b> 2 lần thi thử liên tiếp overall 8.0, Writing và Speaking 7.5. Hôm thi tụt 0.5 mỗi kỹ năng vẫn đạt.</p>
    <p><b>Mức vừa đủ:</b> overall 7.5, không kỹ năng nào dưới 7.0. Thi được, nhưng chỉ cần tụt nhẹ là hụt.</p>
    <p class="mut">Chỉ tính đề chưa làm, đúng giờ, không dừng. Writing và Speaking phải do người thật chấm.</p></div>
  <h2>Lịch tuần</h2>
  <div class="card" style="font-size:15px">
    <p><b>Mỗi ngày (cam kết, 35 phút, 3 việc):</b> nghe, chép và nhại lại 15 phút; nói 15 phút; Anki 5 phút.</p>
    <p><b>Khối thêm, ${blockTarget(p)} khối mỗi tuần:</b></p>
    <ul class="ol">${[
      p === 0 ? null : ['T2', p === 1 ? 'Đề Reading' : 'Chữa Reading thứ 7'],
      ['T3', 'Chữa Listening thứ 7'],
      p === 0 ? null : ['T4', 'Viết lại bài Writing (30 phút)'],
      ['T5', ['Speaking Part 2','Speaking Part 2 + 3','Thi thử Speaking','Thi thử Speaking'][p]],
      ['T6', p === 0 ? 'Reading 1 passage + viết 1 đoạn' : p === 1 ? 'Writing (2 tuần Task 2, 1 tuần Task 1)' : 'Writing Task 1 + 2 (60 phút)'],
      ['T7', p >= 2 ? 'Thi thử Listening + Reading' : 'Đề Listening Cam'],
    ].filter(Boolean).map(([d, x]) => `<li><b>${d}:</b> ${x}</li>`).join('')}</ul>
    <p class="mut">${p === 0 ? 'T2 và T4 không có khối thêm, dùng để nghỉ hoặc làm bù. ' : ''}Nếu bận, ưu tiên T7 và T3: làm đề rồi chữa là cặp việc giúp Listening tăng nhiều nhất.</p>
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
    if (dow(s) !== 0) { active++; planned += list.filter(x => x.id !== 'block' && x.id !== 'talk' && !isBoost(x.id)).length; }
    list.forEach(x => { if (dset.has(x.id)) { if (dow(s) !== 0 && x.id !== 'block' && x.id !== 'talk' && !isBoost(x.id)) done++; if (x.id === 'block') extra++; if (mins[x.s] !== undefined) mins[x.s] += x.m; } });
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
  if (W.active && W.pct < 50) tip.push('Tuần sau chỉ giữ phần cam kết 35 phút mỗi ngày. Làm đều quan trọng hơn làm nhiều.');
  const tiredN = [...Array(7)].filter((_, i) => (S.days[addDays(mon, i)] || {}).tired).length;
  if (tiredN >= 3) tip.push(`Có ${tiredN} ngày mệt. Thử học vào buổi sáng, hoặc giảm thời gian học trong Cài đặt.`);
  if (known.length && known[0].gap > 0) tip.push(`Kỹ năng cần ưu tiên: ${SK[known[0].k]} (đang ${known[0].v.toFixed(1)}, mốc giai đoạn ${tg[known[0].k].toFixed(1)}).`);
  const wbk = weekBlocks(mon), btg = blockTarget(p);
  if (W.active >= 5 && wbk < btg) tip.push(`Tuần này làm ${wbk}/${btg} khối thêm. Các khối thêm là phần quyết định band, thử cố định giờ cho chúng (ví dụ 19:30 các ngày T3, T5, T6).`);
  const tot = Object.values(W.mins).reduce((a, b) => a + b, 0);
  if (tot >= 60 && (W.mins.L + W.mins.S) / tot < 0.5) tip.push('Nghe và Nói đang dưới một nửa thời gian học. Tuần sau ưu tiên các khối Listening và Speaking.');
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
Giữ cam kết ${W.days}/${W.active} ngày, hoàn thành ${W.pct}% việc cam kết, ${weekBlocks(mon)}/${blockTarget(p)} khối thêm, ${weekTalks(mon)}/6 buổi giao tiếp, ${Object.values(W.mins).reduce((a, b) => a + b, 0)} phút học (${Object.entries(W.mins).filter(([, v]) => v).map(([k, v]) => SK[k] + ' ' + v + "'").join(', ')}).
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
  <p class="mut">Việc cam kết: 1 phút = 1 XP, xong cả phần cam kết +10 XP. Ngày mệt: 5 XP mỗi việc. Ngày cày: 1 phút = 1 XP. Mỗi tuần được bỏ lỡ 1 ngày mà không mất chuỗi.</p>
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
  if (d.plan) { planTab = d.plan; render(); return; }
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
    try { const o = JSON.parse(decodeURIComponent(escape(atob($('#rs').value.trim())))); if (!o || !o.days || !o.start) throw 0; S = o; migrate(); save(); flash('Đã khôi phục tiến độ.'); render(); }
    catch { flash('Mã không đúng. Kiểm tra lại đã dán đủ chưa.'); }
  }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.open) { e.preventDefault(); e.target.click(); } });
document.addEventListener('change', e => {
  if (e.target.id === 'tired') { const day = S.days[viewDay] || (S.days[viewDay] = {done:[]}); day.tired = e.target.checked; if (day.tired) day.cay = false; save(); render(); }
  if (e.target.id === 'cay') { const day = S.days[viewDay] || (S.days[viewDay] = {done:[]}); day.cay = e.target.checked; if (day.cay && !day.boost) day.boost = boostPick(viewDay); save(); const y = window.scrollY; render(); window.scrollTo(0, y); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target.id;
  if (f === 'setup' || f === 'cfg') {
    S.start = $('#st').value || S.start; S.band = +$('#bd').value; S.mins = +$('#mn').value;
    if (f === 'setup') { S.setup = true; S.since = today(); migrate(); }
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
