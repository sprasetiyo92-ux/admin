// Aplikasi admin PT Gantengnyajatim. Data dan tanda tangan ada di server (Apps Script), bukan di halaman ini.
const EXEC = 'https://script.google.com/macros/s/AKfycbztwE2Xf-h2NkceQTCaCrZe4ZeuaIE4TWUvSyYuDmroBKAAv5UQHJIWQ_Gn2oqcC_Hf/exec'; // link /exec dari Apps Script

const $ = s => document.querySelector(s), isi = $('#isi');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const angka = s => Number(String(s).replace(/\D/g, '')) || 0;
const acak = () => crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2);
const simpanan = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } } };

let S = { token: simpanan.get('gj_token'), pengguna: null, ttd: {}, driver: [] };
const ttdGambar = {}; // disimpan selama halaman terbuka saja

function kabar(t) { const e = $('#info'); e.textContent = t; e.hidden = false; clearTimeout(kabar.t); kabar.t = setTimeout(() => { e.hidden = true; }, 3500); }

// ---------- Server ----------
async function kirim(d) {
  let r;
  try { r = await fetch(EXEC, { method: 'POST', body: JSON.stringify(d) }); }
  catch (e) { throw new Error('Tidak tersambung. Periksa internet, lalu coba lagi.'); }
  try { return await r.json(); } catch (e) { throw new Error('Server belum menjawab dengan benar. Coba lagi sebentar.'); }
}
async function minta(aksi, d = {}) {
  let r = await kirim({ ...d, aksi, token: S.token });
  if (r.masuk) { await masuk('Sesi sudah habis. Masuk lagi, isian tidak hilang.'); r = await kirim({ ...d, aksi, token: S.token }); }
  if (!r.ok) throw new Error(r.error || 'Gagal. Coba lagi.');
  return r;
}
function pasangAwal(r) {
  S.pengguna = r.pengguna; S.versi = r.versi || 0; S.ttd = r.ttd; pasangDriver(r.driver);
}
function pasangDriver(d) { S.driver = d; $('#ddriver').innerHTML = d.map(x => `<option value="${esc(x.nama)}">`).join(''); }

// ---------- Masuk ----------
let namaMasuk = simpanan.get('gj_nama') || '', selesaiMasuk = null;
function tandaiNama() { document.querySelectorAll('#nama button').forEach(b => b.setAttribute('aria-pressed', b.textContent === namaMasuk)); }
$('#nama').onclick = e => { if (e.target.tagName === 'BUTTON') { namaMasuk = e.target.textContent; tandaiNama(); $('#pin').focus(); } };
function masuk(pesan) {
  $('#pesanMasuk').textContent = pesan || ''; $('#pesanMasuk').hidden = !pesan; $('#gmasuk').textContent = ''; $('#pin').value = ''; $('#tirai').hidden = false; tandaiNama();
  return new Promise(ok => { selesaiMasuk = ok; });
}
$('#fmasuk').onsubmit = async e => {
  e.preventDefault(); const b = e.submitter || $('#fmasuk .pri'), g = $('#gmasuk'); g.textContent = '';
  if (!namaMasuk) { g.textContent = 'Pilih nama dulu.'; return; }
  b.disabled = true; b.textContent = 'Memeriksa...';
  try {
    const r = await kirim({ aksi: 'masuk', nama: namaMasuk, pin: $('#pin').value });
    if (!r.ok) throw new Error(r.error);
    S.token = r.token; simpanan.set('gj_token', r.token); simpanan.set('gj_nama', namaMasuk); pasangAwal(r);
    $('#tirai').hidden = true; selesaiMasuk();
  } catch (x) { g.textContent = x.message; } finally { b.disabled = false; b.textContent = 'Masuk'; }
};
const keluar = () => { simpanOrder(null); kirim({ aksi: 'keluar', token: S.token }).catch(() => { }); simpanan.set('gj_token', null); location.reload(); };
$('#keluar').onclick = keluar;

// ---------- Kerangka layar ----------
const layar = { kembali: null, no: 0, aktif: '', kotor: false };
const IKON = {
  beranda: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  invoice: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>',
  order: '<path d="M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2"/><path d="M8 3h8v4H8zM8.500 14h7M12 10.500v7"/>',
  kuitansi: '<path d="M5 3v18l2.3-1.6L9.700 21l2.300-1.600L14.300 21l2.400-1.600L19 21V3z"/><path d="M9 8h6M9 12h6"/>',
  spj: '<path d="M4 16V7a1 1 0 0 1 1-1h9v10M14 10h3.500L20 13v3h-2M4 16h2M10 16h4"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
  tagihan: '<path d="M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3"/><circle cx="16" cy="13.500" r="1"/>',
  rekap: '<path d="M5 20V10M12 20V4M19 20v-7"/>'
};
const ikon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IKON[k]}</svg>`;
// Layar utama (dari menu) tidak memakai tombol kembali di halaman, karena menunya selalu terlihat
function buka(judul, html, kembali) {
  layar.kembali = kembali || null; layar.no++; layar.kotor = false;
  $('#judul').textContent = judul; $('#atasAksi').innerHTML = ''; isi.innerHTML = html; $('#kembali').hidden = !kembali || kembali === menu;
  $('#sisi').hidden = !S.pengguna;
  document.querySelectorAll('#nav button').forEach(b => { b.dataset.k === layar.aktif ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  scrollTo(0, 0);
}
function atasAksi(teks, fn) { $('#atasAksi').innerHTML = '<button class="pri"></button>'; const b = $('#atasAksi button'); b.textContent = teks; b.onclick = fn; }
const bolehPindah = () => !layar.kotor || confirm('Isian belum disimpan. Tetap pindah?');
isi.addEventListener('input', e => { if (e.target.closest('form')) layar.kotor = true; });
addEventListener('beforeunload', e => { if (layar.kotor) e.preventDefault(); });
$('#kembali').onclick = () => { if (layar.kembali && bolehPindah()) layar.kembali(); };
addEventListener('popstate', () => { if (layar.kembali) { history.pushState(1, ''); if (bolehPindah()) layar.kembali(); } });
history.pushState(1, '');

// Muat data lalu tampilkan, kecuali pengguna sudah pindah layar
async function muat(judul, kembali, ambil, tampil) {
  buka(judul, '<p class="ket">Memuat...</p>', kembali); const no = layar.no;
  try { const r = await ambil(); if (no === layar.no) tampil(r); }
  catch (e) { if (no !== layar.no) return; isi.innerHTML = `<p class="galat">${esc(e.message)}</p><button class="lebar">Coba lagi</button>`; isi.querySelector('button').onclick = () => muat(judul, kembali, ambil, tampil); }
}
// Tombol dengan status proses; pesan salah tampil di .galat
async function proses(b, kerja, teks = 'Menyimpan...') {
  const lama = b.textContent, g = isi.querySelector('.galat'); if (g) g.textContent = ''; b.disabled = true; b.textContent = teks;
  try { await kerja(); } catch (e) { if (g) { g.textContent = e.message; g.scrollIntoView({ block: 'center' }); } else kabar(e.message); }
  finally { b.disabled = false; b.textContent = lama; }
}
function formatUang(root) { root.querySelectorAll('.uang').forEach(i => { i.inputMode = 'numeric'; i.oninput = () => { const n = angka(i.value); i.value = n ? ribu(n) : ''; i.dispatchEvent(new CustomEvent('hitung', { bubbles: true })); }; }); }
const pilihTtd = v => `<label id="lttd">Tanda tangan dan rekening</label><div class="pilih" id="ttd" role="group" aria-labelledby="lttd">${[['PT', 'Amin (PT)'], ['Pras', 'Pras'], ['Erfiet', 'Erfiet']].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${l}</button>`).join('')}</div><p class="ket" id="rek"></p>`;
function aturPilih(sel, fn) { const el = $(sel); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn && fn(b.dataset.v); }; }
const nilaiPilih = sel => { const b = $(sel + ' [aria-pressed=true]'); return b ? b.dataset.v : ''; };
function rekening() { const t = S.ttd[nilaiPilih('#ttd')]; $('#rek').textContent = t ? t.nama + ', ' + t.bankNo : 'Pilih dulu penanda tangannya.'; }
function cari(items, baris, klik, saring) {
  const box = $('#hasil'), inp = $('#cari'); let batas = 40;
  const gambar = () => {
    const q = inp ? inp.value.toLowerCase().trim() : '', d = items.filter(x => (!saring || saring(x)) && (!q || JSON.stringify(x).toLowerCase().includes(q)));
    box.innerHTML = d.length ? `<div class="daftar">${d.slice(0, batas).map((x, i) => `<button data-i="${i}">${baris(x)}</button>`).join('')}</div>${d.length > batas ? '<button class="lebar" id="lagi">Tampilkan lebih banyak</button>' : ''}` : '<p class="ket">Tidak ada data.</p>';
    box.querySelectorAll('.daftar button').forEach(b => { b.onclick = () => klik(d[+b.dataset.i]); });
    const l = $('#lagi'); if (l) l.onclick = () => { batas += 60; gambar(); };
  };
  if (inp) inp.oninput = gambar; gambar(); return gambar;
}
async function salin(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  kabar('Teks disalin.');
}

// ---------- PDF: unduh, bagikan, arsip ke Drive ----------
const tombolPdf = '<div class="aksi" id="pdf"><p class="ket">Menyiapkan PDF...</p></div>';
async function ambilTtd(kode) { return ttdGambar[kode] || (ttdGambar[kode] = (await minta('arsip', { ambilTtd: kode })).gambar); }
async function siapkanPdf(buat, nama, arsipkan) {
  const box = $('#pdf'), no = layar.no;
  try {
    const blob = await buat(); if (no !== layar.no) return;
    const file = new File([blob], nama, { type: 'application/pdf' }), url = URL.createObjectURL(blob);
    const bisa = navigator.canShare && navigator.canShare({ files: [file] });
    box.innerHTML = `${bisa ? '<button class="pri" id="bagi">Kirim PDF</button>' : ''}<button id="unduh" ${bisa ? '' : 'class="pri"'}>Unduh PDF</button><button id="lihat">Lihat PDF</button>`;
    if (bisa) $('#bagi').onclick = () => navigator.share({ files: [file], title: nama }).catch(() => { });
    $('#unduh').onclick = () => { const a = document.createElement('a'); a.href = url; a.download = nama; document.body.append(a); a.click(); a.remove(); };
    $('#lihat').onclick = () => open(url, '_blank');
    const kertas = $('.kartas'); if (kertas) kertas.innerHTML = `<iframe class="kertas" title="Pratinjau PDF" src="${matchMedia('(min-width:900px)').matches ? url + '#toolbar=0&navpanes=0&view=FitH' : 'about:blank'}"></iframe>`;
    if (arsipkan) {
      const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      minta('arsip', { pdf: b64, nama }).catch(() => kabar('PDF jadi, tetapi salinan ke Drive gagal. Unduh PDF-nya untuk disimpan.'));
    }
  } catch (e) {
    if (no !== layar.no) return;
    box.innerHTML = `<p class="galat">PDF gagal dibuat: ${esc(e.message)}</p><button>Coba lagi</button>`; box.querySelector('button').onclick = () => siapkanPdf(buat, nama, arsipkan);
  }
}

// ---------- Menu ----------
const MENU = [['invoice', 'Invoice', () => daftarInvoice()], ['kuitansi', 'Kuitansi', () => daftarKuitansi()], ['spj', 'SPJ', () => layarSpj(hariIni())],
  ['tagihan', 'Tagihan', () => layarTagihan()], ['rekap', 'Driver', () => boleh('rekap') ? layarRekap() : layarDriver()]];
