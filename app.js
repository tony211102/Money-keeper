'use strict';
/* Money Keeper — quản lý chi tiêu cá nhân, dữ liệu lưu trên máy (localStorage). */

const KEY = 'mk-data-v1';
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const ym = d => d.slice(0, 7);
const fmt = n => Math.round(n || 0).toLocaleString('vi-VN') + ' ₫';
const fmtShort = n => {
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(1).replace('.0', '') + ' tỷ';
  if (a >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'tr';
  if (a >= 1e3) return Math.round(n / 1e3) + 'k';
  return String(Math.round(n));
};
const monthLabel = m => { const [y, mo] = m.split('-'); return `Tháng ${+mo}/${y}`; };
const addMonths = (m, k) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const dayVN = d => { const t = todayStr(); if (d === t) return 'Hôm nay'; const w = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][new Date(d + 'T00:00').getDay()]; return `${w}, ${d.slice(8)}/${d.slice(5, 7)}`; };
const dateVN = d => { const [y, m, dd] = d.split('-'); return `${dd}/${m}/${y}`; };

/* "45k" → 45000, "1tr2" → 1200000, "1.5tr" → 1500000, "45.000" → 45000 */
function parseAmount(s) {
  if (typeof s === 'number') return s;
  s = String(s || '').toLowerCase().replace(/\s|đ|₫|vnd/g, '');
  if (!s) return 0;
  let m = s.match(/^(\d+)(tr|m|triệu)(\d*)$/);
  if (m) return +m[1] * 1e6 + (m[3] ? +(m[3] + '00000').slice(0, 6) : 0);
  m = s.match(/^(\d+)(ty|tỷ|b)(\d*)$/);
  if (m) return +m[1] * 1e9 + (m[3] ? +(m[3] + '00000000').slice(0, 9) : 0);
  m = s.match(/^([\d.,]+)(k|n|nghìn|ngàn|tr|m|triệu|ty|tỷ|b)?$/);
  if (!m) return 0;
  let num = m[1];
  const mult = { k: 1e3, n: 1e3, 'nghìn': 1e3, 'ngàn': 1e3, tr: 1e6, m: 1e6, 'triệu': 1e6, ty: 1e9, 'tỷ': 1e9, b: 1e9 }[m[2]] || 1;
  if (mult > 1) num = num.replace(',', '.');            // 1,5tr hoặc 1.5tr
  else num = num.replace(/[.,]/g, '');                   // 45.000 hoặc 45,000
  return Math.round(parseFloat(num) * mult) || 0;
}

/* ---------- Dữ liệu mặc định ---------- */
const DEFAULT_CATS = [
  ['an', '🍜', 'Ăn uống', ['Đi chợ / siêu thị', 'Ăn ngoài', 'Cafe / đồ uống', 'Giao đồ ăn', 'Ăn vặt']],
  ['nha', '🏠', 'Nhà ở & hoá đơn', ['Tiền nhà', 'Điện', 'Nước', 'Internet', 'Gas', 'Sửa chữa nhà', 'Phí quản lý']],
  ['xe', '🛵', 'Xe cộ', ['Xăng dầu', 'Gửi xe', 'Bảo dưỡng / sửa xe', 'Bảo hiểm xe', 'Rửa xe', 'Phí đường / phạt']],
  ['dilai', '🚕', 'Đi lại', ['Grab / taxi', 'Xe buýt / tàu', 'Vé máy bay', 'Xe khách']],
  ['hoc', '📚', 'Học vấn', ['Học phí', 'Sách / tài liệu', 'Khoá học online', 'Hội nghị / hội thảo', 'Văn phòng phẩm', 'Thi cử / chứng chỉ']],
  ['suckhoe', '💊', 'Sức khoẻ', ['Khám bệnh', 'Thuốc', 'Bảo hiểm sức khoẻ', 'Gym / thể thao', 'Nha khoa']],
  ['giadinh', '🏡', 'Gia đình', ['Gửi bố mẹ', 'Con cái', 'Đồ gia dụng', 'Người giúp việc']],
  ['dulich', '✈️', 'Du lịch', ['Vé / di chuyển', 'Khách sạn', 'Ăn uống du lịch', 'Vé tham quan', 'Quà lưu niệm']],
  ['muasam', '🛍️', 'Mua sắm', ['Quần áo / giày dép', 'Đồ điện tử', 'Đồ dùng cá nhân', 'Nội thất', 'Mua online']],
  ['giaitri', '🎬', 'Giải trí', ['Phim / nhạc', 'Game', 'Sự kiện / concert', 'Sở thích']],
  ['so', '📱', 'Điện thoại & dịch vụ số', ['Cước điện thoại', 'Ứng dụng / phần mềm', 'Lưu trữ đám mây', 'AI / công cụ']],
  ['qua', '🎁', 'Quà tặng & hiếu hỉ', ['Đám cưới', 'Sinh nhật', 'Đám tang / thăm hỏi', 'Từ thiện', 'Lễ Tết']],
  ['lamdep', '💇', 'Làm đẹp', ['Cắt tóc', 'Mỹ phẩm', 'Spa / nail']],
  ['thucung', '🐾', 'Thú cưng', ['Thức ăn', 'Thú y', 'Phụ kiện']],
  ['congviec', '💼', 'Công việc', ['Đồng phục / dụng cụ', 'Tiếp khách', 'Phí nghề nghiệp']],
  ['phi', '🧾', 'Phí, thuế & nợ', ['Phí ngân hàng', 'Thuế', 'Trả lãi vay', 'Trả góp']],
  ['khac', '📦', 'Khác', []],
].map(([id, icon, name, subs]) => ({ id, icon, name, subs, kind: 'exp' }));
const DEFAULT_INC = [
  ['luong', '💰', 'Lương'], ['phucap', '🩺', 'Trực / phụ cấp'], ['thuong', '🎉', 'Thưởng'],
  ['lai', '📈', 'Lãi tiết kiệm / đầu tư'], ['duocho', '🎁', 'Được cho / tặng'], ['thukhac', '💵', 'Thu nhập khác'],
].map(([id, icon, name]) => ({ id, icon, name, subs: [], kind: 'inc' }));

const ACC_TYPES = { cash: ['💵', 'Tiền mặt'], bank: ['🏦', 'Ngân hàng'], ewallet: ['📲', 'Ví điện tử'], credit: ['💳', 'Thẻ tín dụng'] };
const ASSET_TYPES = {
  gold: ['🥇', 'Vàng'], fx: ['💱', 'Ngoại tệ'], stock: ['📊', 'Chứng khoán'], fund: ['🧺', 'Chứng chỉ quỹ'],
  crypto: ['🪙', 'Tiền mã hoá'], insurance: ['🛡️', 'Bảo hiểm tích luỹ'], lent: ['🤝', 'Cho người khác vay'],
  vehicle: ['🏍️', 'Xe cộ'], realestate: ['🏡', 'Bất động sản'], other: ['📦', 'Tài sản khác'],
  loan: ['📉', 'Khoản vay / nợ phải trả'],
};

function freshData() {
  return {
    v: 1,
    cats: [...DEFAULT_CATS, ...DEFAULT_INC].map(c => ({ ...c, subs: [...c.subs] })),
    accounts: [{ id: 'cash', name: 'Tiền mặt', type: 'cash', initial: 0 }],
    tx: [], subs: [], assets: [], savings: [],
    budget: { total: 0, byCat: {} },
    snapshots: {},
  };
}
let D;
try { D = JSON.parse(localStorage.getItem(KEY)) || freshData(); } catch { D = freshData(); }
D.savings = D.savings || [];
const save = () => localStorage.setItem(KEY, JSON.stringify(D));
if (navigator.storage?.persist) navigator.storage.persist();

/* ---------- Tính toán ---------- */
const cat = id => D.cats.find(c => c.id === id) || { icon: '❔', name: 'Không rõ', subs: [] };
const acc = id => D.accounts.find(a => a.id === id);
const accName = id => id?.startsWith('sav:') ? '🐷 Sổ ' + (D.savings.find(x => 'sav:' + x.id === id)?.bank || 'tiết kiệm') : acc(id)?.name || '';
function accBalance(a) {
  let b = +a.initial || 0;
  for (const t of D.tx) {
    if (t.type === 'exp' && t.acc === a.id) b -= t.amount;
    if (t.type === 'inc' && t.acc === a.id) b += t.amount;
    if (t.type === 'trf') { if (t.acc === a.id) b -= t.amount; if (t.to === a.id) b += t.amount; }
  }
  return b;
}
const monthTx = m => D.tx.filter(t => ym(t.date) === m);
const sumType = (list, type) => list.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
const subMonthly = s => s.cycle === 'year' ? s.amount / 12 : s.amount;
function netWorth() {
  const accs = D.accounts.reduce((s, a) => s + accBalance(a), 0);
  const assets = D.assets.reduce((s, a) => s + (a.type === 'loan' ? -a.value : +a.value), 0);
  const sav = D.savings.filter(x => !x.closed).reduce((s, x) => s + x.amount, 0);
  return { accs, assets, sav, total: accs + assets + sav };
}
function nextDate(d, cycle) {
  const [y, m, dd] = d.split('-').map(Number);
  const nd = cycle === 'year' ? new Date(y + 1, m - 1, dd) : new Date(y, m, dd);
  if (nd.getDate() !== dd) nd.setDate(0); // 31/1 + 1 tháng → 28/2
  return `${nd.getFullYear()}-${pad(nd.getMonth() + 1)}-${pad(nd.getDate())}`;
}
const daysUntil = d => Math.round((new Date(d + 'T00:00') - new Date(todayStr() + 'T00:00')) / 864e5);

