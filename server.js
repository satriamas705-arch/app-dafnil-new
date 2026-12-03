import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = '0.0.0.0';

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// ==================== IN-MEMORY SESSION STORE ====================
const sessions = new Map();

function parseCookies(cookieHeader = '') {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

app.use((req, res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  let sid = req.headers['x-session-id'] || cookies.dafnil_sid;
  if (!sid || !sessions.has(sid)) {
    sid = crypto.randomUUID();
    sessions.set(sid, { user: null, createdAt: Date.now() });
  }
  req.sessionId = sid;
  req.session = sessions.get(sid);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const cookieAttrs = [
    `dafnil_sid=${encodeURIComponent(sid)}`,
    'Path=/',
    'HttpOnly',
    isHttps ? 'SameSite=None; Secure' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
  res.setHeader('X-Session-Id', sid);
  next();
});

// ==================== IN-MEMORY DATABASE (MOCKED MYSQL/SQLITE) ====================
function createSeedDatabase() {
  const settings = {
    admin_username: 'administrator',
    admin_password: 'administrator',
    admin_nama: 'Administrator Sekolah',
    admin_foto: '',
    kop_baris1_pemda: 'PEMERINTAH KABUPATEN NUSANTARA\nDINAS PENDIDIKAN',
    kop_baris2_sekolah: 'SMP NEGERI 1 NUSANTARA',
    kop_baris3_alamat: 'Jl. Pendidikan No. 45, Kec. Nusantara Pusat',
    telepon: '(022) 7654321',
    kode_pos: '40123',
    email: 'info@smpn1nusantara.sch.id',
    website: 'www.smpn1nusantara.sch.id',
    npsn: '20219876',
    nss: '201021901001',
    akreditasi: 'A',
    jenjang_pendidikan: 'SMP',
    status_sekolah: 'Negeri',
    sistem_hari_sekolah: '5 Hari Kerja (Senin - Jumat)',
    alamat_jalan: 'Jl. Pendidikan No. 45',
    kelurahan: 'Nusantara',
    kecamatan: 'Nusantara Pusat',
    kabupaten: 'Kabupaten Nusantara',
    provinsi: 'Jawa Tengah',
    kepsek_nama: 'Dr. H. Hendra Wijaya, M.Pd.',
    kepsek_nip: '19720415 199802 1 003',
    titimangsa_kota: 'Nusantara',
    titimangsa_tanggal: '2 Juni 2026',
    tanggal_kelulusan: '2 Juni 2026',
    tahun_ajaran: '2026/2027',
    semester: 'Ganjil',
    kalender_akademik: JSON.stringify([
      { id: 1, tahun_ajaran: '2026/2027', semester: 'Ganjil', is_active: true, is_locked: false },
      { id: 2, tahun_ajaran: '2025/2026', semester: 'Genap', is_active: false, is_locked: true },
    ]),
    logo_pemda: '',
    logo_sekolah: '',
    k9_bobot_rapor: '60',
    k9_bobot_us: '40',
    k9_bobot_us_tulis: '60',
    k9_bobot_us_praktik: '40',
    skl_meta_map: '{}',
    transkrip_meta_map: '{}',
  };

  const kelas = [
    { id: 1, kode_kelas: 'VII-A', nama_kelas: 'Kelas VII A', jenjang: 'VII', wali_kelas: 'Budi Santoso, S.Pd.', jml_sumatif: 3 },
    { id: 2, kode_kelas: 'VII-B', nama_kelas: 'Kelas VII B', jenjang: 'VII', wali_kelas: 'Siti Aminah, S.Pd.', jml_sumatif: 3 },
    { id: 3, kode_kelas: 'VIII-A', nama_kelas: 'Kelas VIII A', jenjang: 'VIII', wali_kelas: 'Ahmad Fauzi, S.Pd.', jml_sumatif: 3 },
    { id: 4, kode_kelas: 'VIII-B', nama_kelas: 'Kelas VIII B', jenjang: 'VIII', wali_kelas: 'Dewi Lestari, M.Pd.', jml_sumatif: 3 },
    { id: 5, kode_kelas: 'IX-A', nama_kelas: 'Kelas IX A', jenjang: 'IX', wali_kelas: 'Rudi Hartono, S.Pd.', jml_sumatif: 3 },
    { id: 6, kode_kelas: 'IX-B', nama_kelas: 'Kelas IX B', jenjang: 'IX', wali_kelas: 'Rina Marlina, S.Pd.', jml_sumatif: 3 },
  ];

  const mapel = [
    { id: 1, no_urut: 1, nama_mapel: 'Pendidikan Agama dan Budi Pekerti', is_agama: 1 },
    { id: 2, no_urut: 2, nama_mapel: 'Pendidikan Pancasila', is_agama: 0 },
    { id: 3, no_urut: 3, nama_mapel: 'Bahasa Indonesia', is_agama: 0 },
    { id: 4, no_urut: 4, nama_mapel: 'Matematika', is_agama: 0 },
    { id: 5, no_urut: 5, nama_mapel: 'Ilmu Pengetahuan Alam', is_agama: 0 },
    { id: 6, no_urut: 6, nama_mapel: 'Ilmu Pengetahuan Sosial', is_agama: 0 },
    { id: 7, no_urut: 7, nama_mapel: 'Bahasa Inggris', is_agama: 0 },
    { id: 8, no_urut: 8, nama_mapel: 'Pendidikan Jasmani, Olahraga, dan Kesehatan', is_agama: 0 },
    { id: 9, no_urut: 9, nama_mapel: 'Informatika', is_agama: 0 },
    { id: 10, no_urut: 10, nama_mapel: 'Seni Budaya dan Prakarya', is_agama: 0 },
  ];

  const guru = [
    {
      id: 1,
      nama_guru: 'Budi Santoso, S.Pd.',
      nip: '198501122010011005',
      mapel_ampuan: ['Matematika', 'Informatika'],
      kelas_ampuan: ['VII-A', 'VII-B', 'VIII-A'],
      username: '198501122010011005',
      password: 'guru123456',
      foto: '',
    },
    {
      id: 2,
      nama_guru: 'Siti Aminah, S.Pd.',
      nip: '198703242011012008',
      mapel_ampuan: ['Bahasa Indonesia'],
      kelas_ampuan: ['VII-A', 'VII-B', 'IX-A'],
      username: '198703242011012008',
      password: 'guru123456',
      foto: '',
    },
    {
      id: 3,
      nama_guru: 'Ahmad Fauzi, S.Pd.',
      nip: '198206152009021003',
      mapel_ampuan: ['Pendidikan Agama dan Budi Pekerti', 'Pendidikan Pancasila'],
      kelas_ampuan: ['VII-A', 'VIII-A', 'VIII-B', 'IX-A', 'IX-B'],
      username: '198206152009021003',
      password: 'guru123456',
      foto: '',
    },
    {
      id: 4,
      nama_guru: 'Dewi Lestari, M.Pd.',
      nip: '199004182014022004',
      mapel_ampuan: ['Ilmu Pengetahuan Alam'],
      kelas_ampuan: ['VIII-A', 'VIII-B', 'IX-A', 'IX-B'],
      username: '199004182014022004',
      password: 'guru123456',
      foto: '',
    },
    {
      id: 5,
      nama_guru: 'Rudi Hartono, S.Pd.',
      nip: '198409052010011011',
      mapel_ampuan: ['Bahasa Inggris', 'Ilmu Pengetahuan Sosial'],
      kelas_ampuan: ['VII-B', 'VIII-B', 'IX-A', 'IX-B'],
      username: '198409052010011011',
      password: 'guru123456',
      foto: '',
    },
    {
      id: 6,
      nama_guru: 'Rina Marlina, S.Pd.',
      nip: '199211202019032007',
      mapel_ampuan: ['Pendidikan Jasmani, Olahraga, dan Kesehatan', 'Seni Budaya dan Prakarya'],
      kelas_ampuan: ['VII-A', 'VII-B', 'VIII-A', 'VIII-B', 'IX-A', 'IX-B'],
      username: '199211202019032007',
      password: 'guru123456',
      foto: '',
    },
  ];

  const murid = [
    { id: 1, nama_murid: 'Aditya Pratama', nis_nisn: '26001 / 0112345601', tempat_lahir: 'Nusantara', tanggal_lahir: '12 Maret 2013', agama: 'Islam', kode_kelas: 'VII-A' },
    { id: 2, nama_murid: 'Clarissa Putri', nis_nisn: '26002 / 0112345602', tempat_lahir: 'Semarang', tanggal_lahir: '25 Mei 2013', agama: 'Kristen', kode_kelas: 'VII-A' },
    { id: 3, nama_murid: 'Dimas Wijaya', nis_nisn: '26003 / 0112345603', tempat_lahir: 'Nusantara', tanggal_lahir: '04 Juli 2013', agama: 'Islam', kode_kelas: 'VII-A' },
    { id: 4, nama_murid: 'Nadia Kusuma', nis_nisn: '26004 / 0112345604', tempat_lahir: 'Yogyakarta', tanggal_lahir: '18 Agustus 2013', agama: 'Katolik', kode_kelas: 'VII-B' },
    { id: 5, nama_murid: 'Rafi Akbar', nis_nisn: '26005 / 0112345605', tempat_lahir: 'Nusantara', tanggal_lahir: '09 Oktober 2013', agama: 'Islam', kode_kelas: 'VII-B' },
    { id: 6, nama_murid: 'Made Surya', nis_nisn: '26006 / 0112345606', tempat_lahir: 'Denpasar', tanggal_lahir: '14 Januari 2013', agama: 'Hindu', kode_kelas: 'VII-B' },
    { id: 7, nama_murid: 'Alya Rahmawati', nis_nisn: '25001 / 0102345601', tempat_lahir: 'Nusantara', tanggal_lahir: '21 Februari 2012', agama: 'Islam', kode_kelas: 'VIII-A' },
    { id: 8, nama_murid: 'Kevin Tanoto', nis_nisn: '25002 / 0102345602', tempat_lahir: 'Surabaya', tanggal_lahir: '30 April 2012', agama: 'Buddha', kode_kelas: 'VIII-A' },
    { id: 9, nama_murid: 'Zahra Salsabila', nis_nisn: '25003 / 0102345603', tempat_lahir: 'Bandung', tanggal_lahir: '11 Juni 2012', agama: 'Islam', kode_kelas: 'VIII-A' },
    { id: 10, nama_murid: 'Bagus Setiawan', nis_nisn: '25004 / 0102345604', tempat_lahir: 'Nusantara', tanggal_lahir: '03 September 2012', agama: 'Islam', kode_kelas: 'VIII-B' },
    { id: 11, nama_murid: 'Grace Natalia', nis_nisn: '25005 / 0102345605', tempat_lahir: 'Medan', tanggal_lahir: '24 Desember 2012', agama: 'Kristen', kode_kelas: 'VIII-B' },
    { id: 12, nama_murid: 'Fajar Nugroho', nis_nisn: '24001 / 0092345601', tempat_lahir: 'Nusantara', tanggal_lahir: '13 November 2010', agama: 'Islam', kode_kelas: 'IX-A' },
    { id: 13, nama_murid: 'Indah Permatasari', nis_nisn: '24002 / 0092345602', tempat_lahir: 'Nusantara', tanggal_lahir: '19 Januari 2011', agama: 'Islam', kode_kelas: 'IX-A' },
    { id: 14, nama_murid: 'Daniel Santoso', nis_nisn: '24003 / 0092345603', tempat_lahir: 'Jakarta', tanggal_lahir: '08 Maret 2011', agama: 'Katolik', kode_kelas: 'IX-A' },
    { id: 15, nama_murid: 'Putri Ayu Lestari', nis_nisn: '24004 / 0092345604', tempat_lahir: 'Nusantara', tanggal_lahir: '27 Mei 2011', agama: 'Islam', kode_kelas: 'IX-B' },
    { id: 16, nama_murid: 'Rizky Maulana', nis_nisn: '24005 / 0092345605', tempat_lahir: 'Solo', tanggal_lahir: '16 Juli 2011', agama: 'Islam', kode_kelas: 'IX-B' },
    { id: 17, nama_murid: 'Mei Ling', nis_nisn: '24006 / 0092345606', tempat_lahir: 'Semarang', tanggal_lahir: '02 Oktober 2011', agama: 'Konghucu', kode_kelas: 'IX-B' },
  ];

  const konfigurasi_sumatif = [];
  let konfigId = 1;
  for (const k of kelas) {
    for (const m of mapel) {
      konfigurasi_sumatif.push({
        id: konfigId++,
        kode_kelas: k.kode_kelas,
        mapel_id: m.id,
        jml_sumatif: 3,
        bobot_sumatif: 50,
        bobot_sts: 25,
        bobot_sas: 25,
      });
    }
  }

  const nilai_sumatif = [];
  let nsId = 1;
  for (const s of murid) {
    for (const m of mapel) {
      const base = 76 + ((s.id * 7 + m.id * 3) % 18);
      const s1 = Math.min(98, base);
      const s2 = Math.min(98, base + ((s.id + m.id) % 5) - 1);
      const s3 = Math.min(98, base + ((s.id * 2 + m.id) % 4));
      const rerata = Math.round(((s1 + s2 + s3) / 3) * 100) / 100;
      const sts = Math.min(97, base + 1);
      const sas = Math.min(99, base + 2);
      const na = Math.round(((rerata * 50 + sts * 25 + sas * 25) / 100) * 100) / 100;
      nilai_sumatif.push({
        id: nsId++,
        murid_id: s.id,
        kode_kelas: s.kode_kelas,
        mapel_id: m.id,
        agama_mapel: m.is_agama ? s.agama : '',
        nilai_s: { s1, s2, s3 },
        rerata_sumatif: rerata,
        sts,
        sas,
        nilai_akhir: na,
        updated_at: new Date().toISOString(),
      });
    }
  }

  const nilai_kelas9 = [];
  let k9Id = 1;
  const muridK9 = murid.filter((m) => m.kode_kelas.startsWith('IX'));
  for (const s of muridK9) {
    for (const m of mapel) {
      const base = 79 + ((s.id * 5 + m.id * 3) % 14);
      const sem1 = Math.min(96, base - 2);
      const sem2 = Math.min(96, base - 1);
      const sem3 = Math.min(97, base);
      const sem4 = Math.min(97, base + 1);
      const sem5 = Math.min(98, base + 2);
      const sem6 = Math.min(98, base + 2);
      const rRapor = Math.round(((sem1 + sem2 + sem3 + sem4 + sem5 + sem6) / 6) * 100) / 100;
      const usTulis = Math.min(96, base + 1);
      const usPraktik = Math.min(98, base + 3);
      const rUs = Math.round(((usTulis * 60 + usPraktik * 40) / 100) * 100) / 100;
      const na = Math.round(((rRapor * 60 + rUs * 40) / 100) * 100) / 100;
      nilai_kelas9.push({
        id: k9Id++,
        murid_id: s.id,
        kode_kelas: s.kode_kelas,
        mapel_id: m.id,
        agama_mapel: m.is_agama ? s.agama : '',
        sem1,
        sem2,
        sem3,
        sem4,
        sem5,
        sem6,
        rerata_rapor: rRapor,
        us_tulis: usTulis,
        us_praktik: usPraktik,
        rerata_us: rUs,
        nilai_akhir: na,
        updated_at: new Date().toISOString(),
      });
    }
  }

  return {
    settings,
    kelas,
    mapel,
    guru,
    murid,
    konfigurasi_sumatif,
    nilai_sumatif,
    nilai_kelas9,
    nextIds: {
      kelas: kelas.length + 1,
      mapel: mapel.length + 1,
      guru: guru.length + 1,
      murid: murid.length + 1,
      konfigurasi_sumatif: konfigId,
      nilai_sumatif: nsId,
      nilai_kelas9: k9Id,
    },
  };
}

let db = createSeedDatabase();

// ==================== LOCAL FOLDER DB MIRROR (IN-MEMORY) ====================
const localDbMirror = {
  tables: null,
  snapshots: [],
  changelog: [],
  totalChanges: 0,
  lastUpdatedAt: new Date().toISOString(),
};

function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function syncLocalDb(eventType, description, user) {
  localDbMirror.tables = {
    settings: cloneData(db.settings),
    kelas: cloneData(db.kelas),
    mapel: cloneData(db.mapel),
    guru: cloneData(db.guru),
    murid: cloneData(db.murid),
    konfigurasi_sumatif: cloneData(db.konfigurasi_sumatif),
    nilai_sumatif: cloneData(db.nilai_sumatif),
    nilai_kelas9: cloneData(db.nilai_kelas9),
  };
  localDbMirror.totalChanges += 1;
  localDbMirror.lastUpdatedAt = new Date().toISOString();
  localDbMirror.changelog.unshift({
    timestamp: localDbMirror.lastUpdatedAt,
    action: eventType || 'mutation',
    description: description || `Sinkronisasi otomatis (${eventType || 'update'})`,
    actor: user?.nama || 'System',
  });
  if (localDbMirror.changelog.length > 50) {
    localDbMirror.changelog.length = 50;
  }
  return { last_updated_at: localDbMirror.lastUpdatedAt };
}

function getLocalDbStatus() {
  if (!localDbMirror.tables) {
    syncLocalDb('init', 'Inisialisasi folder database_lokal/ (in-memory)', null);
  }
  const tableNames = ['settings', 'kelas', 'mapel', 'guru', 'murid', 'konfigurasi_sumatif', 'nilai_sumatif', 'nilai_kelas9'];
  let totalBytes = 0;
  const files = tableNames.map((name) => {
    const data = localDbMirror.tables[name];
    const rowCount = Array.isArray(data) ? data.length : Object.keys(data || {}).length;
    const sizeBytes = Buffer.byteLength(JSON.stringify(data || {}), 'utf8');
    totalBytes += sizeBytes;
    return {
      table: name,
      file: `${name}.json`,
      rows: rowCount,
      size_bytes: sizeBytes,
    };
  });
  return {
    base_dir: 'database_lokal/ (In-Memory Node.js)',
    driver: 'memory',
    last_updated_at: localDbMirror.lastUpdatedAt,
    total_changes: localDbMirror.totalChanges,
    total_size_bytes: totalBytes,
    files,
    changelog: localDbMirror.changelog,
    snapshots: localDbMirror.snapshots.map((s) => ({
      snapshot_name: s.snapshot_name,
      created_at: s.created_at,
      label: s.label,
      actor: s.actor,
    })),
  };
}

function createLocalDbSnapshot(label, user) {
  if (!localDbMirror.tables) {
    syncLocalDb('init', 'Inisialisasi sebelum snapshot', user);
  }
  const ts = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
  const safeLabel = String(label || 'manual').replace(/[^a-zA-Z0-9_-]/g, '_');
  const snapshot_name = `snap_${ts}_${safeLabel}`;
  const snap = {
    snapshot_name,
    label: safeLabel,
    created_at: new Date().toISOString(),
    actor: user?.nama || 'Administrator',
    tables: cloneData(localDbMirror.tables),
  };
  localDbMirror.snapshots.unshift(snap);
  if (localDbMirror.snapshots.length > 20) {
    localDbMirror.snapshots.length = 20;
  }
  return snap;
}

syncLocalDb('init', 'Inisialisasi awal aplikasi (in-memory)', null);

// ==================== HELPERS ====================
function recalculateNilaiSumatifForMapel(mapelId, kodeKelasFilter = null) {
  const mId = Number(mapelId);
  const konfigs = db.konfigurasi_sumatif.filter(
    (k) => Number(k.mapel_id) === mId && (!kodeKelasFilter || k.kode_kelas === kodeKelasFilter)
  );
  for (const kf of konfigs) {
    const jmlS = Math.max(1, Number(kf.jml_sumatif || 3));
    const bSum = Number(kf.bobot_sumatif ?? 50);
    const bSts = Number(kf.bobot_sts ?? 25);
    const bSas = Number(kf.bobot_sas ?? 25);
    const totB = bSum + bSts + bSas > 0 ? bSum + bSts + bSas : 100;

    for (const en of db.nilai_sumatif) {
      if (en.kode_kelas === kf.kode_kelas && Number(en.mapel_id) === mId) {
        const sArr = en.nilai_s || {};
        let sum = 0;
        for (let i = 1; i <= jmlS; i++) {
          sum += Number(sArr['s' + i] || 0);
        }
        const rerataS = Math.round((sum / jmlS) * 100) / 100;
        const sts = Number(en.sts || 0);
        const sas = Number(en.sas || 0);
        const na = Math.round(((rerataS * bSum + sts * bSts + sas * bSas) / totB) * 100) / 100;
        en.rerata_sumatif = rerataS;
        en.nilai_akhir = na;
      }
    }
  }
}

function sqlQuote(v) {
  if (v === null || v === undefined) return 'NULL';
  return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

function parseSqlValues(tupleStr) {
  const vals = [];
  let i = 0;
  const n = tupleStr.length;
  while (i < n) {
    while (i < n && /[\s,]/.test(tupleStr[i])) i++;
    if (i >= n) break;
    if (tupleStr[i] === "'") {
      i++;
      let buf = '';
      while (i < n) {
        if (tupleStr[i] === '\\' && i + 1 < n) {
          const nxt = tupleStr[i + 1];
          if (nxt === 'n') buf += '\n';
          else if (nxt === 'r') buf += '\r';
          else if (nxt === 't') buf += '\t';
          else buf += nxt;
          i += 2;
        } else if (tupleStr[i] === "'" && tupleStr[i + 1] === "'") {
          buf += "'";
          i += 2;
        } else if (tupleStr[i] === "'") {
          i++;
          break;
        } else {
          buf += tupleStr[i];
          i++;
        }
      }
      vals.push(buf);
    } else {
      let start = i;
      while (i < n && tupleStr[i] !== ',') i++;
      const raw = tupleStr.slice(start, i).trim();
      if (raw.toUpperCase() === 'NULL') vals.push(null);
      else if (raw !== '' && !Number.isNaN(Number(raw))) vals.push(Number(raw));
      else vals.push(raw);
    }
  }
  return vals;
}

// ==================== SVG FALLBACK ASSETS (ZERO 404s) ====================
app.get('/assets/img/logo-login.jpg', (_req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#1e3a8a"/></linearGradient></defs>
    <rect width="120" height="120" rx="24" fill="url(#g)"/>
    <path d="M60 22L18 42l42 20 42-20-42-20zm-24 34v22c0 10 10.7 18 24 18s24-8 24-18V56L60 67.5 36 56z" fill="#fff"/>
    <circle cx="96" cy="48" r="4" fill="#fbbf24"/>
    <path d="M96 52v20" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
  </svg>`);
});

app.get('/assets/img/bg-login.png', (_req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="none">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="50%" stop-color="#1e3a8a"/>
        <stop offset="100%" stop-color="#0f766e"/>
      </linearGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#bg)"/>
    <circle cx="250" cy="180" r="280" fill="#3b82f6" opacity="0.16"/>
    <circle cx="1350" cy="720" r="340" fill="#10b981" opacity="0.14"/>
  </svg>`);
});

// ==================== E-RAPOR STUB ENDPOINT ====================
app.all('/erapor_api.php', (_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Modul integrasi e-Rapor telah dihapus.',
  });
});