const boleh = k => S.pengguna.akses.includes(k);
function gambarNav() {
  const m = [['beranda', 'Beranda', menu]].concat(MENU.filter(x => boleh(x[0]) || x[0] === 'rekap' && boleh('spj')));
  $('#siapa').textContent = S.pengguna.nama;
  $('#nav').innerHTML = m.map(x => `<button data-k="${x[0]}">${ikon(x[0])}<span>${x[1]}</span></button>`).join('');
  document.querySelectorAll('#nav button').forEach((b, i) => { b.onclick = () => { if (bolehPindah()) m[i][2](); }; });
}
function menu() {
  S.kalender = S.cariBulan = ''; layar.aktif = 'beranda'; if (!$('#nav').children.length || $('#siapa').textContent !== S.pengguna.nama) gambarNav();
  const jam = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
  const salam = jam < 4 || jam >= 18 ? 'malam' : jam < 11 ? 'pagi' : jam < 15 ? 'siang' : 'sore';
  // Mulai sore, jadwal yang perlu disiapkan adalah jadwal besok
  const besok = jam >= 15, tgl = besok ? new Date(Date.parse(hariIni() + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10) : hariIni();
  const blok = (k, judul, tombol) => boleh(k === 'order' ? 'spj' : k) ? `<section class="kartu" id="b_${k}"><div class="kepalaKartu"><h2>${judul}</h2><button class="teks">${tombol}</button></div><div class="isiBlok"><p class="ket" style="margin:0">Memuat...</p></div></section>` : '';
  const pantau = S.versi >= 13 && boleh('buku'), ready = S.versi >= 7 && boleh('spj'), kiri = (ready ? blok('order', 'Mobil ready', 'Per tanggal').replace('b_order', 'b_ready') : '') + blok('spj', 'Jadwal ' + (besok ? 'besok' : 'hari ini') + ', ' + tglS(tgl), 'Buka SPJ'), kanan = (pantau ? blok('spj', 'Perubahan dari admin lain', 'Lihat semua').replace('b_spj', 'b_pantau') : '') + (orderServer() ? blok('order', 'Order belum lunas', 'Lihat semua') : '') + blok('tagihan', 'Sisa tagihan agen', 'Lihat semua') + blok('invoice', 'Invoice terakhir', 'Lihat semua');
  buka('Selamat ' + salam + ', ' + S.pengguna.nama, `<div class="cepat">${[['order', 'Input order', layarOrder], ['invoice', 'Buat invoice', formInvoice], ['kuitansi', 'Buat kuitansi', pilihInvoice], ['spj', 'Buat SPJ', () => layarSpj(tgl)]].filter(x => boleh(x[0] === 'order' ? 'spj' : x[0])).map((x, i) => `<button ${i ? '' : 'class="pri"'} data-k="${x[0]}">${ikon(x[0])}${x[1]}</button>`).join('')}</div>
    <div class="${kiri && kanan ? 'belah awal' : ''}">${kiri ? `<div>${kiri}</div>` : ''}${kanan ? `<div>${kanan}</div>` : ''}</div><button class="lebar" id="keluarHp">Keluar</button>`);
  const klik = { order: () => layarOrder(), invoice: () => formInvoice(), kuitansi: pilihInvoice, spj: () => layarSpj(tgl) };
  isi.querySelectorAll('.cepat button').forEach(b => { b.onclick = klik[b.dataset.k]; }); $('#keluarHp').onclick = keluar;
  const no = layar.no, isiBlok = async (k, ambil, daftar, baris, buka1, lanjut, kosong) => {
    if (!$('#b_' + k)) return; $('#b_' + k + ' .kepalaKartu button').onclick = lanjut; const el = $('#b_' + k + ' .isiBlok');
    try {
      const d = daftar(await ambil()); if (no !== layar.no) return;
      el.innerHTML = d.length ? `<div class="daftar">${d.map((x, i) => `<button data-i="${i}">${baris(x)}</button>`).join('')}</div>` : `<p class="ket" style="margin:0">${kosong}</p>`;
      el.querySelectorAll('button').forEach(b => { b.onclick = () => buka1(d[+b.dataset.i]); });
    } catch (e) { if (no === layar.no) el.innerHTML = `<p class="ket" style="margin:0">${esc(e.message)}</p>`; }
  };
  isiBlok('invoice', () => minta('invoiceDaftar'), r => { isiCustomer(r.invoice); return r.invoice.slice(0, 4); }, barisInvoice, x => lihatInvoice(x), daftarInvoice, 'Belum ada invoice.');
  isiBlok('order', () => minta('orderDaftar'), r => belumLunas(r.order).slice(0, 4), barisOrder, bukaOrder, () => daftarOrder(), 'Semua order sudah lunas.');
  isiBlok('spj', () => minta('jadwal', { tanggal: tgl }), r => r.jadwal.map(x => ({ ...x, spj: r.spj.find(y => y.nama.toLowerCase() === x.driver.toLowerCase()) })), barisJadwal, x => x.spj ? lihatSpj(x.spj) : formSpj(dariJadwal(x, tgl)), () => layarSpj(tgl), 'Belum ada jadwal di sheet.');
  if (ready) mobilReady();
  if (pantau) isiBlok('pantau', () => minta('kegiatan'), r => tandaiBaru(r.kegiatan).slice(0, 4), barisKegiatan, x => bukaKegiatan(x, menu), () => layarKegiatan(), 'Belum ada.');
  isiBlok('tagihan', () => minta('tagihan'), r => r.agen.filter(x => x.sisa > 0).sort((a, b) => b.sisa - a.sisa).slice(0, 4), x => `<span><b>${esc(x.agen)}</b></span><em>${rp(x.sisa)}</em>`, lihatAgen, layarTagihan, 'Tidak ada tagihan agen.');
}
// ---------- Perubahan dari admin lain (hanya Pras, server VERSI 13) ----------
// "Baru" = belum pernah tampil di perangkat ini sebelum aplikasi dibuka sekarang
function tandaiBaru(L) {
  if (S.lihatPantau == null) S.lihatPantau = simpanan.get('gj_lihat_pantau') || '';
  if (L[0]) simpanan.set('gj_lihat_pantau', L[0].waktu);
  return L.map(x => ({ ...x, baru: !!S.lihatPantau && x.waktu > S.lihatPantau }));
}
const waktuSingkat = w => { const t = w.slice(0, 10); return (t === hariIni() ? 'Hari ini' : t === tambahHari(hariIni(), -1) ? 'Kemarin' : tglS(t)) + ' ' + w.slice(11).replace(':', '.'); };
const barisKegiatan = x => `<span><b>${esc(x.oleh)}: ${esc(x.apa.charAt(0).toLowerCase() + x.apa.slice(1))}</b><small>${esc(x.teks)}</small></span><span class="kapan">${x.baru ? '<b>Baru</b>' : ''}${esc(waktuSingkat(x.waktu))}</span>`;
function bukaKegiatan(x, kembali) {
  const pulang = () => { layar.kembali = kembali; $('#kembali').hidden = false; }, hilang = () => { kembali(); kabar('Data ini sudah dihapus atau diubah. Lihat catatan yang lebih baru.'); };
  const ke = (judul, aksi, cari, tampil) => muat(judul, kembali, () => minta(aksi), r => { const v = cari(r); if (!v) return hilang(); tampil(v); pulang(); });
  if (/^Hapus (SPJ|driver)|^Batalkan/.test(x.apa)) return kabar('Sudah dihapus, jadi tidak ada yang bisa dibuka.');
  if (x.spj) { lihatSpj(x.spj); return pulang(); }
  if (/invoice$/.test(x.apa)) return ke(x.kunci, 'invoiceDaftar', r => r.invoice.find(y => y.no === x.kunci), v => lihatInvoice(v));
  if (/kuitansi$/.test(x.apa)) return ke(x.kunci, 'kuitansiDaftar', r => r.kuitansi.find(y => y.no === x.kunci), v => lihatKuitansi(v));
  if (/agen$|tagihan$/i.test(x.apa) || x.apa === 'Agen baru') return ke(x.kunci, 'tagihan', r => r.agen.find(y => y.agen === x.kunci), lihatAgen);
  if (/order/i.test(x.apa) && x.acuan) return ke('Order', 'orderDaftar', r => r.order.find(y => y.id === x.acuan), bukaOrder);
  if (/driver$/.test(x.apa)) { layarDriver(); return; }
  kabar('Data ini tidak bisa dibuka dari sini. Kemungkinan sudah diubah atau dihapus.');
}
function layarKegiatan(siapa = '') {
  layar.aktif = 'beranda';
  muat('Perubahan dari admin lain', menu, () => minta('kegiatan'), r => {
    $('#kembali').hidden = false; const L = tandaiBaru(r.kegiatan), N = [...new Set(L.map(x => x.oleh))].sort();
    isi.innerHTML = `${N.length > 1 ? `<div class="keping" id="siapa2" role="group" aria-label="Nama admin" style="margin:0 0 14px">${['', ...N].map(n => `<button data-v="${esc(n)}" aria-pressed="${n === siapa}">${esc(n || 'Semua')}</button>`).join('')}</div>` : ''}<input class="cari" id="cari" type="search" placeholder="Cari, misalnya tagihan, SPJ, atau nama tamu" aria-label="Cari perubahan"><div id="hasil"></div>
      <label class="centang" style="margin-top:14px"><input type="checkbox" id="kabarEmail" ${r.email ? 'checked' : ''}>Kirim email ke saya setiap ada perubahan dari admin lain</label>`;
    const gambar = cari(L, barisKegiatan, x => bukaKegiatan(x, () => layarKegiatan(siapa)), x => !siapa || x.oleh === siapa);
    if (N.length > 1) aturPilih('#siapa2', v => { siapa = v; gambar(); });
    $('#kabarEmail').onchange = async e => { const c = e.target, v = c.checked; c.disabled = true; try { await minta('kabarEmail', { nyala: v, rid: acak() }); kabar(v ? 'Email dinyalakan.' : 'Email dimatikan.'); } catch (x) { c.checked = !v; kabar(x.message); } finally { c.disabled = false; } };
  });
}
// Beranda: unit yang kosong selama 7 hari ke depan. Ketuk unit = input order untuk unit dan tanggal itu.
async function mobilReady() {
  const no = layar.no, box = $('#b_ready'), el = box.querySelector('.isiBlok'), D = Array.from({ length: 7 }, (_, i) => tambahHari(hariIni(), i)), B = [...new Set(D.map(x => x.slice(0, 7)))]; let pilih = D[0];
  box.querySelector('.kepalaKartu button').onclick = () => layarBulan(pilih);
  let R; try { R = await Promise.all(B.map((b, i) => minta('orderBulan', { bulan: b }).catch(e => { if (i) return null; throw e; }))); } catch (e) { if (no === layar.no) el.innerHTML = `<p class="ket" style="margin:0">${esc(e.message)}</p>`; return; }
  if (no !== layar.no) return;
  // null = jadwal bulan itu belum ada di sheet atau gagal dimuat
  const kosong = D.map(t => { const r = R[B.indexOf(t.slice(0, 7))]; return r && r.unit.length ? r.unit.filter(u => !r.hari[+t.slice(8)].some(z => pakaiKolom(r, z, u))) : null; });
  const gambar = () => {
    const h = D.indexOf(pilih), K = kosong[h], r = R[B.indexOf(pilih.slice(0, 7))];
    const sampai = u => { let i = h; while (kosong[i + 1] && kosong[i + 1].includes(u)) i++; if (i > h) return 'sampai ' + tglS(D[i]);
      const b = D[i + 1], q = b && R[B.indexOf(b.slice(0, 7))]; return !b || !q || !q.unit.includes(u) ? tglS(D[h]) : tglS(D[h]) + ' saja'; };
    el.innerHTML = `<div class="pekan" role="group" aria-label="Tanggal">${D.map((t, i) => `<button data-t="${t}" aria-pressed="${t === pilih}" aria-label="${tglH(t)}, ${kosong[i] ? kosong[i].length + ' mobil ready' : 'jadwal belum ada'}"><span>${['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][new Date(t + 'T00:00:00Z').getUTCDay()]}</span>${+t.slice(8)}<small>${kosong[i] ? kosong[i].length : '-'}</small></button>`).join('')}</div>
      <p class="ket">${K ? `<b>${h ? tglH(pilih) : 'Hari ini'}:</b> ${K.length} ready, ${r.unit.length - K.length} terpakai.` : 'Jadwal unit ' + BLN[+pilih.slice(5, 7) - 1] + ' belum ada di sheet.'}</p>${K && K.length ? `<div class="ready">${K.map(u => `<button data-u="${esc(u)}"><b>${esc(u)}</b><small>${sampai(u)}</small></button>`).join('')}</div>` : ''}`;
    el.querySelectorAll('.pekan button').forEach(b => { b.onclick = () => { pilih = b.dataset.t; gambar(); el.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }; });
    el.querySelectorAll('.ready button').forEach(b => { b.onclick = () => layarOrder(pilih, '', b.dataset.u); });
  };
  gambar();
}
const barisJadwal = x => `<span><b>${esc(x.driver)}</b><small>${esc([x.unit, x.order].filter(Boolean).join(', '))}</small></span>${x.spj ? '<span class="ada">SPJ sudah ada</span>' : ''}`;
function dariJadwal(x, tgl) { const d = S.driver.find(y => y.nama.toLowerCase() === x.driver.toLowerCase()); return { tanggal: tgl, nama: x.driver, hp: d ? d.hp : '', unit: x.unit, agen: x.order, exclude: '-' }; }

// ---------- Invoice ----------
function isiCustomer(list) { $('#dcust').innerHTML = [...new Set(list.map(x => x.customer))].filter(Boolean).slice(0, 200).map(x => `<option value="${esc(x)}">`).join(''); }
const barisInvoice = x => `<span><b>${esc(x.customer)}</b><small>${esc(x.no)}, ${tglP(x.tanggal)}</small></span><em>${rp(x.total)}</em>`;
function daftarInvoice() {
  layar.aktif = 'invoice';
  muat('Invoice', menu, () => minta('invoiceDaftar'), r => {
    isiCustomer(r.invoice);
    isi.innerHTML = '<input class="cari" id="cari" type="search" placeholder="Cari nama, nomor, atau rute" aria-label="Cari invoice"><div id="hasil"></div>';
    atasAksi('Buat invoice', () => formInvoice()); cari(r.invoice, barisInvoice, x => lihatInvoice(x));
  });
}
function formInvoice(v, salinan) {
  layar.aktif = 'invoice';
  const ubah = v && !salinan; v = v || { tanggal: hariIni(), customer: '', cc: '', ttd: '', item: [{ uraian: '', tarif: 0, qty: 1 }] };
  const dariOrder = v && v.order, tanya = () => dariOrder ? formOrder() : ubah ? lihatInvoice(v) : daftarInvoice(); const rid = acak();
  buka(ubah ? 'Ubah ' + v.no : 'Invoice baru', `<form class="belah"><div>
    <div class="kartu"><label for="cust">Customer (Bill To)</label><input id="cust" list="dcust" value="${esc(v.customer)}" placeholder="Nama orang atau perusahaan" autocomplete="off">
    <div class="dua"><div><label for="cc">CC atau alamat</label><input id="cc" value="${esc(v.cc)}" placeholder="Boleh kosong"></div><div><label for="tgl">Tanggal invoice</label><input id="tgl" type="date" value="${v.tanggal}"></div></div></div>
    <div class="kartu"><h2>Item</h2><div id="item"></div><button type="button" class="teks" id="tambah">Tambah item</button></div></div>
    <div class="kartu tetap"><div class="jml"><span>Total</span><span id="total"></span></div><p class="ket" id="terb"></p>
    ${pilihTtd(v.ttd)}<p class="galat" role="alert"></p><button class="pri lebar">${ubah ? 'Simpan perubahan' : 'Simpan dan buat PDF'}</button></div></form>`, tanya);
  const box = $('#item');
  const tambah = x => {
    const e = document.createElement('div'); e.className = 'it'; const id = acak();
    e.innerHTML = `<label for="u${id}">Uraian</label><textarea id="u${id}" class="u" placeholder="Sewa Innova Reborn Malang - Surabaya tanggal ...">${esc(x.uraian)}</textarea>
      <div class="dua"><div><label for="h${id}">Harga satuan (Rp)</label><input id="h${id}" class="h uang" value="${x.tarif ? ribu(x.tarif) : ''}"></div><div><label for="q${id}">Jumlah unit / hari</label><input id="q${id}" class="q" type="number" min="1" step="1" inputmode="numeric" value="${x.qty}"></div></div><button type="button" class="teks bad hapus">Hapus item</button>`;
    box.append(e); formatUang(e); e.querySelector('.hapus').onclick = () => { e.remove(); hitung(); }; hitung();
  };
  const ambil = () => [...box.querySelectorAll('.it')].map(e => ({ uraian: e.querySelector('.u').value.trim(), tarif: angka(e.querySelector('.h').value), qty: Number(e.querySelector('.q').value) || 0 }));
  const hitung = () => { const t = ambil().reduce((s, x) => s + x.tarif * x.qty, 0); $('#total').textContent = rp(t); $('#terb').textContent = terbilang(t); box.querySelectorAll('.hapus').forEach(b => { b.hidden = box.children.length < 2; }); };
  v.item.forEach(tambah); $('#tambah').onclick = () => tambah({ uraian: '', tarif: 0, qty: 1 });
  const f = isi.querySelector('form'); f.oninput = hitung; f.addEventListener('hitung', hitung); aturPilih('#ttd', rekening); rekening();
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const d = { no: ubah ? v.no : '', customer: $('#cust').value.trim(), cc: $('#cc').value.trim(), tanggal: $('#tgl').value, ttd: nilaiPilih('#ttd'), item: ambil(), rid };
    if (!d.customer) throw new Error('Customer belum diisi.'); if (!d.tanggal) throw new Error('Tanggal belum diisi.');
    if (d.item.some(x => !x.uraian || !x.tarif || !(x.qty > 0))) throw new Error('Lengkapi uraian, harga, dan jumlah di setiap item.');
    if (!d.ttd) throw new Error('Pilih tanda tangan dan rekening.');
    // Isian yang diubah setelah gagal terkirim dianggap kiriman baru
    d.rid = rid + '_' + JSON.stringify(d).split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
    if (dariOrder) sertaOrder(d);
    const r = await minta('invoiceSimpan', d); if (dariOrder || kembaliOrder('invoice', r.invoice.no)) { catatOrder('invoice', r.invoice); terimaOrder(r.order); } kabar(r.invoice.no + ' tersimpan.'); lihatInvoice(r.invoice, true);
  }); };
}
function lihatInvoice(v, baru) {
  layar.aktif = 'invoice';
  buka(v.no, `<div class="belah"><div class="kartas"></div><div><div class="kartu"><dl><dt>Customer</dt><dd>${esc(v.customer)}${v.cc ? '<br>' + esc(v.cc) : ''}</dd><dt>Tanggal</dt><dd>${tglH(v.tanggal)}</dd></dl>
    <table style="margin-top:12px">${v.item.map(x => `<tr><td>${esc(x.uraian)}<div class="ket" style="margin:0">${x.qty} x ${rp(x.tarif)}</div></td><td class="n">${rp(x.tarif * x.qty)}</td></tr>`).join('')}</table><div class="jml"><span>Total</span><span>${rp(v.total)}</span></div></div>
    <div id="bagianTtd">${v.ttd ? '' : pilihTtd('')}</div>${v.ttd ? tombolPdf : '<div id="pdf" class="aksi"></div>'}
    <div class="aksi">${boleh('kuitansi') ? '<button id="kw">Buat kuitansi</button>' : ''}<button id="ubah">Ubah</button><button id="salin">Salin jadi invoice baru</button></div></div></div>`, kembaliOrder('invoice', v.no) || daftarInvoice);
  const pdf = kode => { $('#pdf').innerHTML = '<p class="ket">Menyiapkan PDF...</p>'; const x = { ...v, ttd: kode }; siapkanPdf(async () => pdfInvoice(x, S.ttd[kode], await ambilTtd(kode)), 'Invoice-' + namaBerkas(v.customer).slice(0, 40) + '-' + namaBerkas(v.no) + '.pdf', baru); };
  if (v.ttd && S.ttd[v.ttd]) pdf(v.ttd); else { if (v.ttd) { $('#bagianTtd').innerHTML = pilihTtd(''); $('#pdf').innerHTML = ''; } aturPilih('#ttd', k => { rekening(); pdf(k); }); rekening(); }
  if ($('#kw')) $('#kw').onclick = () => formKuitansi({ tanggal: hariIni(), dari: v.customer, untuk: v.item.map(x => x.uraian).join('; ') + ' (Invoice ' + v.no + ')', jumlah: v.total, unit: '', driver: '', ket: '', ttd: v.ttd || nilaiPilih('#ttd') }, () => lihatInvoice(v));
  $('#ubah').onclick = () => formInvoice(v); $('#salin').onclick = () => formInvoice({ ...v, tanggal: hariIni() }, true);
}

// ---------- Kuitansi ----------
function daftarKuitansi() {
  layar.aktif = 'kuitansi';
  muat('Kuitansi', menu, () => minta('kuitansiDaftar'), r => {
    isi.innerHTML = '<input class="cari" id="cari" type="search" placeholder="Cari nama atau nomor" aria-label="Cari kuitansi"><div id="hasil"></div>';
    atasAksi('Buat kuitansi', pilihInvoice);
    cari(r.kuitansi, x => `<span><b>${esc(x.dari)}</b><small>${esc(x.no)}, ${tglP(x.tanggal)}</small></span><em>${rp(x.jumlah)}</em>`, x => lihatKuitansi(x));
  });
}
function pilihInvoice() {
  layar.aktif = 'kuitansi';
  muat('Pilih invoice', daftarKuitansi, () => minta('invoiceDaftar'), r => {
    isiCustomer(r.invoice); isi.innerHTML = '<p class="ket" style="margin:0 0 14px">Pilih invoice yang dibayar. Kalau tidak ada invoicenya, <button class="teks" id="kosong" style="min-height:32px;padding:0">isi sendiri</button></p><input class="cari" id="cari" type="search" placeholder="Cari nama, nomor, atau rute" aria-label="Cari invoice"><div id="hasil"></div>';
    $('#kosong').onclick = () => formKuitansi({ tanggal: hariIni(), dari: '', untuk: '', jumlah: 0, unit: '', driver: '', ket: '', ttd: '' }, pilihInvoice);
    cari(r.invoice, barisInvoice, v => formKuitansi({ tanggal: hariIni(), dari: v.customer, untuk: v.item.map(x => x.uraian).join('; ') + ' (Invoice ' + v.no + ')', jumlah: v.total, unit: '', driver: '', ket: '', ttd: v.ttd }, pilihInvoice));
  });
}
function formKuitansi(v, kembali) {
  layar.aktif = 'kuitansi';
  const rid = acak();
  buka(v.no ? 'Ubah ' + v.no : 'Kuitansi baru', `<form class="belah"><div class="kartu">
    <label for="dr">Sudah terima dari</label><input id="dr" list="dcust" value="${esc(v.dari)}" autocomplete="off">
    <div class="dua"><div><label for="jm">Jumlah (Rp)</label><input id="jm" class="uang" value="${v.jumlah ? ribu(v.jumlah) : ''}"></div><div><label for="tgl">Tanggal</label><input id="tgl" type="date" value="${v.tanggal}"></div></div><p class="ket" id="terb"></p>
    <label for="ut">Untuk pembayaran</label><textarea id="ut">${esc(v.untuk)}</textarea>
    <div class="dua"><div><label for="un">Unit</label><input id="un" value="${esc(v.unit)}" placeholder="Boleh kosong"></div><div><label for="dv">Driver</label><input id="dv" list="ddriver" value="${esc(v.driver)}" placeholder="Boleh kosong" autocomplete="off"></div></div>
    <label for="kt">Keterangan</label><input id="kt" value="${esc(v.ket)}" placeholder="Boleh kosong, misalnya DP atau pelunasan"></div>
    <div class="kartu tetap">${pilihTtd(v.ttd)}<p class="galat" role="alert"></p><button class="pri lebar">${v.no ? 'Simpan perubahan' : 'Simpan dan buat PDF'}</button></div></form>`, kembali);
  const f = isi.querySelector('form'), h = () => { $('#terb').textContent = terbilang(angka($('#jm').value)); }; formatUang(f); f.addEventListener('hitung', h); h(); aturPilih('#ttd', rekening); rekening();
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const d = { no: v.no || '', tanggal: $('#tgl').value, dari: $('#dr').value.trim(), untuk: $('#ut').value.trim(), jumlah: angka($('#jm').value), unit: $('#un').value, driver: $('#dv').value, ket: $('#kt').value, ttd: nilaiPilih('#ttd') };
    if (!d.dari || !d.untuk || !d.jumlah) throw new Error('Isi nama, jumlah, dan untuk pembayaran apa.'); if (!d.tanggal) throw new Error('Tanggal belum diisi.'); if (!d.ttd) throw new Error('Pilih tanda tangan.');
    d.rid = rid + '_' + JSON.stringify(d).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    if (v.order) { sertaOrder(d); d.kwUntuk = v.order; }
    const r = await minta('kuitansiSimpan', d); if (v.order) { catatOrder('kuitansi', r.kuitansi, v.order); terimaOrder(r.order); } kabar(r.kuitansi.no + ' tersimpan.'); lihatKuitansi(r.kuitansi, true);
  }); };
}
function lihatKuitansi(v, baru) {
  layar.aktif = 'kuitansi';
  const kode = S.ttd[v.ttd] ? v.ttd : '';
  buka(v.no, `<div class="belah"><div class="kartas"></div><div><div class="kartu"><dl><dt>Dari</dt><dd>${esc(v.dari)}</dd><dt>Tanggal</dt><dd>${tglH(v.tanggal)}</dd><dt>Untuk</dt><dd>${esc(v.untuk)}</dd>${v.unit ? `<dt>Unit</dt><dd>${esc(v.unit)}</dd>` : ''}${v.driver ? `<dt>Driver</dt><dd>${esc(v.driver)}</dd>` : ''}${v.ket ? `<dt>Keterangan</dt><dd>${esc(v.ket)}</dd>` : ''}</dl><div class="jml"><span>Jumlah</span><span>${rp(v.jumlah)}</span></div></div>
    ${v.jumlah > 5e6 ? '<p class="ket">Jumlahnya di atas Rp5.000.000, jadi kuitansi ini perlu meterai Rp10.000.</p>' : ''}${kode ? tombolPdf : pilihTtd('') + '<div id="pdf" class="aksi"></div>'}<div class="aksi"><button id="ubah">Ubah</button></div></div></div>`, kembaliOrder('kuitansi', v.no) || daftarKuitansi);
  const pdf = k => { $('#pdf').innerHTML = '<p class="ket">Menyiapkan PDF...</p>'; siapkanPdf(async () => pdfKuitansi(v, S.ttd[k], await ambilTtd(k)), 'Kuitansi-' + namaBerkas(v.dari).slice(0, 40) + '-' + namaBerkas(v.no) + '.pdf', baru); };
  if (kode) pdf(kode); else { aturPilih('#ttd', k => { rekening(); pdf(k); }); rekening(); }
  $('#ubah').onclick = () => formKuitansi(v, () => lihatKuitansi(v));
}

// ---------- Order: tempel format order dari WA, lalu buat SPJ, invoice, dan kuitansi ----------
// Order terakhir disimpan di tab browser ini saja, supaya tidak hilang saat pindah layar atau dimuat ulang
function simpanOrder(o) { S.order = o; try { o ? sessionStorage.setItem('gj_order', JSON.stringify(o)) : sessionStorage.removeItem('gj_order'); } catch (e) { } }
try { S.order = JSON.parse(sessionStorage.getItem('gj_order')); } catch (e) { }
// Daftar order dan pembayaran perlu server VERSI 5; sebelum itu order hanya diingat di browser
const orderServer = () => S.versi >= 5 && boleh('spj');
const RUJUK = { spj: v => ({ id: v.id, tanggal: v.tanggal }), invoice: v => ({ no: v.no, tanggal: v.tanggal, ttd: v.ttd }) };
function catatOrder(k, v, kw) {
  const o = S.order; if (!o) return;
  if (k === 'kuitansi') { o.jadi.kw = o.jadi.kw || {}; o.jadi.kw[kw] = v.no; } else o.jadi[k] = RUJUK[k](v);
  simpanOrder(o);
}
const isiOrder = o => { const { jadi, bayaran, jejak, rid, ke, tersimpan, oleh, ...x } = o; return { ...x, id: rid }; };
const sertaOrder = d => { if (orderServer() && S.order && S.order.tanggal && (S.order.tamu || S.order.agen)) d.order = isiOrder(S.order); return d; };
// Jawaban server menjadi keadaan order yang sekarang
function terimaOrder(x) { const o = S.order; if (!x || !o || o.rid !== x.id) return; o.jadi = x.jadi; o.bayaran = x.bayaran; o.oleh = x.oleh; o.tersimpan = true; simpanOrder(o); }
const ridOrder = (o, d) => o.rid + '_' + (o.ke || 0) + '_' + JSON.stringify(d).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
const selesaiKirim = o => { o.ke = (o.ke || 0) + 1; if (S.order === o) simpanOrder(o); };
function lihatJadi(k, id, tgl) {
  const cari = { spj: ['jadwal', r => r.spj.find(x => x.id === id), lihatSpj], invoice: ['invoiceDaftar', r => r.invoice.find(x => x.no === id), lihatInvoice], kuitansi: ['kuitansiDaftar', r => r.kuitansi.find(x => x.no === id), lihatKuitansi] }[k];
  muat(k === 'spj' ? 'SPJ' : id, formOrder, () => minta(cari[0], { tanggal: tgl }), r => { const v = cari[1](r); if (!v) throw new Error('Tidak ditemukan. Mungkin sudah dihapus atau diubah di sheet.'); cari[2](v); });
}
const dibayarOrder = o => o.dp + (o.bayaran || []).reduce((t, b) => t + b.jumlah, 0), sisaOrder = o => o.harga - dibayarOrder(o);
// Data yang masih perlu dilengkapi untuk order yang belum lewat dan belum dibuatkan SPJ
const kurangOrder = o => hariOrder(o).pop() < hariIni() || o.jadi && o.jadi.spj ? [] : [!o.unit && 'unit', !o.lepas && !o.nama && 'driver', o.tamu === TANPA_NAMA ? 'nama tamu' : !o.wa && !o.agen && 'nomor HP', !o.harga && 'harga'].filter(Boolean);
const teksKurang = o => { const k = kurangOrder(o); return k.length ? `<small>Belum ada ${k.length > 1 ? k.slice(0, -1).join(', ') + ' dan ' + k[k.length - 1] : k[0]}</small>` : ''; };
const barisOrder = x => `<span><b>${esc(x.tamu || x.agen)}</b><small>${esc([tanggalOrder(x), x.unit, x.lepas ? 'lepas kunci' : x.nama].filter(Boolean).join(', '))}</small>${teksKurang(x)}</span>${!x.harga ? kurangOrder(x).length ? '' : '<span class="ket" style="margin:0">Harga belum diisi</span>' : sisaOrder(x) > 0 ? `<em>${rp(sisaOrder(x))}</em>` : '<span class="ada">Lunas</span>'}`;
function bukaOrder(x) { const { id, ...o } = x; simpanOrder({ ...o, rid: id, tersimpan: true, ke: Date.now() }); formOrder(); }
const belumLunas = d => d.filter(x => !x.harga || sisaOrder(x) > 0).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
// ---------- Order per tanggal: jadwal unit, sheet Driver, dan order aplikasi jadi satu ----------
const TAB_ORDER = k => `<div class="pilih ${S.versi >= 7 ? '' : 'd2'} tab" id="tab" role="group" aria-label="Order yang ditampilkan">${(S.versi >= 7 ? [['tgl', 'Per tanggal']] : []).concat([['', 'Belum lunas'], ['1', 'Semua order']]).map(([v, l]) => `<button data-v="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
const pilihTabOrder = v => v === 'tgl' ? layarBulan(hariIni()) : daftarOrder(!!v);
const tambahHari = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function layarBulan(tgl) {
  layar.aktif = 'spj'; const bl = tgl.slice(0, 7);
  muat('Order per tanggal', menu, () => minta('orderBulan', { bulan: bl }), r => { gambarBulan(r, tgl); });
}
function gambarBulan(r, tgl) {
  const [y, m] = r.bulan.split('-').map(Number), n = Object.keys(r.hari).length, geser = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, jalan = h => r.hari[h].filter(x => !x.jenis), ini = hariIni();
  const kali = (d) => { const t = new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7); return t === ini.slice(0, 7) ? ini : t + '-01'; };
  isi.innerHTML = `${TAB_ORDER('tgl')}${r.catatan.map(x => `<p class="ket" style="margin:0 0 10px">${esc(x)}</p>`).join('')}<input class="cari" id="cariBulan" type="search" list="dbulan" placeholder="Cari agen, unit, atau driver" aria-label="Cari agen, unit, atau driver" autocomplete="off" value="${esc(S.cariBulan || '')}"><datalist id="dbulan">${saranBulan(r).map(x => `<option value="${esc(x)}">`).join('')}</datalist><div class="belah"><div class="kartu tetap kanan"><div class="blnKepala"><button id="blnMundur" aria-label="Bulan sebelumnya"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><b>${BLN[m - 1]} ${y}</b><button id="blnMaju" aria-label="Bulan berikutnya"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
    <div class="bln">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(geser)}${Array.from({ length: n }, (_, i) => `<button data-h="${i + 1}" aria-label="${i + 1} ${BLN[m - 1]}, ${jalan(i + 1).length} order">${i + 1}<small>${jalan(i + 1).length || ''}</small></button>`).join('')}</div><p class="ket" id="ketBulan">Angka kecil adalah jumlah order di tanggal itu.</p></div><div id="harian"></div></div>`;
  aturPilih('#tab', pilihTabOrder); atasAksi('Input order', () => layarOrder(r.bulan + '-' + String(pilih).padStart(2, '0')));
  $('#blnMundur').onclick = () => layarBulan(kali(-1)); $('#blnMaju').onclick = () => layarBulan(kali(1));
  const tampil = h => {
    const t = r.bulan + '-' + String(h).padStart(2, '0'), L = r.hari[h], j = jalan(h), lain = L.filter(x => x.jenis), kosong = r.unit.filter(x => !L.some(z => pakaiKolom(r, z, x)));
    document.querySelectorAll('.bln button').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.h === h); b.classList.toggle('ini', r.bulan + '-' + b.dataset.h.padStart(2, '0') === ini); });
    const status = x => { const o = x.app && r.order[x.app]; return o ? !o.harga ? kurangOrder(o).length ? '' : '<span class="ket" style="margin:0">Harga belum diisi</span>' : sisaOrder(o) > 0 ? `<em>Sisa ${rp(sisaOrder(o))}</em>` : '<span class="ada">Lunas</span>' : ''; };
    $('#harian').innerHTML = `<h2>${tglH(t)}</h2><p class="ket" style="margin:0 0 12px">${j.length ? j.length + ' order' : 'Belum ada order.'}</p>${j.length ? `<div class="daftar">${j.map((x, i) => `<button data-i="${i}"><span><b>${esc(x.order || 'Tanpa nama order')}</b><small>${esc([x.unit || 'unit belum diisi', /^(lk\b|lepas)/i.test(x.driver) ? 'lepas kunci' : x.driver || 'driver belum diisi'].filter(Boolean).join(', '))}</small>${x.app && r.order[x.app] ? teksKurang(r.order[x.app]) : ''}</span>${status(x)}</button>`).join('')}</div>` : ''}
      ${lain.length ? `<p class="ket">${esc(lain.map(x => x.unit + ': ' + x.jenis).join(', '))}</p>` : ''}${kosong.length ? `<p class="ket">Unit kosong: ${esc(kosong.join(', '))}</p>` : ''}`;
    $('#harian').querySelectorAll('.daftar button').forEach(b => { b.onclick = () => {
      bukaIsi(j[+b.dataset.i], h);
    }; });
  };
  const bukaIsi = (x, h) => {
    S.kalender = r.bulan + '-' + String(h).padStart(2, '0');
    if (x.app) return bukaOrder(r.order[x.app]); if (x.oleh) return kabar('Order ini dimasukkan oleh ' + x.oleh + '.');
    orderDariJadwalUnit(r, x, h);
  };
  // Pencarian: siapa memakai unit apa, tanggal berapa, dan drivernya siapa
  let pilih = +tgl.slice(8);
  const cariPakai = () => {
    const q = $('#cariBulan').value.trim(); S.cariBulan = q; $('.bln').hidden = $('#ketBulan').hidden = !!q; if (!q) return tampil(pilih);
    const L = pakaiUnit(r, q), hr = L.reduce((t, x) => t + x.z - x.a + 1, 0), B = BLN[m - 1].slice(0, 3);
    $('#harian').innerHTML = `<h2>${esc(q)}, ${BLN[m - 1]} ${y}</h2><p class="ket" style="margin:0 0 12px">${L.length ? L.length + ' pemakaian, total ' + hr + ' hari unit' : 'Tidak ada di bulan ini. Coba bulan lain dengan tombol panah.'}</p>${L.length ? `<div class="daftar">${L.map((g, i) => `<button data-i="${i}"><span><b>${esc(g.x.unit || 'Unit belum diisi')}</b><small>${esc([g.x.order || (g.x.jenis ? '' : 'Tanpa nama order'), g.x.jenis && !(g.x.order || '').toLowerCase().includes(g.x.jenis) ? g.x.jenis : '', g.x.jenis ? g.x.driver : /^(lk\b|lepas)/i.test(g.x.driver) ? 'lepas kunci' : g.x.driver ? 'driver ' + g.x.driver : 'driver belum diisi'].filter(Boolean).join(', '))}</small></span><span class="tglPakai">${g.a === g.z ? g.a : g.a + ' - ' + g.z} ${B}</span></button>`).join('')}</div>` : ''}`;
    $('#harian').querySelectorAll('.daftar button').forEach(b => { const g = L[+b.dataset.i]; b.onclick = () => g.x.jenis ? ($('#cariBulan').value = '', pilih = g.a, cariPakai()) : bukaIsi(g.x, g.a); });
  };
  $('#cariBulan').oninput = cariPakai;
  document.querySelectorAll('.bln button').forEach(b => { b.onclick = () => { pilih = +b.dataset.h; tampil(pilih); }; }); cariPakai();
}
// Order aplikasi yang sudah memilih unit dihitung memakai unit itu, walaupun sheet jadwal belum terisi
const pakaiKolom = (r, z, unit) => z.unit === unit || !!(z.app && r.order[z.app] && r.order[z.app].kolom === unit);
// Tanggal berurutan dengan unit, order, dan driver yang sama dijadikan satu baris
function pakaiUnit(r, q) {
  const kata = q.toLowerCase().split(/\s+/), out = [], buka = {};
  Object.keys(r.hari).map(Number).sort((a, b) => a - b).forEach(h => r.hari[h].forEach(x => {
    const o = x.app && r.order[x.app], t = [x.unit, x.order, x.driver, x.jenis, o && o.tamu, o && o.agen, o && o.unit].filter(Boolean).join(' ').toLowerCase(); if (!kata.every(k => t.includes(k))) return;
    const k = [x.unit, x.order, x.driver, x.jenis, x.app || ''].join('|').toLowerCase(), g = buka[k];
    if (g && g.z === h - 1) g.z = h; else if (!g || g.z !== h) out.push(buka[k] = { a: h, z: h, x });
  }));
  return out;
}
// Saran pencarian: nama order dipotong di kata pertama supaya "Pdd rakum" dan "Pdd ot" ketemu lewat "PDD"
function saranBulan(r) {
  const n = {}, tambah = v => { v = (v || '').trim(); if (v.length > 1 && !n[v.toLowerCase()]) n[v.toLowerCase()] = v; };
  Object.values(r.hari).flat().forEach(x => { if (!x.jenis) tambah((x.order || '').split(/[\/,]/)[0]); tambah(x.driver); }); r.unit.forEach(tambah);
  return Object.values(n).sort((a, b) => a.localeCompare(b));
}
// Order yang baru ada di sheet dibuka sebagai order aplikasi, supaya harga, DP, SPJ, dan invoice bisa dilengkapi.
// Tanggal berurutan dengan unit dan order yang sama dihitung sebagai satu sewa.
function orderDariJadwalUnit(r, x, h) {
  const sama = k => (r.hari[k] || []).some(z => !z.app && !z.oleh && !z.jenis && z.unit === x.unit && z.order.toLowerCase() === x.order.toLowerCase() && (!z.driver || !x.driver || z.driver.toLowerCase() === x.driver.toLowerCase()));
  let a = h, z = h; if (x.order) { while (sama(a - 1)) a--; while (sama(z + 1)) z++; }
  const lepas = /^(lk\b|lepas)/i.test(x.driver), o = bacaOrder(''), d = S.driver.find(y => y.nama.toLowerCase() === x.driver.toLowerCase());
  simpanOrder({ ...o, agen: x.order, unit: x.unit, kolom: x.luar ? '-' : x.unit, lepas, include: lepas ? 'Mobil' : driverSaja(x) ? 'Jasa driver' : o.include, exclude: driverSaja(x) ? LUAR_DRIVER : o.exclude, nama: lepas ? '' : d ? d.nama : x.driver, hp: d ? d.hp : '', tanggal: r.bulan + '-' + String(a).padStart(2, '0'), hari: z - a + 1, rid: acak(), jadi: {}, bayaran: [] });
  formOrder();
}
function daftarOrder(semua) {
  layar.aktif = 'spj';
  S.kalender = '';
  muat('Daftar order', menu, () => minta('orderDaftar'), r => {
    const d = semua ? r.order : belumLunas(r.order), t = belumLunas(r.order).reduce((n, x) => n + Math.max(0, sisaOrder(x)), 0);
    isi.innerHTML = `${TAB_ORDER(semua ? '1' : '')}
      ${semua ? '' : `<div class="kartu" style="margin-bottom:14px"><div class="jml"><span>Total belum dibayar</span><span>${rp(t)}</span></div></div>`}<input class="cari" id="cari" type="search" placeholder="Cari nama, unit, atau tujuan" aria-label="Cari order"><div id="hasil"></div>`;
    aturPilih('#tab', pilihTabOrder); atasAksi('Input order', () => layarOrder()); cari(d, barisOrder, bukaOrder);
  });
}
const kembaliOrder = (k, id) => { const x = S.order && S.order.jadi[k]; return k === 'kuitansi' ? id && S.order && Object.values(S.order.jadi.kw || {}).includes(id) ? () => formOrder() : null : x && id && (x.id || x.no) === id ? () => formOrder() : null; };
// Pilih tanggal satu per satu untuk order yang tanggalnya tidak berurutan (server VERSI 9).
// list() mengembalikan daftar tanggal, atau null kalau memakai tanggal + jumlah hari biasa.
function pilihTanggal(idTgl, idHari, awal, ubah) {
  const biasa = [$(idTgl).parentElement, $(idHari).parentElement], box = document.createElement('div'); let L = awal && awal.length ? awal : null, bl = '';
  if (S.versi < 9) return { list: () => null };
  box.className = 'tglAcak'; biasa[1].after(box);
  const gambar = () => {
    biasa.forEach(x => { x.hidden = !!L; });
    if (!L) { box.innerHTML = '<button type="button" class="teks">Tanggal tidak berurutan</button>'; box.firstChild.onclick = () => { const t = $(idTgl).value; L = t ? hariOrder({ tanggal: t, hari: Math.min(31, +$(idHari).value || 1) }) : []; bl = ''; gambar(); }; return; }
    bl = bl || (L[0] || hariIni()).slice(0, 7); const [y, m] = bl.split('-').map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), geser = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, iso = h => bl + '-' + String(h).padStart(2, '0');
    box.innerHTML = `<div class="blnKepala"><button type="button" aria-label="Bulan sebelumnya" data-g="-1"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><b>${BLN[m - 1]} ${y}</b><button type="button" aria-label="Bulan berikutnya" data-g="1"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
      <div class="bln">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(geser)}${Array.from({ length: n }, (_, i) => `<button type="button" data-t="${iso(i + 1)}" aria-label="${tglP(iso(i + 1))}" aria-pressed="${L.includes(iso(i + 1))}" class="${iso(i + 1) === hariIni() ? 'ini' : ''}">${i + 1}</button>`).join('')}</div>
      <p class="ket">${L.length ? `<b>${L.length} hari:</b> ${esc(teksTgl(L))}` : 'Ketuk setiap tanggal yang dipakai.'}</p><button type="button" class="teks" data-b="1">Pakai tanggal berurutan</button>`;
  };
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b || !L) return;
    if (b.dataset.g) { bl = new Date(Date.UTC(+bl.slice(0, 4), +bl.slice(5) - 1 + +b.dataset.g, 1)).toISOString().slice(0, 7); return gambar(); }
    if (b.dataset.b) { $(idTgl).value = L[0] || ''; $(idHari).value = Math.max(1, L.length); L = null; }
    else if (b.dataset.t) { const t = b.dataset.t; if (!L.includes(t) && L.length > 30) return kabar('Paling banyak 31 tanggal.'); L = L.includes(t) ? L.filter(x => x !== t) : L.concat(t).sort(); }
    else return;
    gambar(); ubah();
  };
  gambar(); return { list: () => L };
}
// Dua cara: isi singkat (cukup nama dan tanggal, sisanya menyusul) atau tempel format order dari WA
function layarOrder(tgl, cara, mobil) {
  S.kalender = ''; layar.aktif = 'spj'; const o = S.order, sv = orderServer(), wa = !sv || cara === 'wa';
  buka('Input order', `<div class="sempit">${sv ? `<div class="pilih d2 tab" id="cara" role="group" aria-label="Cara input"><button data-v="" aria-pressed="${!wa}">Isi singkat</button><button data-v="wa" aria-pressed="${wa}">Tempel dari WA</button></div>` : ''}<div id="isiCara"></div>
    ${o ? `<h2>Order terakhir</h2><div class="daftar"><button id="lanjut"><span><b>${esc(o.tamu || o.agen || 'Tanpa nama')}</b><small>${esc([o.tanggal && tglP(o.tanggal), o.rute.split('\n')[0]].filter(Boolean).join(', '))}</small></span><span class="ubah">Buka</span></button></div>` : ''}</div>`, () => sv ? daftarOrder() : layarSpj(hariIni()));
  if (sv) { atasAksi('Daftar order', () => pilihTabOrder(S.versi >= 7 ? 'tgl' : '')); $('#atasAksi button').className = ''; $('#cara').onclick = e => { const b = e.target.closest('button'); if (b && b.getAttribute('aria-pressed') !== 'true' && bolehPindah()) layarOrder(tgl, b.dataset.v); }; }
  if (o) $('#lanjut').onclick = () => { if (bolehPindah()) formOrder(); };
  wa ? tempelOrder() : orderSingkat(tgl, mobil);
}
function tempelOrder() {
  $('#isiCara').innerHTML = `<div class="kartu"><label for="teks">Format order dari WhatsApp</label><textarea id="teks" style="min-height:260px" placeholder="Tempel di sini. Kalau harga dan DP ada di pesan lain, tempel juga di bawahnya."></textarea>
    <p class="galat" role="alert"></p><button class="pri lebar" id="baca">Baca order</button></div>
    <div class="kartu"><h2>Format kosong untuk konsumen</h2><p class="ket" style="margin:0">Kirim ini ke konsumen. Setelah diisi, tempel balasannya di atas. Harga, DP, driver, dan nomor polisi diisi di langkah berikutnya.</p><div class="aksi"><button id="salinFormat">Salin format</button><button id="kirimFormat">Kirim lewat WA</button></div></div>`;
  $('#salinFormat').onclick = () => salin(FORMAT_ORDER); $('#kirimFormat').onclick = () => open('https://wa.me/?text=' + encodeURIComponent(FORMAT_ORDER), '_blank', 'noopener');
  $('#baca').onclick = () => {
    const v = bacaOrder($('#teks').value);
    if (!v.tamu && !v.tanggal && !v.rute && !v.lokasi) { isi.querySelector('.galat').textContent = $('#teks').value.trim() ? 'Format ordernya belum terbaca. Pastikan ada baris seperti "Penyewa :" dan "Tanggal :".' : 'Tempel dulu teks ordernya.'; return; }
    // Server lama hanya mengenal tanggal berurutan: daftar tanggalnya disimpan di catatan
    if (v.tgl && S.versi < 9) { v.catatan = ['Tanggal ' + tanggalOrder(v), v.catatan].filter(Boolean).join(', '); v.tgl = ''; v.hari = 1; }
    simpanOrder({ ...v, hp: '', rid: acak(), jadi: {}, bayaran: [] }); formOrder();
  };
}
const TANPA_NAMA = 'Tamu belum diisi';
function orderSingkat(tgl, mobil) {
  $('#isiCara').innerHTML = `<form class="kartu"><div class="dua"><div><label for="q_tgl" style="margin-top:0">Tanggal</label><input id="q_tgl" type="date" value="${tgl || ''}"></div><div><label for="q_hari" style="margin-top:0">Jumlah hari</label><input id="q_hari" type="number" min="1" max="31" inputmode="numeric" value="1"></div></div>
    <label id="lq">Jenis sewa</label><div class="pilih" id="q_jenis" role="group" aria-labelledby="lq"><button type="button" data-v="" aria-pressed="true">Dengan driver</button><button type="button" data-v="1" aria-pressed="false">Lepas kunci</button><button type="button" data-v="d" aria-pressed="false">Driver saja</button></div>
    <label for="q_unit" id="lunit"></label><input id="q_unit" autocomplete="off"><div id="q_kosong"></div><div id="q_dr"><label for="q_driver">Driver (boleh kosong)</label><input id="q_driver" list="ddriver" placeholder="Pilih atau ketik nama" autocomplete="off"><div id="q_drinfo"></div></div>
    <label for="q_nama">Nama tamu atau agen (boleh kosong)</label><input id="q_nama" autocomplete="off"><label class="centang"><input type="checkbox" id="q_agen">Order ini dari agen</label>
    <label for="q_harga">Harga total (boleh kosong)</label><input id="q_harga" class="uang"><label for="q_cat">Catatan (boleh kosong)</label><input id="q_cat" placeholder="Tujuan, jam jemput, atau permintaan tamu">
    <p class="galat" role="alert"></p><button class="pri lebar">Simpan order</button><button type="button" class="lebar" id="q_lengkap" style="margin-top:10px">Isi data lengkap</button><p class="ket">Cukup tanggal dan salah satu: unit, driver, atau nama. Sisanya bisa dilengkapi nanti.</p></form>`;
  const f = isi.querySelector('form'), rid = acak(), bulan = {}; formatUang(f); let unit = [];
  const jenis = () => nilaiPilih('#q_jenis'), tglQ = pilihTanggal('#q_tgl', '#q_hari', null, () => { layar.kotor = true; cekUnit(); });
  const hariQ = () => tglQ.list() || hariOrder({ tanggal: $('#q_tgl').value, hari: Math.min(31, Math.max(1, Math.round(Number($('#q_hari').value)) || 1)) });
  // Unit yang kosong di semua tanggal sewa; unit yang sudah terpakai diberi peringatan
  const cekUnit = async () => {
    const no = layar.no, el = $('#q_kosong'), D = hariQ(), t = D[0] || '', h = D.length, saja = jenis() === 'd';
    $('#q_dr').hidden = jenis() === '1'; $('#q_drinfo').innerHTML = ''; $('#lunit').textContent = saja ? 'Mobil tamu (boleh kosong)' : 'Unit (boleh kosong)'; $('#q_unit').placeholder = saja ? 'Avanza N 1234 AB' : 'Ketik jenis mobil atau pilih di bawah';
    if (S.versi < 7 || !/^20\d\d-/.test(t)) { el.innerHTML = ''; return; }
    const B = [...new Set(D.map(x => x.slice(0, 7)))];
    if (B.some(b => !bulan[b])) el.innerHTML = '<p class="ket">Memeriksa unit yang kosong...</p>';
    let R; try { R = await Promise.all(B.map(b => bulan[b] || (bulan[b] = minta('orderBulan', { bulan: b })))); } catch (e) { B.forEach(b => { delete bulan[b]; }); if (no === layar.no) el.innerHTML = ''; return; }
    if (no !== layar.no || hariQ().join() !== D.join() || (jenis() === 'd') !== saja) return;
    const dari = b => R[B.indexOf(b)], pakai = u => { for (const x of D) { const b = dari(x.slice(0, 7)), z = b.hari[+x.slice(8)].find(z => pakaiKolom(b, z, u)); if (z) return { tgl: x, z }; } };
    const dr = $('#q_driver').value.trim().toLowerCase(), sibuk = dr && jenis() !== '1' && D.map(x => ({ tgl: x, z: dari(x.slice(0, 7)).hari[+x.slice(8)].find(z => (z.driver || '').toLowerCase() === dr) })).find(x => x.z);
    $('#q_drinfo').innerHTML = sibuk ? `<p class="ket bad">${esc($('#q_driver').value.trim())} sudah ada jadwal ${tglP(sibuk.tgl)}: ${esc([sibuk.z.order, sibuk.z.unit].filter(Boolean).join(', '))}.</p>` : '';
    unit = R[0].unit; if (saja) { el.innerHTML = ''; return; } const kosong = unit.filter(u => !pakai(u) && R.every(b => b.unit.includes(u))), ketik = $('#q_unit').value.trim(), ada = unit.find(u => u.toLowerCase() === ketik.toLowerCase()), p = ada && pakai(ada);
    el.innerHTML = (p ? `<p class="ket bad">${esc(ada)} sudah terpakai ${tglP(p.tgl)}: ${esc(p.z.order || p.z.jenis || 'tanpa nama')}.</p>` : '') + (unit.length ? kosong.length ? `<p class="ket">Kosong ${h > 1 && !berurutan(D) ? 'di semua tanggal itu' : h > 1 ? tglS(t) + ' - ' + tglS(D[h - 1]) : tglS(t)}:</p><div class="keping">${kosong.map(u => `<button type="button" aria-pressed="${u === ada}">${esc(u)}</button>`).join('')}</div>` : '<p class="ket">Semua unit terpakai di tanggal ini.</p>' : '<p class="ket">Jadwal unit bulan ini belum ada di sheet.</p>');
    el.querySelectorAll('.keping button').forEach(b => { b.onclick = () => { $('#q_unit').value = b.getAttribute('aria-pressed') === 'true' ? '' : b.textContent; layar.kotor = true; cekUnit(); }; });
  };
  const susun = () => {
    const nama = $('#q_nama').value.trim(), agen = $('#q_agen').checked, j = jenis(), u = $('#q_unit').value.trim(), k = unit.find(x => x.toLowerCase() === u.toLowerCase()), kosong = bacaOrder(''), dn = j === '1' ? '' : $('#q_driver').value.trim(), dd = S.driver.find(x => x.nama.toLowerCase() === dn.toLowerCase());
    return { ...kosong, tamu: agen && nama ? '' : nama || TANPA_NAMA, agen: agen ? nama : '', nama: dd ? dd.nama : dn, ...isiTanggal(hariQ()), lepas: j === '1', unit: j === 'd' ? (MOBIL_TAMU + ' ' + u).trim() : k || u, kolom: j === 'd' ? '-' : k || '', harga: angka($('#q_harga').value), catatan: $('#q_cat').value.trim(),
      include: j === 'd' ? 'Jasa driver' : j ? 'Mobil' : kosong.include, exclude: j === 'd' ? LUAR_DRIVER : kosong.exclude, hp: dd ? dd.hp : '', rid, jadi: {}, bayaran: [] };
  };
  f.addEventListener('input', () => { layar.kotor = true; }); ['#q_tgl', '#q_hari', '#q_unit', '#q_driver'].forEach(k => $(k).addEventListener('change', cekUnit)); aturPilih('#q_jenis', () => { layar.kotor = true; $('#q_unit').value = ''; cekUnit(); });
  $('#q_lengkap').onclick = () => { layar.kotor = false; simpanOrder(susun()); formOrder(); layar.kotor = true; };
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const o = susun(), no = layar.no; if (!o.tanggal) throw new Error('Tanggal belum diisi.'); if (o.tamu === TANPA_NAMA && !mobilTamu(o.unit) && !o.nama) throw new Error('Isi salah satu: unit, driver, atau nama.');
    await cekUnit(); const b = [...f.querySelectorAll('.ket.bad')].map(x => x.textContent).join(' '); if (b && !confirm(b + ' Tetap simpan?')) return;
    const d = { isi: isiOrder(o), jadwal: S.versi >= 8 ? { unit: o.kolom || '-', hari: o.hari, tgl: o.tgl } : o.lepas && o.kolom ? { unit: o.kolom, hari: o.hari } : undefined }; d.rid = ridOrder(o, d);
    const r = await minta('orderSimpan', d); simpanOrder(o); terimaOrder(r.order); selesaiKirim(o); if (no !== layar.no) return;
    layar.kotor = false; const g = (r.isian || []).filter(x => !x.ok); kabar(g.length ? 'Order tersimpan. ' + g[0].teks : 'Order tersimpan.'); S.versi >= 7 ? layarBulan(o.tanggal) : daftarOrder();
  }); };
  if (mobil) $('#q_unit').value = mobil;
  cekUnit();
}
// Pilihan kolom di sheet jadwal unit (server VERSI 4). Tanpa daftar unit dari server, pilihan ini tidak tampil.
const PILIH_UNIT = '<div class="pilihUnit" hidden><label for="kolomUnit">Kolom di jadwal unit</label><select id="kolomUnit"></select></div>';
function isiPilihUnit(unit, teks, pilihan) {
  const el = $('#kolomUnit'), box = $('.pilihUnit'); if (!el) return; box.hidden = !(unit && unit.length); if (box.hidden) { el.innerHTML = ''; return; }
  const v = pilihan && (pilihan === '-' || unit.some(x => x.nama === pilihan)) ? pilihan : /^mobil tamu\b/i.test(teks) ? '-' : cocokUnit(teks, unit.map(x => x.nama));
  el.innerHTML = `<option value="">Pilih kolom</option>${unit.map(x => `<option value="${esc(x.nama)}">${esc(x.nama)}: ${esc(x.order || x.driver ? [x.order, x.driver].filter(Boolean).join(' - ') : 'kosong')}</option>`).join('')}<option value="-">Mobil luar, tidak ada di jadwal</option>`;
  el.value = v;
}
function pilihanJadwal(hari) {
  const el = $('#kolomUnit'); if (!el || $('.pilihUnit').hidden) return undefined;
  if (!el.value) throw new Error('Pilih kolom di jadwal unit dulu.'); return { unit: el.value, hari };
}
function formOrder() {
  layar.aktif = 'spj'; const o = S.order, uang = n => n ? ribu(n) : '';
  const i = (k, l, p = '', x = '') => `<div><label for="o_${k}">${l}</label><input id="o_${k}" value="${esc(o[k])}" placeholder="${p}" ${x}></div>`, t = (k, l) => `<label for="o_${k}">${l}</label><textarea id="o_${k}" style="min-height:64px">${esc(o[k])}</textarea>`;
  const ada = o.jadi, sv = orderServer(); o.bayaran = o.bayaran || [];
  buka('Order ' + (o.tamu || o.agen || 'baru'), `<div class="belah"><div>
    <div class="kartu"><h2>Driver dan unit</h2><div class="pilih" id="lepas" role="group" aria-label="Jenis sewa"><button type="button" data-v="" aria-pressed="${!o.lepas && !driverSaja(o)}">Dengan driver</button><button type="button" data-v="1" aria-pressed="${!!o.lepas}">Lepas kunci</button><button type="button" data-v="d" aria-pressed="${driverSaja(o)}">Driver saja</button></div>
      <div class="dua spj"><div id="kotakDriver"><label for="o_nama">Driver</label><input id="o_nama" list="ddriver" value="${esc(o.nama)}" placeholder="Pilih atau ketik nama" autocomplete="off"></div><div><label for="o_unit" id="lunit"></label><input id="o_unit" value="${esc(driverSaja(o) ? mobilTamu(o.unit) : o.unit)}"></div></div><div id="infoJadwal"></div>${PILIH_UNIT}<p class="galat" role="alert"></p><button class="pri lebar" id="keSpj">${ada.spj ? 'Simpan dan perbarui SPJ' : 'Buat SPJ'}</button><div class="aksi">${ada.spj ? '<button id="lihatSpj">Lihat SPJ</button>' : ''}${sv ? '<button id="simpan"></button>' : ''}</div><div id="isian"></div></div>
    <div class="kartu"><h2>Data order</h2><div class="dua spj">${i('tamu', 'Penyewa')}${i('wa', 'No HP penyewa', '+62', 'inputmode="tel"')}${i('tanggal', 'Tanggal', '', 'type="date"')}${i('hari', 'Jumlah hari', '', 'type="number" min="1" inputmode="numeric"')}${i('jam', 'Standby', '06.00')}${i('agen', 'Agen', 'Kosong kalau langsung dari tamu')}</div>
      ${t('lokasi', 'Penjemputan')}${t('rute', 'Tujuan')}${t('catatan', 'Catatan')}</div></div>
    <div><div class="kartu"><h2>Pembayaran</h2><div class="dua"><div><label for="o_harga">Harga total (Rp)</label><input id="o_harga" class="uang" value="${uang(o.harga)}"></div><div><label for="o_dp">DP (Rp)</label><input id="o_dp" class="uang" value="${uang(o.dp)}"></div></div><p class="ket" id="sisa"></p><div id="bayaran"></div>
      <label for="o_bayar">Cara bayar</label><input id="o_bayar" value="${esc(o.bayar)}" placeholder="Cash atau transfer"><label for="o_include">Sudah termasuk</label><input id="o_include" value="${esc(o.include)}"><label for="o_exclude">Belum termasuk</label><input id="o_exclude" value="${esc(o.exclude)}" placeholder="Tol, parkir, makan driver"><label for="o_charge">Charge tambahan</label><input id="o_charge" value="${esc(o.charge)}" placeholder="Lewat jam 22.00 dikenakan charge Rp50.000"></div>
    <div class="kartu" ${boleh('invoice') ? '' : 'hidden'}><h2>Invoice</h2><div class="aksi"><button id="keInv">${ada.invoice ? 'Lihat invoice ' + esc(ada.invoice.no) : 'Buat invoice'}</button></div></div>
    ${sv && o.tersimpan ? '<button class="teks bad" id="batalOrder">Batalkan order</button>' : ''}</div></div>`, () => sv ? S.kalender ? layarBulan(S.kalender) : daftarOrder() : layarOrder());
  atasAksi('Order baru', () => layarOrder()); $('#atasAksi button').className = '';
  const ISIAN = ['nama', 'unit', 'tamu', 'wa', 'tanggal', 'jam', 'agen', 'lokasi', 'rute', 'catatan', 'bayar', 'include', 'exclude', 'charge'];
  const ambil = () => {
    ISIAN.forEach(k => { o[k] = $('#o_' + k).value.trim(); }); if (nilaiPilih('#lepas') === 'd') { o.unit = (MOBIL_TAMU + ' ' + mobilTamu(o.unit)).trim(); o.kolom = '-'; }
    if (tglO.list()) Object.assign(o, isiTanggal(tglO.list())); else { o.hari = Math.max(1, Math.round(Number($('#o_hari').value)) || 1); o.tgl = ''; }
    o.harga = angka($('#o_harga').value); o.dp = angka($('#o_dp').value);
    const d = S.driver.find(y => y.nama.toLowerCase() === o.nama.toLowerCase()); if (d) { o.nama = d.nama; o.hp = d.hp; } else o.hp = '';
    simpanOrder(o); isi.querySelector('.galat').textContent = ''; tampil();
  };
  const tglO = pilihTanggal('#o_tanggal', '#o_hari', o.tgl ? hariOrder(o) : null, () => { simpanUbah(); cekJadwal(); });
  const simpanUbah = () => { ambil(); if (sv) layar.kotor = true; };
  const tampil = () => {
const sisa = sisaOrder(o), kw = ada.kw || {};
    $('#sisa').textContent = o.harga ? sisa < 0 ? 'Pembayaran lebih besar dari harga. Periksa lagi.' : sisa ? 'Sisa ' + rp(sisa) : 'Sudah lunas' : driverSaja(o) ? 'Harga belum diisi. Tarif driver saja mulai ' + rp(TARIF_DRIVER * o.hari) + (o.hari > 1 ? ' untuk ' + o.hari + ' hari.' : ' per hari.') : 'Harga belum diisi. SPJ tetap bisa dibuat.';
    if ($('#simpan')) $('#simpan').textContent = o.lepas && o.unit || S.versi >= 8 && !ada.spj && (o.unit || o.nama) ? 'Simpan dan isi jadwal' : o.tersimpan ? 'Simpan perubahan' : 'Simpan order saja';
    if ($('#simpan')) $('#simpan').className = o.lepas ? 'pri' : '';
    const baris = (o.dp ? [{ id: 'dp', ket: o.dp === o.harga ? 'Lunas' : 'DP', jumlah: o.dp }] : []).concat(o.bayaran);
    const box = $('#bayaran'), sidik = JSON.stringify([baris, kw, sisa > 0]); if (box.dataset.s === sidik) return lanjut(); box.dataset.s = sidik;
    box.innerHTML = (baris.length ? `<table style="margin-top:10px">${baris.map((x, n) => `<tr><td>${esc(x.ket)} ${rp(x.jumlah)}${x.tanggal ? `<div class="ket" style="margin:0">${esc([tglP(x.tanggal), x.cara].filter(Boolean).join(', '))}</div>` : ''}</td><td class="n">${boleh('kuitansi') ? `<button class="teks kw" data-i="${n}" style="min-height:32px">${kw[x.id] ? 'Lihat kuitansi' : 'Buat kuitansi'}</button>` : ''}${x.id !== 'dp' ? `<button class="teks bad hapusBayar" data-i="${n}" style="min-height:32px">Hapus</button>` : ''}</td></tr>`).join('')}</table>` : '')
      + (sv && o.harga && sisa > 0 ? '<button class="lebar" id="catatBayar">Catat pembayaran</button>' : '');
    box.querySelectorAll('.kw').forEach(t => { t.onclick = () => kuitansiOrder(baris[+t.dataset.i]); });
    box.querySelectorAll('.hapusBayar').forEach(t => { t.onclick = () => { const x = baris[+t.dataset.i]; if (confirm('Hapus pembayaran ' + rp(x.jumlah) + '?')) proses(t, () => kirimOrder('orderBayarHapus', { id: o.rid, bayar: x.id }), 'Menghapus...'); }; });
    if ($('#catatBayar')) $('#catatBayar').onclick = formBayar;
    lanjut();
  };
  const lanjut = () => {
    $('#kotakDriver').hidden = o.lepas; $('#keSpj').hidden = o.lepas;
    const ds = driverSaja(o); $('#lunit').textContent = ds ? 'Mobil tamu (boleh kosong)' : 'Unit dan nomor polisi'; $('#o_unit').placeholder = ds ? 'Avanza N 1234 AB' : 'Innova Reborn N 1234 AB';
    const n = o.wa.replace(/\D/g, ''); $('#ketWa').textContent = n && (n.length < 10 || n.length > 15) ? 'Nomornya sepertinya belum lengkap.' : '';
  };
  $('#o_wa').insertAdjacentHTML('afterend', '<p class="ket" id="ketWa"></p>');
  // Beri tahu kalau driver ini sudah punya jadwal di tanggal itu
  let jd = null, jdTgl = '';
  const cekJadwal = async () => {
    const no = layar.no, tgl = o.tanggal, el = $('#infoJadwal');
    if (tgl && jdTgl !== tgl) { jdTgl = tgl; jd = null; try { const r = await minta('jadwal', { tanggal: tgl }); if (no !== layar.no || jdTgl !== tgl) return; jd = r; } catch (e) { if (jdTgl === tgl) jdTgl = ''; return; } }
    isiPilihUnit(driverSaja(o) || o.lepas && !sv ? null : jd && jd.unit, o.unit, o.kolom);
    const sama = x => x.toLowerCase() === o.nama.toLowerCase(), a = jd && !o.lepas && o.nama ? jd.jadwal.filter(x => sama(x.driver)) : [], b = jd && !o.lepas && o.nama ? jd.spj.filter(x => sama(x.nama) && !(o.jadi.spj && o.jadi.spj.id === x.id)) : [];
    el.innerHTML = a.map(x => `<p class="ket">Jadwal ${esc(x.driver)} ${tglS(tgl)}: ${esc([x.unit, x.order].filter(Boolean).join(', '))}. ${x.unit && !driverSaja(o) && x.unit !== $('#kolomUnit').value ? '<button type="button" class="teks" style="min-height:32px;padding:0">Pakai unit ini</button>' : ''}</p>`).join('') + b.map(x => `<p class="ket">${esc(x.nama)} sudah punya SPJ ${tglS(tgl)}: ${esc([x.unit, x.tamu || x.agen].filter(Boolean).join(', '))}.</p>`).join('');
    el.querySelectorAll('button').forEach((t, n) => { t.onclick = () => { $('#o_unit').value = a.filter(x => x.unit && x.unit !== $('#kolomUnit').value)[n].unit; o.kolom = ''; ambil(); cekJadwal(); }; });
  };
  formatUang(isi);
  const akar = isi.firstElementChild; akar.addEventListener('input', e => { if (e.target.id.startsWith('o_')) simpanUbah(); }); akar.addEventListener('hitung', e => { if (e.target.id.startsWith('o_')) simpanUbah(); });
  $('#o_nama').addEventListener('change', cekJadwal); $('#o_unit').addEventListener('change', () => { o.kolom = ''; cekJadwal(); });
  $('#kolomUnit').onchange = e => { o.kolom = e.target.value; simpanOrder(o); if (sv) layar.kotor = true; }; $('#o_tanggal').addEventListener('change', cekJadwal);
  aturPilih('#lepas', v => {
    const dulu = driverSaja(o); o.lepas = v === '1';
    if (dulu !== (v === 'd')) { $('#o_unit').value = ''; o.kolom = ''; }
    if (/^(Mobil|Mobil, driver(, BBM)?|Jasa driver)?$/.test(o.include)) $('#o_include').value = v === 'd' ? 'Jasa driver' : v ? 'Mobil' : 'Mobil, driver, BBM';
    if (v === 'd' && !o.exclude) $('#o_exclude').value = LUAR_DRIVER; else if (dulu && v !== 'd' && o.exclude === LUAR_DRIVER) $('#o_exclude').value = '';
    simpanUbah(); cekJadwal(); });
  const denganTgl = j => j && o.tgl ? { ...j, tgl: o.tgl } : j;
  tampil(); cekJadwal();
  $('#keSpj').onclick = e => proses(e.target, async () => {
    ambil(); const no = layar.no;
    if (!o.tanggal) throw new Error('Tanggal belum diisi.'); if (!o.nama) throw new Error('Pilih driver dulu.'); if (!o.unit) throw new Error('Isi unitnya dulu.');
    const d = sertaOrder({ tanggal: o.tanggal, id: o.jadi.spj ? o.jadi.spj.id : '', isi: orderKeSpj(o), jadwal: denganTgl(driverSaja(o) ? { unit: '-', hari: o.hari } : pilihanJadwal(o.hari)) });
    d.rid = ridOrder(o, d);
    const r = await minta('spjSimpan', d); if (S.order === o) { catatOrder('spj', r.spj); terimaOrder(r.order); selesaiKirim(o); } if (no === layar.no) lihatSpj(r.spj, true, r.isian);
  });
  if ($('#lihatSpj')) $('#lihatSpj').onclick = () => { if (bolehPindah()) lihatJadi('spj', o.jadi.spj.id, o.jadi.spj.tanggal); };
  // Kirim perubahan order, lalu tampilkan lagi order ini dengan keadaan terbaru
  const kirimOrder = async (aksi, d) => {
    const no = layar.no; d.rid = ridOrder(o, d); const r = await minta(aksi, d); if (S.order !== o) return; terimaOrder(r.order); selesaiKirim(o); if (no !== layar.no) return;
    const y = scrollY, kotor = aksi === 'orderBayarHapus' && layar.kotor; formOrder(); layar.kotor = kotor; scrollTo(0, y); kabar('Tersimpan.');
    if (r.isian && r.isian.length) $('#isian').innerHTML = r.isian.map(x => `<p class="ket ${x.ok ? '' : 'bad'}">${esc(x.teks)}</p>`).join('');
  };
  const cekIsi = () => { ambil(); if (!o.tamu && !o.agen) throw new Error('Isi nama penyewa dulu.'); if (!o.tanggal) throw new Error('Tanggal belum diisi.'); };
  // Server VERSI 8 memplot order ke jadwal walau SPJ belum dibuat; sebelum itu hanya lepas kunci
  const rencanaJadwal = () => o.lepas ? o.unit ? pilihanJadwal(o.hari) : undefined : S.versi >= 8 && !ada.spj ? driverSaja(o) || !o.unit ? { unit: '-', hari: o.hari } : pilihanJadwal(o.hari) || { unit: o.kolom || '-', hari: o.hari } : undefined;
  if ($('#simpan')) $('#simpan').onclick = e => proses(e.target, async () => {
    cekIsi();
    if (o.lepas && ada.spj && !confirm('SPJ order ini dibatalkan karena menjadi lepas kunci. Lanjutkan?')) return;
    await kirimOrder('orderSimpan', { isi: isiOrder(o), jadwal: denganTgl(rencanaJadwal()) });
  });
  if ($('#batalOrder')) $('#batalOrder').onclick = e => { if (confirm('Batalkan order ' + (o.tamu || o.agen) + '? Jadwal unit dan Driver yang diisi dari order ini dikosongkan lagi, dan SPJ-nya tidak ditampilkan. Invoice dan kuitansi yang sudah dibuat tetap ada.')) proses(e.target, async () => { await minta('orderBatal', { id: o.rid, rid: ridOrder(o, { batal: 1 }) }); simpanOrder(null); kabar('Order dibatalkan.'); S.kalender ? layarBulan(S.kalender) : daftarOrder(); }, 'Membatalkan...'); };
  function formBayar() {
    $('#catatBayar').outerHTML = `<div id="bayarBaru"><div class="dua"><div><label for="b_jm">Jumlah (Rp)</label><input id="b_jm" class="uang" value="${ribu(sisaOrder(o))}"></div><div><label for="b_tgl">Tanggal bayar</label><input id="b_tgl" type="date" value="${hariIni()}"></div></div><label id="lcara">Dibayar lewat</label><div class="pilih d2" id="b_cara" role="group" aria-labelledby="lcara"><button type="button" data-v="Cash" aria-pressed="${!/trans/i.test(o.bayar)}">Cash</button><button type="button" data-v="Transfer" aria-pressed="${/trans/i.test(o.bayar)}">Transfer</button></div><p class="galat" role="alert" id="gBayar"></p><button class="pri lebar" id="b_simpan">Simpan pembayaran</button></div>`;
    formatUang($('#bayarBaru')); aturPilih('#b_cara');
    $('#b_simpan').onclick = async e => {
      const b = e.target, g = $('#gBayar'), jm = angka($('#b_jm').value); g.textContent = ''; b.disabled = true; b.textContent = 'Menyimpan...';
      try {
        cekIsi(); if (!jm) throw new Error('Jumlah belum diisi.'); if (jm > sisaOrder(o)) throw new Error('Jumlahnya melebihi sisa ' + rp(sisaOrder(o)) + '.'); if (!$('#b_tgl').value) throw new Error('Tanggal bayar belum diisi.');
        await kirimOrder('orderBayar', { isi: isiOrder(o), jumlah: jm, tanggal: $('#b_tgl').value, cara: nilaiPilih('#b_cara') });
      } catch (x) { g.textContent = x.message; } finally { b.disabled = false; b.textContent = 'Simpan pembayaran'; }
    };
  }
  function kuitansiOrder(x) {
    ambil(); const no = (o.jadi.kw || {})[x.id]; if (no) { if (bolehPindah()) lihatJadi('kuitansi', no); return; }
    const inv = o.jadi.invoice, u = uraianOrder(o), awal = { DP: 'DP ', Pelunasan: 'Pelunasan ', Pembayaran: 'Pembayaran ' }[x.ket] || '';
    formKuitansi({ order: x.id, tanggal: x.tanggal || hariIni(), dari: o.tamu || o.agen, untuk: (awal ? awal + u.charAt(0).toLowerCase() + u.slice(1) : u) + (inv ? ' (Invoice ' + inv.no + ')' : ''), jumlah: x.jumlah, unit: o.unit, driver: o.lepas ? '' : o.nama, ket: x.ket === 'Lunas' ? '' : x.ket, ttd: inv ? inv.ttd : '' }, () => formOrder());
  }
  $('#keInv').onclick = () => { ambil(); if (o.jadi.invoice) { if (bolehPindah()) lihatJadi('invoice', o.jadi.invoice.no); return; } formInvoice({ order: true, tanggal: hariIni(), customer: o.tamu || o.agen, cc: '', ttd: '', item: [{ uraian: uraianOrder(o), tarif: o.harga, qty: 1 }] }, true); };
}

// ---------- SPJ ----------
function layarSpj(tgl) {
  layar.aktif = 'spj';
  muat('Surat Perintah Jalan', menu, () => minta('jadwal', { tanggal: tgl }), r => {
    isi.innerHTML = `<div style="max-width:260px"><label for="tgl" style="margin-top:0">Tanggal jalan</label><input id="tgl" type="date" value="${tgl}"></div>
      <h2>Jadwal ${tglH(tgl)}</h2>${r.catatan.map(x => `<p class="ket" style="margin:0 0 10px">${esc(x)}</p>`).join('')}<div id="hasil"></div><button class="teks" id="isiSendiri">Isi SPJ sendiri</button>
      ${r.spj.length ? `<h2>SPJ yang sudah dibuat</h2><div class="daftar" id="ada">${r.spj.map((x, i) => `<button data-i="${i}"><span><b>${esc(x.nama)}</b><small>${esc([x.unit, x.agen].filter(Boolean).join(', '))}</small></span>${x.oleh ? `<span class="kapan">oleh ${esc(x.oleh)}</span>` : ''}</button>`).join('')}</div>` : ''}`;
    atasAksi('Input order', () => layarOrder());
    $('#isiSendiri').onclick = () => formSpj({ tanggal: tgl, exclude: '-' });
    $('#tgl').onchange = e => { if (e.target.value) layarSpj(e.target.value); };
    cari(r.jadwal.map(x => ({ ...x, spj: r.spj.find(y => y.nama.toLowerCase() === x.driver.toLowerCase()) })), barisJadwal, x => formSpj(dariJadwal(x, tgl)));
    isi.querySelectorAll('#ada button').forEach(b => { b.onclick = () => lihatSpj(r.spj[+b.dataset.i]); });
  });
}
function formSpj(v) {
  layar.aktif = 'spj';
  const rid = acak(), i = (k, l, p = '', x = '') => `<div><label for="s_${k}">${l}</label><input id="s_${k}" value="${esc(v[k])}" placeholder="${p}" ${x}></div>`, t = (k, l, p = '') => `<label for="s_${k}">${l}</label><textarea id="s_${k}" placeholder="${p}">${esc(v[k])}</textarea>`;
  buka(v.id ? 'Ubah SPJ' : 'SPJ ' + tglP(v.tanggal), `<form class="belah"><div class="kartu"><div class="dua spj">${i('nama', 'Nama driver', '', 'list="ddriver" autocomplete="off"')}${i('hp', 'No driver', '+62', 'inputmode="tel"')}${i('unit', 'Unit')}${i('agen', 'Agen')}${i('tamu', 'Tamu')}${i('wa', 'No WA tamu', '+62')}${i('jam', 'Jam jemput', '06.00 WIB')}${i('durasi', 'Durasi', '1 hari')}</div></div>
    <div class="kartu">${t('lokasi', 'Lokasi penjemputan', 'Nama tempat, lalu link Maps di baris bawahnya')}${t('rute', 'Rute', 'Baris pertama rute utama, baris berikutnya jadi poin')}
    <div class="dua">${i('include', 'Include', 'BBM, driver')}${i('exclude', 'Exclude')}</div>${PILIH_UNIT}<p class="galat" role="alert"></p><button class="pri lebar">Simpan dan buat SPJ</button></div></form>`, () => v.id ? lihatSpj(v) : layarSpj(v.tanggal));
  $('#s_nama').onchange = e => { const d = S.driver.find(y => y.nama.toLowerCase() === e.target.value.trim().toLowerCase()); if (d) $('#s_hp').value = d.hp; };
  let unitJadwal = null, kolom = ''; const noForm = layar.no;
  minta('jadwal', { tanggal: v.tanggal }).then(r => { if (noForm !== layar.no) return; unitJadwal = r.unit; isiPilihUnit(unitJadwal, $('#s_unit').value, kolom); }).catch(() => { });
  $('#s_unit').addEventListener('change', e => { kolom = ''; isiPilihUnit(unitJadwal, e.target.value, ''); }); $('#kolomUnit').onchange = e => { kolom = e.target.value; };
  const f = isi.querySelector('form');
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const x = {}; SPJ.forEach(([k]) => { x[k] = $('#s_' + k).value.trim(); });
    if (!x.nama || !x.unit) throw new Error('Isi nama driver dan unit.');
    const d = { tanggal: v.tanggal, id: v.id || '', isi: x, jadwal: pilihanJadwal(+(/(\d+)\s*(?:hari|h\b|d\b)/i.exec(x.durasi) || [0, 1])[1]) }, dt = bacaTanggal((/\((.+)\)/.exec(x.durasi) || ['', ''])[1], v.tanggal); if (d.jadwal && dt.tgl && dt.tanggal === v.tanggal) d.jadwal.tgl = dt.tgl;
    d.rid = rid + '_' + JSON.stringify(d).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    const r = await minta('spjSimpan', d); if (kembaliOrder('spj', r.spj.id)) catatOrder('spj', r.spj); lihatSpj(r.spj, true, r.isian);
  }); };
}
function lihatSpj(v, baru, isian) {
  layar.aktif = 'spj';
  const bisaHapus = S.versi >= 10 && v.id && (boleh('tagihan') || boleh('order') || v.oleh === S.pengguna.nama), dariOrder = kembaliOrder('spj', v.id), teks = teksSpj(v), hp = String(v.hp || '').replace(/\D/g, '').replace(/^0/, '62');
  buka('SPJ ' + v.nama, `<div class="belah"><div class="kartas"></div><div>${hp ? '<button class="pri lebar" id="wa" style="margin:0">Kirim WA ke driver</button>' : ''}<div class="aksi"><button id="salin">Salin teks</button><button id="ubah">Ubah</button></div>${tombolPdf}${isian && isian.length ? `<div class="kartu" style="margin-top:14px"><h2>Pengisian sheet</h2>${isian.map(x => `<p class="ket ${x.ok ? '' : 'bad'}">${esc(x.teks)}</p>`).join('')}</div>` : ''}<div class="kartu" style="margin-top:14px"><pre>${esc(teks)}</pre></div>${bisaHapus ? '<button class="teks bad" id="hapusSpj" style="margin-top:8px">Hapus SPJ ini</button>' : ''}</div></div>`, kembaliOrder('spj', v.id) || (() => layarSpj(v.tanggal)));
  if (hp) $('#wa').onclick = () => open('https://wa.me/' + hp + '?text=' + encodeURIComponent(teks), '_blank');
  $('#salin').onclick = () => salin(teks); $('#ubah').onclick = () => formSpj(v);
  if (bisaHapus) $('#hapusSpj').onclick = e => { if (confirm(`Hapus SPJ ${v.nama}, ${tglP(v.tanggal)}? ${dariOrder ? 'Ordernya tetap ada. Kalau ordernya juga batal, pakai "Batalkan order" di halaman order.' : 'Jadwal unit dan Driver yang diisi dari SPJ ini dikosongkan lagi. Kalau SPJ ini dibuat dari order, ordernya tetap ada.'}`)) proses(e.target, async () => {
    const no = layar.no, r = await minta('spjHapus', { id: v.id, rid: 'hapus_' + v.id }); if (r.order) terimaOrder(r.order); if (no !== layar.no) return;
    dariOrder ? dariOrder() : layarSpj(v.tanggal); kabar('SPJ dihapus.' + (r.beda ? ' Sebagian jadwal sudah diubah di sheet, jadi dibiarkan. Periksa sheet-nya.' : r.tetapAda && !dariOrder ? ' Ordernya tetap ada di daftar order.' : ''));
  }, 'Menghapus...'); };
  siapkanPdf(() => pdfSpj(v), 'SPJ-' + v.tanggal + '-' + namaBerkas(v.nama) + '.pdf', baru);
}

// ---------- Tagihan agen ----------
const tabTagihan = k => boleh('buku') ? `<div class="pilih d2 tab" id="tab" role="group" aria-label="Bagian tagihan"><button data-v="agen" aria-pressed="${k === 'agen'}">Agen</button><button data-v="buku" aria-pressed="${k === 'buku'}">Investor dan unit</button></div>` : '';
function aturTabTagihan() { document.querySelectorAll('#tab button').forEach(b => { b.onclick = () => { if (bolehPindah()) b.dataset.v === 'buku' ? layarBuku() : layarTagihan(); }; }); }
function layarBuku() {
  layar.aktif = 'tagihan';
  muat('Investor dan unit', menu, () => mintaBaru('bukuDaftar', {}), r => {
    isi.innerHTML = tabTagihan('buku') + '<input class="cari" id="cari" type="search" placeholder="Cari nama atau bulan" aria-label="Cari tab"><div id="hasil"></div><p class="ket">Diambil langsung dari sheet Investor dll. Di sini hanya bisa dilihat.</p>';
    aturTabTagihan(); cari(r.tab, x => `<span><b>${esc(x.nama)}</b></span>`, lihatBuku);
  });
}
function lihatBuku(x) {
  layar.aktif = 'tagihan';
  muat(x.nama, layarBuku, () => mintaBaru('bukuBaca', { id: x.id }), ({ buku: v }) => {
    const n = y => typeof y === 'number' ? rp(y) : esc(y), pendek = s => esc(String(s).replace(/^\w+, /, '').replace(/^0?(\d+) (\p{L}{3})\p{L}* \d{4}$/u, '$1 $2')), u = v.unit, k = v.kas;
    const ring = v.ringkas.concat(k ? [{ label: 'Kas masuk', nilai: k.masuk }, { label: 'Kas keluar', nilai: k.keluar }, { label: 'Saldo kas', nilai: k.saldo }] : []);
    const kosong = !u && !k && !v.biaya.length;
    isi.innerHTML = `${ring.length ? `<div class="kartu"><dl>${ring.map(y => `<dt>${esc(y.label)}</dt><dd class="r ${y.nilai < 0 ? 'bad' : ''}"><b>${rp(y.nilai)}</b></dd>`).join('')}</dl></div>` : ''}
      ${kosong ? '<p class="ket" style="margin:0">Susunan tab ini belum bisa ditampilkan di aplikasi. Buka langsung di Google Sheets.</p>' : ''}
      ${u ? `<div class="kartu"><h2>Pemasukan unit</h2><div class="gulir"><table><tr><th>Tanggal</th>${u.kolom.map(y => `<th class="n">${esc(y)}</th>`).join('')}</tr>${u.baris.map(b => `<tr><td style="white-space:nowrap">${pendek(b[0])}</td>${b.slice(1).map(y => `<td class="n ${typeof y === 'number' ? '' : 'redup'}">${n(y)}</td>`).join('')}</tr>`).join('')}${u.total ? `<tr class="tebal"><td>Jumlah</td>${u.total.map(y => `<td class="n">${n(y)}</td>`).join('')}</tr>` : ''}</table></div></div>` : ''}
      ${v.biaya.length ? `<div class="kartu"><h2>Rincian</h2><table>${v.biaya.map(y => `<tr><td>${esc(y.ket)}</td><td class="n">${n(y.jumlah)}</td></tr>`).join('')}</table></div>` : ''}
      ${k ? `<div class="kartu"><h2>Catatan kas, terbaru di atas</h2><div class="gulir"><table><tr><th>Tanggal</th><th>Keterangan</th><th class="n">Jumlah</th><th class="n">Saldo</th></tr>${k.baris.map(b => `<tr><td style="white-space:nowrap">${pendek(b.tanggal)}</td><td >${esc(b.ket)}</td><td class="n" ${b.masuk ? 'style="color:var(--ok)"' : ''}>${[b.masuk && '+' + rp(b.masuk), b.keluar && '-' + rp(b.keluar)].filter(Boolean).join('<br>')}</td><td class="n ${b.saldo < 0 ? 'bad' : ''}">${rp(b.saldo)}</td></tr>`).join('')}</table></div>${k.jumlah > k.baris.length ? `<p class="ket">Menampilkan ${k.baris.length} dari ${k.jumlah} catatan.</p>` : ''}</div>` : ''}`;
    atasAksi('Buka sheet', () => open(v.link, '_blank', 'noopener')); $('#atasAksi button').className = '';
  });
}
function layarTagihan() {
  layar.aktif = 'tagihan';
  muat('Tagihan agen', menu, () => minta('tagihan'), r => {
    isi.innerHTML = `${tabTagihan('agen')}<div class="belah"><div id="hasil"></div><div><form class="kartu"><h2>Tambah agen</h2><label for="ag">Nama agen</label><input id="ag" autocomplete="off"><p class="galat" role="alert"></p><button class="lebar">Tambah agen</button></form>
      ${S.versi >= 6 && boleh('buku') ? r.terpisah ? '<div class="kartu"><h2>File Tagihan Agen</h2><div class="aksi"><button id="bukaAgen">Buka sheet</button></div></div>'
        : '<div class="kartu"><h2>Pisahkan dari investor</h2><p class="ket" style="margin:0">Membuat file Google Sheets baru bernama Tagihan Agen. PDD, Anas BSM, Pak Nanang, Farid, dan Sadad dipindahkan dari Investor dll, bersama agen yang sudah ada di sini. Tab lama tidak dihapus, hanya diberi nama Lama.</p><p class="galat" id="gPisah" role="alert"></p><button class="pri lebar" id="pisah">Buat file Tagihan Agen</button></div>' : ''}</div></div>`;
    if ($('#bukaAgen')) { $('#bukaAgen').onclick = () => open(r.link, '_blank', 'noopener'); }
    if ($('#pisah')) { const ridP = acak(); $('#pisah').onclick = async e => { const b = e.target; b.disabled = true; b.textContent = 'Menyalin...'; $('#gPisah').textContent = ''; try { const h = await minta('agenSiapkan', { rid: ridP }); kabar(h.tidakAda && h.tidakAda.length ? 'Selesai. Tab ' + h.tidakAda.join(', ') + ' tidak ditemukan.' : 'File Tagihan Agen sudah dibuat.'); layarTagihan(); } catch (x) { $('#gPisah').textContent = x.message; b.disabled = false; b.textContent = 'Buat file Tagihan Agen'; } }; }
    aturTabTagihan(); cari(r.agen, x => `<span><b>${esc(x.agen)}</b><small>Tagihan ${rp(x.tagihan)}, dibayar ${rp(x.bayar)}</small></span><em>${x.sisa < 0 ? 'Lebih bayar ' + rp(-x.sisa) : rp(x.sisa)}</em>`, lihatAgen);
    const f = isi.querySelector('form'), rid = acak(); f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('button'), async () => { const n = $('#ag').value.trim(); if (!n) throw new Error('Nama agen belum diisi.'); lihatAgen((await minta('tagihanBaru', { agen: n, rid: rid + n })).agen); }); };
  });
}
function lihatAgen(v) {
  layar.aktif = 'tagihan';
  const b = urutTagihan(v.baris), rid = acak(); let sisa = 0;
  const rinci = b.length ? `<table><tr><th>Tanggal</th><th>Keterangan</th><th class="n">Jumlah</th><th class="n lebarsaja">Sisa</th><th></th></tr>${b.map((x, i) => { sisa += x.tagihan - x.bayar; return `<tr><td style="white-space:nowrap">${tglS(x.tanggal)}</td><td>${esc(x.ket)}</td><td class="n" ${x.bayar ? 'style="color:var(--ok)"' : ''}>${x.bayar ? '-' + rp(x.bayar) : rp(x.tagihan)}</td><td class="n lebarsaja">${rp(sisa)}</td><td class="n"><button class="teks bad hapus" data-i="${i}" style="min-height:26px;padding:0;font-size:14px">Hapus</button></td></tr>`; }).join('')}</table>` : '<p class="ket" style="margin:0">Belum ada catatan.</p>';
  buka(v.agen, `<div class="belah"><div><div class="kartu"><dl><dt>Total tagihan</dt><dd class="r">${rp(v.tagihan)}</dd><dt>Sudah dibayar</dt><dd class="r">${rp(v.bayar)}</dd></dl><div class="jml"><span>${v.sisa < 0 ? 'Lebih bayar' : 'Sisa tagihan'}</span><span>${rp(Math.abs(v.sisa))}</span></div>
    ${b.length ? tombolPdf + '<div class="aksi"><button id="salin">Salin teks WA</button></div>' : ''}</div><div class="kartu lebarsaja"><h2>Rincian</h2>${rinci}</div></div>
    <form class="kartu tetap"><h2>Catat baru</h2><div class="pilih d2" id="jenis" role="group" aria-label="Jenis catatan"><button type="button" data-v="tagihan" aria-pressed="true">Tagihan</button><button type="button" data-v="bayar" aria-pressed="false">Transfer masuk</button></div>
    <div class="dua"><div><label for="tgl">Tanggal</label><input id="tgl" type="date" value="${hariIni()}"></div><div><label for="jm">Jumlah (Rp)</label><input id="jm" class="uang"></div></div><label for="kt">Keterangan</label><input id="kt" placeholder="Driver, rute, atau unit"><p class="galat" role="alert"></p><button class="pri lebar">Simpan</button></form>
    </div><div class="kartu hpsaja" style="margin-top:14px"><h2>Rincian</h2>${rinci.replace(/lebarsaja/g, 'lebarsaja')}</div>`, layarTagihan);
  const f = isi.querySelector('form'); formatUang(f);
  aturPilih('#jenis', j => { const k = $('#kt'); if (j === 'bayar' && !k.value) k.value = 'Transfer ' + v.agen; else if (j !== 'bayar' && k.value === 'Transfer ' + v.agen) k.value = ''; });
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const d = { agen: v.agen, jenis: nilaiPilih('#jenis'), tanggal: $('#tgl').value, jumlah: angka($('#jm').value), ket: $('#kt').value.trim() };
    if (!d.tanggal || !d.jumlah || !d.ket) throw new Error('Isi tanggal, jumlah, dan keterangan.');
    d.rid = rid + '_' + JSON.stringify(d).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    const r = await minta('tagihanTambah', d); kabar('Tersimpan.'); lihatAgen(r.agen);
  }); };
  isi.querySelectorAll('.hapus').forEach(t => { t.onclick = () => { const x = b[+t.dataset.i]; if (confirm('Hapus "' + x.ket + '" ' + rp(x.tagihan || x.bayar) + ' dari tagihan ' + v.agen + '?')) proses(t, async () => { const r = await minta('tagihanHapus', { agen: v.agen, baris: x, rid: acak() }); kabar('Baris dihapus.'); lihatAgen(r.agen); }, 'Menghapus...'); }; });
  if (b.length) { $('#salin').onclick = () => salin(teksTagihan(v)); siapkanPdf(() => pdfTagihan(v), 'Rekap-Tagihan-' + namaBerkas(v.agen) + '-' + hariIni() + '.pdf'); }
}

// ---------- Driver: daftar dan pengeluaran ----------
const tabDriver = k => boleh('rekap') ? `<div class="pilih d2 tab" id="tab" role="group" aria-label="Bagian driver"><button data-v="rekap" aria-pressed="${k === 'rekap'}">Pengeluaran</button><button data-v="daftar" aria-pressed="${k === 'daftar'}">Daftar driver</button></div>` : '';
function aturTab() { document.querySelectorAll('#tab button').forEach(b => { b.onclick = () => { if (bolehPindah()) b.dataset.v === 'daftar' ? layarDriver() : layarRekap(); }; }); }
function layarDriver(v) {
  layar.aktif = 'rekap';
  const rid = acak(), d = [...S.driver].sort((a, b) => a.nama.localeCompare(b.nama));
  buka('Daftar driver', `${tabDriver('daftar')}<div class="belah"><form class="kartu tetap kanan"><h2>${v ? 'Ubah ' + esc(v.nama) : 'Tambah driver'}</h2>
    <label for="dn">Nama driver</label><input id="dn" value="${v ? esc(v.nama) : ''}" autocomplete="off" maxlength="40">
    <label for="dh">Nomor HP (WA)</label><input id="dh" type="tel" inputmode="tel" value="${v ? esc(v.hp) : ''}" placeholder="0812 3456 7890" autocomplete="off">
    <p class="galat" role="alert"></p><button class="pri lebar">${v ? 'Simpan perubahan' : 'Tambah driver'}</button>
    ${v ? '<div class="aksi"><button type="button" id="batal">Batal</button><button type="button" id="hapus" class="bad">Hapus driver</button></div>' : ''}</form>
    <div><input class="cari" id="cari" type="search" placeholder="Cari nama atau nomor" aria-label="Cari driver"><div id="hasil"></div></div></div>`, menu);
  aturTab(); cari(d, x => `<span><b>${esc(x.nama)}</b><small>${esc(x.hp || 'Belum ada nomor')}</small></span><span class="ubah">Ubah</span>`, x => { if (bolehPindah()) layarDriver(x); });
  const f = isi.querySelector('form');
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const nama = $('#dn').value.trim(), hp = $('#dh').value.trim();
    if (!nama || !hp) throw new Error('Isi nama dan nomor HP.');
    pasangDriver((await mintaBaru('driverSimpan', { lama: v ? v.nama : '', nama, hp, rid: rid + nama + hp })).driver); kabar(nama + (v ? ' diperbarui.' : ' ditambahkan.')); layarDriver();
  }); };
  if (v) {
    $('#batal').onclick = () => layarDriver();
    $('#hapus').onclick = () => { if (confirm('Hapus ' + v.nama + ' dari daftar driver? SPJ dan laporan lamanya tetap ada.')) proses($('#hapus'), async () => { pasangDriver((await mintaBaru('driverHapus', { nama: v.nama, rid })).driver); kabar(v.nama + ' dihapus dari daftar.'); layarDriver(); }, 'Menghapus...'); };
  }
}
// Perintah yang baru ada di kode server versi terakhir
async function mintaBaru(aksi, d) {
  try { return await minta(aksi, d); }
  catch (e) { throw /tidak dikenal/.test(e.message) ? new Error('Server masih versi lama. Tempel kode terbaru di Apps Script, lalu terapkan sebagai versi baru.') : e; }
}

function layarRekap(simpan) {
  layar.aktif = 'rekap';
  muat('Pengeluaran driver', menu, () => minta('rekap'), r => {
    const bln = [...new Set(r.trip.map(x => x.tanggal.slice(0, 7)))], dr = [...new Set(r.trip.map(x => x.driver))].sort(), s = simpan || { b: bln[0] || '', d: '' };
    isi.innerHTML = `${tabDriver('rekap')}<div class="dua sempit"><div><label for="fb" style="margin-top:0">Bulan</label><select id="fb">${bln.map(b => `<option value="${b}">${BLN[+b.slice(5) - 1]} ${b.slice(0, 4)}</option>`).join('')}</select></div><div><label for="fd" style="margin-top:0">Driver</label><select id="fd"><option value="">Semua driver</option>${dr.map(d => `<option>${esc(d)}</option>`).join('')}</select></div></div>
      <div class="jml" style="margin:20px 0 12px"><span id="nt"></span><span id="tt"></span></div><div id="hasil"></div>`;
    aturTab(); $('#fb').value = s.b; $('#fd').value = s.d;
    const cocok = x => x.tanggal.startsWith($('#fb').value) && (!$('#fd').value || x.driver === $('#fd').value);
    const g = cari(r.trip, x => `<span><b>${esc(x.driver)}</b><small>${tglP(x.tanggal)}${x.unit ? ', ' + esc(x.unit) : ''}${x.order ? ', ' + esc(x.order) : ''}${x.pulang ? '' : ', belum pulang'}</small></span><em>${rp(x.total)}</em>`, x => lihatTrip(x, { b: $('#fb').value, d: $('#fd').value }), cocok);
    const hit = () => { const t = r.trip.filter(cocok); $('#nt').textContent = t.length + ' trip'; $('#tt').textContent = rp(t.reduce((a, x) => a + x.total, 0)); }; hit();
    $('#fb').onchange = $('#fd').onchange = () => { g(); hit(); };
  });
}
function lihatTrip(v, saring) {
  layar.aktif = 'rekap';
  const b = biayaTrip(v), nota = v.nota.filter(u => /^https:\/\//.test(u));
  buka(v.driver + ', ' + tglS(v.tanggal), `<div class="belah"><div class="kartas"></div><div><div class="kartu"><dl>${[['Unit', v.unit], ['Order', v.order], ['Rute', v.rute], ['Kegiatan', v.kegiatan], ['Berangkat', v.berangkat], ['Pulang', v.pulang || 'Belum absen pulang'], ['Kondisi', [v.kondisi, v.kendala].filter(Boolean).join(', ')]].filter(x => x[1]).map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl></div>
    <div class="kartu"><table>${b.map(x => `<tr><td>${x.pos}${x.ket ? '<div class="ket" style="margin:0">' + esc(x.ket) + '</div>' : ''}</td><td class="n">${rp(x.jumlah)}</td></tr>`).join('')}</table><div class="jml"><span>Total</span><span>${rp(v.total)}</span></div>${v.saku != null ? `<p class="ket">Saku ${rp(v.saku)}, ${v.saku >= v.total ? 'sisa' : 'kurang'} ${rp(Math.abs(v.saku - v.total))}</p>` : ''}</div>
    ${tombolPdf}${nota.length ? `<div class="aksi">${nota.map((u, i) => `<button class="nota" data-i="${i}">Nota ${i + 1}</button>`).join('')}</div>` : ''}</div></div>`, () => layarRekap(saring));
  isi.querySelectorAll('.nota').forEach(t => { t.onclick = () => open(nota[+t.dataset.i], '_blank', 'noopener'); });
  siapkanPdf(() => pdfRekap(v), 'Rekap-Pengeluaran-' + namaBerkas(v.driver) + '-' + v.tanggal + '.pdf');
}

// ---------- Mulai ----------
(async () => {
  if (!EXEC) { buka('Admin Gantengnyajatim', '<p>Aplikasi ini belum tersambung ke server.</p>'); return; }
  buka('Admin Gantengnyajatim', '<p class="ket">Memuat...</p>');
  try {
    if (!S.token) await masuk(); else if (!S.pengguna) { const r = await minta('awal'); if (!S.pengguna) pasangAwal(r); }
    menu();
  } catch (e) { isi.innerHTML = `<p class="galat">${esc(e.message)}</p><button class="lebar" onclick="location.reload()">Coba lagi</button>`; }
})();