/* Gói định kỳ tới hạn → tự ghi khoản chi và lùi ngày gia hạn */
function processSubs() {
  const today = todayStr(); let n = 0;
  for (const s of D.subs) {
    if (!s.active || !s.auto) continue;
    let guard = 0;
    while (s.next <= today && guard++ < 36) {
      D.tx.push({ id: uid(), type: 'exp', amount: s.amount, cat: s.cat || 'so', sub: '', note: s.name, purpose: 'Gói định kỳ', acc: s.acc || D.accounts[0]?.id, date: s.next, fromSub: s.id });
      s.next = nextDate(s.next, s.cycle); n++;
    }
  }
  D.snapshots[ym(today)] = netWorth().total;
  save();
  if (n) setTimeout(() => toast(`Đã tự ghi ${n} khoản phí định kỳ`), 400);
}

/* ---------- Giao diện chung ---------- */
let tab = 'home', curMonth = ym(todayStr()), txFilter = '';
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); }
function openSheet(html) { $('#sheet').innerHTML = emojify(html); $('#sheet').scrollTop = 0; document.body.classList.add('sheet-open'); }
function closeSheet() { document.body.classList.remove('sheet-open'); }
const sheetHead = (title, saveAct, saveLabel = 'Lưu') =>
  `<div class="sheet-head"><button data-act="close">Huỷ</button><b>${title}</b>${saveAct ? `<button class="save" data-act="${saveAct}">${saveLabel}</button>` : '<span style="width:40px"></span>'}</div>`;
const bar = (used, limit, c) => {
  const p = limit ? used / limit : 0;
  return `<div class="bar ${p >= 1 ? 'x' : p >= .8 ? 'w' : ''}"><i style="${c ? `--c:${c};` : ''}width:${Math.min(100, p * 100).toFixed(1)}%"></i></div>`;
};
/* Biểu tượng 3D (Fluent Emoji, MIT): thay emoji bằng ảnh, trừ trong <option>/<textarea> và thuộc tính */
const EMOJI = {"🍜": "steaming_bowl", "🏠": "house", "🛵": "motor_scooter", "🚕": "taxi", "📚": "books", "💊": "pill", "✈️": "airplane", "🛍️": "shopping_bags", "🎬": "clapper_board", "📱": "mobile_phone", "🎁": "wrapped_gift", "💇": "lipstick", "🐾": "paw_prints", "💼": "briefcase", "🧾": "receipt", "📦": "package", "💰": "money_bag", "🩺": "stethoscope", "🎉": "party_popper", "📈": "chart_increasing", "💵": "dollar_banknote", "🏦": "bank", "📲": "mobile_phone_with_arrow", "💳": "credit_card", "🥇": "1st_place_medal", "💱": "currency_exchange", "📊": "bar_chart", "🧺": "basket", "🪙": "coin", "🛡️": "shield", "🤝": "handshake", "🏍️": "motorcycle", "🏡": "house_with_garden", "📉": "chart_decreasing", "🐷": "pig_face", "🏷️": "label", "🐴": "horse_face", "🗓️": "spiral_calendar", "🗒️": "spiral_notepad", "💎": "gem_stone", "⚙️": "gear", "✨": "sparkles", "💦": "sweat_droplets", "😱": "face_screaming_in_fear", "🔍": "magnifying_glass_tilted_left", "📷": "camera_with_flash", "⬇️": "down_arrow", "⬆️": "up_arrow", "📄": "page_facing_up", "🗂️": "card_index_dividers", "⚠️": "warning", "🥕": "carrot", "⇄": "counterclockwise_arrows_button", "👨‍👩‍👧": "house_with_garden"};
const EMO_RE = new RegExp(Object.keys(EMOJI).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
function emojify(html) {
  let skip = 0;
  return html.split(/(<[^>]+>)/).map(seg => {
    if (seg[0] === '<') { if (/^<(option|textarea|title)\b/i.test(seg)) skip++; else if (/^<\/(option|textarea|title)>/i.test(seg)) skip--; return seg; }
    return skip ? seg : seg.replace(EMO_RE, ch => `<img class="e" src="icons/emoji/${EMOJI[ch]}.png" alt="${ch}">`);
  }).join('');
}
/* Màu các mệnh giá tiền polymer: 100k, 500k, 200k, 10k, 50k, 20k, 5k(…), xám */
const COLORS = ['#3d7cf0', '#f5a524', '#2fb38a', '#f06a7a', '#8b6cf0', '#38b6e0', '#ff8a4c', '#e563b4', '#5b8a3a', '#a07850', '#8091b2'];
const catColor = id => { const i = D.cats.findIndex(c => c.id === id); return i < 0 ? COLORS[10] : COLORS[i % 10]; };
const icoC = id => `style="--c:${catColor(id)}"`;
/* Hoa văn lượn sóng kiểu giấy bạc */
function guilloche() {
  let p = '';
  for (let k = 0; k < 16; k++) {
    let d = ''; const amp = 10 + k * 1.6, ph = k * .45, y0 = 20 + k * 9;
    for (let x = 0; x <= 400; x += 8) d += (x ? 'L' : 'M') + x + ',' + (y0 + amp * Math.sin(x / 38 + ph) * Math.cos(x / 97 - ph)).toFixed(1);
    p += `<path d="${d}"/>`;
  }
  return `<svg class="guil" viewBox="0 0 400 200" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-width=".8">${p}</svg>`;
}
const money = n => `${Math.round(n || 0).toLocaleString('vi-VN')}<small>₫</small>`;

function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#title').textContent = { home: 'Tổng quan', tx: 'Sổ chi tiêu', subs: 'Gói định kỳ', assets: 'Tài sản' }[tab];
  $('#view').innerHTML = emojify({ home: viewHome, tx: viewTx, subs: viewSubs, assets: viewAssets }[tab]());
  /* Chú ngựa đổi tâm trạng theo hạn mức */
  const lim = +D.budget.total, sp = sumType(monthTx(ym(todayStr())), 'exp'), r = lim ? sp / lim : 0;
  const mood = $('#mood'); const mf = r >= 1 ? 'face_screaming_in_fear' : r >= .8 ? 'sweat_droplets' : lim ? 'sparkles' : '';
  mood.hidden = !mf; if (mf) mood.src = `icons/emoji/${mf}.png`;
  $('#subtitle').textContent = { home: !lim ? 'Đặt hạn mức để ngựa nhắc bạn nhé' : r >= 1 ? 'Ối, vượt hạn mức rồi!' : r >= .8 ? 'Sắp chạm hạn mức, chậm lại nha' : 'Chi tiêu đang trong tầm kiểm soát',
    tx: 'Mọi khoản thu chi của bạn', subs: 'Các gói trả tiền định kỳ', assets: 'Tiền, tiết kiệm và tài sản' }[tab];
}
const monthNav = () => `<div class="month-nav"><button data-act="month" data-k="-1">‹</button><b>${monthLabel(curMonth)}</b><button data-act="month" data-k="1">›</button></div>`;