// ==================== REST API ENDPOINT (/api.php & /api) ====================
function handleApi(req, res) {
  const action = String(req.query.action || req.body?.action || '').trim();
  const input = req.body && typeof req.body === 'object' ? req.body : {};

  const MUTATING_ACTIONS = new Set([
    'profile_update_foto',
    'profile_change_password',
    'guru_save',
    'guru_upload_foto',
    'guru_reset_password',
    'guru_delete',
    'guru_delete_all',
    'guru_bulk_import',
    'murid_save',
    'murid_delete',
    'murid_delete_all',
    'murid_bulk_import',
    'kelas_save',
    'kelas_delete',
    'kelas_delete_all',
    'kelas_bulk_import',
    'mapel_save',
    'mapel_delete',
    'mapel_delete_all',
    'mapel_bulk_import',
    'konfig_sumatif_save',
    'nilai_sumatif_bulk_save',
    'konfig_kelas9_save',
    'nilai_kelas9_bulk_save',
    'nilai_kelas9_reset_row',
    'nilai_kelas9_reset_all',
    'settings_save',
    'restore_json',
    'restore_sql',
  ]);

  function sendJson(data, code = 200) {
    if (code < 400 && data && data.success === true && MUTATING_ACTIONS.has(action)) {
      const syncMeta = syncLocalDb(action, `Auto-sync setelah ${action}`, req.session.user);
      data.local_db_synced = true;
      data.local_db_last_updated = syncMeta.last_updated_at;
    }
    res.status(code).json(data);
  }

  try {
    switch (action) {
      // ==================== AUTHENTICATION ====================
      case 'login': {
        const username = String(input.username || '').trim();
        const password = String(input.password || '').trim();
        const adminUser = db.settings.admin_username || 'administrator';
        const adminPass = db.settings.admin_password || 'administrator';

        if (username === adminUser && password === adminPass) {
          req.session.user = {
            id: 0,
            role: 'admin',
            nama: db.settings.admin_nama || 'Administrator Sekolah',
            nip: '-',
            username,
            mapel_ampuan: [],
            kelas_ampuan: [],
            foto: db.settings.admin_foto || '',
          };
          return sendJson({ success: true, user: req.session.user, session_id: req.sessionId });
        }

        const cleanUser = username.replace(/\s+/g, '');
        const guru = db.guru.find(
          (g) =>
            (g.username === username ||
              g.nip === username ||
              String(g.nip || '').replace(/\s+/g, '') === cleanUser) &&
            g.password === password
        );

        if (guru) {
          req.session.user = {
            id: Number(guru.id),
            role: 'guru',
            nama: guru.nama_guru,
            nip: guru.nip,
            username: guru.username,
            mapel_ampuan: Array.isArray(guru.mapel_ampuan) ? guru.mapel_ampuan : [],
            kelas_ampuan: Array.isArray(guru.kelas_ampuan) ? guru.kelas_ampuan : [],
            foto: guru.foto || '',
          };
          return sendJson({ success: true, user: req.session.user, session_id: req.sessionId });
        }

        return sendJson({ success: false, message: 'Username/NIP atau Password salah!' }, 401);
      }

      case 'logout': {
        req.session.user = null;
        return sendJson({ success: true });
      }

      case 'profile_update_foto': {
        if (!req.session.user) {
          return sendJson({ success: false, message: 'Sesi login tidak ditemukan.' }, 401);
        }
        const foto = String(input.foto || '');
        if (req.session.user.role === 'admin') {
          db.settings.admin_foto = foto;
          req.session.user.foto = foto;
        } else if (req.session.user.role === 'guru') {
          const uid = Number(req.session.user.id);
          const g = db.guru.find((x) => Number(x.id) === uid);
          if (g) g.foto = foto;
          req.session.user.foto = foto;
        }
        return sendJson({
          success: true,
          message: foto !== '' ? 'Foto profil berhasil diperbarui!' : 'Foto profil berhasil dihapus.',
          foto,
        });
      }

      case 'profile_change_password': {
        if (!req.session.user) {
          return sendJson({ success: false, message: 'Sesi login tidak ditemukan.' }, 401);
        }
        const oldPass = String(input.old_password || '').trim();
        const newPass = String(input.new_password || '').trim();
        const confirmPass = String(input.confirm_password || '').trim();

        if (!newPass) {
          return sendJson({ success: false, message: 'Password baru tidak boleh kosong!' }, 400);
        }
        if (newPass !== confirmPass) {
          return sendJson({ success: false, message: 'Konfirmasi password baru tidak cocok!' }, 400);
        }

        if (req.session.user.role === 'admin') {
          const currentAdminPass = db.settings.admin_password || 'administrator';
          if (oldPass !== currentAdminPass) {
            return sendJson({ success: false, message: 'Password lama Administrator tidak sesuai!' }, 400);
          }
          db.settings.admin_password = newPass;
          return sendJson({ success: true, message: 'Password Administrator berhasil diubah!' });
        }

        if (req.session.user.role === 'guru') {
          const uid = Number(req.session.user.id);
          const g = db.guru.find((x) => Number(x.id) === uid);
          if (!g || g.password !== oldPass) {
            return sendJson({ success: false, message: 'Password lama Guru tidak sesuai!' }, 400);
          }
          g.password = newPass;
          return sendJson({ success: true, message: 'Password Guru berhasil diubah!' });
        }

        return sendJson({ success: false, message: 'Role pengguna tidak valid.' }, 400);
      }

      // ==================== GET ALL DATA ====================
      case 'get_all_data': {
        if (req.session.user) {
          if (req.session.user.role === 'admin') {
            req.session.user.nama = db.settings.admin_nama || 'Administrator Sekolah';
            req.session.user.username = db.settings.admin_username || 'administrator';
            req.session.user.foto = db.settings.admin_foto || '';
          } else if (req.session.user.role === 'guru') {
            const g = db.guru.find((x) => Number(x.id) === Number(req.session.user.id));
            if (g) {
              req.session.user.nama = g.nama_guru;
              req.session.user.nip = g.nip;
              req.session.user.mapel_ampuan = g.mapel_ampuan || [];
              req.session.user.kelas_ampuan = g.kelas_ampuan || [];
              req.session.user.foto = g.foto || '';
            }
          }
        }

        const sortedKelas = [...db.kelas].sort((a, b) =>
          a.jenjang.localeCompare(b.jenjang) || a.kode_kelas.localeCompare(b.kode_kelas)
        );
        const sortedMapel = [...db.mapel].sort((a, b) => a.no_urut - b.no_urut || a.id - b.id);
        const sortedMurid = [...db.murid].sort((a, b) =>
          a.kode_kelas.localeCompare(b.kode_kelas) || a.nama_murid.localeCompare(b.nama_murid)
        );

        return sendJson({
          success: true,
          db_driver: 'memory',
          local_db_summary: {
            last_updated_at: localDbMirror.lastUpdatedAt,
            total_changes: localDbMirror.totalChanges,
          },
          user: req.session.user || null,
          settings: db.settings,
          kelas: sortedKelas,
          mapel: sortedMapel,
          guru: db.guru,
          murid: sortedMurid,
          konfigurasi_sumatif: db.konfigurasi_sumatif,
          nilai_sumatif: db.nilai_sumatif,
          nilai_kelas9: db.nilai_kelas9,
        });
      }

      // ==================== MANAJEMEN DATA GURU ====================
      case 'guru_save': {
        const id = Number(input.id || 0);
        const nama = String(input.nama_guru || '').trim();
        const nip = String(input.nip || '').trim();
        const mapelAmpuan = Array.isArray(input.mapel_ampuan) ? input.mapel_ampuan : [];
        const kelasAmpuan = Array.isArray(input.kelas_ampuan) ? input.kelas_ampuan : [];
        let username = String(input.username || '').trim();
        if (!username && nip) username = nip.replace(/\s+/g, '');
        let password = String(input.password || 'guru123456').trim();
        if (!password) password = 'guru123456';
        const foto = input.foto !== undefined ? input.foto : null;

        if (!nama || !username) {
          return sendJson({ success: false, message: 'Nama guru dan NIP/username wajib diisi.' }, 400);
        }

        let oldNamaGuru = nama;
        if (id > 0) {
          const existing = db.guru.find((g) => Number(g.id) === id);
          if (existing) {
            oldNamaGuru = existing.nama_guru;
            existing.nama_guru = nama;
            existing.nip = nip;
            existing.mapel_ampuan = mapelAmpuan;
            existing.kelas_ampuan = kelasAmpuan;
            existing.username = username;
            existing.password = password;
            if (foto !== null) existing.foto = foto;
          }
        } else {
          db.guru.push({
            id: db.nextIds.guru++,
            nama_guru: nama,
            nip,
            mapel_ampuan: mapelAmpuan,
            kelas_ampuan: kelasAmpuan,
            username,
            password,
            foto: foto || '',
          });
        }

        if (Object.prototype.hasOwnProperty.call(input, 'wali_kelas_kode')) {
          const waliKode = String(input.wali_kelas_kode || '').trim();
          for (const k of db.kelas) {
            const w = String(k.wali_kelas || '').trim().toLowerCase();
            if (w === oldNamaGuru.toLowerCase() || w === nama.toLowerCase()) {
              k.wali_kelas = '';
            }
          }
          if (waliKode) {
            const targetK = db.kelas.find((k) => k.kode_kelas === waliKode);
            if (targetK) targetK.wali_kelas = nama;
          }
        } else if (oldNamaGuru !== nama) {
          for (const k of db.kelas) {
            if (String(k.wali_kelas || '').trim().toLowerCase() === oldNamaGuru.toLowerCase()) {
              k.wali_kelas = nama;
            }
          }
        }

        return sendJson({ success: true, message: 'Data guru berhasil disimpan.' });
      }

      case 'guru_upload_foto': {
        const id = Number(input.id || 0);
        const foto = String(input.foto || '');
        const g = db.guru.find((x) => Number(x.id) === id);
        if (g) g.foto = foto;
        return sendJson({ success: true, message: 'Foto guru berhasil diperbarui.' });
      }

      case 'guru_reset_password': {
        const id = Number(input.id || 0);
        const newPass = String(input.new_password || 'guru123456').trim() || 'guru123456';
        const g = db.guru.find((x) => Number(x.id) === id);
        if (g) g.password = newPass;
        return sendJson({ success: true, message: `Password guru berhasil diubah menjadi: ${newPass}` });
      }

      case 'guru_delete': {
        const id = Number(input.id || 0);
        db.guru = db.guru.filter((g) => Number(g.id) !== id);
        return sendJson({ success: true, message: 'Data guru dihapus.' });
      }

      case 'guru_delete_all': {
        db.guru = [];
        return sendJson({ success: true, message: 'Seluruh data guru berhasil dihapus.' });
      }

      case 'guru_bulk_import': {
        const rows = Array.isArray(input.rows) ? input.rows : [];
        let count = 0;
        for (const r of rows) {
          const nama = String(r.nama_guru || '').trim();
          if (!nama) continue;
          const nip = String(r.nip || '').trim();
          const mapelArr = Array.isArray(r.mapel_ampuan)
            ? r.mapel_ampuan
            : String(r.mapel_ampuan || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
          const kelasArr = Array.isArray(r.kelas_ampuan)
            ? r.kelas_ampuan
            : String(r.kelas_ampuan || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
          const defaultUser = nip ? nip.replace(/\s+/g, '') : nama.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
          const username = String(r.username || '').trim() || defaultUser;
          const password = String(r.password || '').trim() || 'guru123456';
          db.guru.push({
            id: db.nextIds.guru++,
            nama_guru: nama,
            nip,
            mapel_ampuan: mapelArr,
            kelas_ampuan: kelasArr,
            username,
            password,
            foto: '',
          });
          count++;
        }
        return sendJson({ success: true, message: `${count} data guru berhasil diimpor.` });
      }

      // ==================== MANAJEMEN DATA MURID ====================
      case 'murid_save': {
        const id = Number(input.id || 0);
        const nama = String(input.nama_murid || '').trim();
        const nis = String(input.nis_nisn || '').trim();
        const tempatLahir = String(input.tempat_lahir || '').trim();
        const tanggalLahir = String(input.tanggal_lahir || '').trim();
        const agama = String(input.agama || 'Islam').trim();
        const kodeKelas = String(input.kode_kelas || '').trim();

        if (!nama || !kodeKelas) {
          return sendJson({ success: false, message: 'Nama murid dan kelas wajib diisi.' }, 400);
        }

        if (id > 0) {
          const m = db.murid.find((x) => Number(x.id) === id);
          if (m) {
            m.nama_murid = nama;
            m.nis_nisn = nis;
            m.tempat_lahir = tempatLahir;
            m.tanggal_lahir = tanggalLahir;
            m.agama = agama;
            m.kode_kelas = kodeKelas;
          }
          for (const ns of db.nilai_sumatif) {
            if (Number(ns.murid_id) === id) ns.kode_kelas = kodeKelas;
          }
          for (const k9 of db.nilai_kelas9) {
            if (Number(k9.murid_id) === id) k9.kode_kelas = kodeKelas;
          }
        } else {
          db.murid.push({
            id: db.nextIds.murid++,
            nama_murid: nama,
            nis_nisn: nis,
            tempat_lahir: tempatLahir,
            tanggal_lahir: tanggalLahir,
            agama,
            kode_kelas: kodeKelas,
          });
        }
        return sendJson({ success: true, message: 'Data murid berhasil disimpan.' });
      }

      case 'murid_delete': {
        const id = Number(input.id || 0);
        db.murid = db.murid.filter((m) => Number(m.id) !== id);
        db.nilai_sumatif = db.nilai_sumatif.filter((ns) => Number(ns.murid_id) !== id);
        db.nilai_kelas9 = db.nilai_kelas9.filter((k9) => Number(k9.murid_id) !== id);
        return sendJson({ success: true, message: 'Data murid berhasil dihapus.' });
      }

      case 'murid_delete_all': {
        db.murid = [];
        db.nilai_sumatif = [];
        db.nilai_kelas9 = [];
        return sendJson({ success: true, message: 'Seluruh data murid beserta nilainya berhasil dihapus.' });
      }

      case 'murid_bulk_import': {
        const rows = Array.isArray(input.rows) ? input.rows : [];
        let count = 0;
        for (const r of rows) {
          const nama = String(r.nama_murid || '').trim();
          if (!nama) continue;
          db.murid.push({
            id: db.nextIds.murid++,
            nama_murid: nama,
            nis_nisn: String(r.nis_nisn || '').trim(),
            tempat_lahir: String(r.tempat_lahir || '').trim(),
            tanggal_lahir: String(r.tanggal_lahir || '').trim(),
            agama: String(r.agama || 'Islam').trim(),
            kode_kelas: String(r.kode_kelas || 'VII-A').trim(),
          });
          count++;
        }
        return sendJson({ success: true, message: `${count} data murid berhasil diimpor.` });
      }

      // ==================== MANAJEMEN DATA KELAS ====================
      case 'kelas_save': {
        const id = Number(input.id || 0);
        const kode = String(input.kode_kelas || '').trim();
        const nama = String(input.nama_kelas || '').trim();
        const wali = String(input.wali_kelas || '').trim();
        let jenjang = String(input.jenjang || '').trim();
        let jmlSumatif = Number(input.jml_sumatif || 3);
        if (jmlSumatif < 1) jmlSumatif = 3;

        if (!jenjang) {
          if (/IX|9/i.test(kode) || /IX/i.test(nama)) jenjang = 'IX';
          else if (/VIII|8/i.test(kode) || /VIII/i.test(nama)) jenjang = 'VIII';
          else jenjang = 'VII';
        }

        if (!kode || !nama) {
          return sendJson({ success: false, message: 'Kode kelas dan nama kelas wajib diisi.' }, 400);
        }

        if (id > 0) {
          const k = db.kelas.find((x) => Number(x.id) === id);
          if (k) {
            const oldKode = k.kode_kelas;
            k.kode_kelas = kode;
            k.nama_kelas = nama;
            k.jenjang = jenjang;
            k.wali_kelas = wali;
            k.jml_sumatif = jmlSumatif;
            if (oldKode !== kode) {
              for (const m of db.murid) if (m.kode_kelas === oldKode) m.kode_kelas = kode;
              for (const ns of db.nilai_sumatif) if (ns.kode_kelas === oldKode) ns.kode_kelas = kode;
              for (const k9 of db.nilai_kelas9) if (k9.kode_kelas === oldKode) k9.kode_kelas = kode;
              for (const ks of db.konfigurasi_sumatif) if (ks.kode_kelas === oldKode) ks.kode_kelas = kode;
            }
          }
        } else {
          db.kelas.push({
            id: db.nextIds.kelas++,
            kode_kelas: kode,
            nama_kelas: nama,
            jenjang,
            wali_kelas: wali,
            jml_sumatif: jmlSumatif,
          });
        }
        return sendJson({ success: true, message: 'Data kelas berhasil disimpan.' });
      }

      case 'kelas_delete': {
        const id = Number(input.id || 0);
        db.kelas = db.kelas.filter((k) => Number(k.id) !== id);
        return sendJson({ success: true, message: 'Data kelas berhasil dihapus.' });
      }

      case 'kelas_delete_all': {
        db.kelas = [];
        db.konfigurasi_sumatif = [];
        return sendJson({ success: true, message: 'Seluruh data kelas berhasil dihapus.' });
      }

      case 'kelas_bulk_import': {
        const rows = Array.isArray(input.rows) ? input.rows : [];
        let count = 0;
        for (const r of rows) {
          const kode = String(r.kode_kelas || '').trim();
          const nama = String(r.nama_kelas || '').trim();
          if (!kode || !nama) continue;
          let jenjang = String(r.jenjang || '').trim();
          if (!jenjang) {
            if (/IX|9/i.test(kode)) jenjang = 'IX';
            else if (/VIII|8/i.test(kode)) jenjang = 'VIII';
            else jenjang = 'VII';
          }
          db.kelas.push({
            id: db.nextIds.kelas++,
            kode_kelas: kode,
            nama_kelas: nama,
            jenjang,
            wali_kelas: String(r.wali_kelas || '').trim(),
            jml_sumatif: 3,
          });
          count++;
        }
        return sendJson({ success: true, message: `${count} data kelas berhasil diimpor.` });
      }

      // ==================== MANAJEMEN DATA MAPEL ====================
      case 'mapel_save': {
        const id = Number(input.id || 0);
        const noUrut = Number(input.no_urut || 1);
        const nama = String(input.nama_mapel || '').trim();
        const isAgama =
          input.is_agama !== undefined
            ? Number(input.is_agama)
            : /agama/i.test(nama)
              ? 1
              : 0;

        if (!nama) {
          return sendJson({ success: false, message: 'Nama mata pelajaran wajib diisi.' }, 400);
        }

        if (id > 0) {
          const m = db.mapel.find((x) => Number(x.id) === id);
          if (m) {
            m.no_urut = noUrut;
            m.nama_mapel = nama;
            m.is_agama = isAgama;
          }
        } else {
          db.mapel.push({
            id: db.nextIds.mapel++,
            no_urut: noUrut,
            nama_mapel: nama,
            is_agama: isAgama,
          });
        }
        return sendJson({ success: true, message: 'Data mata pelajaran berhasil disimpan.' });
      }

      case 'mapel_delete': {
        const id = Number(input.id || 0);
        db.mapel = db.mapel.filter((m) => Number(m.id) !== id);
        db.nilai_sumatif = db.nilai_sumatif.filter((ns) => Number(ns.mapel_id) !== id);
        db.nilai_kelas9 = db.nilai_kelas9.filter((k9) => Number(k9.mapel_id) !== id);
        db.konfigurasi_sumatif = db.konfigurasi_sumatif.filter((ks) => Number(ks.mapel_id) !== id);
        return sendJson({ success: true, message: 'Data mata pelajaran berhasil dihapus.' });
      }

      case 'mapel_delete_all': {
        db.mapel = [];
        db.nilai_sumatif = [];
        db.nilai_kelas9 = [];
        db.konfigurasi_sumatif = [];
        return sendJson({ success: true, message: 'Seluruh mata pelajaran berhasil dihapus.' });
      }

      case 'mapel_bulk_import': {
        const rows = Array.isArray(input.rows) ? input.rows : [];
        let count = 0;
        rows.forEach((r, idx) => {
          const nama = String(r.nama_mapel || '').trim();
          if (!nama) return;
          const noUrut = Number(r.no_urut || idx + 1);
          const isAgama =
            r.is_agama !== undefined
              ? Number(r.is_agama)
              : /agama/i.test(nama)
                ? 1
                : 0;
          db.mapel.push({
            id: db.nextIds.mapel++,
            no_urut: noUrut,
            nama_mapel: nama,
            is_agama: isAgama,
          });
          count++;
        });
        return sendJson({ success: true, message: `${count} mata pelajaran berhasil diimpor.` });
      }

      // ==================== NILAI SUMATIF & KONFIGURASI ====================
      case 'konfig_sumatif_save': {
        const kodeKelas = String(input.kode_kelas || '').trim();
        const mapelId = Number(input.mapel_id || 0);
        const jmlSumatif = Math.max(1, Math.min(15, Number(input.jml_sumatif || 3)));
        const bobotSumatif = Number(input.bobot_sumatif ?? 50);
        const bobotSts = Number(input.bobot_sts ?? 25);
        const bobotSas = Number(input.bobot_sas ?? 25);

        let kf = db.konfigurasi_sumatif.find(
          (k) => k.kode_kelas === kodeKelas && Number(k.mapel_id) === mapelId
        );
        if (kf) {
          kf.jml_sumatif = jmlSumatif;
          kf.bobot_sumatif = bobotSumatif;
          kf.bobot_sts = bobotSts;
          kf.bobot_sas = bobotSas;
        } else {
          db.konfigurasi_sumatif.push({
            id: db.nextIds.konfigurasi_sumatif++,
            kode_kelas: kodeKelas,
            mapel_id: mapelId,
            jml_sumatif: jmlSumatif,
            bobot_sumatif: bobotSumatif,
            bobot_sts: bobotSts,
            bobot_sas: bobotSas,
          });
        }

        recalculateNilaiSumatifForMapel(mapelId, kodeKelas);
        return sendJson({
          success: true,
          jml_sumatif: jmlSumatif,
          message: `Konfigurasi kolom S1–S${jmlSumatif} & bobot berhasil disimpan!`,
        });
      }

      case 'nilai_sumatif_bulk_save': {
        const kodeKelas = String(input.kode_kelas || '').trim();
        const mapelId = Number(input.mapel_id || 0);
        const jmlSumatif = Math.max(1, Math.min(15, Number(input.jml_sumatif || 3)));
        const bobotSumatif = Number(input.bobot_sumatif ?? 50);
        const bobotSts = Number(input.bobot_sts ?? 25);
        const bobotSas = Number(input.bobot_sas ?? 25);
        const rows = Array.isArray(input.rows) ? input.rows : [];

        let kf = db.konfigurasi_sumatif.find(
          (k) => k.kode_kelas === kodeKelas && Number(k.mapel_id) === mapelId
        );
        if (kf) {
          kf.jml_sumatif = jmlSumatif;
          kf.bobot_sumatif = bobotSumatif;
          kf.bobot_sts = bobotSts;
          kf.bobot_sas = bobotSas;
        } else {
          db.konfigurasi_sumatif.push({
            id: db.nextIds.konfigurasi_sumatif++,
            kode_kelas: kodeKelas,
            mapel_id: mapelId,
            jml_sumatif: jmlSumatif,
            bobot_sumatif: bobotSumatif,
            bobot_sts: bobotSts,
            bobot_sas: bobotSas,
          });
        }

        const totalBobot = bobotSumatif + bobotSts + bobotSas > 0 ? bobotSumatif + bobotSts + bobotSas : 100;

        for (const r of rows) {
          const muridId = Number(r.murid_id || 0);
          if (muridId <= 0) continue;
          const agamaMapel = String(r.agama_mapel || '').trim();
          const nilaiS = r.nilai_s && typeof r.nilai_s === 'object' ? { ...r.nilai_s } : {};
          let sumS = 0;
          for (let i = 1; i <= jmlSumatif; i++) {
            const val = Number(nilaiS['s' + i] || 0);
            nilaiS['s' + i] = val;
            sumS += val;
          }
          const rerataS = Math.round((sumS / jmlSumatif) * 100) / 100;
          const sts = Number(r.sts || 0);
          const sas = Number(r.sas || 0);
          const na = Math.round(((rerataS * bobotSumatif + sts * bobotSts + sas * bobotSas) / totalBobot) * 100) / 100;

          const existing = db.nilai_sumatif.find(
            (ns) => Number(ns.murid_id) === muridId && Number(ns.mapel_id) === mapelId
          );
          if (existing) {
            existing.kode_kelas = kodeKelas;
            existing.agama_mapel = agamaMapel;
            existing.nilai_s = nilaiS;
            existing.rerata_sumatif = rerataS;
            existing.sts = sts;
            existing.sas = sas;
            existing.nilai_akhir = na;
            existing.updated_at = new Date().toISOString();
          } else {
            db.nilai_sumatif.push({
              id: db.nextIds.nilai_sumatif++,
              murid_id: muridId,
              kode_kelas: kodeKelas,
              mapel_id: mapelId,
              agama_mapel: agamaMapel,
              nilai_s: nilaiS,
              rerata_sumatif: rerataS,
              sts,
              sas,
              nilai_akhir: na,
              updated_at: new Date().toISOString(),
            });
          }
        }
        return sendJson({ success: true, message: 'Nilai sumatif berhasil disimpan!' });
      }

      // ==================== ANALISIS KELAS IX ====================
      case 'konfig_kelas9_save': {
        const bRapor = Number(input.k9_bobot_rapor ?? 60);
        const bUs = Number(input.k9_bobot_us ?? 40);
        const bTulis = Number(input.k9_bobot_us_tulis ?? 60);
        const bPraktik = Number(input.k9_bobot_us_praktik ?? 40);

        db.settings.k9_bobot_rapor = String(bRapor);
        db.settings.k9_bobot_us = String(bUs);
        db.settings.k9_bobot_us_tulis = String(bTulis);
        db.settings.k9_bobot_us_praktik = String(bPraktik);

        const totUs = bTulis + bPraktik > 0 ? bTulis + bPraktik : 100;
        const totNa = bRapor + bUs > 0 ? bRapor + bUs : 100;

        for (const row of db.nilai_kelas9) {
          const rRapor =
            Math.round(
              ((Number(row.sem1) +
                Number(row.sem2) +
                Number(row.sem3) +
                Number(row.sem4) +
                Number(row.sem5) +
                Number(row.sem6)) /
                6) *
                100
            ) / 100;
          const rUs =
            Math.round(((Number(row.us_tulis) * bTulis + Number(row.us_praktik) * bPraktik) / totUs) * 100) /
            100;
          const na = Math.round(((rRapor * bRapor + rUs * bUs) / totNa) * 100) / 100;
          row.rerata_rapor = rRapor;
          row.rerata_us = rUs;
          row.nilai_akhir = na;
        }
        return sendJson({
          success: true,
          message: 'Bobot Analisis Kelas IX berhasil disimpan & nilai telah dihitung ulang.',
        });
      }

      case 'nilai_kelas9_bulk_save': {
        const kodeKelas = String(input.kode_kelas || '').trim();
        const mapelId = Number(input.mapel_id || 0);
        const bRapor = Number(input.k9_bobot_rapor ?? 60);
        const bUs = Number(input.k9_bobot_us ?? 40);
        const bTulis = Number(input.k9_bobot_us_tulis ?? 60);
        const bPraktik = Number(input.k9_bobot_us_praktik ?? 40);
        const rows = Array.isArray(input.rows) ? input.rows : [];

        db.settings.k9_bobot_rapor = String(bRapor);
        db.settings.k9_bobot_us = String(bUs);
        db.settings.k9_bobot_us_tulis = String(bTulis);
        db.settings.k9_bobot_us_praktik = String(bPraktik);

        const totUs = bTulis + bPraktik > 0 ? bTulis + bPraktik : 100;
        const totNa = bRapor + bUs > 0 ? bRapor + bUs : 100;

        for (const r of rows) {
          const muridId = Number(r.murid_id || 0);
          if (muridId <= 0) continue;
          const agamaMapel = String(r.agama_mapel || '').trim();
          const s1 = Number(r.sem1 || 0);
          const s2 = Number(r.sem2 || 0);
          const s3 = Number(r.sem3 || 0);
          const s4 = Number(r.sem4 || 0);
          const s5 = Number(r.sem5 || 0);
          const s6 = Number(r.sem6 || 0);
          const usTulis = Number(r.us_tulis || 0);
          const usPraktik = Number(r.us_praktik || 0);

          const rRapor = Math.round(((s1 + s2 + s3 + s4 + s5 + s6) / 6) * 100) / 100;
          const rUs = Math.round(((usTulis * bTulis + usPraktik * bPraktik) / totUs) * 100) / 100;
          const na = Math.round(((rRapor * bRapor + rUs * bUs) / totNa) * 100) / 100;

          const existing = db.nilai_kelas9.find(
            (k9) => Number(k9.murid_id) === muridId && Number(k9.mapel_id) === mapelId
          );
          if (existing) {
            existing.kode_kelas = kodeKelas;
            existing.agama_mapel = agamaMapel;
            existing.sem1 = s1;
            existing.sem2 = s2;
            existing.sem3 = s3;
            existing.sem4 = s4;
            existing.sem5 = s5;
            existing.sem6 = s6;
            existing.rerata_rapor = rRapor;
            existing.us_tulis = usTulis;
            existing.us_praktik = usPraktik;
            existing.rerata_us = rUs;
            existing.nilai_akhir = na;
            existing.updated_at = new Date().toISOString();
          } else {
            db.nilai_kelas9.push({
              id: db.nextIds.nilai_kelas9++,
              murid_id: muridId,
              kode_kelas: kodeKelas,
              mapel_id: mapelId,
              agama_mapel: agamaMapel,
              sem1: s1,
              sem2: s2,
              sem3: s3,
              sem4: s4,
              sem5: s5,
              sem6: s6,
              rerata_rapor: rRapor,
              us_tulis: usTulis,
              us_praktik: usPraktik,
              rerata_us: rUs,
              nilai_akhir: na,
              updated_at: new Date().toISOString(),
            });
          }
        }
        return sendJson({ success: true, message: 'Data Nilai Analisis Kelas IX berhasil disimpan!' });
      }

      case 'nilai_kelas9_reset_row': {
        const muridId = Number(input.murid_id || 0);
        const mapelId = Number(input.mapel_id || 0);
        db.nilai_kelas9 = db.nilai_kelas9.filter(
          (k9) => !(Number(k9.murid_id) === muridId && Number(k9.mapel_id) === mapelId)
        );
        return sendJson({ success: true, message: 'Nilai siswa berhasil direset.' });
      }

      case 'nilai_kelas9_reset_all': {
        const kodeKelas = String(input.kode_kelas || '').trim();
        const mapelId = Number(input.mapel_id || 0);
        if (kodeKelas && mapelId > 0) {
          db.nilai_kelas9 = db.nilai_kelas9.filter(
            (k9) => !(k9.kode_kelas === kodeKelas && Number(k9.mapel_id) === mapelId)
          );
        }
        return sendJson({
          success: true,
          message: 'Seluruh nilai Kelas IX pada kelas & mapel ini berhasil direset.',
        });
      }

      // ==================== PENGATURAN & BACKUP / RESTORE ====================
      case 'settings_save': {
        const fields = input.settings && typeof input.settings === 'object' ? input.settings : {};
        for (const [k, v] of Object.entries(fields)) {
          db.settings[k] = String(v ?? '');
        }
        return sendJson({ success: true, message: 'Pengaturan sekolah & aplikasi berhasil disimpan.' });
      }

      case 'backup_sql': {
        const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
        const fileTag = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
        let sqlDump = '-- ==========================================================\n';
        sqlDump += '-- BACKUP DATABASE APLIKASI PENILAIAN TERPADU\n';
        sqlDump += `-- Waktu Backup: ${nowStr}\n`;
        sqlDump += '-- ==========================================================\n\n';

        // settings
        sqlDump += '-- Tabel: `settings`\nDELETE FROM `settings`;\n';
        for (const [k, v] of Object.entries(db.settings)) {
          sqlDump += `INSERT INTO \`settings\` (\`setting_key\`, \`setting_value\`) VALUES (${sqlQuote(k)}, ${sqlQuote(v)});\n`;
        }
        sqlDump += '\n';

        const arrayTables = ['kelas', 'mapel', 'guru', 'murid', 'konfigurasi_sumatif', 'nilai_sumatif', 'nilai_kelas9'];
        for (const t of arrayTables) {
          sqlDump += `-- Tabel: \`${t}\`\nDELETE FROM \`${t}\`;\n`;
          for (const row of db[t]) {
            const cols = Object.keys(row).map((c) => `\`${c}\``);
            const vals = Object.values(row).map((v) => {
              if (v === null || v === undefined) return 'NULL';
              if (typeof v === 'object') return sqlQuote(JSON.stringify(v));
              return sqlQuote(v);
            });
            sqlDump += `INSERT INTO \`${t}\` (${cols.join(', ')}) VALUES (${vals.join(', ')});\n`;
          }
          sqlDump += '\n';
        }

        return sendJson({
          success: true,
          filename: `backup_penilaian_${fileTag}.sql`,
          sql: sqlDump,
        });
      }

      case 'restore_json': {
        const data = input.backup_data;
        if (!data || typeof data !== 'object') {
          return sendJson({ success: false, message: 'Format file JSON tidak valid.' }, 400);
        }

        if (data.settings && typeof data.settings === 'object') {
          db.settings = { ...db.settings };
          for (const [k, v] of Object.entries(data.settings)) {
            db.settings[k] = String(v ?? '');
          }
        }

        const arrayTables = ['kelas', 'mapel', 'guru', 'murid', 'konfigurasi_sumatif', 'nilai_sumatif', 'nilai_kelas9'];
        for (const t of arrayTables) {
          if (Array.isArray(data[t])) {
            db[t] = cloneData(data[t]).map((row) => {
              if (t === 'guru') {
                if (typeof row.mapel_ampuan === 'string') {
                  try { row.mapel_ampuan = JSON.parse(row.mapel_ampuan); } catch { row.mapel_ampuan = []; }
                }
                if (typeof row.kelas_ampuan === 'string') {
                  try { row.kelas_ampuan = JSON.parse(row.kelas_ampuan); } catch { row.kelas_ampuan = []; }
                }
              }
              if (t === 'nilai_sumatif' && typeof row.nilai_s === 'string') {
                try { row.nilai_s = JSON.parse(row.nilai_s); } catch { row.nilai_s = {}; }
              }
              return row;
            });
            const maxId = db[t].reduce((mx, r) => Math.max(mx, Number(r.id || 0)), 0);
            db.nextIds[t] = maxId + 1;
          }
        }

        return sendJson({ success: true, message: 'Database berhasil direstore dari file JSON!' });
      }

      case 'restore_sql': {
        const sqlContent = String(input.sql_content || '');
        if (!sqlContent.trim()) {
          return sendJson({ success: false, message: 'Isi file SQL kosong.' }, 400);
        }
        const lines = sqlContent.split(/\r?\n/);
        let buffer = '';
        let executed = 0;
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('--') || trimmed.startsWith('/*')) continue;
          buffer += line + '\n';
          if (trimmed.endsWith(';')) {
            const stmt = buffer.trim();
            buffer = '';
            const delMatch = stmt.match(/^DELETE\s+FROM\s+`?([a-zA-Z0-9_]+)`?/i);
            if (delMatch) {
              const tbl = delMatch[1];
              if (tbl === 'settings') db.settings = {};
              else if (Array.isArray(db[tbl])) db[tbl] = [];
              executed++;
              continue;
            }
            const insMatch = stmt.match(
              /^INSERT\s+INTO\s+`?([a-zA-Z0-9_]+)`?\s*\(([^)]+)\)\s*VALUES\s*\(([\s\S]+)\);$/i
            );
            if (insMatch) {
              const tbl = insMatch[1];
              const cols = insMatch[2].split(',').map((c) => c.replace(/`/g, '').trim());
              const vals = parseSqlValues(insMatch[3]);
              const rowObj = {};
              cols.forEach((c, idx) => {
                rowObj[c] = vals[idx] ?? '';
              });
              if (tbl === 'settings') {
                db.settings[rowObj.setting_key] = String(rowObj.setting_value ?? '');
              } else if (Array.isArray(db[tbl])) {
                if (tbl === 'guru') {
                  if (typeof rowObj.mapel_ampuan === 'string') {
                    try { rowObj.mapel_ampuan = JSON.parse(rowObj.mapel_ampuan); } catch { rowObj.mapel_ampuan = []; }
                  }
                  if (typeof rowObj.kelas_ampuan === 'string') {
                    try { rowObj.kelas_ampuan = JSON.parse(rowObj.kelas_ampuan); } catch { rowObj.kelas_ampuan = []; }
                  }
                }
                if (tbl === 'nilai_sumatif' && typeof rowObj.nilai_s === 'string') {
                  try { rowObj.nilai_s = JSON.parse(rowObj.nilai_s); } catch { rowObj.nilai_s = {}; }
                }
                db[tbl].push(rowObj);
                const maxId = db[tbl].reduce((mx, r) => Math.max(mx, Number(r.id || 0)), 0);
                db.nextIds[tbl] = maxId + 1;
              }
              executed++;
            }
          }
        }
        return sendJson({
          success: true,
          message: `Restore SQL berhasil (${executed} perintah dieksekusi).`,
        });
      }

      // ==================== DATABASE LOKAL BERBASIS FOLDER ====================
      case 'local_db_status': {
        if (!req.session.user || req.session.user.role !== 'admin') {
          return sendJson(
            { success: false, message: 'Hanya Administrator yang dapat mengelola folder database lokal.' },
            403
          );
        }
        return sendJson({
          success: true,
          driver: 'memory',
          status: getLocalDbStatus(),
        });
      }

      case 'local_db_sync_now': {
        if (!req.session.user || req.session.user.role !== 'admin') {
          return sendJson(
            { success: false, message: 'Hanya Administrator yang dapat menyinkronkan database lokal.' },
            403
          );
        }
        syncLocalDb(
          'manual_sync',
          'Sinkronisasi manual seluruh tabel ke folder database_lokal/',
          req.session.user
        );
        return sendJson({
          success: true,
          message: 'Seluruh data & perubahan berhasil disimpan ke folder database_lokal/!',
          status: getLocalDbStatus(),
        });
      }

      case 'local_db_create_snapshot': {
        if (!req.session.user || req.session.user.role !== 'admin') {
          return sendJson(
            { success: false, message: 'Hanya Administrator yang dapat membuat snapshot database lokal.' },
            403
          );
        }
        const label = String(input.label || 'manual').trim();
        const snap = createLocalDbSnapshot(label, req.session.user);
        return sendJson({
          success: true,
          message: `Snapshot cadangan "${snap.snapshot_name}" berhasil disimpan di folder database_lokal/snapshots/!`,
          snapshot: { snapshot_name: snap.snapshot_name, created_at: snap.created_at },
          status: getLocalDbStatus(),
        });
      }

      case 'local_db_restore_from_folder': {
        if (!req.session.user || req.session.user.role !== 'admin') {
          return sendJson(
            { success: false, message: 'Hanya Administrator yang dapat memulihkan database dari folder lokal.' },
            403
          );
        }
        if (!localDbMirror.tables) {
          return sendJson(
            { success: false, message: 'Data di folder database_lokal/tables/ masih kosong atau tidak ditemukan.' },
            404
          );
        }
        createLocalDbSnapshot('sebelum_restore', req.session.user);
        const t = cloneData(localDbMirror.tables);
        db = {
          ...t,
          nextIds: {
            kelas: (t.kelas?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            mapel: (t.mapel?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            guru: (t.guru?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            murid: (t.murid?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            konfigurasi_sumatif:
              (t.konfigurasi_sumatif?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            nilai_sumatif: (t.nilai_sumatif?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            nilai_kelas9: (t.nilai_kelas9?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
          },
        };
        syncLocalDb('restore_from_local_folder', 'Memulihkan database aktif dari folder database_lokal/tables/', req.session.user);
        return sendJson({
          success: true,
          message: 'Database aplikasi berhasil dipulihkan dari folder database_lokal/!',
          status: getLocalDbStatus(),
        });
      }

      case 'local_db_restore_snapshot': {
        if (!req.session.user || req.session.user.role !== 'admin') {
          return sendJson(
            { success: false, message: 'Hanya Administrator yang dapat memulihkan snapshot.' },
            403
          );
        }
        const snapName = String(input.snapshot_name || '').trim();
        if (!snapName || !/^[a-zA-Z0-9_-]+$/.test(snapName)) {
          return sendJson({ success: false, message: 'Nama snapshot tidak valid.' }, 400);
        }
        const snap = localDbMirror.snapshots.find((s) => s.snapshot_name === snapName);
        if (!snap) {
          return sendJson(
            { success: false, message: 'Folder snapshot tidak ditemukan atau tidak berisi data tabel yang valid.' },
            404
          );
        }
        createLocalDbSnapshot('sebelum_restore_snapshot', req.session.user);
        const t = cloneData(snap.tables);
        db = {
          ...t,
          nextIds: {
            kelas: (t.kelas?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            mapel: (t.mapel?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            guru: (t.guru?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            murid: (t.murid?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            konfigurasi_sumatif:
              (t.konfigurasi_sumatif?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            nilai_sumatif: (t.nilai_sumatif?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
            nilai_kelas9: (t.nilai_kelas9?.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) || 0) + 1,
          },
        };
        syncLocalDb('restore_snapshot', `Memulihkan database dari snapshot ${snapName}`, req.session.user);
        return sendJson({
          success: true,
          message: `Database berhasil dipulihkan dari snapshot ${snapName}!`,
          status: getLocalDbStatus(),
        });
      }

      default:
        return sendJson({ success: false, message: `Action API tidak ditemukan: ${action}` }, 404);
    }
  } catch (err) {
    return sendJson({ success: false, message: `Server Error: ${err?.message || String(err)}` }, 500);
  }
}

app.all('/api.php', handleApi);
app.all('/api', handleApi);

// Serve static frontend files from public/
app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`E-Penilaian SMP Terpadu running at http://${HOST}:${PORT}`);
});
