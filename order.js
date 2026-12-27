// Format kosong untuk dikirim ke konsumen. Harga, DP, driver, dan nomor polisi diisi admin di aplikasi.
const FORMAT_ORDER = `*FORMAT ORDER GANTENGNYAJATIM*

Nama :
No. WA :
Tanggal :
Jam jemput :
Lama sewa : ... hari
Unit :
Jumlah orang :
Driver : Ya / Lepas kunci / Driver saja
Penjemputan :
Tujuan :
Pembayaran : Cash / Transfer
Catatan :`;

// Order driver saja: mobilnya milik tamu. Unit ditulis "Mobil tamu ..." supaya ikut terbaca di SPJ, sheet Driver, dan daftar order.
const MOBIL_TAMU = 'Mobil tamu', LUAR_DRIVER = 'BBM, tol, parkir', TARIF_DRIVER = 200000; // tarif mulai per hari
const driverSaja = o => !o.lepas && /^mobil tamu\b/i.test(o.unit || ''), mobilTamu = u => u.replace(/^mobil tamu\b\s*/i, '');
const POLA_SAJA = /\b(?:driver|sopir|supir)\s*(?:saja|aja|doang|only)\b|\b(?:hanya|cuma|only)\s+(?:butuh\s+|order\s+|sewa\s+|a\s+)?(?:driver|sopir|supir)\b|\btanpa\s+(?:mobil|unit)\b/i, POLA_MOBIL_TAMU = /\(?\b(?:mobil|unit|kendaraan)?\s*(?:milik\s*)?(?:sendiri|pribadi|tamu|customer|konsumen)\b\)?/i;