/* ---------- Tab Tổng quan ---------- */
function viewHome() {
  const list = monthTx(curMonth);
  const spent = sumType(list, 'exp'), income = sumType(list, 'inc');
  const limit = +D.budget.total || 0;
  const isNow = curMonth === ym(todayStr());
  const [y, m] = curMonth.split('-').map(Number);
  const dim = new Date(y, m, 0).getDate();
  const daysLeft = isNow ? dim - new Date().getDate() + 1 : 0;
  let h = monthNav();

  const p = limit ? spent / limit : 0, st = p >= 1 ? 'x' : p >= .8 ? 'w' : '';
  h += `<section class="note ${st}"><div class="seal"></div><img class="pet" src="icons/emoji/${st === 'x' ? 'money_with_wings' : st === 'w' ? 'coin' : 'money_bag'}.png" alt="">`;
  if (limit) {
    const left = limit - spent;
    h += `<div class="lbl">${left >= 0 ? (isNow ? 'Còn được tiêu tháng này' : 'Còn dư so với hạn mức') : 'Đã vượt hạn mức'}</div>
      <div class="val">${money(Math.abs(left))}</div>
      <div class="track"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div>
      <div class="foot"><span>Đã chi <b>${fmt(spent)}</b> / ${fmtShort(limit)}</span>${isNow && left > 0 ? `<span>~<b>${fmtShort(left / daysLeft)}</b>/ngày</span>` : ''}</div>`;
  } else h += `<div class="lbl">Đã chi trong ${isNow ? 'tháng này' : monthLabel(curMonth).toLowerCase()}</div><div class="val">${money(spent)}</div>
      <button class="set" data-act="budget">Đặt hạn mức chi tiêu tháng</button>`;
  h += `</section>`;
  h += `<div class="duo"><div><div class="s">Thu nhập</div><b class="pos">${fmt(income)}</b></div><div><div class="s">Thu trừ chi</div><b class="${income - spent < 0 ? 'bad' : ''}">${fmt(income - spent)}</b></div></div>`;

  // Biểu đồ tròn theo hạng mục
  const byCat = {};
  list.filter(t => t.type === 'exp').forEach(t => byCat[t.cat] = (byCat[t.cat] || 0) + t.amount);
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  h += `<h2>Chi theo hạng mục</h2><div class="card">`;
  if (!entries.length) h += `<div class="empty">Chưa có khoản chi nào trong tháng này.</div>`;
  else {
    const top = entries.slice(0, 8); const rest = entries.slice(8).reduce((s, e) => s + e[1], 0);
    if (rest) top.push(['__rest', rest]);
    const cols = top.map(e => catColor(e[0]));
    h += donut(top.map(e => e[1]), spent, cols);
    h += `<div class="legend">` + top.map(([id, v], i) => {
      const c = id === '__rest' ? { icon: '', name: 'Còn lại' } : cat(id);
      const lim = +D.budget.byCat[id] || 0;
      return `<span><i class="dot" style="background:${cols[i]}"></i>${c.icon} ${esc(c.name)}</span><span class="${lim && v > lim ? 'bad' : ''}">${fmt(v)} <span class="muted">${Math.round(v / spent * 100)}%</span></span>`;
    }).join('') + `</div>`;
  }
  h += `</div>`;

  // Hạn mức theo hạng mục
  const catLims = Object.entries(D.budget.byCat).filter(([, v]) => +v > 0);
  if (catLims.length) {
    h += `<h2>Hạn mức theo hạng mục</h2><div class="card">` + catLims.map(([id, lim]) => {
      const used = byCat[id] || 0; const c = cat(id);
      return `<div style="margin-bottom:8px"><div class="flex small"><span>${c.icon} ${esc(c.name)}</span><span class="${used > lim ? 'bad' : 'muted'}">${fmtShort(used)} / ${fmtShort(lim)}</span></div>${bar(used, +lim, catColor(id))}</div>`;
    }).join('') + `</div>`;
  }

  // 6 tháng gần nhất
  const months = Array.from({ length: 6 }, (_, i) => addMonths(curMonth, i - 5));
  h += `<h2>Thu – chi 6 tháng</h2><div class="card">${barChart(months.map(mm => { const l = monthTx(mm); return { label: 'T' + +mm.slice(5), exp: sumType(l, 'exp'), inc: sumType(l, 'inc') }; }), limit)}
    <div class="small muted" style="margin-top:6px"><i class="dot" style="background:var(--note)"></i>Chi <i class="dot" style="background:var(--teal);margin-left:10px"></i>Thu${limit ? ' <span style="margin-left:10px">┄ Hạn mức</span>' : ''}</div></div>`;

  // Sổ tiết kiệm sắp / đã đáo hạn
  const due = D.savings.filter(x => !x.closed && daysUntil(maturity(x)) <= 7);
  if (due.length) h += `<h2>Sổ tiết kiệm đáo hạn</h2><div class="list">` + due.map(savRow).join('') + `</div>`;

  // Gói sắp gia hạn
  const soon = D.subs.filter(s => s.active && daysUntil(s.next) <= 7).sort((a, b) => a.next.localeCompare(b.next));
  if (soon.length) h += `<h2>Sắp gia hạn (7 ngày)</h2><div class="list">` + soon.map(subRow).join('') + `</div>`;

  // Tài sản ròng
  const nw = netWorth();
  h += `<h2>Tài sản ròng</h2><div class="card" data-act="tab" data-tab="assets"><div class="big" style="font-size:26px">${fmt(nw.total)}</div>${lineChart()}</div>`;
  return h;
}

function donut(vals, total, cols) {
  const R = 52, C = 2 * Math.PI * R; let off = 0;
  const segs = vals.map((v, i) => { const len = v / total * C; const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${cols[i]}" stroke-width="18" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`; off += len; return s; }).join('');
  return `<svg viewBox="0 0 140 140" width="150" height="150" style="display:block;margin:0 auto">${segs}<text x="70" y="66" text-anchor="middle" style="font-size:11px">Tổng chi</text><text x="70" y="82" text-anchor="middle" style="font-size:14px;font-weight:700;fill:var(--ink)">${fmtShort(total)}</text></svg>`;
}
function barChart(data, limit) {
  const W = 320, H = 150, pb = 18, pt = 14;
  const max = Math.max(1, limit, ...data.map(d => Math.max(d.exp, d.inc)));
  const bw = W / data.length; const sc = v => (H - pb - pt) * v / max;
  let s = data.map((d, i) => {
    const x = i * bw + bw / 2;
    return `<rect x="${x - 15}" y="${H - pb - sc(d.exp)}" width="14" height="${sc(d.exp)}" rx="3" fill="var(--note)"/>
      <rect x="${x + 1}" y="${H - pb - sc(d.inc)}" width="14" height="${sc(d.inc)}" rx="3" fill="var(--teal)"/>
      <text x="${x}" y="${H - 4}" text-anchor="middle">${d.label}</text>
      ${d.exp ? `<text x="${x - 8}" y="${H - pb - sc(d.exp) - 3}" text-anchor="middle" style="font-size:8px">${fmtShort(d.exp)}</text>` : ''}`;
  }).join('');
  if (limit) s += `<line x1="0" x2="${W}" y1="${H - pb - sc(limit)}" y2="${H - pb - sc(limit)}" stroke="var(--brick)" stroke-dasharray="4 4" stroke-width="1"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%">${s}</svg>`;
}
function lineChart() {
  const pts = Object.entries(D.snapshots).sort().slice(-12);
  if (pts.length < 2) return `<div class="small muted">Biểu đồ tài sản theo tháng sẽ hiện khi có từ 2 tháng dữ liệu.</div>`;
  const W = 320, H = 90, vals = pts.map(p => p[1]); const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  const xy = pts.map((p, i) => [i * (W - 20) / (pts.length - 1) + 10, H - 18 - (p[1] - mn) / r * (H - 32)]);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%"><polyline fill="none" stroke="var(--note)" stroke-width="2" points="${xy.map(p => p.join(',')).join(' ')}"/>
    ${xy.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--note)"/><text x="${p[0]}" y="${H - 3}" text-anchor="middle">T${+pts[i][0].slice(5)}</text>`).join('')}</svg>`;
}

/* ---------- Tab Sổ chi tiêu ---------- */
function viewTx() {
  let list = monthTx(curMonth).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const q = txFilter.trim().toLowerCase();
  if (q) list = list.filter(t => [t.note, t.purpose, t.sub, cat(t.cat).name].join(' ').toLowerCase().includes(q));
  let h = monthNav() + `<label class="f" style="border-radius:12px;margin-bottom:12px"><input id="search" placeholder="🔍 Tìm theo ghi chú, hạng mục…" value="${esc(txFilter)}"></label>`;
  if (!list.length) return h + `<div class="empty">Chưa có giao dịch. Bấm nút <b>+</b> để ghi khoản đầu tiên.</div>`;
  const groups = {};
  list.forEach(t => (groups[t.date] = groups[t.date] || []).push(t));
  for (const [d, items] of Object.entries(groups)) {
    const day = sumType(items, 'exp');
    h += `<h2 class="flex day"><span>${dayVN(d)}</span><span>${day ? '−' + fmt(day) : ''}</span></h2><div class="list">` + items.map(txRow).join('') + `</div>`;
  }
  return h;
}
function txRow(t) {
  if (t.type === 'trf') {
    return `<div class="row" data-act="editTx" data-id="${t.id}"><div class="ico" style="--c:#7f8f88">⇄</div><div class="mid"><div class="t">Chuyển tiền</div><div class="s">${esc(accName(t.acc))} → ${esc(accName(t.to))}${t.note ? ' · ' + esc(t.note) : ''}</div></div><div class="amt muted">${fmt(t.amount)}</div></div>`;
  }
  const c = cat(t.cat);
  const sub = [t.sub, t.note, t.purpose && 'Mục đích: ' + t.purpose].filter(Boolean).map(esc).join(' · ');
  return `<div class="row" data-act="editTx" data-id="${t.id}"><div class="ico" ${icoC(t.cat)}>${c.icon}</div><div class="mid"><div class="t">${esc(c.name)}</div><div class="s">${sub || esc(accName(t.acc))}</div></div><div class="amt ${t.type === 'inc' ? 'pos' : 'neg'}">${t.type === 'inc' ? '+' : '−'}${fmt(t.amount)}</div></div>`;
}

/* ---------- Form giao dịch ---------- */
let form = {};
function openTx(id) {
  const t = id ? D.tx.find(x => x.id === id) : null;
  form = t ? { ...t } : { type: 'exp', amount: '', cat: '', sub: '', note: '', purpose: '', acc: D.accounts[0]?.id, to: D.accounts[1]?.id, date: todayStr() };
  drawTx();
}
function drawTx() {
  const f = form, isEdit = D.tx.some(x => x.id === f.id);
  const cats = D.cats.filter(c => c.kind === (f.type === 'inc' ? 'inc' : 'exp') && !c.hidden);
  const accOpts = sel => D.accounts.map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${ACC_TYPES[a.type]?.[0] || ''} ${esc(a.name)}</option>`).join('');
  let h = sheetHead(isEdit ? 'Sửa giao dịch' : 'Thêm giao dịch', 'saveTx');
  h += `<div class="seg">${[['exp', 'Chi tiêu'], ['inc', 'Thu nhập'], ['trf', 'Chuyển tiền']].map(([k, l]) => `<button data-act="txType" data-k="${k}" class="${f.type === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  h += `<div class="fields"><label class="f"><span>Số tiền (gõ 45k, 1tr2, 150000…)</span><input class="amount" id="f-amount" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(f.amount)}"></label>
    <label class="f"><span id="f-amt-preview">${f.amount ? fmt(parseAmount(f.amount)) : '&nbsp;'}</span></label></div>`;
  if (f.type !== 'trf') {
    h += `<div class="small muted" style="margin:0 4px">Hạng mục</div><div class="chips">` + cats.map(c => `<button class="chip ${f.cat === c.id ? 'on' : ''}" ${icoC(c.id)} data-act="pickCat" data-id="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('') + `</div>`;
    const c = cats.find(x => x.id === f.cat);
    if (c?.subs.length) h += `<div class="small muted" style="margin:0 4px">Chi tiết</div><div class="chips">` + c.subs.map(s => `<button class="chip ${f.sub === s ? 'on' : ''}" data-act="pickSub" data-v="${esc(s)}">${esc(s)}</button>`).join('') + `</div>`;
  }
  h += `<div class="fields">`;
  if (f.type === 'trf') h += `<label class="f"><span>Từ tài khoản</span><select id="f-acc">${accOpts(f.acc)}</select></label><label class="f"><span>Đến tài khoản</span><select id="f-to">${accOpts(f.to)}</select></label>`;
  else h += `<label class="f"><span>${f.type === 'inc' ? 'Nhận vào' : 'Trả bằng'}</span><select id="f-acc">${accOpts(f.acc)}</select></label>`;
  h += `<label class="f"><span>Ngày</span><input type="date" id="f-date" value="${f.date}"></label>
    <label class="f"><span>Ghi chú (mua gì, ở đâu)</span><input id="f-note" value="${esc(f.note)}" placeholder="VD: Phở Thìn, Circle K…"></label>`;
  if (f.type === 'exp') h += `<label class="f"><span>Mục đích</span><input id="f-purpose" value="${esc(f.purpose)}" placeholder="VD: ăn trưa đi trực, quà sinh nhật mẹ…"></label>`;
  h += `</div>`;
  if (f.type === 'exp' && !isEdit) h += `<button class="btn" data-act="billPaste">📷 Lấy số tiền từ ảnh hoá đơn</button>`;
  if (isEdit) h += `<button class="btn danger" data-act="delTx">Xoá giao dịch</button>`;
  openSheet(h);
}
function readTxForm() {
  form.amount = $('#f-amount')?.value ?? form.amount;
  for (const k of ['acc', 'to', 'date', 'note', 'purpose']) { const el = $('#f-' + k); if (el) form[k] = el.value; }
}

/* Hoá đơn: dùng Văn bản trực tiếp của iPhone để sao chép chữ trên ảnh rồi dán vào đây */
function openBill() {
  readTxForm();
  openSheet(sheetHead('Đọc hoá đơn', 'parseBill', 'Lấy số') + `
    <div class="hint"><b>Cách làm trên iPhone:</b><br>1. Mở ảnh hoá đơn trong app Ảnh (hoặc mở Camera hướng vào bill).<br>2. Chạm biểu tượng <b>Văn bản trực tiếp</b> (ô vuông có dòng chữ) ở góc ảnh → <b>Chọn tất cả</b> → <b>Sao chép</b>.<br>3. Quay lại đây, chạm vào ô bên dưới → <b>Dán</b>.</div>
    <div class="fields"><label class="f"><span>Chữ trên hoá đơn</span><textarea id="bill-text" rows="9" placeholder="Dán chữ vào đây…"></textarea></label></div>
    <div class="hint">App sẽ tìm dòng "Tổng cộng / Thanh toán / Total" để lấy số tiền, và lấy dòng đầu làm tên cửa hàng. Bạn kiểm tra lại trước khi lưu.</div>`);
}
function parseBill(text) {
  const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean);
  const numsIn = l => (l.match(/\d{1,3}(?:[.,\s]\d{3})+|\d{4,}/g) || []).map(n => +n.replace(/[.,\s]/g, '')).filter(n => n >= 1000 && n < 1e10);
  const KEYS = /(t[ôo]ng\s*(c[ôo]ng|ti[ềe]n|thanh\s*to[áa]n)?|th[àa]nh\s*ti[ềe]n|thanh\s*to[áa]n|ph[ảa]i\s*tr[ảa]|total|amount\s*due|grand\s*total|c[ầa]n\s*tr[ảa])/i;
  let amount = 0;
  for (let i = lines.length - 1; i >= 0 && !amount; i--) {
    if (!KEYS.test(lines[i]) || /t[ạa]m\s*t[íi]nh|subtotal|ti[ềe]n\s*kh[áa]ch\s*đ[ưu]a|ti[ềe]n\s*th[ốo]i|change|cash/i.test(lines[i])) continue;
    const own = numsIn(lines[i]);
    const n = own.length ? own : numsIn(lines[i + 1] || '');   // số có thể nằm ở dòng kế tiếp
    if (n.length) amount = n[n.length - 1];
  }
  if (!amount) amount = Math.max(0, ...lines.flatMap(numsIn));
  const store = lines.find(l => /[a-zA-ZÀ-ỹ]{3,}/.test(l) && !/h[óo]a\s*đ[ơo]n|receipt|invoice/i.test(l)) || '';
  return { amount, store: store.slice(0, 40) };
}

/* ---------- Tab Định kỳ ---------- */
function subRow(s) {
  const d = daysUntil(s.next);
  const when = !s.active ? 'Đã tạm dừng' : d < 0 ? `Quá hạn ${-d} ngày` : d === 0 ? 'Gia hạn hôm nay' : `Gia hạn ${dateVN(s.next)} (còn ${d} ngày)`;
  return `<div class="row" data-act="editSub" data-id="${s.id}"><div class="ico" ${icoC(s.cat)}>${cat(s.cat).icon}</div><div class="mid"><div class="t">${esc(s.name)}${s.auto ? '' : '<span class="tag">nhắc</span>'}</div><div class="s ${s.active && d <= 3 ? 'warn' : ''}">${when}</div></div>
    <div class="amt">${fmt(s.amount)}<div class="s">/${s.cycle === 'year' ? 'năm' : 'tháng'}</div></div></div>`;
}
function viewSubs() {
  const act = D.subs.filter(s => s.active);
  const perM = act.reduce((s, x) => s + subMonthly(x), 0);
  let h = `<div class="card"><div class="small muted">Chi phí định kỳ quy ra mỗi tháng</div><div class="big">${fmt(perM)}</div><div class="small muted">≈ ${fmt(perM * 12)} mỗi năm · ${act.length} gói đang dùng</div></div>`;
  h += `<button class="btn primary" data-act="addSub">+ Thêm gói đăng ký</button>`;
  const sorted = [...D.subs].sort((a, b) => (b.active - a.active) || a.next.localeCompare(b.next));
  h += sorted.length ? `<div class="list">${sorted.map(subRow).join('')}</div>` : `<div class="empty">Thêm các gói như Spotify, iCloud, YouTube Premium, ChatGPT/Claude, gym, bảo hiểm… để app tự nhắc và tự trừ vào ngân sách.</div>`;
  h += `<div class="hint" style="margin-top:12px">Gói ở chế độ <b>tự ghi</b>: đến ngày gia hạn app tự thêm một khoản chi. Gói có nhãn <b>nhắc</b>: chỉ hiện nhắc nhở, bạn tự ghi.</div>`;
  return h;
}
function openSub(id) {
  const s = id ? D.subs.find(x => x.id === id) : { name: '', amount: '', cycle: 'month', next: todayStr(), cat: 'so', acc: D.accounts[0]?.id, active: true, auto: true };
  const expCats = D.cats.filter(c => c.kind === 'exp');
  openSheet(sheetHead(id ? 'Sửa gói' : 'Gói đăng ký mới', 'saveSub') + `<input type="hidden" id="s-id" value="${id || ''}">
    <div class="fields"><label class="f"><span>Tên gói</span><input id="s-name" value="${esc(s.name)}" placeholder="VD: iCloud 200GB"></label>
    <label class="f"><span>Số tiền mỗi kỳ</span><input id="s-amount" inputmode="decimal" value="${esc(s.amount)}" placeholder="VD: 59k"></label>
    <label class="f"><span>Chu kỳ</span><select id="s-cycle"><option value="month" ${s.cycle === 'month' ? 'selected' : ''}>Hằng tháng</option><option value="year" ${s.cycle === 'year' ? 'selected' : ''}>Hằng năm</option></select></label>
    <label class="f"><span>Ngày gia hạn kế tiếp</span><input type="date" id="s-next" value="${s.next}"></label>
    <label class="f"><span>Hạng mục</span><select id="s-cat">${expCats.map(c => `<option value="${c.id}" ${c.id === s.cat ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('')}</select></label>
    <label class="f"><span>Trả bằng</span><select id="s-acc">${D.accounts.map(a => `<option value="${a.id}" ${a.id === s.acc ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
    <label class="f"><span>Khi tới hạn</span><select id="s-auto"><option value="1" ${s.auto ? 'selected' : ''}>Tự ghi khoản chi</option><option value="0" ${!s.auto ? 'selected' : ''}>Chỉ nhắc</option></select></label>
    <label class="f"><span>Trạng thái</span><select id="s-active"><option value="1" ${s.active ? 'selected' : ''}>Đang dùng</option><option value="0" ${!s.active ? 'selected' : ''}>Tạm dừng / đã huỷ</option></select></label></div>
    ${id && !s.auto && s.active ? `<button class="btn" data-act="paySub" data-id="${id}">Ghi khoản chi kỳ này & lùi ngày gia hạn</button>` : ''}
    ${id ? `<button class="btn danger" data-act="delSub" data-id="${id}">Xoá gói</button>` : ''}`);
}

/* ---------- Tab Tài sản ---------- */
function viewAssets() {
  const nw = netWorth();
  let h = `<div class="card"><div class="small muted">Tài sản ròng (tài sản − nợ)</div><div class="big">${fmt(nw.total)}</div>
    <div class="small muted">Tài khoản ${fmt(nw.accs)} · Tiết kiệm ${fmt(nw.sav)} · Khác ${fmt(nw.assets)}</div></div>`;
  h += `<h2 class="flex"><span>Tiền & tài khoản</span><a data-act="addAcc" style="color:var(--note);text-transform:none;font-size:15px">+ Thêm</a></h2><div class="list">` +
    D.accounts.map(a => { const b = accBalance(a); return `<div class="row" data-act="editAcc" data-id="${a.id}"><div class="ico">${ACC_TYPES[a.type]?.[0]}</div><div class="mid"><div class="t">${esc(a.name)}</div><div class="s">${ACC_TYPES[a.type]?.[1]}</div></div><div class="amt ${b < 0 ? 'bad' : ''}">${fmt(b)}</div></div>`; }).join('') + `</div>`;
  h += `<h2 class="flex"><span>Tài sản khác & khoản nợ</span><a data-act="addAsset" style="color:var(--note);text-transform:none;font-size:15px">+ Thêm</a></h2>`;
  h += D.assets.length ? `<div class="list">` + D.assets.map(a => `<div class="row" data-act="editAsset" data-id="${a.id}"><div class="ico">${ASSET_TYPES[a.type]?.[0]}</div><div class="mid"><div class="t">${esc(a.name)}</div><div class="s">${ASSET_TYPES[a.type]?.[1]}${a.note ? ' · ' + esc(a.note) : ''}</div></div><div class="amt ${a.type === 'loan' ? 'bad' : ''}">${a.type === 'loan' ? '−' : ''}${fmt(a.value)}</div></div>`).join('') + `</div>`
    : `<div class="empty">Thêm vàng, ngoại tệ, chứng khoán, quỹ, xe, tiền cho mượn, khoản vay… Giá trị bạn tự cập nhật khi thay đổi.</div>`;
  const open = D.savings.filter(x => !x.closed).sort((a, b) => maturity(a).localeCompare(maturity(b)));
  const totInt = open.reduce((s, x) => s + interestAt(x), 0);
  h += `<h2 class="flex"><span>Sổ tiết kiệm</span><a data-act="addSav" style="color:var(--note);text-transform:none;font-size:15px">+ Thêm</a></h2>`;
  h += open.length ? `<div class="list">${open.map(savRow).join('')}</div><div class="hint">Tổng gốc ${fmt(open.reduce((s, x) => s + x.amount, 0))} · lãi dự kiến khi đáo hạn ${fmt(totInt)}</div>`
    : `<div class="empty">Chưa có sổ tiết kiệm. Thêm sổ để app tính lãi và nhắc ngày đáo hạn.</div>`;
  h += `<button class="btn" data-act="rates">📊 So sánh lãi suất các ngân hàng</button>`;
  const closed = D.savings.filter(x => x.closed);
  if (closed.length) h += `<h2>Sổ đã tất toán</h2><div class="list">${closed.map(savRow).join('')}</div>`;
  return h;
}
function openAcc(id) {
  const a = id ? acc(id) : { name: '', type: 'bank', initial: '' };
  const cur = id ? accBalance(a) : '';
  openSheet(sheetHead(id ? 'Sửa tài khoản' : 'Tài khoản mới', 'saveAcc') + `<input type="hidden" id="a-id" value="${id || ''}">
    <div class="fields"><label class="f"><span>Tên</span><input id="a-name" value="${esc(a.name)}" placeholder="VD: Vietcombank, MoMo…"></label>
    <label class="f"><span>Loại</span><select id="a-type">${Object.entries(ACC_TYPES).map(([k, [i, l]]) => `<option value="${k}" ${k === a.type ? 'selected' : ''}>${i} ${l}</option>`).join('')}</select></label>
    <label class="f"><span>Số dư hiện tại</span><input id="a-bal" inputmode="decimal" value="${cur === '' ? '' : cur}" placeholder="0"></label></div>
    <div class="hint">Sửa số dư hiện tại để khớp với app ngân hàng; lịch sử giao dịch vẫn giữ nguyên. Thẻ tín dụng: nhập số âm nếu đang nợ.</div>
    ${id && D.accounts.length > 1 ? `<button class="btn danger" data-act="delAcc" data-id="${id}">Xoá tài khoản</button>` : ''}`);
}
function openAsset(id) {
  const a = id ? D.assets.find(x => x.id === id) : { name: '', type: 'gold', value: '', note: '' };
  openSheet(sheetHead(id ? 'Sửa tài sản' : 'Tài sản / khoản nợ mới', 'saveAsset') + `<input type="hidden" id="as-id" value="${id || ''}">
    <div class="fields"><label class="f"><span>Loại</span><select id="as-type">${Object.entries(ASSET_TYPES).map(([k, [i, l]]) => `<option value="${k}" ${k === a.type ? 'selected' : ''}>${i} ${l}</option>`).join('')}</select></label>
    <label class="f"><span>Tên</span><input id="as-name" value="${esc(a.name)}" placeholder="VD: 2 chỉ nhẫn 9999, 100 USD…"></label>
    <label class="f"><span>Giá trị hiện tại (VND)</span><input id="as-value" inputmode="decimal" value="${esc(a.value)}" placeholder="VD: 15tr"></label>
    <label class="f"><span>Ghi chú</span><input id="as-note" value="${esc(a.note)}" placeholder="VD: mua 03/2025 giá 8,2tr/chỉ"></label></div>
    ${id ? `<button class="btn danger" data-act="delAsset" data-id="${id}">Xoá</button>` : ''}`);
}

/* ---------- Sổ tiết kiệm ---------- */
function addM(d, k) {
  const [y, m, dd] = d.split('-').map(Number); const nd = new Date(y, m - 1 + k, dd);
  if (nd.getDate() !== dd) nd.setDate(0);
  return `${nd.getFullYear()}-${pad(nd.getMonth() + 1)}-${pad(nd.getDate())}`;
}
const maturity = s => addM(s.start, +s.term);
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 864e5);
/* Lãi đơn theo số ngày thực tế / 365 — cách tính phổ biến của ngân hàng VN */
const interestAt = s => s.amount * s.rate / 100 * daysBetween(s.start, maturity(s)) / 365;
function savRow(s) {
  const m = maturity(s), d = daysUntil(m);
  const when = s.closed ? `Tất toán ${dateVN(s.closedAt || m)}` : d < 0 ? `Đã đáo hạn ${-d} ngày — cần xử lý` : d === 0 ? 'Đáo hạn hôm nay' : `Đáo hạn ${dateVN(m)} (còn ${d} ngày)`;
  return `<div class="row" data-act="editSav" data-id="${s.id}"><div class="ico" style="--c:#b8862a">🐷</div><div class="mid"><div class="t">${esc(s.bank)}</div><div class="s">${s.term} tháng · ${s.rate}%/năm</div><div class="s ${!s.closed && d <= 7 ? 'warn' : ''}">${when}</div></div>
    <div class="amt ${s.closed ? 'muted' : ''}">${fmt(s.amount)}<div class="s pos">+${fmtShort(s.closed ? s.interestPaid || 0 : interestAt(s))}</div></div></div>`;
}
let RATES = null;
fetch('rates.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { RATES = j; }).catch(() => {});
const rateFor = (bank, term) => RATES?.banks.find(b => b.bank.toLowerCase() === String(bank).trim().toLowerCase())?.rates[term];

function openSav(id) {
  const s = id ? D.savings.find(x => x.id === id) : { bank: '', amount: '', rate: '', term: 12, start: todayStr(), payout: 'end', rollover: 'none', note: '', from: '' };
  const banks = (RATES?.banks || []).map(b => `<option value="${esc(b.bank)}">`).join('');
  let h = sheetHead(id ? 'Sổ tiết kiệm' : 'Sổ tiết kiệm mới', s.closed ? '' : 'saveSav') + `<input type="hidden" id="v-id" value="${id || ''}">
    <div class="fields"><label class="f"><span>Ngân hàng</span><input id="v-bank" list="bank-list" value="${esc(s.bank)}" placeholder="VD: Techcombank"><datalist id="bank-list">${banks}</datalist></label>
    <label class="f"><span>Số tiền gửi</span><input id="v-amount" inputmode="decimal" value="${esc(s.amount)}" placeholder="VD: 50tr"></label>
    <label class="f"><span>Kỳ hạn</span><select id="v-term">${[1, 2, 3, 6, 9, 12, 13, 15, 18, 24, 36].map(t => `<option value="${t}" ${+s.term === t ? 'selected' : ''}>${t} tháng</option>`).join('')}</select></label>
    <label class="f"><span>Lãi suất (%/năm) <a data-act="suggestRate" style="color:var(--note)">· lấy từ bảng</a></span><input id="v-rate" inputmode="decimal" value="${esc(s.rate)}" placeholder="VD: 6.9"></label>
    <label class="f"><span>Ngày gửi</span><input type="date" id="v-start" value="${s.start}"></label>
    <label class="f"><span>Nhận lãi</span><select id="v-payout"><option value="end">Cuối kỳ</option><option value="monthly" ${s.payout === 'monthly' ? 'selected' : ''}>Hằng tháng</option></select></label>
    <label class="f"><span>Khi đáo hạn</span><select id="v-rollover">${[['none', 'Không tự tái tục'], ['principal', 'Tái tục gốc, rút lãi'], ['all', 'Tái tục cả gốc và lãi']].map(([k, l]) => `<option value="${k}" ${s.rollover === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
  if (!id) h += `<label class="f"><span>Tiền lấy từ</span><select id="v-from"><option value="">Không trừ tài khoản nào (sổ đã có sẵn)</option>${D.accounts.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label>`;
  h += `<label class="f"><span>Ghi chú</span><input id="v-note" value="${esc(s.note)}" placeholder="VD: số sổ, gửi online qua app"></label></div>`;
  h += `<div class="card small" id="v-calc"></div>`;
  if (id && !s.closed) h += `<button class="btn primary" data-act="settleSav" data-id="${id}">Tất toán / đáo hạn sổ này</button>`;
  if (id) h += `<button class="btn danger" data-act="delSav" data-id="${id}">Xoá sổ (không ghi giao dịch)</button>`;
  openSheet(h); calcSav();
}
function calcSav() {
  const box = $('#v-calc'); if (!box) return;
  const s = { amount: parseAmount(val('v-amount')), rate: parseFloat(String(val('v-rate')).replace(',', '.')) || 0, term: +val('v-term'), start: val('v-start') || todayStr() };
  if (!s.amount || !s.rate) { box.innerHTML = '<span class="muted">Nhập số tiền và lãi suất để xem tiền lãi dự kiến.</span>'; return; }
  const i = interestAt(s);
  box.innerHTML = `<div class="flex"><span>Ngày đáo hạn</span><b>${dateVN(maturity(s))}</b></div>
    <div class="flex"><span>Lãi dự kiến cả kỳ</span><b class="pos">${fmt(i)}</b></div>
    ${val('v-payout') === 'monthly' ? `<div class="flex"><span>Mỗi tháng nhận khoảng</span><b>${fmt(s.amount * s.rate / 100 / 12)}</b></div>` : ''}
    <div class="flex"><span>Nhận về khi đáo hạn</span><b>${fmt(s.amount + i)}</b></div>
    <div class="muted" style="margin-top:4px">Ước tính lãi đơn theo ngày thực tế/365. Lãi nhận hằng tháng thường thấp hơn lãi cuối kỳ một chút. Rút trước hạn thường chỉ được lãi không kỳ hạn.</div>`;
}
function openRates(term = 12) {
  if (!RATES) return toast('Chưa tải được bảng lãi suất, thử lại khi có mạng');
  const mine = new Set(D.savings.filter(x => !x.closed).map(x => x.bank.toLowerCase()));
  const list = RATES.banks.filter(b => b.rates[term] != null).sort((a, b) => b.rates[term] - a.rates[term]);
  const max = list[0]?.rates[term] || 1;
  openSheet(sheetHead('Lãi suất tiết kiệm') + `<div class="hint">${esc(RATES.kind)}<br>Cập nhật <b>${dateVN(RATES.updated)}</b> · Nguồn: ${esc(RATES.source)}</div>
    <div class="chips">${RATES.terms.map(t => `<button class="chip ${t === term ? 'on' : ''}" data-act="ratesTerm" data-k="${t}">${t} tháng</button>`).join('')}</div>
    <div class="list">${list.map((b, i) => `<div class="row"><div class="ico" style="font-size:13px">${i + 1}</div><div class="mid"><div class="t">${esc(b.bank)}${mine.has(b.bank.toLowerCase()) ? '<span class="tag">sổ của bạn</span>' : ''}</div><div class="bar" style="margin:4px 0 0"><i style="width:${(b.rates[term] / max * 100).toFixed(0)}%"></i></div></div><div class="amt"><b>${b.rates[term].toFixed(2)}%</b></div></div>`).join('')}</div>
    <div class="hint" style="margin-top:10px">⚠️ ${esc(RATES.note)} Lãi tại quầy thường thấp hơn gửi online. Muốn cập nhật bảng, nhắn Claude "cập nhật lãi suất".</div>`);
}

/* ---------- Cài đặt ---------- */
function openSettings() {
  openSheet(sheetHead('Cài đặt') + `
    <button class="btn" data-act="budget">💰 Hạn mức chi tiêu tháng</button>
    <button class="btn" data-act="cats">🗂️ Quản lý hạng mục</button>
    <h2>Sao lưu</h2>
    <button class="btn" data-act="export">⬇️ Xuất file sao lưu (.json)</button>
    <button class="btn" data-act="import">⬆️ Nhập lại từ file sao lưu</button>
    <button class="btn" data-act="csv">📄 Xuất giao dịch ra CSV (mở bằng Excel/Numbers)</button>
    <div class="hint">Dữ liệu chỉ nằm trên iPhone này. Hãy xuất sao lưu định kỳ (ví dụ đầu mỗi tháng) và lưu vào iCloud Drive. Nếu xoá app khỏi màn hình chính, dữ liệu sẽ mất.</div>
    <h2>Khác</h2>
    <button class="btn danger" data-act="reset">Xoá toàn bộ dữ liệu</button>
    <div class="hint" style="text-align:center">Money Keeper · bản 1.3</div>`);
}
function openBudget() {
  const exp = D.cats.filter(c => c.kind === 'exp' && !c.hidden);
  openSheet(sheetHead('Hạn mức tháng', 'saveBudget') + `
    <div class="fields"><label class="f"><span>Tổng chi tối đa mỗi tháng</span><input id="b-total" class="amount" inputmode="decimal" value="${D.budget.total || ''}" placeholder="VD: 8tr"></label></div>
    <h2>Theo hạng mục (để trống nếu không cần)</h2>
    <div class="fields">${exp.map(c => `<label class="f"><span>${c.icon} ${esc(c.name)}</span><input data-bcat="${c.id}" inputmode="decimal" value="${D.budget.byCat[c.id] || ''}" placeholder="—"></label>`).join('')}</div>`);
}
function openCats(kind = 'exp') {
  const list = D.cats.filter(c => c.kind === kind);
  openSheet(sheetHead('Hạng mục') + `<div class="seg">${[['exp', 'Chi tiêu'], ['inc', 'Thu nhập']].map(([k, l]) => `<button data-act="catsKind" data-k="${k}" class="${k === kind ? 'on' : ''}">${l}</button>`).join('')}</div>
    <button class="btn primary" data-act="editCat" data-kind="${kind}">+ Thêm hạng mục</button>
    <div class="list">${list.map(c => `<div class="row" data-act="editCat" data-id="${c.id}"><div class="ico" ${icoC(c.id)}>${c.icon}</div><div class="mid"><div class="t">${esc(c.name)}${c.hidden ? '<span class="tag">ẩn</span>' : ''}</div><div class="s">${c.subs.map(esc).join(', ') || '—'}</div></div><div class="muted">›</div></div>`).join('')}</div>`);
}
function openCat(id, kind) {
  const c = id ? cat(id) : { icon: '🏷️', name: '', subs: [], kind, hidden: false };
  openSheet(sheetHead(id ? 'Sửa hạng mục' : 'Hạng mục mới', 'saveCat') + `<input type="hidden" id="c-id" value="${id || ''}"><input type="hidden" id="c-kind" value="${c.kind}">
    <div class="fields"><label class="f"><span>Biểu tượng (emoji)</span><input id="c-icon" value="${esc(c.icon)}"></label>
    <label class="f"><span>Tên</span><input id="c-name" value="${esc(c.name)}"></label>
    <label class="f"><span>Mục con (mỗi dòng một mục)</span><textarea id="c-subs" rows="6">${esc(c.subs.join('\n'))}</textarea></label>
    <label class="f"><span>Hiển thị</span><select id="c-hidden"><option value="0">Hiện khi ghi giao dịch</option><option value="1" ${c.hidden ? 'selected' : ''}>Ẩn đi</option></select></label></div>
    <div class="hint">Hạng mục đã có giao dịch thì nên ẩn thay vì xoá.</div>
    ${id ? `<button class="btn danger" data-act="delCat" data-id="${id}">Xoá hạng mục</button>` : ''}`);
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- Xử lý thao tác ---------- */
const val = id => $('#' + id)?.value.trim();
const actions = {
  close: closeSheet,
  tab: el => { tab = el.dataset.tab; closeSheet(); render(); window.scrollTo(0, 0); },
  month: el => { curMonth = addMonths(curMonth, +el.dataset.k); render(); },
  settings: openSettings,
  addTx: () => openTx(),
  editTx: el => openTx(el.dataset.id),
  txType: el => { readTxForm(); form.type = el.dataset.k; form.cat = ''; form.sub = ''; drawTx(); },
  pickCat: el => { readTxForm(); form.cat = el.dataset.id; form.sub = ''; drawTx(); },
  pickSub: el => { readTxForm(); form.sub = form.sub === el.dataset.v ? '' : el.dataset.v; drawTx(); },
  billPaste: openBill,
  parseBill: () => {
    const r = parseBill($('#bill-text').value);
    if (!r.amount) { toast('Không tìm thấy số tiền, bạn nhập tay nhé'); }
    if (r.amount) form.amount = String(r.amount);
    if (r.store && !form.note) form.note = r.store;
    drawTx();
  },
  saveTx: () => {
    readTxForm();
    const amount = parseAmount(form.amount);
    if (!amount) return toast('Nhập số tiền');
    if (form.type !== 'trf' && !form.cat) return toast('Chọn hạng mục');
    if (form.type === 'trf' && form.acc === form.to) return toast('Chọn hai tài khoản khác nhau');
    const t = { id: form.id || uid(), type: form.type, amount, cat: form.type === 'trf' ? '' : form.cat, sub: form.sub || '', note: form.note || '', purpose: form.type === 'exp' ? form.purpose || '' : '', acc: form.acc, date: form.date || todayStr() };
    if (form.type === 'trf') t.to = form.to;
    if (form.fromSub) t.fromSub = form.fromSub;
    const i = D.tx.findIndex(x => x.id === t.id);
    if (i >= 0) D.tx[i] = t; else D.tx.push(t);
    save(); closeSheet(); curMonth = ym(t.date); render();
    const limit = +D.budget.total;
    if (t.type === 'exp' && limit) {
      const spent = sumType(monthTx(ym(t.date)), 'exp');
      if (spent > limit) toast(`⚠️ Đã vượt hạn mức tháng ${fmt(spent - limit)}`);
      else if (spent >= .8 * limit) toast(`Đã dùng ${Math.round(spent / limit * 100)}% hạn mức tháng`);
      else toast('Đã lưu');
    } else toast('Đã lưu');
  },
  delTx: () => { if (!confirm('Xoá giao dịch này?')) return; D.tx = D.tx.filter(x => x.id !== form.id); save(); closeSheet(); render(); },
  addSub: () => openSub(),
  editSub: el => openSub(el.dataset.id),
  saveSub: () => {
    const id = val('s-id'); const amount = parseAmount(val('s-amount'));
    if (!val('s-name') || !amount) return toast('Nhập tên và số tiền');
    const s = { id: id || uid(), name: val('s-name'), amount, cycle: val('s-cycle'), next: val('s-next') || todayStr(), cat: val('s-cat'), acc: val('s-acc'), auto: val('s-auto') === '1', active: val('s-active') === '1' };
    const i = D.subs.findIndex(x => x.id === s.id);
    if (i >= 0) D.subs[i] = s; else D.subs.push(s);
    processSubs(); closeSheet(); render(); toast('Đã lưu');
  },
  paySub: el => {
    const s = D.subs.find(x => x.id === el.dataset.id);
    D.tx.push({ id: uid(), type: 'exp', amount: s.amount, cat: s.cat, sub: '', note: s.name, purpose: 'Gói định kỳ', acc: s.acc, date: todayStr(), fromSub: s.id });
    s.next = nextDate(s.next, s.cycle); save(); closeSheet(); render(); toast('Đã ghi khoản chi');
  },
  delSub: el => { if (!confirm('Xoá gói này? (Các khoản chi đã ghi vẫn giữ)')) return; D.subs = D.subs.filter(x => x.id !== el.dataset.id); save(); closeSheet(); render(); },
  addAcc: () => openAcc(),
  editAcc: el => openAcc(el.dataset.id),
  saveAcc: () => {
    const id = val('a-id'); if (!val('a-name')) return toast('Nhập tên');
    const raw = val('a-bal'); const neg = raw.startsWith('-'); const bal = parseAmount(raw.replace('-', '')) * (neg ? -1 : 1);
    let a = id ? acc(id) : null;
    if (!a) { a = { id: uid(), initial: 0 }; D.accounts.push(a); }
    a.name = val('a-name'); a.type = val('a-type');
    a.initial = (+a.initial || 0) + (bal - accBalance(a));
    processSubs(); closeSheet(); render(); toast('Đã lưu');
  },
  delAcc: el => {
    const id = el.dataset.id;
    if (D.tx.some(t => t.acc === id || t.to === id)) return alert('Tài khoản này đã có giao dịch, không xoá được. Bạn có thể đổi tên hoặc đặt số dư về 0.');
    if (!confirm('Xoá tài khoản?')) return;
    D.accounts = D.accounts.filter(a => a.id !== id); save(); closeSheet(); render();
  },
  addAsset: () => openAsset(),
  editAsset: el => openAsset(el.dataset.id),
  saveAsset: () => {
    const id = val('as-id'); const value = parseAmount(val('as-value'));
    if (!val('as-name')) return toast('Nhập tên');
    const a = { id: id || uid(), type: val('as-type'), name: val('as-name'), value, note: val('as-note') };
    const i = D.assets.findIndex(x => x.id === a.id);
    if (i >= 0) D.assets[i] = a; else D.assets.push(a);
    processSubs(); closeSheet(); render(); toast('Đã lưu');
  },
  delAsset: el => { if (!confirm('Xoá mục này?')) return; D.assets = D.assets.filter(a => a.id !== el.dataset.id); processSubs(); closeSheet(); render(); },
  addSav: () => openSav(),
  editSav: el => openSav(el.dataset.id),
  rates: () => openRates(12),
  ratesTerm: el => openRates(+el.dataset.k),
  suggestRate: () => {
    const r = rateFor(val('v-bank'), val('v-term'));
    if (r == null) return toast('Bảng không có ngân hàng/kỳ hạn này, bạn nhập tay nhé');
    $('#v-rate').value = r; calcSav(); toast(`Lãi online ${val('v-term')} tháng: ${r}%`);
  },
  saveSav: () => {
    const id = val('v-id'); const amount = parseAmount(val('v-amount')); const rate = parseFloat(String(val('v-rate')).replace(',', '.'));
    if (!val('v-bank') || !amount || !rate) return toast('Nhập ngân hàng, số tiền và lãi suất');
    const old = id ? D.savings.find(x => x.id === id) : null;
    const s = { ...(old || {}), id: id || uid(), bank: val('v-bank'), amount, rate, term: +val('v-term'), start: val('v-start') || todayStr(), payout: val('v-payout'), rollover: val('v-rollover'), note: val('v-note') };
    if (old) Object.assign(old, s); else {
      D.savings.push(s);
      const from = val('v-from');
      if (from) D.tx.push({ id: uid(), type: 'trf', amount, cat: '', sub: '', note: 'Gửi tiết kiệm', purpose: '', acc: from, to: 'sav:' + s.id, date: s.start });
    }
    processSubs(); closeSheet(); render(); toast('Đã lưu sổ tiết kiệm');
  },
  settleSav: el => {
    const s = D.savings.find(x => x.id === el.dataset.id); const m = maturity(s); const early = daysUntil(m) > 0;
    const interest = Math.round(early ? 0 : interestAt(s));
    const accs = D.accounts.map((a, i) => `${i + 1}. ${a.name}`).join('\n');
    const pick = prompt(`${early ? 'Rút TRƯỚC HẠN — lãi thường chỉ theo mức không kỳ hạn, bạn nhập lãi thực nhận.\n' : ''}Lãi thực nhận (đ):`, String(interest));
    if (pick === null) return;
    const realInt = parseAmount(pick);
    if (s.rollover !== 'none' && !early && confirm(`Tái tục sổ ${s.bank} thêm ${s.term} tháng${s.rollover === 'all' ? ' (nhập lãi vào gốc)' : ''}?`)) {
      const nr = prompt('Lãi suất kỳ mới (%/năm):', rateFor(s.bank, s.term) ?? s.rate); if (nr === null) return;
      if (s.rollover === 'principal' && realInt) { const i = +prompt(`Lãi ${fmt(realInt)} nhận vào tài khoản nào?\n${accs}`, '1') - 1; const a = D.accounts[i] || D.accounts[0];
        D.tx.push({ id: uid(), type: 'inc', amount: realInt, cat: 'lai', sub: '', note: 'Lãi sổ ' + s.bank, purpose: '', acc: a.id, date: m }); }
      if (s.rollover === 'all') { D.tx.push({ id: uid(), type: 'inc', amount: realInt, cat: 'lai', sub: '', note: 'Lãi sổ ' + s.bank + ' (nhập gốc)', purpose: '', acc: 'sav:' + s.id, date: m }); s.amount += realInt; }
      s.start = m; s.rate = parseFloat(nr) || s.rate;
    } else {
      const i = +prompt(`Nhận ${fmt(s.amount + realInt)} vào tài khoản nào?\n${accs}`, '1') - 1; const a = D.accounts[i] || D.accounts[0];
      const date = early ? todayStr() : m;
      D.tx.push({ id: uid(), type: 'trf', amount: s.amount, cat: '', sub: '', note: 'Tất toán sổ tiết kiệm', purpose: '', acc: 'sav:' + s.id, to: a.id, date });
      if (realInt) D.tx.push({ id: uid(), type: 'inc', amount: realInt, cat: 'lai', sub: '', note: 'Lãi sổ ' + s.bank, purpose: '', acc: a.id, date });
      s.closed = true; s.closedAt = date; s.interestPaid = realInt;
    }
    processSubs(); closeSheet(); render(); toast('Đã cập nhật sổ');
  },
  delSav: el => { if (!confirm('Xoá sổ này? Giao dịch đã ghi vẫn giữ.')) return; D.savings = D.savings.filter(x => x.id !== el.dataset.id); processSubs(); closeSheet(); render(); },
  budget: openBudget,
  saveBudget: () => {
    D.budget.total = parseAmount(val('b-total'));
    D.budget.byCat = {};
    document.querySelectorAll('[data-bcat]').forEach(i => { const v = parseAmount(i.value); if (v) D.budget.byCat[i.dataset.bcat] = v; });
    save(); closeSheet(); render(); toast('Đã lưu hạn mức');
  },
  cats: () => openCats('exp'),
  catsKind: el => openCats(el.dataset.k),
  editCat: el => openCat(el.dataset.id, el.dataset.kind),
  saveCat: () => {
    const id = val('c-id'); if (!val('c-name')) return toast('Nhập tên');
    const c = id ? cat(id) : { id: uid(), kind: val('c-kind') };
    Object.assign(c, { icon: val('c-icon') || '🏷️', name: val('c-name'), subs: $('#c-subs').value.split('\n').map(s => s.trim()).filter(Boolean), hidden: val('c-hidden') === '1' });
    if (!id) D.cats.push(c);
    save(); openCats(c.kind); render();
  },
  delCat: el => {
    const id = el.dataset.id, c = cat(id);
    if (D.tx.some(t => t.cat === id)) return alert('Hạng mục đã có giao dịch. Hãy chọn "Ẩn đi" thay vì xoá.');
    if (!confirm('Xoá hạng mục?')) return;
    D.cats = D.cats.filter(x => x.id !== id); delete D.budget.byCat[id]; save(); openCats(c.kind);
  },
  export: () => download(`money-keeper-${todayStr()}.json`, JSON.stringify(D, null, 1), 'application/json'),
  csv: () => {
    const rows = [['Ngày', 'Loại', 'Số tiền', 'Hạng mục', 'Chi tiết', 'Ghi chú', 'Mục đích', 'Tài khoản']];
    [...D.tx].sort((a, b) => a.date.localeCompare(b.date)).forEach(t => rows.push([t.date, { exp: 'Chi', inc: 'Thu', trf: 'Chuyển' }[t.type], t.amount, t.type === 'trf' ? '' : cat(t.cat).name, t.sub, t.note, t.purpose, accName(t.acc) + (t.to ? ' → ' + accName(t.to) : '')]));
    download(`giao-dich-${todayStr()}.csv`, '﻿' + rows.map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  },
  import: () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      try {
        const d = JSON.parse(await inp.files[0].text());
        if (!d.cats || !d.tx || !d.accounts) throw 0;
        if (!confirm(`Thay dữ liệu hiện tại bằng file sao lưu (${d.tx.length} giao dịch)?`)) return;
        D = { ...freshData(), ...d }; save(); closeSheet(); render(); toast('Đã khôi phục');
      } catch { alert('File không hợp lệ'); }
    };
    inp.click();
  },
  reset: () => { if (!confirm('Xoá TOÀN BỘ dữ liệu? Không thể hoàn tác.') || !confirm('Chắc chắn chưa? Nên xuất sao lưu trước.')) return; D = freshData(); save(); closeSheet(); render(); },
};

document.addEventListener('click', e => {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn && tabBtn.closest('#tabs')) { tab = tabBtn.dataset.tab; render(); window.scrollTo(0, 0); return; }
  const el = e.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) { e.preventDefault(); actions[el.dataset.act](el); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'f-amount') { const v = parseAmount(e.target.value); $('#f-amt-preview').textContent = v ? fmt(v) : ' '; }
  if (e.target.id?.startsWith('v-')) calcSav();
  if (e.target.id === 'search') { txFilter = e.target.value; const pos = e.target.selectionStart; render(); const s = $('#search'); s.focus(); s.setSelectionRange(pos, pos); }
});
document.addEventListener('change', e => { if (e.target.id?.startsWith('v-')) calcSav(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { processSubs(); render(); } });

processSubs();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