// Membaca teks "FORMAT ORDER GANTENGNYAJATIM" dari WhatsApp menjadi isian order
const LABEL_ORDER = {
  tamu: 'penyewa namapenyewa nama tamu namatamu customer pemesan', wa: 'nohp hp nomorhp nowa wa nomorwa whatsapp nohppenyewa notelp telp telepon kontak',
  orang: 'jumlahorang jumlahpenumpang jumlahtamu jumlahpeserta penumpang peserta pax passengers', nopol: 'nopol nopolisi nomorpolisi plat platnomor noplat',
  bertugas: 'driverbertugas namadriver drivertugas', tanggal: 'date tanggal tgl tanggalsewa tanggalorder', jam: 'standby jam pickuptime jamjemput jamstandby jamstandbye standbye pukul', unit: 'car unit mobil armada jenisunit kendaraan', driver: 'driver sopir supir',
  lokasi: 'penjemputan jemput lokasi lokasipenjemputan lokasijemput titikjemput alamatjemput alamatpenjemputan', rute: 'destination tour paketwisata paket tujuan rute destinasi', bayar: 'payment pembayaran bayar',
  catatan: 'catatan note notes keterangan', durasi: 'rentallength durasi lamasewa lama', agen: 'agen agent', harga: 'harga tarif total biaya', dp: 'dp uangmuka', include: 'include termasuk', exclude: 'exclude tidaktermasuk belumtermasuk'
};
const KUNCI_ORDER = {}; Object.keys(LABEL_ORDER).forEach(k => LABEL_ORDER[k].split(' ').forEach(x => { KUNCI_ORDER[x] = k; }));
const SINGKATAN = /^(PT|CV|RS|RSUD|UB|UM|UMM|UIN|UNISMA|SMA|SMK|SMP|SD|TK|SPBU|BBM|WIB|DP|KA|T\d|[A-Z]?\d\S*)$/;
const kapital = s => s !== s.toUpperCase();
// HURUF BESAR SEMUA dirapikan; tulisan biasa dibiarkan
const rapiNama = s => kapital(s) ? s : s.replace(/[A-Z0-9][A-Z0-9']*/g, w => SINGKATAN.test(w) ? w : w[0] + w.slice(1).toLowerCase());
const rapiKalimat = s => { s = kapital(s) ? s : s.split(/(\s+)/).map(w => SINGKATAN.test(w) ? w : w.toLowerCase()).join(''); return s.charAt(0).toUpperCase() + s.slice(1); };
// Nama orang dan unit yang ditulis huruf kecil semua diberi huruf besar di awal kata
const rapiKata = s => s === s.toLowerCase() ? s.replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase()) : rapiNama(s);
function rapiHp(s) {
  let n = String(s).replace(/\D/g, ''); if (!n) return '';
  if (/^\s*\+/.test(s) && !n.startsWith('62')) return s.trim();
  if (n[0] === '0') n = '62' + n.slice(1); else if (n[0] === '8') n = '62' + n;
  return n.startsWith('62') ? '+62 ' + [n.slice(2, 5), n.slice(5, 9), n.slice(9)].filter(Boolean).join('-') : s.trim();
}

// "800rb", "1,2jt", "800.000", "100" (dibaca ribuan)
const UANG = '(?:rp\\.?\\s*)?(\\d[\\d.,]*)\\s*(rb|ribu|k|jt|juta)?(?![a-z\\d])';
function nilaiUang(a, sat) {
  a = a.replace(/[.,]+$/, ''); sat = (sat || '').toLowerCase();
  if (sat) return Math.round((/^\d{1,3}([.,]\d{3})+$/.test(a) ? Number(a.replace(/[.,]/g, '')) : Number(a.replace(',', '.'))) * (sat[0] === 'j' ? 1e6 : 1e3)) || 0;
  const n = Number(a.replace(/[.,]/g, '')) || 0; return n && n < 10000 ? n * 1000 : n;
}
function cariUang(t, kata) { const m = new RegExp('\\b(?:' + kata + ')\\b[^\\d\\n]{0,18}?' + UANG, 'i').exec(t); return m ? { n: nilaiUang(m[1], m[2]), sisa: t.slice(m.index + m[0].length) } : null; }

// Tanggal sewa sebuah order: o.tgl berisi daftar tanggal kalau tidak berurutan
const geserTgl = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const hariOrder = o => o.tgl ? o.tgl.split(',') : o.tanggal ? Array.from({ length: Math.max(1, o.hari || 1) }, (_, i) => geserTgl(o.tanggal, i)) : [];
const berurutan = L => L.every((t, i) => !i || t === geserTgl(L[i - 1], 1));
const isiTanggal = L => ({ tanggal: L[0] || '', hari: Math.max(1, L.length), tgl: L.length > 1 && !berurutan(L) ? L.join(',') : '' });
// "1, 3, dan 4 Januari 2027" atau "30 Desember 2026, 2 Januari 2027"
function teksTgl(L) {
  const B = []; L.forEach(t => { const k = t.slice(0, 7), g = B[B.length - 1]; g && g.k === k ? g.d.push(+t.slice(8)) : B.push({ k, t, d: [+t.slice(8)] }); });
  return B.map(g => (g.d.length > 1 ? g.d.slice(0, -1).join(', ') + (g.d.length > 2 ? ', dan ' : ' dan ') + g.d[g.d.length - 1] : g.d[0]) + tglP(g.t).replace(/^\d+/, '')).join(', ');
}

// Tanggal pertama dan jumlah hari: "24 - 12 - 2026", "24/12/26", "24 Desember 2026", "24 - 26 Des 2026", "24-12-2026 s/d 26-12-2026"
function bacaTanggal(s, kini) {
  kini = kini || hariIni(); const th0 = +kini.slice(0, 4), HR = 864e5, ms = x => Date.parse(x + 'T00:00:00Z');
  const buat = (d, m, y) => {
    y = y ? (+y < 100 ? 2000 + +y : +y) : 0; let iso = `${y || th0}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (isNaN(ms(iso)) || new Date(ms(iso)).getUTCDate() !== +d) return '';
    if (!y && ms(iso) < ms(kini) - 180 * HR) iso = (th0 + 1) + iso.slice(4); // "2 Januari" yang ditulis bulan Desember
    return iso;
  };
  const bln = w => { const i = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'].indexOf(w.toLowerCase().slice(0, 3).replace('may', 'mei').replace('aug', 'agu').replace('oct', 'okt').replace('dec', 'des')); return i + 1; };
  const B = '(jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)[a-z]*', S = '\\s*(?:-|–|s\\/?d|sampai|hingga)\\s*'; let m, out = [];
  // Daftar tanggal: "1, 3, 4 Januari", "1, 3 & 4/1/2027", "28-30 Des dan 2 Jan 2027"
  const P = '\\s*(?:,\\s*(?:dan|and|&)?|&|\\+|\\bdan\\b|\\band\\b)\\s*', N = '\\d{1,2}(?:\\s*-\\s*\\d{1,2})?';
  if (new RegExp('\\d(?:\\s*' + B + '\\.?\\s*(?:\\d{4})?|\\s*/\\s*\\d{1,2}(?:/\\d{2,4})?)?' + P + '\\d', 'i').test(s)) {
    const re = new RegExp('(?<![\\d/])(' + N + '(?:' + P + N + ')*)\\s*(?:' + B + '\\.?(?:\\s*(\\d{4}))?|/\\s*(\\d{1,2})(?:\\s*/\\s*(\\d{4}|\\d{2}))?)(?!\\d)', 'gi'), G = [];
    while (m = re.exec(s)) G.push({ d: m[1], b: m[2] ? bln(m[2]) : +m[4], y: m[3] || m[5] });
    // Tahun yang hanya ditulis di belakang berlaku juga untuk bulan sebelumnya
    for (let i = G.length - 2; i >= 0; i--) if (!G[i].y && G[i + 1].y) { const y = +G[i + 1].y; G[i].y = String((y < 100 ? 2000 + y : y) - (G[i].b > G[i + 1].b ? 1 : 0)); }
    const L = [...new Set(G.flatMap(g => g.d.split(/[^\d\s-]+|\s+(?=\d+\s*$)/).flatMap(x => { const k = (x.match(/\d+/g) || []).map(Number); return k.length === 2 && k[1] > k[0] ? Array.from({ length: k[1] - k[0] + 1 }, (_, i) => k[0] + i) : k; }).map(d => buat(d, g.b, g.y))))].filter(Boolean).sort();
    if (L.length > 1 && L.length < 32) return isiTanggal(L);
  }
  if (m = new RegExp('(?<!\\d)(\\d{1,2})' + S + '(\\d{1,2})\\s*' + B + '\\.?\\s*(\\d{4}|\\d{2})?', 'i').exec(s)) out = [buat(m[1], bln(m[3]), m[4]), buat(m[2], bln(m[3]), m[4])];
  else {
    const re = new RegExp('(\\d{1,2})\\s*(?:' + B + '\\.?\\s*(\\d{4})?|[-/.]\\s*(\\d{1,2})(?:\\s*[-/.]\\s*(\\d{4}|\\d{2}))?)(?!\\d)', 'gi');
    while ((m = re.exec(s)) && out.length < 2) out.push(m[2] ? buat(m[1], bln(m[2]), m[3]) : buat(m[1], m[4], m[5]));
    // Tahun yang hanya ditulis di tanggal kedua berlaku juga untuk tanggal pertama
    if (out[0] && out[1] && out[0] > out[1] && out[0].slice(4) <= out[1].slice(4)) out[0] = out[1].slice(0, 4) + out[0].slice(4);
  }
  if (!out[0]) { const x = /besok|lusa|hari ini/i.exec(s); if (x) out = [new Date(ms(kini) + { besok: 1, lusa: 2, 'hari ini': 0 }[x[0].toLowerCase()] * HR).toISOString().slice(0, 10)]; }
  const hari = out[1] ? Math.round((ms(out[1]) - ms(out[0])) / HR) + 1 : 1;
  return { tanggal: out[0] || '', hari: hari > 0 && hari < 60 ? hari : 1, tgl: '' };
}

function bacaOrder(teks, kini) {
  const v = {}, bebas = []; let kini_ = '';
  String(teks).replace(/[\u200e\u200f\u2060]/g, '').split(/\r?\n/).forEach(b => {
    b = b.replace(/^\s*\[[^\]]*\d[^\]]*\]\s*[^:]{1,40}:\s*/, '').replace(/[*_~]/g, '').trim();
    if (!b) { if (v[kini_]) kini_ = ''; return; }
    if (/^[⸻—–\-=\s]+$/.test(b) || /^format order/i.test(b) || /^pt\.? ?gantengnyajatim/i.test(b) || /^melayani melebihi/i.test(b) || /^(di)?isi (oleh )?admin/i.test(b) || /^(halo|hello) gantengnyajatim/i.test(b)) { kini_ = ''; return; }
    const m = /^([A-Za-z][A-Za-z .\/]{0,28}?)\s*[:=]\s*(.*)$/.exec(b), k = m && KUNCI_ORDER[m[1].toLowerCase().replace(/[^a-z]/g, '')];
    if (k) m[2] = m[2].replace(/^[.…_\s]+(?=hari\b|$)/i, ''); // titik-titik yang belum diisi
    if (k && m[2] === '-') kini_ = '';
    else if (k) { kini_ = k; v[k] = v[k] && m[2] ? v[k] + '\n' + m[2] : v[k] || m[2]; }
    else if (kini_) v[kini_] = (v[kini_] ? v[kini_] + '\n' : '') + b;
    else bebas.push(b);
  });
  const g = k => (v[k] || '').trim().replace(/^-$/, ''), satu = k => g(k).replace(/\s*\n\s*/g, ' ');
  // Harga, DP, dan charge sering ditulis bebas di bawah format atau di pesan berikutnya
  const uangTeks = [g('harga') && 'harga ' + g('harga'), g('dp') && 'dp ' + g('dp'), g('bayar'), g('catatan'), bebas.join('\n')].filter(Boolean).join('\n');
  const t = bacaTanggal(satu('tanggal'), kini), dr = satu('driver'), belumPilih = /\bya\b.*\/.*(lepas|tidak)/i.test(dr), saja = !belumPilih && (POLA_SAJA.test(dr) || POLA_SAJA.test(bebas.join('\n')) || POLA_SAJA.test(satu('unit')) || POLA_MOBIL_TAMU.test(satu('unit'))), lepas = !saja && !belumPilih && /^(tidak|tdk|gak|ga|no|non|tanpa|lepas)\b/i.test(dr) || !saja && /lepas ?kunci|self-?drive|\blk\b/i.test(satu('unit'));
  const hr = /(\d+)[\s.…]*(?:hari|h\b|d\b|day|$)/i.exec(satu('durasi')), hari = t.tgl ? t.hari : hr && +hr[1] > 0 && +hr[1] < 60 ? +hr[1] : t.hari;
  const harga = cariUang(uangTeks, 'harga|tarif|total|biaya|deal'), dp = cariUang(uangTeks, 'dp|uang muka');
  const per = harga && /^\s*(?:\/|per)\s*(?:hari|day)/i.test(harga.sisa);
  const kec = /\b(?:non|exclude|exc|belum termasuk|tidak termasuk|di ?luar)\b[ :]*([^\n;]+)/i.exec(uangTeks), daftarBiaya = s => [['BBM', /bbm|bensin|solar/i], ['Tol', /\btol\b/i], ['Parkir', /parkir/i], ['Makan driver', /makan/i], ['Inap driver', /inap|penginapan/i], ['Tiket wisata', /tiket/i]].filter(x => x[1].test(s)).map(x => x[0]);
  const susun = a => { const s = a.map((x, i) => i && x !== 'BBM' ? x.toLowerCase() : x).join(', '); return s; };
  const kecil = kec ? daftarBiaya(kec[1].split(/\bcharg|\bovertime|\bover ?time|\binclude|\bsudah termasuk|\bdp\b|\bharga\b/i)[0]) : [];
  let charge = '', c;
  const kena = /[^\n;]*\b(?:charger?|overtime|over ?time)\b[^\n;]*/i.exec(uangTeks);
  if (kena) {
    const u = cariUang(kena[0], 'charger?|overtime|over ?time'), jm = /(?:lewat|di ?atas|setelah|melebihi)\s*(?:dari\s*)?(?:jam|pukul)\s*(\d{1,2})(?:[.:](\d{2}))?/i.exec(kena[0]);
    if (u && u.n) charge = (jm ? 'Lewat jam ' + jm[1].padStart(2, '0') + '.' + (jm[2] || '00') + ' dikenakan charge ' : 'Overtime ') + rp(u.n) + (/^\s*(?:\/|per)\s*jam/i.test(u.sisa) ? ' per jam' : '');
  }
  // "7 malam" menjadi 19.00, "1 siang" menjadi 13.00
  const tj = satu('jam'); let jam = tj;
  if (c = /(\d{1,2})(?:\s*[.:]\s*(\d{2}))?/.exec(tj)) { let j = +c[1]; if (j < 12 && (/sore|malam|\bpm\b/i.test(tj) || /siang/i.test(tj) && j < 5)) j += 12; jam = String(j).padStart(2, '0') + '.' + (c[2] || '00'); }
  const bertugas = satu('bertugas'), namaDriver = lepas ? '' : bertugas ? rapiKata(bertugas) : belumPilih || POLA_SAJA.test(dr) || /^(ya|iya|yes|y|pakai|dengan|ada|include|\+)\b/i.test(dr) ? '' : rapiNama(dr);
  // Nomor polisi ditulis di belakang nama unit, jumlah orang masuk catatan
  const mobil = rapiKata(satu('unit')).replace(/\binn?ov+a\b/gi, 'Innova').replace(/\s*\(?(lepas ?kunci|self-?drive|dengan driver|with driver)\)?/i, '').trim(), unit = saja ? (MOBIL_TAMU + ' ' + mobil.replace(POLA_SAJA, '').replace(POLA_MOBIL_TAMU, '').replace(/^[\s,:()-]+|[\s,:()-]+$/g, '').replace(/^(tidak ada|kosong)$/i, '')).trim() : mobil, nopol = satu('nopol').toUpperCase();
  const orang = satu('orang'), bayar = satu('bayar'), cat = rapiKalimat(satu('catatan'));
  return {
    tamu: rapiKata(satu('tamu')), wa: rapiHp(satu('wa')), tanggal: t.tanggal, hari, tgl: t.tgl, jam, lepas, nama: namaDriver,
    unit: nopol && !unit.toUpperCase().includes(nopol) ? (unit + ' ' + nopol).trim() : unit, agen: rapiNama(satu('agen')),
    lokasi: rapiNama(g('lokasi')), rute: rapiNama(g('rute')), bayar: /cash.*\/.*transfer/i.test(bayar) ? '' : rapiKalimat(bayar.split(/[,;]|\bdp\b/i)[0].trim()), catatan: [orang && (/orang|pax|people/i.test(orang) ? orang : orang + ' orang'), cat].filter(Boolean).join(', '),
    harga: harga ? harga.n * (per ? hari : 1) : 0, dp: dp ? dp.n : 0, charge,
    include: g('include') ? satu('include') : saja ? 'Jasa driver' : lepas ? 'Mobil' : /all[ -]?in/i.test(uangTeks) ? 'Mobil, driver, BBM, tol, parkir' : kecil.includes('BBM') ? 'Mobil, driver' : 'Mobil, driver, BBM',
    exclude: g('exclude') ? satu('exclude') : saja && !kecil.length ? LUAR_DRIVER : susun(kecil)
  };
}

// ---------- Order menjadi SPJ, invoice, dan kuitansi ----------
function bayarOrder(o) {
  const sudah = o.dp + (o.bayaran || []).reduce((t, b) => t + b.jumlah, 0), sisa = o.harga - sudah, cara = o.bayar ? ' dibayar ' + o.bayar.toLowerCase() : '';
  if (!o.harga) return [o.dp && 'Sudah DP ' + rp(o.dp), o.bayar && 'Pembayaran ' + o.bayar.toLowerCase()].filter(Boolean).join(', ');
  if (!sudah) return 'Harga ' + rp(o.harga) + cara;
  return 'Harga ' + rp(o.harga) + (sudah === o.dp && sisa > 0 ? ', sudah DP ' : ', sudah dibayar ') + rp(sudah) + (sisa > 0 ? ', sisa ' + rp(sisa) + cara : ', lunas');
}
function orderKeSpj(o) {
  return { nama: o.nama, hp: o.hp || '', unit: o.unit, tamu: o.tamu, wa: o.wa, lokasi: o.lokasi, jam: o.jam ? 'Standby ' + o.jam + ' WIB' : '', durasi: o.hari + ' hari' + (o.tgl ? ' (' + tanggalOrder(o) + ')' : ''), agen: o.agen || 'Langsung dari tamu',
    rute: [o.rute.split('\n').join(', ') || '-', o.catatan && 'Catatan tamu: ' + o.catatan.charAt(0).toLowerCase() + o.catatan.slice(1), bayarOrder(o), o.charge].filter(Boolean).join('\n'), include: o.include || '-', exclude: o.exclude || '-' };
}
function tanggalOrder(o) {
  if (o.tgl) return teksTgl(hariOrder(o));
  if (!(o.hari > 1)) return tglP(o.tanggal);
  const z = new Date(Date.parse(o.tanggal + 'T00:00:00Z') + (o.hari - 1) * 864e5).toISOString().slice(0, 10);
  return (z.slice(0, 7) === o.tanggal.slice(0, 7) ? +o.tanggal.slice(8) : z.slice(0, 4) === o.tanggal.slice(0, 4) ? tglP(o.tanggal).replace(/ \d{4}$/, '') : tglP(o.tanggal)) + ' - ' + tglP(z);
}
function uraianOrder(o) {
  if (driverSaja(o)) return ['Jasa driver', o.rute.split('\n').join(', '), 'tanggal', tanggalOrder(o)].filter(Boolean).join(' ') + ' (mobil milik tamu)';
  const isi = o.lepas ? 'lepas kunci' : (o.include || '').replace(/^M/, 'm');
  return ['Sewa', o.unit.replace(/\s+[A-Z]{1,2} ?\d{1,4} ?[A-Z]{0,3}$/, '') || 'mobil', o.rute.split('\n').join(', '), 'tanggal', tanggalOrder(o)].filter(Boolean).join(' ') + (isi ? ' (' + isi + ')' : '');
}

// Tebak kolom jadwal dari tulisan unit: nomor polisi dulu, lalu huruf belakangnya, lalu jenis mobil. Kalau ragu, kosong.
function cocokUnit(teks, daftar) {
  const JENIS = [['venturer', /ventur/], ['reborn', /reborn/], ['zenix', /zenix/], ['premio', /premio/], ['hiace', /hiace|commuter/], ['fwd', /fwd/], ['alphard', /alphard/], ['xl7', /xl ?7/], ['avanza', /avanza/], ['brio', /brio/]];
  const urai = s => {
    s = String(s).toLowerCase().trim(); const j = JENIS.find(x => x[1].test(s)), no = /(?:^|\D)(\d{4})(?!\d)/.exec(s), k = s.split(/\s+/).pop();
    return { s: s.replace(/\s+/g, ' '), jenis: j && j[0], no: no && no[1], ekor: /^[a-z]{2,3}$/.test(k) && !JENIS.some(x => x[1].test(k)) ? k : '' };
  };
  const a = urai(teks); if (!a.s) return '';
  const nilai = daftar.map(n => {
    const b = urai(n), jenisCocok = !a.jenis || !b.jenis || a.jenis === b.jenis;
    if (a.s === b.s) return 4;
    if (a.no && b.no) return a.no === b.no ? 3 : 0;
    if (a.ekor && b.ekor) return a.ekor === b.ekor && jenisCocok ? 2 : 0;
    return a.jenis && a.jenis === b.jenis && !(a.ekor && b.no) ? 1 : 0;
  });
  const m = Math.max(...nilai); return m && nilai.filter(x => x === m).length === 1 ? daftar[nilai.indexOf(m)] : '';
}
