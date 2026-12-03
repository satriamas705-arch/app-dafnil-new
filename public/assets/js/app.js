/* global Chart, XLSX */
const App = {
  state: {
    user: null,
    settings: {},
    kelas: [],
    mapel: [],
    guru: [],
    murid: [],
    konfigurasi_sumatif: [],
    nilai_sumatif: [],
    nilai_kelas9: [],
    local_db_summary: {},
    activeMenu: 'dashboard',
    activeMasterTab: 'guru',
    activeSumatifTab: 'input',
    activeKelas9Tab: 'input',
    charts: {
      mapel: null,
      guru: null,
      kelas: null,
    },
    confirmCallback: null,
    localDbStatus: null,
  },

  AGAMA_LIST: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'],

  PALETTE: [
    '#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899',
    '#06b6d4', '#ef4444', '#84cc16', '#f97316', '#6366f1',
    '#14b8a6', '#a855f7',
  ],

  // ==================== CORE UTILITIES ====================
  esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  round2(val) {
    const n = Number(val || 0);
    return Math.round(n * 100) / 100;
  },

  fmtNum(val) {
    const n = this.round2(val);
    return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
  },

  formatBytes(bytes) {
    const b = Number(bytes || 0);
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  },

  toast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const colors = {
      success: 'bg-emerald-600 border-emerald-500 text-white',
      error: 'bg-red-600 border-red-500 text-white',
      warning: 'bg-amber-500 border-amber-400 text-white',
      info: 'bg-blue-600 border-blue-500 text-white',
    };
    const icons = {
      success: 'fa-circle-check',
      error: 'fa-circle-exclamation',
      warning: 'fa-triangle-exclamation',
      info: 'fa-circle-info',
    };
    const el = document.createElement('div');
    el.className = `flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl border text-xs font-bold transition-all duration-300 ${colors[type] || colors.info}`;
    el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info} text-sm"></i><span>${this.esc(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(() => el.remove(), 300);
    }, 3200);
  },

  async api(action, payload = null) {
    const sid = sessionStorage.getItem('dafnil_sid') || '';
    const headers = { 'Content-Type': 'application/json' };
    if (sid) headers['X-Session-Id'] = sid;

    const opts = {
      method: payload !== null ? 'POST' : 'GET',
      credentials: 'include',
      headers,
    };
    if (payload !== null) {
      opts.body = JSON.stringify(payload);
    }

    const res = await fetch(`api.php?action=${encodeURIComponent(action)}`, opts);
    const respSid = res.headers.get('X-Session-Id');
    if (respSid) sessionStorage.setItem('dafnil_sid', respSid);

    const data = await res.json().catch(() => ({ success: false, message: 'Respons server tidak valid.' }));
    if (data && data.session_id) {
      sessionStorage.setItem('dafnil_sid', data.session_id);
    }
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `Request gagal (${res.status})`);
    }
    return data;
  },

  openModal(title, bodyHtml) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHtml;
    const overlay = document.getElementById('modalOverlay');
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
  },

  closeModal() {
    const overlay = document.getElementById('modalOverlay');
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
    document.getElementById('modalBody').innerHTML = '';
    this.state.confirmCallback = null;
  },

  confirmDialog(title, message, onConfirm) {
    this.state.confirmCallback = onConfirm;
    this.openModal(
      title,
      `
      <div class="space-y-4">
        <div class="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-amber-900">
          <i class="fa-solid fa-triangle-exclamation text-amber-600 text-lg mt-0.5"></i>
          <p class="text-xs font-semibold leading-relaxed">${this.esc(message)}</p>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">Batal</button>
          <button type="button" onclick="App.executeConfirm()" class="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-sm">Ya, Lanjutkan</button>
        </div>
      </div>
      `
    );
  },

  async executeConfirm() {
    const cb = this.state.confirmCallback;
    this.closeModal();
    if (typeof cb === 'function') {
      await cb();
    }
  },

  // ==================== INITIALIZATION & AUTH ====================
  async init() {
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }

    const overlay = document.getElementById('modalOverlay');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this.closeModal();
      });
    }

    await this.loadAllData();
  },

  async loadAllData() {
    try {
      const res = await this.api('get_all_data');
      this.state.user = res.user;
      this.state.settings = res.settings || {};
      this.state.kelas = res.kelas || [];
      this.state.mapel = res.mapel || [];
      this.state.guru = res.guru || [];
      this.state.murid = res.murid || [];
      this.state.konfigurasi_sumatif = res.konfigurasi_sumatif || [];
      this.state.nilai_sumatif = res.nilai_sumatif || [];
      this.state.nilai_kelas9 = res.nilai_kelas9 || [];
      this.state.local_db_summary = res.local_db_summary || {};

      this.syncBrandAndHeader();

      if (!this.state.user) {
        this.showLoginScreen();
      } else {
        this.hideLoginScreen();
        this.syncUserSidebar();
        this.populateAllFilters();
        this.renderActiveView();
      }
    } catch (err) {
      this.toast(err.message || 'Gagal memuat data aplikasi.', 'error');
    }
  },

  showLoginScreen() {
    const ls = document.getElementById('loginScreen');
    const shell = document.getElementById('appShell');
    if (ls) ls.classList.remove('hidden');
    if (shell) shell.classList.add('hidden');
  },

  hideLoginScreen() {
    const ls = document.getElementById('loginScreen');
    const shell = document.getElementById('appShell');
    if (ls) ls.classList.add('hidden');
    if (shell) shell.classList.remove('hidden');
  },

  togglePassword(inputId, eyeId) {
    const inp = document.getElementById(inputId);
    const eye = document.getElementById(eyeId);
    if (!inp) return;
    if (inp.type === 'password') {
      inp.type = 'text';
      if (eye) eye.className = 'fa-solid fa-eye-slash text-sm';
    } else {
      inp.type = 'password';
      if (eye) eye.className = 'fa-solid fa-eye text-sm';
    }
  },

  async handleLogin(e) {
    e.preventDefault();
    const errBox = document.getElementById('loginError');
    errBox.classList.add('hidden');
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    try {
      await this.api('login', { username, password });
      document.getElementById('loginPassword').value = '';
      this.toast('Login berhasil! Selamat datang.');
      await this.loadAllData();
    } catch (err) {
      errBox.textContent = err.message || 'Login gagal.';
      errBox.classList.remove('hidden');
    }
  },

  async logout() {
    try {
      await this.api('logout', {});
    } catch (_) {
      // ignore
    }
    sessionStorage.removeItem('dafnil_sid');
    this.state.user = null;
    this.showLoginScreen();
    this.toast('Anda telah keluar dari aplikasi.', 'info');
  },

  syncBrandAndHeader() {
    const s = this.state.settings;
    const schoolName = s.kop_baris2_sekolah || 'SMP NEGERI 1 NUSANTARA';
    const ta = s.tahun_ajaran || '2026/2027';
    const sem = s.semester || 'Ganjil';
    const hari = s.sistem_hari_sekolah || '5 Hari Kerja';

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt('loginSchoolName', schoolName);
    setTxt('loginInfoTa', `Sistem Informasi Penilaian Terpadu • TA ${ta}`);
    const addrParts = [s.alamat_jalan, s.kabupaten].filter(Boolean).join(', ') || 'Jl. Pendidikan No. 45, Kabupaten Nusantara';
    const loginAddr = document.getElementById('loginFooterAddress');
    if (loginAddr) loginAddr.innerHTML = `<i class="fa-solid fa-location-dot mr-1 text-blue-400"></i> ${this.esc(addrParts)}`;
    setTxt('loginFooterKepsek', s.kepsek_nama || 'Dr. H. Hendra Wijaya, M.Pd.');

    setTxt('sidebarSchoolName', schoolName);
    setTxt('sidebarTaSem', `TA ${ta} • ${sem}`);
    setTxt('topTaSemester', `TA ${ta} - Semester ${sem}`);
    setTxt('topHariSekolah', hari.split('(')[0].trim());

    const sbLogo = document.getElementById('sidebarLogoContainer');
    if (sbLogo) {
      if (s.logo_sekolah) {
        sbLogo.innerHTML = `<img src="${this.esc(s.logo_sekolah)}" alt="Logo" class="w-full h-full object-contain bg-white p-0.5">`;
      } else {
        sbLogo.innerHTML = '<i class="fa-solid fa-graduation-cap"></i>';
      }
    }

    const loginLogo = document.getElementById('loginLogoBox');
    if (loginLogo && s.logo_sekolah) {
      loginLogo.innerHTML = `<img src="${this.esc(s.logo_sekolah)}" alt="Logo Aplikasi" class="w-full h-full object-contain">`;
    }
  },

  syncUserSidebar() {
    const u = this.state.user;
    if (!u) return;
    document.getElementById('sidebarUserName').textContent = u.nama || u.username || 'Pengguna';
    const badge = document.getElementById('sidebarUserRoleBadge');
    if (badge) {
      badge.textContent = u.role === 'admin' ? 'Admin Sekolah' : 'Guru Mata Pelajaran';
    }
    const avatar = document.getElementById('sidebarUserAvatar');
    if (avatar) {
      if (u.foto) {
        avatar.innerHTML = `<img src="${this.esc(u.foto)}" alt="Foto" class="w-full h-full object-cover">`;
      } else {
        avatar.innerHTML = u.role === 'admin' ? '<i class="fa-solid fa-user-tie"></i>' : '<i class="fa-solid fa-chalkboard-user"></i>';
      }
    }

    // Hide Admin-only menus if role === 'guru'
    const isAdmin = u.role === 'admin';
    const navManajemen = document.getElementById('nav-manajemen');
    const navPengaturan = document.getElementById('nav-pengaturan');
    if (navManajemen) navManajemen.classList.toggle('hidden', !isAdmin);
    if (navPengaturan) navPengaturan.classList.toggle('hidden', !isAdmin);
    if (!isAdmin && (this.state.activeMenu === 'manajemen' || this.state.activeMenu === 'pengaturan')) {
      this.state.activeMenu = 'dashboard';
    }
  },

  openProfileModal() {
    const u = this.state.user;
    if (!u) return;
    const fotoHtml = u.foto
      ? `<img src="${this.esc(u.foto)}" class="w-20 h-20 rounded-full object-cover border border-slate-200 mx-auto">`
      : `<div class="w-20 h-20 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-2xl mx-auto"><i class="fa-solid fa-user"></i></div>`;

    this.openModal(
      'Profil Pengguna & Ubah Password',
      `
      <div class="space-y-5">
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-2.5">
          ${fotoHtml}
          <div>
            <p class="font-extrabold text-sm text-slate-800">${this.esc(u.nama)}</p>
            <p class="text-[11px] text-slate-500">${u.role === 'admin' ? 'Administrator Sekolah' : `NIP: ${this.esc(u.nip || '-')}`}</p>
          </div>
          <div class="flex justify-center gap-2">
            <label class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer">
              <i class="fa-solid fa-camera mr-1"></i> Upload Foto Profil
              <input type="file" accept="image/*" class="hidden" onchange="App.handleProfilePhotoUpload(event)">
            </label>
            ${u.foto ? `<button type="button" onclick="App.removeProfilePhoto()" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs">Hapus Foto</button>` : ''}
          </div>
        </div>

        <form onsubmit="App.submitProfilePassword(event)" class="space-y-3 border-t border-slate-100 pt-3">
          <h4 class="font-extrabold text-xs uppercase text-slate-700">Ubah Password Akun</h4>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Password Lama</label>
            <input type="password" id="profOldPass" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Password Baru</label>
            <input type="password" id="profNewPass" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Konfirmasi Password Baru</label>
            <input type="password" id="profConfirmPass" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" onclick="App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">Tutup</button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs">Simpan Password</button>
          </div>
        </form>
      </div>
      `
    );
  },

  handleProfilePhotoUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await this.api('profile_update_foto', { foto: reader.result });
        this.state.user.foto = res.foto;
        this.syncUserSidebar();
        this.openProfileModal();
        this.toast(res.message);
      } catch (err) {
        this.toast(err.message, 'error');
      }
    };
    reader.readAsDataURL(file);
  },

  async removeProfilePhoto() {
    try {
      const res = await this.api('profile_update_foto', { foto: '' });
      this.state.user.foto = '';
      this.syncUserSidebar();
      this.openProfileModal();
      this.toast(res.message);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  async submitProfilePassword(e) {
    e.preventDefault();
    try {
      const res = await this.api('profile_change_password', {
        old_password: document.getElementById('profOldPass').value,
        new_password: document.getElementById('profNewPass').value,
        confirm_password: document.getElementById('profConfirmPass').value,
      });
      this.closeModal();
      this.toast(res.message);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  // ==================== NAVIGATION ====================
  switchMenu(menu) {
    this.state.activeMenu = menu;
    const menus = ['dashboard', 'manajemen', 'sumatif', 'kelas9', 'pengaturan'];
    const titles = {
      dashboard: ['1. Dashboard Statistik & Analisis Nilai', 'Ringkasan data siswa per jenjang serta grafik progres & analisis nilai'],
      manajemen: ['2. Manajemen Data Master Sekolah', 'Kelola Data Guru, Data Murid, Data Kelas, dan Data Mata Pelajaran'],
      sumatif: ['3. Nilai Sumatif & Rekap Legger', 'Input nilai sumatif dinamis per kelas/mapel, legger matriks, & cetak'],
      kelas9: ['4. Analisis Nilai Akhir Kelas IX', 'Pengolahan nilai rapor 6 semester, US Tulis/Praktik, cetak SKNR, SKL & Transkrip'],
      pengaturan: ['5. Pengaturan Sekolah & Database', 'Kop surat, kalender akademik, backup/restore JSON & SQL, dan database lokal'],
    };

    menus.forEach((m) => {
      const view = document.getElementById(`view-${m}`);
      const nav = document.getElementById(`nav-${m}`);
      if (view) view.classList.toggle('hidden', m !== menu);
      if (nav) nav.classList.toggle('active', m === menu);
    });

    if (titles[menu]) {
      document.getElementById('pageTitle').textContent = titles[menu][0];
      document.getElementById('pageSubtitle').textContent = titles[menu][1];
    }

    this.renderActiveView();
  },

  switchMasterTab(tab) {
    this.state.activeMasterTab = tab;
    ['guru', 'murid', 'kelas', 'mapel'].forEach((t) => {
      const panel = document.getElementById(`panel-master-${t}`);
      const btn = document.getElementById(`tab-master-${t}`);
      if (panel) panel.classList.toggle('hidden', t !== tab);
      if (btn) {
        if (t === tab) {
          btn.className = 'px-4 py-2.5 rounded-xl text-xs font-bold transition bg-blue-600 text-white shadow-sm';
        } else {
          btn.className = 'px-4 py-2.5 rounded-xl text-xs font-bold transition text-slate-600 hover:bg-slate-100';
        }
      }
    });
    if (tab === 'guru') this.renderGuruTable();
    if (tab === 'murid') this.renderMuridTable();
    if (tab === 'kelas') this.renderKelasCardsAndTable();
    if (tab === 'mapel') this.renderMapelTable();
  },

  switchSumatifTab(tab) {
    this.state.activeSumatifTab = tab;
    ['input', 'rekap'].forEach((t) => {
      const panel = document.getElementById(`panel-sumatif-${t}`);
      const btn = document.getElementById(`tab-sumatif-${t}`);
      if (panel) panel.classList.toggle('hidden', t !== tab);
      if (btn) {
        btn.className = t === tab
          ? 'px-4 py-2.5 rounded-xl text-xs font-bold transition bg-blue-600 text-white shadow-sm'
          : 'px-4 py-2.5 rounded-xl text-xs font-bold transition text-slate-600 hover:bg-slate-100';
      }
    });
    if (tab === 'input') {
      this.onSumatifFilterChange();
    } else {
      this.renderRekapKelasCards();
      this.renderRekapSumatif();
      this.renderStatistikAntarKelas();
    }
  },

  switchKelas9Tab(tab) {
    this.state.activeKelas9Tab = tab;
    ['input', 'sknr', 'skl', 'transkrip'].forEach((t) => {
      const panel = document.getElementById(`panel-k9-${t}`);
      const btn = document.getElementById(`tab-k9-${t}`);
      if (panel) panel.classList.toggle('hidden', t !== tab);
      if (btn) {
        btn.className = t === tab
          ? 'px-4 py-2.5 rounded-xl text-xs font-bold transition bg-blue-600 text-white shadow-sm'
          : 'px-4 py-2.5 rounded-xl text-xs font-bold transition text-slate-600 hover:bg-slate-100';
      }
    });
    if (tab === 'input') this.renderKelas9Table();
    if (tab === 'sknr') this.onKelas9DocClassChange('sknr');
    if (tab === 'skl') this.onKelas9DocClassChange('skl');
    if (tab === 'transkrip') this.onKelas9DocClassChange('transkrip');
  },

  renderActiveView() {
    const m = this.state.activeMenu;
    if (m === 'dashboard') {
      this.renderDashboard();
    } else if (m === 'manajemen') {
      this.switchMasterTab(this.state.activeMasterTab);
    } else if (m === 'sumatif') {
      this.switchSumatifTab(this.state.activeSumatifTab);
    } else if (m === 'kelas9') {
      this.switchKelas9Tab(this.state.activeKelas9Tab);
    } else if (m === 'pengaturan') {
      this.populateSettingsForm();
      this.renderKalenderAkademik();
      this.loadLocalDbStatus();
    }
  },

  // ==================== FILTER POPULATORS ====================
  getAccessibleKelas() {
    const u = this.state.user;
    if (!u || u.role === 'admin' || !Array.isArray(u.kelas_ampuan) || u.kelas_ampuan.length === 0) {
      return this.state.kelas;
    }
    return this.state.kelas.filter((k) => u.kelas_ampuan.includes(k.kode_kelas));
  },

  getAccessibleMapel() {
    const u = this.state.user;
    if (!u || u.role === 'admin' || !Array.isArray(u.mapel_ampuan) || u.mapel_ampuan.length === 0) {
      return this.state.mapel;
    }
    return this.state.mapel.filter((m) => u.mapel_ampuan.includes(m.nama_mapel));
  },

  populateAllFilters() {
    const allKelas = this.state.kelas;
    const accKelas = this.getAccessibleKelas();
    const accMapel = this.getAccessibleMapel();
    const allMapel = this.state.mapel;

    // Filter murid kelas
    const fmKelas = document.getElementById('filterMuridKelas');
    if (fmKelas) {
      const cur = fmKelas.value;
      fmKelas.innerHTML = '<option value="">Semua Kelas</option>' +
        allKelas.map((k) => `<option value="${this.esc(k.kode_kelas)}">${this.esc(k.kode_kelas)} - ${this.esc(k.nama_kelas)}</option>`).join('');
      fmKelas.value = cur;
    }

    // Sumatif selects
    const sumKelas = document.getElementById('sumatifKelasSelect');
    if (sumKelas) {
      const cur = sumKelas.value;
      sumKelas.innerHTML = accKelas.map((k) => `<option value="${this.esc(k.kode_kelas)}">${this.esc(k.kode_kelas)} (${this.esc(k.nama_kelas)})</option>`).join('');
      if (cur && accKelas.some((k) => k.kode_kelas === cur)) sumKelas.value = cur;
    }

    const sumMapel = document.getElementById('sumatifMapelSelect');
    if (sumMapel) {
      const cur = sumMapel.value;
      sumMapel.innerHTML = accMapel.map((m) => `<option value="${m.id}">${this.esc(m.nama_mapel)}</option>`).join('');
      if (cur && accMapel.some((m) => String(m.id) === String(cur))) sumMapel.value = cur;
    }

    // Rekap selects
    const rekKelas = document.getElementById('rekapKelasSelect');
    if (rekKelas) {
      const cur = rekKelas.value;
      rekKelas.innerHTML = allKelas.map((k) => `<option value="${this.esc(k.kode_kelas)}">${this.esc(k.kode_kelas)} (${this.esc(k.nama_kelas)})</option>`).join('');
      if (cur && allKelas.some((k) => k.kode_kelas === cur)) rekKelas.value = cur;
    }

    const rekMapel = document.getElementById('rekapMapelSelect');
    if (rekMapel) {
      const cur = rekMapel.value;
      rekMapel.innerHTML = allMapel.map((m) => `<option value="${m.id}">${this.esc(m.nama_mapel)}</option>`).join('');
      if (cur && allMapel.some((m) => String(m.id) === String(cur))) rekMapel.value = cur;
    }

    const statMapel = document.getElementById('statAntarKelasMapelFilter');
    if (statMapel) {
      const cur = statMapel.value;
      statMapel.innerHTML = '<option value="">Semua Mata Pelajaran (Gabungan)</option>' +
        allMapel.map((m) => `<option value="${m.id}">${this.esc(m.nama_mapel)}</option>`).join('');
      if (cur) statMapel.value = cur;
    }

    // Kelas IX selects
    const k9KelasList = allKelas.filter((k) => k.jenjang === 'IX' || /IX|9/i.test(k.kode_kelas));
    const k9Options = (k9KelasList.length ? k9KelasList : allKelas)
      .map((k) => `<option value="${this.esc(k.kode_kelas)}">${this.esc(k.kode_kelas)} (${this.esc(k.nama_kelas)})</option>`)
      .join('');

    ['k9KelasSelect', 'sknrKelasSelect', 'sklKelasSelect', 'transkripKelasSelect'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        const cur = el.value;
        el.innerHTML = k9Options;
        if (cur && [...el.options].some((o) => o.value === cur)) el.value = cur;
      }
    });

    const k9Mapel = document.getElementById('k9MapelSelect');
    if (k9Mapel) {
      const cur = k9Mapel.value;
      k9Mapel.innerHTML = accMapel.map((m) => `<option value="${m.id}">${this.esc(m.nama_mapel)}</option>`).join('');
      if (cur && accMapel.some((m) => String(m.id) === String(cur))) k9Mapel.value = cur;
    }

    // Set default Kelas IX weights & titimangsa inputs
    const s = this.state.settings;
    const setValIfEmpty = (id, val) => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = val;
    };
    const defaultTitimangsa = [s.titimangsa_kota, s.titimangsa_tanggal].filter(Boolean).join(', ') || 'Nusantara, 2 Juni 2026';
    setValIfEmpty('sknrJabatanKepsek', `Kepala ${s.kop_baris2_sekolah || 'SMP Negeri 1 Nusantara'}`);
    setValIfEmpty('sknrTitimangsa', defaultTitimangsa);
    setValIfEmpty('sklTitimangsa', defaultTitimangsa);
    setValIfEmpty('transkripTitimangsa', defaultTitimangsa);
    setValIfEmpty('transkripTanggalLulus', s.tanggal_kelulusan || '2 Juni 2026');

    if (document.getElementById('k9BobotRapor')) {
      document.getElementById('k9BobotRapor').value = s.k9_bobot_rapor ?? '60';
      document.getElementById('k9BobotUs').value = s.k9_bobot_us ?? '40';
      document.getElementById('k9BobotUsTulis').value = s.k9_bobot_us_tulis ?? '60';
      document.getElementById('k9BobotUsPraktik').value = s.k9_bobot_us_praktik ?? '40';
      this.updateK9FormulaBox();
    }
  },

  // ==================== 1. DASHBOARD ====================
  renderDashboard() {
    const { murid, guru, kelas, mapel, nilai_sumatif } = this.state;
    const avgAll = nilai_sumatif.length
      ? (nilai_sumatif.reduce((a, b) => a + Number(b.nilai_akhir || 0), 0) / nilai_sumatif.length).toFixed(1)
      : '0.0';

    const summaryCards = [
      { label: 'Total Murid Aktif', val: murid.length, icon: 'fa-user-graduate', bg: 'from-blue-600 to-indigo-700', sub: 'Peserta didik terdaftar' },
      { label: 'Total Guru Pengajar', val: guru.length, icon: 'fa-chalkboard-user', bg: 'from-emerald-600 to-teal-700', sub: 'Pendidik multi-ampuan' },
      { label: 'Rombongan Belajar', val: kelas.length, icon: 'fa-door-open', bg: 'from-amber-500 to-orange-600', sub: 'Kelas VII, VIII, IX' },
      { label: 'Mata Pelajaran', val: mapel.length, icon: 'fa-book-open', bg: 'from-purple-600 to-fuchsia-700', sub: `Rerata nilai: ${avgAll}` },
    ];

    document.getElementById('dashboardSummaryCards').innerHTML = summaryCards
      .map(
        (c) => `
      <div class="bg-gradient-to-br ${c.bg} text-white rounded-2xl p-5 shadow-md flex items-center justify-between">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-white/80">${c.label}</p>
          <p class="text-3xl font-extrabold mt-1">${c.val}</p>
          <p class="text-[11px] text-white/80 mt-1">${c.sub}</p>
        </div>
        <div class="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-xl">
          <i class="fa-solid ${c.icon}"></i>
        </div>
      </div>`
      )
      .join('');

    const jenjangList = [
      { code: 'VII', title: 'Jenjang Kelas VII', color: 'blue', badge: 'Fase D • Awal' },
      { code: 'VIII', title: 'Jenjang Kelas VIII', color: 'emerald', badge: 'Fase D • Menengah' },
      { code: 'IX', title: 'Jenjang Kelas IX', color: 'purple', badge: 'Fase D • Akhir / Kelulusan' },
    ];

    document.getElementById('dashboardJenjangCards').innerHTML = jenjangList
      .map((j) => {
        const kList = kelas.filter((k) => k.jenjang === j.code);
        const kCodes = kList.map((k) => k.kode_kelas);
        const mList = murid.filter((m) => kCodes.includes(m.kode_kelas));
        const agamaCounts = {};
        mList.forEach((m) => {
          agamaCounts[m.agama] = (agamaCounts[m.agama] || 0) + 1;
        });
        const agamaBadges = Object.entries(agamaCounts)
          .map(([ag, cnt]) => `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">${this.esc(ag)}: ${cnt}</span>`)
          .join('');
        const nsList = nilai_sumatif.filter((ns) => kCodes.includes(ns.kode_kelas));
        const avgJ = nsList.length
          ? (nsList.reduce((a, b) => a + Number(b.nilai_akhir || 0), 0) / nsList.length).toFixed(2)
          : '-';

        return `
        <div class="border border-slate-200 rounded-2xl p-4 bg-slate-50/60 space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-sm font-extrabold text-slate-800">${j.title}</h3>
              <span class="text-[10px] font-bold text-${j.color}-600">${j.badge}</span>
            </div>
            <span class="px-2.5 py-1 rounded-xl bg-${j.color}-100 text-${j.color}-800 font-extrabold text-xs">${kList.length} Rombel</span>
          </div>
          <div class="grid grid-cols-2 gap-2 text-xs">
            <div class="bg-white border border-slate-200 rounded-xl p-2.5">
              <span class="text-[10px] text-slate-400 font-bold uppercase block">Jumlah Murid</span>
              <span class="text-lg font-extrabold text-slate-800">${mList.length} Siswa</span>
            </div>
            <div class="bg-white border border-slate-200 rounded-xl p-2.5">
              <span class="text-[10px] text-slate-400 font-bold uppercase block">Rerata Nilai</span>
              <span class="text-lg font-extrabold text-${j.color}-700">${avgJ}</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5 pt-1">
            ${agamaBadges || '<span class="text-[11px] text-slate-400">Belum ada murid</span>'}
          </div>
        </div>`;
      })
      .join('');

    this.renderDashboardCharts();
  },

  renderDashboardCharts() {
    const mode = document.getElementById('dashboardChartMode')?.value || 'rata_nilai';
    const { mapel, guru, kelas, murid, nilai_sumatif } = this.state;

    document.getElementById('badgeChartMapel').textContent = `${mapel.length} Mapel`;
    document.getElementById('badgeChartGuru').textContent = `${guru.length} Guru`;
    document.getElementById('badgeChartKelas').textContent = `${kelas.length} Kelas`;

    const calcMetric = (entries, expectedCount) => {
      if (mode === 'progres_input') {
        if (!expectedCount) return 0;
        const filled = entries.filter((e) => Number(e.nilai_akhir || 0) > 0).length;
        return Math.min(100, Math.round((filled / expectedCount) * 1000) / 10);
      }
      if (mode === 'ketuntasan') {
        return entries.filter((e) => Number(e.nilai_akhir || 0) >= 75).length;
      }
      if (!entries.length) return 0;
      const sum = entries.reduce((a, b) => a + Number(b.nilai_akhir || 0), 0);
      return Math.round((sum / entries.length) * 100) / 100;
    };

    const unitSuffix = mode === 'progres_input' ? '%' : mode === 'ketuntasan' ? ' tuntas' : '';

    // 1. Per Mapel
    const mapelLabels = mapel.map((m) => m.nama_mapel);
    const mapelVals = mapel.map((m) => {
      const entries = nilai_sumatif.filter((ns) => Number(ns.mapel_id) === Number(m.id));
      return calcMetric(entries, murid.length);
    });
    this.drawPieChart('mapel', 'pieChartMapel', 'legendChartMapel', mapelLabels, mapelVals, unitSuffix);

    // 2. Per Guru
    const guruLabels = guru.map((g) => g.nama_guru);
    const guruVals = guru.map((g) => {
      const gMapelIds = mapel.filter((m) => (g.mapel_ampuan || []).includes(m.nama_mapel)).map((m) => Number(m.id));
      const gKelas = g.kelas_ampuan || [];
      const entries = nilai_sumatif.filter(
        (ns) => gMapelIds.includes(Number(ns.mapel_id)) && (gKelas.length === 0 || gKelas.includes(ns.kode_kelas))
      );
      const expected = murid.filter((m) => gKelas.length === 0 || gKelas.includes(m.kode_kelas)).length * Math.max(1, gMapelIds.length);
      return calcMetric(entries, expected);
    });
    this.drawPieChart('guru', 'pieChartGuru', 'legendChartGuru', guruLabels, guruVals, unitSuffix);

    // 3. Per Kelas
    const kelasLabels = kelas.map((k) => k.kode_kelas);
    const kelasVals = kelas.map((k) => {
      const entries = nilai_sumatif.filter((ns) => ns.kode_kelas === k.kode_kelas);
      const mCount = murid.filter((m) => m.kode_kelas === k.kode_kelas).length;
      return calcMetric(entries, mCount * Math.max(1, mapel.length));
    });
    this.drawPieChart('kelas', 'pieChartKelas', 'legendChartKelas', kelasLabels, kelasVals, unitSuffix);
  },

  drawPieChart(key, canvasId, legendId, labels, values, suffix = '') {
    const canvas = document.getElementById(canvasId);
    const legendEl = document.getElementById(legendId);
    if (!canvas || typeof Chart === 'undefined') return;

    if (this.state.charts[key]) {
      this.state.charts[key].destroy();
    }

    const colors = labels.map((_, idx) => this.PALETTE[idx % this.PALETTE.length]);
    const displayVals = values.some((v) => v > 0) ? values : labels.map(() => 1);

    this.state.charts[key] = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: displayVals,
            backgroundColor: colors,
            borderColor: '#ffffff',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.label}: ${values[ctx.dataIndex]}${suffix}`,
            },
          },
        },
        cutout: '55%',
      },
    });

    if (legendEl) {
      legendEl.innerHTML = labels
        .map(
          (lbl, i) => `
        <div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white border border-slate-100">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${colors[i]}"></span>
            <span class="truncate font-semibold text-slate-700">${this.esc(lbl)}</span>
          </div>
          <span class="font-extrabold text-slate-900 shrink-0">${values[i]}${suffix}</span>
        </div>`
        )
        .join('');
    }
  },

  // ==================== 2A. MANAJEMEN GURU ====================
  renderGuruTable() {
    const tbody = document.getElementById('tbodyGuru');
    if (!tbody) return;
    if (!this.state.guru.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="py-8 text-center text-slate-400 font-semibold">Belum ada data guru.</td></tr>';
      return;
    }

    tbody.innerHTML = this.state.guru
      .map((g, idx) => {
        const waliKelas = this.state.kelas.find(
          (k) => String(k.wali_kelas || '').trim().toLowerCase() === String(g.nama_guru || '').trim().toLowerCase()
        );
        const fotoEl = g.foto
          ? `<img src="${this.esc(g.foto)}" class="w-9 h-9 rounded-full object-cover mx-auto border border-slate-200">`
          : `<div class="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center mx-auto font-bold">${this.esc((g.nama_guru || 'G')[0])}</div>`;
        const mapelBadges = (g.mapel_ampuan || [])
          .map((m) => `<span class="inline-block px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold mr-1 mb-1">${this.esc(m)}</span>`)
          .join('');
        const kelasBadges = (g.kelas_ampuan || [])
          .map((k) => `<span class="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold mr-1 mb-1">${this.esc(k)}</span>`)
          .join('');

        return `
        <tr class="hover:bg-slate-50/70">
          <td class="py-2.5 px-3 text-center font-bold text-slate-500">${idx + 1}</td>
          <td class="py-2.5 px-3 text-center">${fotoEl}</td>
          <td class="py-2.5 px-3">
            <p class="font-extrabold text-slate-800">${this.esc(g.nama_guru)}</p>
            ${waliKelas ? `<span class="text-[10px] font-bold text-indigo-600"><i class="fa-solid fa-star mr-0.5"></i>Wali Kelas ${this.esc(waliKelas.kode_kelas)}</span>` : ''}
          </td>
          <td class="py-2.5 px-3 font-mono text-slate-600">${this.esc(g.nip || '-')}</td>
          <td class="py-2.5 px-3">${mapelBadges || '<span class="text-slate-400">-</span>'}</td>
          <td class="py-2.5 px-3">${kelasBadges || '<span class="text-slate-400">-</span>'}</td>
          <td class="py-2.5 px-3 font-mono font-semibold text-slate-700">${this.esc(g.username)}</td>
          <td class="py-2.5 px-3 font-mono text-slate-500">${this.esc(g.password)}</td>
          <td class="py-2.5 px-3 text-center">
            <div class="flex items-center justify-center gap-1">
              <button onclick="App.openGuruModal(${g.id})" title="Edit Guru" class="px-2 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white transition"><i class="fa-solid fa-pen"></i></button>
              <button onclick="App.resetGuruPassword(${g.id})" title="Reset Password" class="px-2 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-500 text-amber-600 hover:text-white transition"><i class="fa-solid fa-key"></i></button>
              <button onclick="App.deleteGuru(${g.id})" title="Hapus Guru" class="px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white transition"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
      })
      .join('');
  },

  openGuruModal(id = 0) {
    const g = id ? this.state.guru.find((x) => Number(x.id) === Number(id)) : null;
    const waliCur = g
      ? this.state.kelas.find((k) => String(k.wali_kelas || '').trim().toLowerCase() === String(g.nama_guru || '').trim().toLowerCase())?.kode_kelas || ''
      : '';

    const mapelCheckboxes = this.state.mapel
      .map((m) => {
        const checked = g && (g.mapel_ampuan || []).includes(m.nama_mapel) ? 'checked' : '';
        return `<label class="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 cursor-pointer">
          <input type="checkbox" name="guruMapelAmpuan" value="${this.esc(m.nama_mapel)}" ${checked}> ${this.esc(m.nama_mapel)}
        </label>`;
      })
      .join('');

    const kelasCheckboxes = this.state.kelas
      .map((k) => {
        const checked = g && (g.kelas_ampuan || []).includes(k.kode_kelas) ? 'checked' : '';
        return `<label class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 cursor-pointer">
          <input type="checkbox" name="guruKelasAmpuan" value="${this.esc(k.kode_kelas)}" ${checked}> ${this.esc(k.kode_kelas)}
        </label>`;
      })
      .join('');

    const waliOpts = '<option value="">-- Bukan Wali Kelas --</option>' +
      this.state.kelas.map((k) => `<option value="${this.esc(k.kode_kelas)}" ${waliCur === k.kode_kelas ? 'selected' : ''}>${this.esc(k.kode_kelas)} - ${this.esc(k.nama_kelas)}</option>`).join('');

    this.openModal(
      g ? 'Edit Data Guru' : 'Tambah Data Guru',
      `
      <form onsubmit="App.saveGuru(event, ${g ? g.id : 0})" class="space-y-3.5">
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">Nama Lengkap & Gelar *</label>
          <input type="text" id="mGuruNama" required value="${this.esc(g?.nama_guru || '')}" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">NIP</label>
            <input type="text" id="mGuruNip" value="${this.esc(g?.nip || '')}" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Wali Kelas (Opsional)</label>
            <select id="mGuruWali" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold bg-white">${waliOpts}</select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Username Login</label>
            <input type="text" id="mGuruUser" value="${this.esc(g?.username || '')}" placeholder="Otomatis dari NIP jika kosong" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Password</label>
            <input type="text" id="mGuruPass" value="${this.esc(g?.password || 'guru123456')}" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1.5">Mata Pelajaran Ampuan (Multi-Pilih)</label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">${mapelCheckboxes}</div>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1.5">Kelas Ampuan (Multi-Pilih)</label>
          <div class="flex flex-wrap gap-1.5">${kelasCheckboxes}</div>
        </div>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" onclick="App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">Batal</button>
          <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs">Simpan Guru</button>
        </div>
      </form>
      `
    );
  },

  async saveGuru(e, id) {
    e.preventDefault();
    const mapel_ampuan = [...document.querySelectorAll('input[name="guruMapelAmpuan"]:checked')].map((el) => el.value);
    const kelas_ampuan = [...document.querySelectorAll('input[name="guruKelasAmpuan"]:checked')].map((el) => el.value);
    try {
      const res = await this.api('guru_save', {
        id,
        nama_guru: document.getElementById('mGuruNama').value,
        nip: document.getElementById('mGuruNip').value,
        wali_kelas_kode: document.getElementById('mGuruWali').value,
        username: document.getElementById('mGuruUser').value,
        password: document.getElementById('mGuruPass').value,
        mapel_ampuan,
        kelas_ampuan,
      });
      this.closeModal();
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  resetGuruPassword(id) {
    this.confirmDialog('Reset Password Guru', 'Reset password guru ini menjadi default "guru123456"?', async () => {
      try {
        const res = await this.api('guru_reset_password', { id, new_password: 'guru123456' });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  deleteGuru(id) {
    this.confirmDialog('Hapus Data Guru', 'Apakah Anda yakin ingin menghapus data guru ini?', async () => {
      try {
        const res = await this.api('guru_delete', { id });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  deleteAllGuru() {
    this.confirmDialog('Hapus Semua Guru', 'Seluruh data guru akan dihapus permanen. Lanjutkan?', async () => {
      try {
        const res = await this.api('guru_delete_all', {});
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  exportGuruExcel() {
    const rows = this.state.guru.map((g, i) => ({
      No: i + 1,
      'Nama Guru': g.nama_guru,
      NIP: g.nip,
      'Mapel Ampuan': (g.mapel_ampuan || []).join(', '),
      'Kelas Ampuan': (g.kelas_ampuan || []).join(', '),
      Username: g.username,
      Password: g.password,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data Guru');
    XLSX.writeFile(wb, 'Data_Guru.xlsx');
  },

  downloadTemplateGuruExcel() {
    const rows = [
      {
        nama_guru: 'Contoh Guru, S.Pd.',
        nip: '198801012015011001',
        mapel_ampuan: 'Matematika, Informatika',
        kelas_ampuan: 'VII-A, VII-B',
        username: '198801012015011001',
        password: 'guru123456',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Guru');
    XLSX.writeFile(wb, 'Template_Import_Guru.xlsx');
  },

  importGuruExcel(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(sheet);
        const rows = json.map((r) => ({
          nama_guru: r.nama_guru || r['Nama Guru'] || '',
          nip: String(r.nip || r.NIP || ''),
          mapel_ampuan: r.mapel_ampuan || r['Mapel Ampuan'] || '',
          kelas_ampuan: r.kelas_ampuan || r['Kelas Ampuan'] || '',
          username: String(r.username || r.Username || ''),
          password: String(r.password || r.Password || 'guru123456'),
        }));
        const res = await this.api('guru_bulk_import', { rows });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // ==================== 2B. MANAJEMEN MURID ====================
  renderMuridTable() {
    const tbody = document.getElementById('tbodyMurid');
    if (!tbody) return;
    const fk = document.getElementById('filterMuridKelas')?.value || '';
    const fa = document.getElementById('filterMuridAgama')?.value || '';
    const q = (document.getElementById('searchMuridInput')?.value || '').trim().toLowerCase();

    const filtered = this.state.murid.filter((m) => {
      if (fk && m.kode_kelas !== fk) return false;
      if (fa && m.agama !== fa) return false;
      if (q && !m.nama_murid.toLowerCase().includes(q) && !String(m.nis_nisn || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-slate-400 font-semibold">Tidak ada data murid sesuai filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((m, i) => {
        const ttl = [m.tempat_lahir, m.tanggal_lahir].filter(Boolean).join(', ') || '-';
        return `
        <tr class="hover:bg-slate-50/70">
          <td class="py-2.5 px-3 text-center font-bold text-slate-500">${i + 1}</td>
          <td class="py-2.5 px-3 font-extrabold text-slate-800">${this.esc(m.nama_murid)}</td>
          <td class="py-2.5 px-3 font-mono text-slate-600">${this.esc(m.nis_nisn || '-')}</td>
          <td class="py-2.5 px-3 text-slate-600">${this.esc(ttl)}</td>
          <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">${this.esc(m.agama)}</span></td>
          <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[11px]">${this.esc(m.kode_kelas)}</span></td>
          <td class="py-2.5 px-3 text-center">
            <div class="flex items-center justify-center gap-1">
              <button onclick="App.openMuridModal(${m.id})" class="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white transition"><i class="fa-solid fa-pen"></i></button>
              <button onclick="App.deleteMurid(${m.id})" class="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white transition"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
      })
      .join('');
  },

  openMuridModal(id = 0) {
    const m = id ? this.state.murid.find((x) => Number(x.id) === Number(id)) : null;
    const kelasOpts = this.state.kelas
      .map((k) => `<option value="${this.esc(k.kode_kelas)}" ${m?.kode_kelas === k.kode_kelas ? 'selected' : ''}>${this.esc(k.kode_kelas)} - ${this.esc(k.nama_kelas)}</option>`)
      .join('');
    const agamaOpts = this.AGAMA_LIST
      .map((a) => `<option value="${a}" ${(m?.agama || 'Islam') === a ? 'selected' : ''}>${a}</option>`)
      .join('');

    this.openModal(
      m ? 'Edit Data Murid' : 'Tambah Data Murid',
      `
      <form onsubmit="App.saveMurid(event, ${m ? m.id : 0})" class="space-y-3.5">
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">Nama Lengkap Murid *</label>
          <input type="text" id="mMuridNama" required value="${this.esc(m?.nama_murid || '')}" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">NIS / NISN</label>
            <input type="text" id="mMuridNis" value="${this.esc(m?.nis_nisn || '')}" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Kelas *</label>
            <select id="mMuridKelas" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold bg-white">${kelasOpts}</select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Tempat Lahir</label>
            <input type="text" id="mMuridTempatLahir" value="${this.esc(m?.tempat_lahir || '')}" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Tanggal Lahir</label>
            <input type="text" id="mMuridTglLahir" value="${this.esc(m?.tanggal_lahir || '')}" placeholder="Contoh: 19 Januari 2011" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">Agama</label>
          <select id="mMuridAgama" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold bg-white">${agamaOpts}</select>
        </div>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" onclick="App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">Batal</button>
          <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs">Simpan Murid</button>
        </div>
      </form>
      `
    );
  },

  async saveMurid(e, id) {
    e.preventDefault();
    try {
      const res = await this.api('murid_save', {
        id,
        nama_murid: document.getElementById('mMuridNama').value,
        nis_nisn: document.getElementById('mMuridNis').value,
        tempat_lahir: document.getElementById('mMuridTempatLahir').value,
        tanggal_lahir: document.getElementById('mMuridTglLahir').value,
        agama: document.getElementById('mMuridAgama').value,
        kode_kelas: document.getElementById('mMuridKelas').value,
      });
      this.closeModal();
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  deleteMurid(id) {
    this.confirmDialog('Hapus Murid', 'Data murid beserta seluruh nilainya akan dihapus. Lanjutkan?', async () => {
      try {
        const res = await this.api('murid_delete', { id });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  deleteAllMurid() {
    this.confirmDialog('Hapus Semua Murid', 'Seluruh data murid beserta nilainya akan dihapus permanen. Lanjutkan?', async () => {
      try {
        const res = await this.api('murid_delete_all', {});
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  exportMuridExcel() {
    const rows = this.state.murid.map((m, i) => ({
      No: i + 1,
      'Nama Murid': m.nama_murid,
      'NIS / NISN': m.nis_nisn,
      'Tempat Lahir': m.tempat_lahir || '',
      'Tanggal Lahir': m.tanggal_lahir || '',
      Agama: m.agama,
      Kelas: m.kode_kelas,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data Murid');
    XLSX.writeFile(wb, 'Data_Murid.xlsx');
  },

  downloadTemplateMuridExcel() {
    const rows = [
      {
        nama_murid: 'Budi Pratama',
        nis_nisn: '26010 / 0112345610',
        tempat_lahir: 'Nusantara',
        tanggal_lahir: '10 Mei 2013',
        agama: 'Islam',
        kode_kelas: 'VII-A',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Murid');
    XLSX.writeFile(wb, 'Template_Import_Murid.xlsx');
  },

  importMuridExcel(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        const rows = json.map((r) => ({
          nama_murid: r.nama_murid || r['Nama Murid'] || '',
          nis_nisn: String(r.nis_nisn || r['NIS / NISN'] || r.NISN || ''),
          tempat_lahir: r.tempat_lahir || r['Tempat Lahir'] || '',
          tanggal_lahir: r.tanggal_lahir || r['Tanggal Lahir'] || '',
          agama: r.agama || r.Agama || 'Islam',
          kode_kelas: r.kode_kelas || r.Kelas || 'VII-A',
        }));
        const res = await this.api('murid_bulk_import', { rows });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // ==================== 2C. MANAJEMEN KELAS ====================
  renderKelasCardsAndTable() {
    const grid = document.getElementById('kelasCardGrid');
    const tbody = document.getElementById('tbodyKelas');
    if (!grid || !tbody) return;

    if (!this.state.kelas.length) {
      grid.innerHTML = '<div class="col-span-full py-6 text-center text-slate-400 text-xs">Belum ada data kelas.</div>';
      tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-slate-400">Belum ada data kelas.</td></tr>';
      return;
    }

    grid.innerHTML = this.state.kelas
      .map((k) => {
        const jmlMurid = this.state.murid.filter((m) => m.kode_kelas === k.kode_kelas).length;
        const badgeCol = k.jenjang === 'IX' ? 'purple' : k.jenjang === 'VIII' ? 'emerald' : 'blue';
        return `
        <div class="border border-slate-200 rounded-2xl p-4 bg-gradient-to-br from-white to-slate-50 shadow-xs space-y-3">
          <div class="flex items-start justify-between">
            <div>
              <span class="px-2.5 py-0.5 rounded-full bg-${badgeCol}-100 text-${badgeCol}-800 font-extrabold text-[10px]">Jenjang ${this.esc(k.jenjang)}</span>
              <h4 class="text-sm font-extrabold text-slate-800 mt-1.5">${this.esc(k.nama_kelas)} (${this.esc(k.kode_kelas)})</h4>
            </div>
            <div class="flex gap-1">
              <button onclick="App.openKelasModal(${k.id})" class="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white text-xs"><i class="fa-solid fa-pen"></i></button>
              <button onclick="App.deleteKelas(${k.id})" class="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white text-xs"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
          <div class="text-xs text-slate-600 space-y-1">
            <p><i class="fa-solid fa-user-tie w-4 text-slate-400"></i> Wali: <b class="text-slate-800">${this.esc(k.wali_kelas || '-')}</b></p>
            <p><i class="fa-solid fa-users w-4 text-slate-400"></i> Jumlah Murid: <b class="text-blue-700">${jmlMurid} Siswa</b></p>
          </div>
        </div>`;
      })
      .join('');

    tbody.innerHTML = this.state.kelas
      .map((k, i) => {
        const jmlMurid = this.state.murid.filter((m) => m.kode_kelas === k.kode_kelas).length;
        return `
        <tr class="hover:bg-slate-50/70">
          <td class="py-2.5 px-3 text-center font-bold text-slate-500">${i + 1}</td>
          <td class="py-2.5 px-3 font-extrabold text-blue-700">${this.esc(k.kode_kelas)}</td>
          <td class="py-2.5 px-3 font-bold text-slate-800">${this.esc(k.nama_kelas)}</td>
          <td class="py-2.5 px-3 font-bold">${this.esc(k.jenjang)}</td>
          <td class="py-2.5 px-3">${this.esc(k.wali_kelas || '-')}</td>
          <td class="py-2.5 px-3 text-center font-extrabold">${jmlMurid}</td>
          <td class="py-2.5 px-3 text-center">
            <div class="flex items-center justify-center gap-1">
              <button onclick="App.openKelasModal(${k.id})" class="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white transition"><i class="fa-solid fa-pen"></i></button>
              <button onclick="App.deleteKelas(${k.id})" class="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white transition"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
      })
      .join('');
  },

  openKelasModal(id = 0) {
    const k = id ? this.state.kelas.find((x) => Number(x.id) === Number(id)) : null;
    const guruOpts = '<option value="">-- Pilih Wali Kelas --</option>' +
      this.state.guru.map((g) => `<option value="${this.esc(g.nama_guru)}" ${k?.wali_kelas === g.nama_guru ? 'selected' : ''}>${this.esc(g.nama_guru)}</option>`).join('');

    this.openModal(
      k ? 'Edit Data Kelas' : 'Tambah Data Kelas',
      `
      <form onsubmit="App.saveKelas(event, ${k ? k.id : 0})" class="space-y-3.5">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Kode Kelas *</label>
            <input type="text" id="mKelasKode" required value="${this.esc(k?.kode_kelas || '')}" placeholder="VII-A" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Jenjang *</label>
            <select id="mKelasJenjang" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold bg-white">
              <option value="VII" ${k?.jenjang === 'VII' ? 'selected' : ''}>VII</option>
              <option value="VIII" ${k?.jenjang === 'VIII' ? 'selected' : ''}>VIII</option>
              <option value="IX" ${k?.jenjang === 'IX' ? 'selected' : ''}>IX</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">Nama Kelas *</label>
          <input type="text" id="mKelasNama" required value="${this.esc(k?.nama_kelas || '')}" placeholder="Kelas VII A" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">Wali Kelas</label>
          <select id="mKelasWali" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold bg-white">${guruOpts}</select>
        </div>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" onclick="App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">Batal</button>
          <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs">Simpan Kelas</button>
        </div>
      </form>
      `
    );
  },

  async saveKelas(e, id) {
    e.preventDefault();
    try {
      const res = await this.api('kelas_save', {
        id,
        kode_kelas: document.getElementById('mKelasKode').value,
        nama_kelas: document.getElementById('mKelasNama').value,
        jenjang: document.getElementById('mKelasJenjang').value,
        wali_kelas: document.getElementById('mKelasWali').value,
      });
      this.closeModal();
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  deleteKelas(id) {
    this.confirmDialog('Hapus Kelas', 'Apakah Anda yakin ingin menghapus data kelas ini?', async () => {
      try {
        const res = await this.api('kelas_delete', { id });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  deleteAllKelas() {
    this.confirmDialog('Hapus Semua Kelas', 'Seluruh data kelas akan dihapus permanen. Lanjutkan?', async () => {
      try {
        const res = await this.api('kelas_delete_all', {});
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  exportKelasExcel() {
    const rows = this.state.kelas.map((k, i) => ({
      No: i + 1,
      'Kode Kelas': k.kode_kelas,
      'Nama Kelas': k.nama_kelas,
      Jenjang: k.jenjang,
      'Wali Kelas': k.wali_kelas,
      'Jumlah Murid': this.state.murid.filter((m) => m.kode_kelas === k.kode_kelas).length,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data Kelas');
    XLSX.writeFile(wb, 'Data_Kelas.xlsx');
  },

  downloadTemplateKelasExcel() {
    const rows = [{ kode_kelas: 'VII-C', nama_kelas: 'Kelas VII C', jenjang: 'VII', wali_kelas: '' }];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Kelas');
    XLSX.writeFile(wb, 'Template_Import_Kelas.xlsx');
  },

  importKelasExcel(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        const rows = json.map((r) => ({
          kode_kelas: r.kode_kelas || r['Kode Kelas'] || '',
          nama_kelas: r.nama_kelas || r['Nama Kelas'] || '',
          jenjang: r.jenjang || r.Jenjang || '',
          wali_kelas: r.wali_kelas || r['Wali Kelas'] || '',
        }));
        const res = await this.api('kelas_bulk_import', { rows });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // ==================== 2D. MANAJEMEN MAPEL ====================
  renderMapelTable() {
    const tbody = document.getElementById('tbodyMapel');
    if (!tbody) return;
    if (!this.state.mapel.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400 font-semibold">Belum ada mata pelajaran.</td></tr>';
      return;
    }

    tbody.innerHTML = this.state.mapel
      .map((m, i) => `
      <tr class="hover:bg-slate-50/70">
        <td class="py-2.5 px-3 text-center font-bold text-slate-500">${i + 1}</td>
        <td class="py-2.5 px-3 text-center font-extrabold text-blue-700">${m.no_urut}</td>
        <td class="py-2.5 px-3 font-extrabold text-slate-800">${this.esc(m.nama_mapel)}</td>
        <td class="py-2.5 px-3 text-center">
          ${m.is_agama
            ? '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">Pendidikan Agama (Lintas Agama)</span>'
            : '<span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px]">Mapel Umum</span>'}
        </td>
        <td class="py-2.5 px-3 text-center">
          <div class="flex items-center justify-center gap-1">
            <button onclick="App.openMapelModal(${m.id})" class="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white transition"><i class="fa-solid fa-pen"></i></button>
            <button onclick="App.deleteMapel(${m.id})" class="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white transition"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>`)
      .join('');
  },

  openMapelModal(id = 0) {
    const m = id ? this.state.mapel.find((x) => Number(x.id) === Number(id)) : null;
    const nextUrut = m ? m.no_urut : this.state.mapel.length + 1;
    this.openModal(
      m ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran',
      `
      <form onsubmit="App.saveMapel(event, ${m ? m.id : 0})" class="space-y-3.5">
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">No. Urut Transkrip *</label>
            <input type="number" id="mMapelUrut" required min="1" value="${nextUrut}" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
          <div class="col-span-2">
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Nama Mata Pelajaran *</label>
            <input type="text" id="mMapelNama" required value="${this.esc(m?.nama_mapel || '')}" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
          </div>
        </div>
        <label class="flex items-center gap-2 text-xs font-bold text-slate-700 bg-amber-50 border border-amber-200 rounded-xl p-3 cursor-pointer">
          <input type="checkbox" id="mMapelIsAgama" ${m?.is_agama ? 'checked' : ''}>
          Tandai sebagai Mapel Pendidikan Agama (mendukung pemetaan lintas agama siswa)
        </label>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" onclick="App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">Batal</button>
          <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs">Simpan Mapel</button>
        </div>
      </form>
      `
    );
  },

  async saveMapel(e, id) {
    e.preventDefault();
    try {
      const res = await this.api('mapel_save', {
        id,
        no_urut: Number(document.getElementById('mMapelUrut').value || 1),
        nama_mapel: document.getElementById('mMapelNama').value,
        is_agama: document.getElementById('mMapelIsAgama').checked ? 1 : 0,
      });
      this.closeModal();
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  deleteMapel(id) {
    this.confirmDialog('Hapus Mapel', 'Mata pelajaran dan seluruh nilai terkait akan dihapus. Lanjutkan?', async () => {
      try {
        const res = await this.api('mapel_delete', { id });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  deleteAllMapel() {
    this.confirmDialog('Hapus Semua Mapel', 'Seluruh mata pelajaran dan nilai terkait akan dihapus. Lanjutkan?', async () => {
      try {
        const res = await this.api('mapel_delete_all', {});
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  exportMapelExcel() {
    const rows = this.state.mapel.map((m, i) => ({
      No: i + 1,
      'No. Urut Transkrip': m.no_urut,
      'Nama Mata Pelajaran': m.nama_mapel,
      'Mapel Agama (1/0)': m.is_agama ? 1 : 0,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data Mapel');
    XLSX.writeFile(wb, 'Data_Mapel.xlsx');
  },

  downloadTemplateMapelExcel() {
    const rows = [{ no_urut: 11, nama_mapel: 'Bahasa Jawa', is_agama: 0 }];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Mapel');
    XLSX.writeFile(wb, 'Template_Import_Mapel.xlsx');
  },

  importMapelExcel(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        const rows = json.map((r, idx) => ({
          no_urut: r.no_urut || r['No. Urut Transkrip'] || idx + 1,
          nama_mapel: r.nama_mapel || r['Nama Mata Pelajaran'] || '',
          is_agama: r.is_agama ?? r['Mapel Agama (1/0)'] ?? 0,
        }));
        const res = await this.api('mapel_bulk_import', { rows });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // ==================== 3A. INPUT NILAI SUMATIF ====================
  getKonfigSumatif(kodeKelas, mapelId) {
    const found = this.state.konfigurasi_sumatif.find(
      (k) => k.kode_kelas === kodeKelas && Number(k.mapel_id) === Number(mapelId)
    );
    return found || { kode_kelas: kodeKelas, mapel_id: Number(mapelId), jml_sumatif: 3, bobot_sumatif: 50, bobot_sts: 25, bobot_sas: 25 };
  },

  onSumatifFilterChange() {
    const kodeKelas = document.getElementById('sumatifKelasSelect')?.value || '';
    const mapelId = Number(document.getElementById('sumatifMapelSelect')?.value || 0);
    const kf = this.getKonfigSumatif(kodeKelas, mapelId);
    document.getElementById('inputJmlSumatif').value = kf.jml_sumatif;
    document.getElementById('bobotSumatifInput').value = kf.bobot_sumatif;
    document.getElementById('bobotStsInput').value = kf.bobot_sts;
    document.getElementById('bobotSasInput').value = kf.bobot_sas;
    this.updateSumatifFormulaBox();
    this.renderSumatifInputTable();
  },

  adjustJmlSumatif(delta) {
    const inp = document.getElementById('inputJmlSumatif');
    if (!inp) return;
    const next = Math.max(1, Math.min(15, Number(inp.value || 3) + delta));
    inp.value = next;
    this.applyKonfigSumatif();
  },

  async applyKonfigSumatif() {
    const kodeKelas = document.getElementById('sumatifKelasSelect')?.value || '';
    const mapelId = Number(document.getElementById('sumatifMapelSelect')?.value || 0);
    const jml_sumatif = Math.max(1, Math.min(15, Number(document.getElementById('inputJmlSumatif').value || 3)));
    const bobot_sumatif = Number(document.getElementById('bobotSumatifInput').value || 50);
    const bobot_sts = Number(document.getElementById('bobotStsInput').value || 25);
    const bobot_sas = Number(document.getElementById('bobotSasInput').value || 25);

    try {
      const res = await this.api('konfig_sumatif_save', {
        kode_kelas: kodeKelas,
        mapel_id: mapelId,
        jml_sumatif,
        bobot_sumatif,
        bobot_sts,
        bobot_sas,
      });
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  updateSumatifFormulaBox() {
    const jml = Math.max(1, Math.min(15, Number(document.getElementById('inputJmlSumatif')?.value || 3)));
    const bSum = Number(document.getElementById('bobotSumatifInput')?.value || 50);
    const bSts = Number(document.getElementById('bobotStsInput')?.value || 25);
    const bSas = Number(document.getElementById('bobotSasInput')?.value || 25);
    const tot = bSum + bSts + bSas;

    document.getElementById('labelKolomSumatif').textContent = `(S1 s.d. S${jml})`;
    document.getElementById('sumatifFormulaActiveBadge').textContent = `Total Bobot: ${tot}%`;
    const sList = Array.from({ length: jml }, (_, i) => `S${i + 1}`).join(' + ');
    document.getElementById('sumatifFormulaRerataText').textContent = `Rerata Sumatif = (${sList}) / ${jml}`;
    document.getElementById('sumatifFormulaNaText').textContent =
      `Nilai Akhir = ((Rerata Sumatif × ${bSum}) + (STS × ${bSts}) + (SAS × ${bSas})) / ${tot || 100}`;
  },

  renderSumatifInputTable() {
    const kodeKelas = document.getElementById('sumatifKelasSelect')?.value || '';
    const mapelId = Number(document.getElementById('sumatifMapelSelect')?.value || 0);
    const agamaFilter = document.getElementById('sumatifAgamaFilter')?.value || '';
    const jmlS = Math.max(1, Math.min(15, Number(document.getElementById('inputJmlSumatif')?.value || 3)));

    const mapelObj = this.state.mapel.find((m) => Number(m.id) === mapelId);
    const isAgama = Boolean(mapelObj?.is_agama);

    document.getElementById('sumatifTableHeading').textContent =
      `Input Nilai Sumatif — ${kodeKelas || '-'} • ${mapelObj?.nama_mapel || '-'}`;

    const banner = document.getElementById('agamaSpecialBanner');
    const pills = document.getElementById('agamaQuickPills');
    if (banner) {
      banner.classList.toggle('hidden', !isAgama);
      if (isAgama && pills) {
        const classStudents = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
        const counts = {};
        classStudents.forEach((m) => { counts[m.agama] = (counts[m.agama] || 0) + 1; });
        pills.innerHTML = Object.entries(counts)
          .map(([ag, cnt]) => `<button type="button" onclick="document.getElementById('sumatifAgamaFilter').value='${ag}';App.renderSumatifInputTable()" class="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-900 text-[11px] font-bold hover:bg-amber-100">${ag} (${cnt})</button>`)
          .join('');
      }
    }

    const thead = document.getElementById('theadInputSumatif');
    const tbody = document.getElementById('tbodyInputSumatif');
    const tfoot = document.getElementById('tfootInputSumatif');

    const sHeaders = Array.from({ length: jmlS }, (_, i) => `<th class="py-2 px-1.5 text-center border border-slate-200 bg-blue-50">S${i + 1}</th>`).join('');
    thead.innerHTML = `
      <tr class="bg-slate-100 text-slate-700 uppercase font-extrabold border-y border-slate-200">
        <th class="py-2.5 px-2 text-center border border-slate-200 w-10">No</th>
        <th class="py-2.5 px-3 border border-slate-200 min-w-[180px]">Nama Murid</th>
        ${isAgama ? '<th class="py-2.5 px-2 border border-slate-200">Mapel Agama</th>' : ''}
        ${sHeaders}
        <th class="py-2.5 px-2 text-center border border-slate-200 bg-blue-100 text-blue-900">Rerata</th>
        <th class="py-2.5 px-2 text-center border border-slate-200 bg-indigo-50">STS</th>
        <th class="py-2.5 px-2 text-center border border-slate-200 bg-purple-50">SAS</th>
        <th class="py-2.5 px-2 text-center border border-slate-200 bg-emerald-100 text-emerald-950">Nilai Akhir</th>
      </tr>`;

    const students = this.state.murid.filter(
      (m) => m.kode_kelas === kodeKelas && (!agamaFilter || m.agama === agamaFilter)
    );

    if (!students.length) {
      tbody.innerHTML = `<tr><td colspan="${jmlS + (isAgama ? 7 : 6)}" class="py-8 text-center text-slate-400">Tidak ada siswa pada kelas/filter ini.</td></tr>`;
      tfoot.innerHTML = '';
      return;
    }

    tbody.innerHTML = students
      .map((st, idx) => {
        const rec = this.state.nilai_sumatif.find(
          (ns) => Number(ns.murid_id) === Number(st.id) && Number(ns.mapel_id) === mapelId
        );
        const sObj = rec?.nilai_s || {};
        const sInputs = Array.from({ length: jmlS }, (_, i) => {
          const val = sObj[`s${i + 1}`] ?? 0;
          return `<td class="p-1 border border-slate-200 text-center">
            <input type="number" min="0" max="100" step="0.01" value="${val}" data-field="s${i + 1}" oninput="App.recalcSumatifTableLive()"
              class="sumatif-s-input w-14 text-center font-bold text-xs border border-slate-300 rounded-lg py-1 bg-white focus:ring-1 focus:ring-blue-500">
          </td>`;
        }).join('');

        const agamaOpts = this.AGAMA_LIST.map(
          (ag) => `<option value="${ag}" ${(rec?.agama_mapel || st.agama) === ag ? 'selected' : ''}>Agama ${ag}</option>`
        ).join('');

        return `
        <tr data-murid-id="${st.id}" class="hover:bg-slate-50/70">
          <td class="py-2 px-2 text-center border border-slate-200 font-bold text-slate-500">${idx + 1}</td>
          <td class="py-2 px-3 border border-slate-200">
            <p class="font-extrabold text-slate-800">${this.esc(st.nama_murid)}</p>
            <span class="text-[10px] text-slate-400">${this.esc(st.nis_nisn || '-')} • ${this.esc(st.agama)}</span>
          </td>
          ${isAgama ? `<td class="p-1.5 border border-slate-200"><select class="sumatif-agama-select text-[11px] font-bold border border-slate-300 rounded-lg px-2 py-1 bg-amber-50">${agamaOpts}</select></td>` : ''}
          ${sInputs}
          <td class="py-2 px-2 text-center border border-slate-200 font-extrabold text-blue-800 bg-blue-50/50 sumatif-rerata-cell">${this.fmtNum(rec?.rerata_sumatif ?? 0)}</td>
          <td class="p-1 border border-slate-200 text-center">
            <input type="number" min="0" max="100" step="0.01" value="${rec?.sts ?? 0}" oninput="App.recalcSumatifTableLive()"
              class="sumatif-sts-input w-14 text-center font-bold text-xs border border-slate-300 rounded-lg py-1 bg-white">
          </td>
          <td class="p-1 border border-slate-200 text-center">
            <input type="number" min="0" max="100" step="0.01" value="${rec?.sas ?? 0}" oninput="App.recalcSumatifTableLive()"
              class="sumatif-sas-input w-14 text-center font-bold text-xs border border-slate-300 rounded-lg py-1 bg-white">
          </td>
          <td class="py-2 px-2 text-center border border-slate-200 font-extrabold text-emerald-900 bg-emerald-50 sumatif-na-cell">${this.fmtNum(rec?.nilai_akhir ?? 0)}</td>
        </tr>`;
      })
      .join('');

    this.recalcSumatifTableLive();
  },

  recalcSumatifTableLive() {
    this.updateSumatifFormulaBox();
    const jmlS = Math.max(1, Math.min(15, Number(document.getElementById('inputJmlSumatif')?.value || 3)));
    const bSum = Number(document.getElementById('bobotSumatifInput')?.value || 50);
    const bSts = Number(document.getElementById('bobotStsInput')?.value || 25);
    const bSas = Number(document.getElementById('bobotSasInput')?.value || 25);
    const tot = bSum + bSts + bSas > 0 ? bSum + bSts + bSas : 100;

    const rows = document.querySelectorAll('#tbodyInputSumatif tr[data-murid-id]');
    let sumRerata = 0;
    let sumSts = 0;
    let sumSas = 0;
    let sumNa = 0;

    rows.forEach((tr) => {
      const sInputs = tr.querySelectorAll('.sumatif-s-input');
      let sumS = 0;
      sInputs.forEach((inp) => { sumS += Number(inp.value || 0); });
      const rerata = this.round2(sumS / jmlS);
      const sts = Number(tr.querySelector('.sumatif-sts-input')?.value || 0);
      const sas = Number(tr.querySelector('.sumatif-sas-input')?.value || 0);
      const na = this.round2((rerata * bSum + sts * bSts + sas * bSas) / tot);

      tr.querySelector('.sumatif-rerata-cell').textContent = this.fmtNum(rerata);
      tr.querySelector('.sumatif-na-cell').textContent = this.fmtNum(na);

      sumRerata += rerata;
      sumSts += sts;
      sumSas += sas;
      sumNa += na;
    });

    const tfoot = document.getElementById('tfootInputSumatif');
    if (tfoot && rows.length) {
      const n = rows.length;
      const isAgama = Boolean(document.querySelector('.sumatif-agama-select'));
      tfoot.innerHTML = `
        <tr class="bg-slate-100 font-extrabold text-slate-800 border-t-2 border-slate-300">
          <td colspan="${2 + (isAgama ? 1 : 0) + jmlS}" class="py-2.5 px-3 text-right">Rata-Rata Kelas:</td>
          <td class="py-2.5 px-2 text-center text-blue-800">${this.fmtNum(sumRerata / n)}</td>
          <td class="py-2.5 px-2 text-center">${this.fmtNum(sumSts / n)}</td>
          <td class="py-2.5 px-2 text-center">${this.fmtNum(sumSas / n)}</td>
          <td class="py-2.5 px-2 text-center text-emerald-900 bg-emerald-100">${this.fmtNum(sumNa / n)}</td>
        </tr>`;
    }
  },

  async saveAllNilaiSumatif() {
    const kode_kelas = document.getElementById('sumatifKelasSelect')?.value || '';
    const mapel_id = Number(document.getElementById('sumatifMapelSelect')?.value || 0);
    const jml_sumatif = Math.max(1, Math.min(15, Number(document.getElementById('inputJmlSumatif')?.value || 3)));
    const bobot_sumatif = Number(document.getElementById('bobotSumatifInput')?.value || 50);
    const bobot_sts = Number(document.getElementById('bobotStsInput')?.value || 25);
    const bobot_sas = Number(document.getElementById('bobotSasInput')?.value || 25);

    const rows = [];
    document.querySelectorAll('#tbodyInputSumatif tr[data-murid-id]').forEach((tr) => {
      const murid_id = Number(tr.getAttribute('data-murid-id'));
      const agama_mapel = tr.querySelector('.sumatif-agama-select')?.value || '';
      const nilai_s = {};
      tr.querySelectorAll('.sumatif-s-input').forEach((inp) => {
        nilai_s[inp.getAttribute('data-field')] = Number(inp.value || 0);
      });
      const sts = Number(tr.querySelector('.sumatif-sts-input')?.value || 0);
      const sas = Number(tr.querySelector('.sumatif-sas-input')?.value || 0);
      rows.push({ murid_id, agama_mapel, nilai_s, sts, sas });
    });

    try {
      const res = await this.api('nilai_sumatif_bulk_save', {
        kode_kelas,
        mapel_id,
        jml_sumatif,
        bobot_sumatif,
        bobot_sts,
        bobot_sas,
        rows,
      });
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  exportSumatifExcel() {
    const kodeKelas = document.getElementById('sumatifKelasSelect')?.value || '';
    const mapelId = Number(document.getElementById('sumatifMapelSelect')?.value || 0);
    const mapelObj = this.state.mapel.find((m) => Number(m.id) === mapelId);
    const jmlS = Number(document.getElementById('inputJmlSumatif')?.value || 3);
    const rows = [];
    document.querySelectorAll('#tbodyInputSumatif tr[data-murid-id]').forEach((tr, idx) => {
      const muridId = Number(tr.getAttribute('data-murid-id'));
      const st = this.state.murid.find((m) => Number(m.id) === muridId);
      const obj = {
        No: idx + 1,
        murid_id: muridId,
        'Nama Murid': st?.nama_murid || '',
        'NIS / NISN': st?.nis_nisn || '',
      };
      tr.querySelectorAll('.sumatif-s-input').forEach((inp, i) => {
        obj[`S${i + 1}`] = Number(inp.value || 0);
      });
      obj['Rerata Sumatif'] = Number(tr.querySelector('.sumatif-rerata-cell')?.textContent || 0);
      obj.STS = Number(tr.querySelector('.sumatif-sts-input')?.value || 0);
      obj.SAS = Number(tr.querySelector('.sumatif-sas-input')?.value || 0);
      obj['Nilai Akhir'] = Number(tr.querySelector('.sumatif-na-cell')?.textContent || 0);
      rows.push(obj);
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Nilai Sumatif');
    XLSX.writeFile(wb, `Nilai_Sumatif_${kodeKelas}_${(mapelObj?.nama_mapel || 'Mapel').replace(/\s+/g, '_')}.xlsx`);
  },

  importSumatifExcel(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        const trs = document.querySelectorAll('#tbodyInputSumatif tr[data-murid-id]');
        let matched = 0;
        json.forEach((r) => {
          const nama = String(r['Nama Murid'] || r.nama_murid || '').trim().toLowerCase();
          const mid = Number(r.murid_id || 0);
          trs.forEach((tr) => {
            const trMid = Number(tr.getAttribute('data-murid-id'));
            const st = this.state.murid.find((m) => Number(m.id) === trMid);
            if ((mid && trMid === mid) || (nama && st && st.nama_murid.toLowerCase() === nama)) {
              tr.querySelectorAll('.sumatif-s-input').forEach((inp, i) => {
                const key = `S${i + 1}`;
                if (r[key] !== undefined) inp.value = r[key];
              });
              if (r.STS !== undefined) tr.querySelector('.sumatif-sts-input').value = r.STS;
              if (r.SAS !== undefined) tr.querySelector('.sumatif-sas-input').value = r.SAS;
              matched++;
            }
          });
        });
        this.recalcSumatifTableLive();
        this.toast(`${matched} baris nilai berhasil dimuat dari Excel. Klik "Simpan Nilai Sumatif" untuk menyimpan.`);
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // ==================== 3B. REKAP SUMATIF & LEGGER ====================
  renderRekapKelasCards() {
    const grid = document.getElementById('rekapKelasCards');
    if (!grid) return;
    const activeKode = document.getElementById('rekapKelasSelect')?.value || '';
    grid.innerHTML = this.state.kelas
      .map((k) => {
        const mCount = this.state.murid.filter((m) => m.kode_kelas === k.kode_kelas).length;
        const entries = this.state.nilai_sumatif.filter((ns) => ns.kode_kelas === k.kode_kelas);
        const avg = entries.length ? this.fmtNum(entries.reduce((a, b) => a + Number(b.nilai_akhir || 0), 0) / entries.length) : '-';
        const isSelected = k.kode_kelas === activeKode;
        return `
        <button type="button" onclick="App.selectRekapKelas('${this.esc(k.kode_kelas)}')"
          class="text-left p-4 rounded-2xl border transition cursor-pointer ${isSelected ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/30' : 'border-slate-200 bg-slate-50/60 hover:border-blue-400'}">
          <div class="flex items-center justify-between">
            <span class="text-sm font-extrabold text-slate-900">${this.esc(k.kode_kelas)} — ${this.esc(k.nama_kelas)}</span>
            <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">Rerata: ${avg}</span>
          </div>
          <p class="text-[11px] text-slate-500 mt-1">Wali Kelas: <b>${this.esc(k.wali_kelas || '-')}</b> • ${mCount} Murid</p>
        </button>`;
      })
      .join('');
  },

  selectRekapKelas(kode) {
    const sel = document.getElementById('rekapKelasSelect');
    if (sel) sel.value = kode;
    this.renderRekapKelasCards();
    this.renderRekapSumatif();
  },

  renderRekapSumatif() {
    const jenis = document.getElementById('rekapJenisSelect')?.value || 'legger_kelas';
    const kodeKelas = document.getElementById('rekapKelasSelect')?.value || '';
    const mapelWrap = document.getElementById('rekapMapelWrapper');
    if (mapelWrap) mapelWrap.classList.toggle('hidden', jenis !== 'per_mapel');

    const thead = document.getElementById('theadRekapMatrix');
    const tbody = document.getElementById('tbodyRekapMatrix');
    const tfoot = document.getElementById('tfootRekapMatrix');
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const kelasObj = this.state.kelas.find((k) => k.kode_kelas === kodeKelas);

    if (jenis === 'legger_kelas') {
      document.getElementById('rekapMatrixTitle').textContent = `Legger Nilai Matriks Kelas ${kodeKelas}`;
      document.getElementById('rekapMatrixSubtitle').textContent = `Wali Kelas: ${kelasObj?.wali_kelas || '-'} • Jumlah Siswa: ${students.length}`;

      const mapelList = this.state.mapel;
      const mCols = mapelList
        .map((m) => `<th class="py-2 px-2 text-center border border-slate-200 min-w-[72px]" title="${this.esc(m.nama_mapel)}">${this.esc(m.nama_mapel.slice(0, 12))}</th>`)
        .join('');
      thead.innerHTML = `
        <tr class="bg-slate-100 text-slate-700 font-extrabold border-y border-slate-200">
          <th class="py-2.5 px-2 text-center border border-slate-200 w-10">No</th>
          <th class="py-2.5 px-3 border border-slate-200 min-w-[170px]">Nama Murid</th>
          ${mCols}
          <th class="py-2.5 px-2 text-center border border-slate-200 bg-blue-50 text-blue-900">Jumlah</th>
          <th class="py-2.5 px-2 text-center border border-slate-200 bg-emerald-50 text-emerald-900">Rerata</th>
          <th class="py-2.5 px-2 text-center border border-slate-200 bg-amber-50 text-amber-900">Rank</th>
        </tr>`;

      const rowData = students.map((st) => {
        let total = 0;
        let cnt = 0;
        const scores = mapelList.map((m) => {
          const ns = this.state.nilai_sumatif.find((x) => Number(x.murid_id) === Number(st.id) && Number(x.mapel_id) === Number(m.id));
          const val = ns ? Number(ns.nilai_akhir || 0) : 0;
          if (ns) { total += val; cnt++; }
          return val;
        });
        const avg = cnt ? this.round2(total / cnt) : 0;
        return { st, scores, total: this.round2(total), avg };
      });

      const sortedAvgs = [...rowData].sort((a, b) => b.avg - a.avg);
      tbody.innerHTML = rowData
        .map((rd, idx) => {
          const rank = sortedAvgs.findIndex((x) => x.st.id === rd.st.id) + 1;
          return `
          <tr class="hover:bg-slate-50/70">
            <td class="py-2 px-2 text-center border border-slate-200 font-bold text-slate-500">${idx + 1}</td>
            <td class="py-2 px-3 border border-slate-200 font-bold text-slate-800">${this.esc(rd.st.nama_murid)}</td>
            ${rd.scores.map((v) => `<td class="py-2 px-2 text-center border border-slate-200 ${v < 75 && v > 0 ? 'text-red-600 font-bold' : ''}">${this.fmtNum(v)}</td>`).join('')}
            <td class="py-2 px-2 text-center border border-slate-200 font-bold bg-blue-50/40">${this.fmtNum(rd.total)}</td>
            <td class="py-2 px-2 text-center border border-slate-200 font-extrabold text-emerald-900 bg-emerald-50/40">${this.fmtNum(rd.avg)}</td>
            <td class="py-2 px-2 text-center border border-slate-200 font-extrabold text-amber-800 bg-amber-50/40">${rank}</td>
          </tr>`;
        })
        .join('');
      tfoot.innerHTML = '';
    } else {
      const mapelId = Number(document.getElementById('rekapMapelSelect')?.value || 0);
      const mapelObj = this.state.mapel.find((m) => Number(m.id) === mapelId);
      const kf = this.getKonfigSumatif(kodeKelas, mapelId);
      const jmlS = kf.jml_sumatif || 3;

      document.getElementById('rekapMatrixTitle').textContent = `Rekap Detail Nilai — ${kodeKelas} • ${mapelObj?.nama_mapel || '-'}`;
      document.getElementById('rekapMatrixSubtitle').textContent = `Kolom S1–S${jmlS} • Bobot Sumatif ${kf.bobot_sumatif}%, STS ${kf.bobot_sts}%, SAS ${kf.bobot_sas}%`;

      const sCols = Array.from({ length: jmlS }, (_, i) => `<th class="py-2 px-2 text-center border border-slate-200">S${i + 1}</th>`).join('');
      thead.innerHTML = `
        <tr class="bg-slate-100 text-slate-700 font-extrabold border-y border-slate-200">
          <th class="py-2.5 px-2 text-center border border-slate-200 w-10">No</th>
          <th class="py-2.5 px-3 border border-slate-200">Nama Murid</th>
          ${sCols}
          <th class="py-2.5 px-2 text-center border border-slate-200 bg-blue-50">Rerata S</th>
          <th class="py-2.5 px-2 text-center border border-slate-200">STS</th>
          <th class="py-2.5 px-2 text-center border border-slate-200">SAS</th>
          <th class="py-2.5 px-2 text-center border border-slate-200 bg-emerald-50 text-emerald-900">Nilai Akhir</th>
        </tr>`;

      tbody.innerHTML = students
        .map((st, idx) => {
          const ns = this.state.nilai_sumatif.find((x) => Number(x.murid_id) === Number(st.id) && Number(x.mapel_id) === mapelId);
          const sObj = ns?.nilai_s || {};
          const sCells = Array.from({ length: jmlS }, (_, i) => `<td class="py-2 px-2 text-center border border-slate-200">${this.fmtNum(sObj[`s${i + 1}`] || 0)}</td>`).join('');
          return `
          <tr class="hover:bg-slate-50/70">
            <td class="py-2 px-2 text-center border border-slate-200 font-bold text-slate-500">${idx + 1}</td>
            <td class="py-2 px-3 border border-slate-200 font-bold text-slate-800">${this.esc(st.nama_murid)}</td>
            ${sCells}
            <td class="py-2 px-2 text-center border border-slate-200 font-bold bg-blue-50/40">${this.fmtNum(ns?.rerata_sumatif || 0)}</td>
            <td class="py-2 px-2 text-center border border-slate-200">${this.fmtNum(ns?.sts || 0)}</td>
            <td class="py-2 px-2 text-center border border-slate-200">${this.fmtNum(ns?.sas || 0)}</td>
            <td class="py-2 px-2 text-center border border-slate-200 font-extrabold text-emerald-900 bg-emerald-50/40">${this.fmtNum(ns?.nilai_akhir || 0)}</td>
          </tr>`;
        })
        .join('');
      tfoot.innerHTML = '';
    }
    this.renderRekapKelasCards();
  },

  exportLeggerExcel() {
    const table = document.getElementById('tableRekapMatrix');
    if (!table) return;
    const wb = XLSX.utils.table_to_book(table, { sheet: 'Legger Rekap' });
    const kode = document.getElementById('rekapKelasSelect')?.value || 'Kelas';
    XLSX.writeFile(wb, `Rekap_Legger_${kode}.xlsx`);
  },

  renderStatistikAntarKelas() {
    const tbody = document.getElementById('tbodyStatAntarKelas');
    if (!tbody) return;
    const mapelFilter = document.getElementById('statAntarKelasMapelFilter')?.value || '';

    tbody.innerHTML = this.state.kelas
      .map((k, idx) => {
        const mCount = this.state.murid.filter((m) => m.kode_kelas === k.kode_kelas).length;
        const entries = this.state.nilai_sumatif.filter(
          (ns) => ns.kode_kelas === k.kode_kelas && (!mapelFilter || Number(ns.mapel_id) === Number(mapelFilter))
        );
        const avg = (fn) => (entries.length ? this.fmtNum(entries.reduce((a, b) => a + Number(fn(b) || 0), 0) / entries.length) : '-');
        const vals = entries.map((e) => Number(e.nilai_akhir || 0));
        const maxV = vals.length ? this.fmtNum(Math.max(...vals)) : '-';
        const minV = vals.length ? this.fmtNum(Math.min(...vals)) : '-';

        return `
        <tr class="hover:bg-slate-50/70">
          <td class="py-2.5 px-3 text-center font-bold text-slate-500">${idx + 1}</td>
          <td class="py-2.5 px-3 font-extrabold text-blue-700">${this.esc(k.kode_kelas)}</td>
          <td class="py-2.5 px-3 font-bold text-slate-800">${this.esc(k.nama_kelas)}</td>
          <td class="py-2.5 px-3">${this.esc(k.wali_kelas || '-')}</td>
          <td class="py-2.5 px-3 text-center font-bold">${mCount}</td>
          <td class="py-2.5 px-3 text-center bg-blue-50/40 font-bold">${avg((e) => e.rerata_sumatif)}</td>
          <td class="py-2.5 px-3 text-center bg-indigo-50/40 font-bold">${avg((e) => e.sts)}</td>
          <td class="py-2.5 px-3 text-center bg-purple-50/40 font-bold">${avg((e) => e.sas)}</td>
          <td class="py-2.5 px-3 text-center bg-emerald-50 font-extrabold text-emerald-900">${avg((e) => e.nilai_akhir)}</td>
          <td class="py-2.5 px-3 text-center font-bold text-emerald-700">${maxV}</td>
          <td class="py-2.5 px-3 text-center font-bold text-red-600">${minV}</td>
        </tr>`;
      })
      .join('');
  },

  printRekap(type) {
    const s = this.state.settings;
    const kopHtml = this.buildKopSuratHtml();
    const titimangsa = [s.titimangsa_kota, s.titimangsa_tanggal].filter(Boolean).join(', ') || 'Nusantara, 2 Juni 2026';
    let bodyHtml = '';
    let waliNama = '';

    if (type === 'legger') {
      const kode = document.getElementById('rekapKelasSelect')?.value || '';
      const kelasObj = this.state.kelas.find((k) => k.kode_kelas === kode);
      waliNama = kelasObj?.wali_kelas || '....................';
      const title = document.getElementById('rekapMatrixTitle')?.textContent || 'Legger Nilai';
      const tbl = document.getElementById('tableRekapMatrix')?.outerHTML || '';
      bodyHtml = `
        <h2 class="text-center font-bold text-base uppercase my-3">${this.esc(title)}</h2>
        <div class="text-xs">${tbl}</div>`;
    } else if (type === 'statistik_antar_kelas') {
      const tbl = document.getElementById('tbodyStatAntarKelas')?.closest('table')?.outerHTML || '';
      bodyHtml = `
        <h2 class="text-center font-bold text-base uppercase my-3">STATISTIK NILAI ANTAR KELAS (TA ${this.esc(s.tahun_ajaran || '2026/2027')})</h2>
        <div class="text-xs">${tbl}</div>`;
    } else if (type === 'kelas9') {
      const tbl = document.getElementById('tbodyKelas9')?.closest('table')?.outerHTML || '';
      const kode = document.getElementById('k9KelasSelect')?.value || '';
      bodyHtml = `
        <h2 class="text-center font-bold text-base uppercase my-3">ANALISIS NILAI AKHIR KELAS IX (${this.esc(kode)})</h2>
        <div class="text-xs">${tbl}</div>`;
    }

    const sigHtml = `
      <div class="grid grid-cols-2 gap-8 mt-8 text-xs">
        <div class="text-center">
          ${waliNama ? `<p>Mengetahui,</p><p>Wali Kelas</p><div class="h-16"></div><p class="font-bold underline">${this.esc(waliNama)}</p>` : ''}
        </div>
        <div class="text-center">
          <p>${this.esc(titimangsa)}</p>
          <p>Kepala Sekolah,</p>
          <div class="h-16"></div>
          <p class="font-bold underline">${this.esc(s.kepsek_nama || '-')}</p>
          <p>NIP. ${this.esc(s.kepsek_nip || '-')}</p>
        </div>
      </div>`;

    document.getElementById('printArea').innerHTML = `${kopHtml}${bodyHtml}${sigHtml}`;
    window.print();
  },

  // ==================== 4A. ANALISIS KELAS IX ====================
  updateK9FormulaBox() {
    const bRapor = Number(document.getElementById('k9BobotRapor')?.value || 60);
    const bUs = Number(document.getElementById('k9BobotUs')?.value || 40);
    const bTulis = Number(document.getElementById('k9BobotUsTulis')?.value || 60);
    const bPraktik = Number(document.getElementById('k9BobotUsPraktik')?.value || 40);
    const totUs = bTulis + bPraktik || 100;
    const totNa = bRapor + bUs || 100;

    document.getElementById('k9FormulaSummaryBadge').textContent = `Rapor ${bRapor}% • US ${bUs}%`;
    document.getElementById('k9FormulaUsText').textContent =
      `Nilai US = ((US Tulis × ${bTulis}) + (US Praktik × ${bPraktik})) / ${totUs}`;
    document.getElementById('k9FormulaNaText').textContent =
      `Nilai Akhir = ((Rerata Rapor × ${bRapor}) + (Nilai US × ${bUs})) / ${totNa}`;
  },

  renderKelas9Table() {
    const kodeKelas = document.getElementById('k9KelasSelect')?.value || '';
    const mapelId = Number(document.getElementById('k9MapelSelect')?.value || 0);
    const agamaFilter = document.getElementById('k9AgamaFilter')?.value || '';
    const mapelObj = this.state.mapel.find((m) => Number(m.id) === mapelId);
    const isAgama = Boolean(mapelObj?.is_agama);

    document.getElementById('k9TableTitle').textContent =
      `Tabel Input & Analisis Nilai Kelas IX — ${kodeKelas} • ${mapelObj?.nama_mapel || '-'}`;

    const banner = document.getElementById('k9AgamaBanner');
    const pills = document.getElementById('k9AgamaQuickPills');
    if (banner) {
      banner.classList.toggle('hidden', !isAgama);
      if (isAgama && pills) {
        const clsStudents = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
        const counts = {};
        clsStudents.forEach((m) => { counts[m.agama] = (counts[m.agama] || 0) + 1; });
        pills.innerHTML = Object.entries(counts)
          .map(([ag, cnt]) => `<button type="button" onclick="document.getElementById('k9AgamaFilter').value='${ag}';App.renderKelas9Table()" class="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-900 text-[11px] font-bold">${ag} (${cnt})</button>`)
          .join('');
      }
    }

    const students = this.state.murid.filter(
      (m) => m.kode_kelas === kodeKelas && (!agamaFilter || m.agama === agamaFilter)
    );
    const tbody = document.getElementById('tbodyKelas9');
    const tfoot = document.getElementById('tfootKelas9');

    if (!students.length) {
      tbody.innerHTML = '<tr><td colspan="15" class="py-8 text-center text-slate-400">Tidak ada siswa Kelas IX pada filter ini.</td></tr>';
      tfoot.innerHTML = '';
      return;
    }

    tbody.innerHTML = students
      .map((st, idx) => {
        const rec = this.state.nilai_kelas9.find(
          (k9) => Number(k9.murid_id) === Number(st.id) && Number(k9.mapel_id) === mapelId
        );
        const agamaOpts = this.AGAMA_LIST.map(
          (ag) => `<option value="${ag}" ${(rec?.agama_mapel || st.agama) === ag ? 'selected' : ''}>${ag}</option>`
        ).join('');

        const semInputs = [1, 2, 3, 4, 5, 6]
          .map(
            (sIdx) => `<td class="p-1 border border-slate-200 text-center">
            <input type="number" min="0" max="100" step="0.01" value="${rec?.[`sem${sIdx}`] ?? 0}" oninput="App.recalcKelas9Live()"
              class="k9-sem-${sIdx} w-12 text-center font-bold text-xs border border-slate-300 rounded-lg py-1 bg-white">
          </td>`
          )
          .join('');

        return `
        <tr data-murid-id="${st.id}" class="hover:bg-slate-50/70">
          <td class="py-2 px-2 text-center border border-slate-200 font-bold text-slate-500">${idx + 1}</td>
          <td class="py-2 px-3 border border-slate-200">
            <p class="font-extrabold text-slate-800">${this.esc(st.nama_murid)}</p>
            <span class="text-[10px] text-slate-400">${this.esc(st.nis_nisn || '-')}</span>
          </td>
          <td class="p-1.5 border border-slate-200 text-center">
            ${isAgama
              ? `<select class="k9-agama-select text-[11px] font-bold border border-slate-300 rounded-lg px-1.5 py-1 bg-amber-50">${agamaOpts}</select>`
              : `<span class="text-[11px] font-semibold text-slate-600">${this.esc(st.agama)}</span>`}
          </td>
          ${semInputs}
          <td class="py-2 px-2 text-center border border-slate-200 font-extrabold text-blue-900 bg-blue-50/60 k9-rr-cell">${this.fmtNum(rec?.rerata_rapor ?? 0)}</td>
          <td class="p-1 border border-slate-200 text-center">
            <input type="number" min="0" max="100" step="0.01" value="${rec?.us_tulis ?? 0}" oninput="App.recalcKelas9Live()"
              class="k9-us-tulis w-14 text-center font-bold text-xs border border-slate-300 rounded-lg py-1 bg-white">
          </td>
          <td class="p-1 border border-slate-200 text-center">
            <input type="number" min="0" max="100" step="0.01" value="${rec?.us_praktik ?? 0}" oninput="App.recalcKelas9Live()"
              class="k9-us-praktik w-14 text-center font-bold text-xs border border-slate-300 rounded-lg py-1 bg-white">
          </td>
          <td class="py-2 px-2 text-center border border-slate-200 font-extrabold text-emerald-900 bg-emerald-50/60 k9-rus-cell">${this.fmtNum(rec?.rerata_us ?? 0)}</td>
          <td class="py-2 px-2 text-center border border-slate-200 font-extrabold text-amber-950 bg-amber-50 k9-na-cell">${this.fmtNum(rec?.nilai_akhir ?? 0)}</td>
          <td class="py-2 px-2 text-center border border-slate-200">
            <button type="button" onclick="App.resetRowNilaiKelas9(${st.id})" title="Reset Nilai Siswa" class="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white text-[11px] font-bold transition">
              <i class="fa-solid fa-rotate-left"></i> Reset
            </button>
          </td>
        </tr>`;
      })
      .join('');

    this.recalcKelas9Live();
  },

  recalcKelas9Live() {
    this.updateK9FormulaBox();
    const bRapor = Number(document.getElementById('k9BobotRapor')?.value || 60);
    const bUs = Number(document.getElementById('k9BobotUs')?.value || 40);
    const bTulis = Number(document.getElementById('k9BobotUsTulis')?.value || 60);
    const bPraktik = Number(document.getElementById('k9BobotUsPraktik')?.value || 40);
    const totUs = bTulis + bPraktik > 0 ? bTulis + bPraktik : 100;
    const totNa = bRapor + bUs > 0 ? bRapor + bUs : 100;

    const rows = document.querySelectorAll('#tbodyKelas9 tr[data-murid-id]');
    let sRr = 0; let sRus = 0; let sNa = 0;

    rows.forEach((tr) => {
      let sumSem = 0;
      for (let i = 1; i <= 6; i++) {
        sumSem += Number(tr.querySelector(`.k9-sem-${i}`)?.value || 0);
      }
      const rr = this.round2(sumSem / 6);
      const usT = Number(tr.querySelector('.k9-us-tulis')?.value || 0);
      const usP = Number(tr.querySelector('.k9-us-praktik')?.value || 0);
      const rus = this.round2((usT * bTulis + usP * bPraktik) / totUs);
      const na = this.round2((rr * bRapor + rus * bUs) / totNa);

      tr.querySelector('.k9-rr-cell').textContent = this.fmtNum(rr);
      tr.querySelector('.k9-rus-cell').textContent = this.fmtNum(rus);
      tr.querySelector('.k9-na-cell').textContent = this.fmtNum(na);

      sRr += rr; sRus += rus; sNa += na;
    });

    const tfoot = document.getElementById('tfootKelas9');
    if (tfoot && rows.length) {
      const n = rows.length;
      tfoot.innerHTML = `
        <tr class="bg-slate-100 font-extrabold text-slate-800 border-t-2 border-slate-300">
          <td colspan="9" class="py-2.5 px-3 text-right">Rata-Rata Kelas:</td>
          <td class="py-2.5 px-2 text-center text-blue-900">${this.fmtNum(sRr / n)}</td>
          <td colspan="2"></td>
          <td class="py-2.5 px-2 text-center text-emerald-900">${this.fmtNum(sRus / n)}</td>
          <td class="py-2.5 px-2 text-center text-amber-950 bg-amber-100">${this.fmtNum(sNa / n)}</td>
          <td></td>
        </tr>`;
    }
  },

  async saveKonfigKelas9() {
    try {
      const res = await this.api('konfig_kelas9_save', {
        k9_bobot_rapor: Number(document.getElementById('k9BobotRapor').value || 60),
        k9_bobot_us: Number(document.getElementById('k9BobotUs').value || 40),
        k9_bobot_us_tulis: Number(document.getElementById('k9BobotUsTulis').value || 60),
        k9_bobot_us_praktik: Number(document.getElementById('k9BobotUsPraktik').value || 40),
      });
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  async saveAllNilaiKelas9() {
    const kode_kelas = document.getElementById('k9KelasSelect')?.value || '';
    const mapel_id = Number(document.getElementById('k9MapelSelect')?.value || 0);
    const rows = [];

    document.querySelectorAll('#tbodyKelas9 tr[data-murid-id]').forEach((tr) => {
      rows.push({
        murid_id: Number(tr.getAttribute('data-murid-id')),
        agama_mapel: tr.querySelector('.k9-agama-select')?.value || '',
        sem1: Number(tr.querySelector('.k9-sem-1')?.value || 0),
        sem2: Number(tr.querySelector('.k9-sem-2')?.value || 0),
        sem3: Number(tr.querySelector('.k9-sem-3')?.value || 0),
        sem4: Number(tr.querySelector('.k9-sem-4')?.value || 0),
        sem5: Number(tr.querySelector('.k9-sem-5')?.value || 0),
        sem6: Number(tr.querySelector('.k9-sem-6')?.value || 0),
        us_tulis: Number(tr.querySelector('.k9-us-tulis')?.value || 0),
        us_praktik: Number(tr.querySelector('.k9-us-praktik')?.value || 0),
      });
    });

    try {
      const res = await this.api('nilai_kelas9_bulk_save', {
        kode_kelas,
        mapel_id,
        k9_bobot_rapor: Number(document.getElementById('k9BobotRapor').value || 60),
        k9_bobot_us: Number(document.getElementById('k9BobotUs').value || 40),
        k9_bobot_us_tulis: Number(document.getElementById('k9BobotUsTulis').value || 60),
        k9_bobot_us_praktik: Number(document.getElementById('k9BobotUsPraktik').value || 40),
        rows,
      });
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  resetRowNilaiKelas9(muridId) {
    const mapelId = Number(document.getElementById('k9MapelSelect')?.value || 0);
    this.confirmDialog('Reset Nilai Siswa', 'Reset nilai Kelas IX siswa ini pada mapel aktif?', async () => {
      try {
        const res = await this.api('nilai_kelas9_reset_row', { murid_id: muridId, mapel_id: mapelId });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  resetAllNilaiKelas9() {
    const kodeKelas = document.getElementById('k9KelasSelect')?.value || '';
    const mapelId = Number(document.getElementById('k9MapelSelect')?.value || 0);
    this.confirmDialog('Reset Nilai 1 Kelas', `Reset seluruh nilai Kelas IX pada kelas ${kodeKelas} untuk mapel ini?`, async () => {
      try {
        const res = await this.api('nilai_kelas9_reset_all', { kode_kelas: kodeKelas, mapel_id: mapelId });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  exportKelas9Excel() {
    const kodeKelas = document.getElementById('k9KelasSelect')?.value || '';
    const rows = [];
    document.querySelectorAll('#tbodyKelas9 tr[data-murid-id]').forEach((tr, idx) => {
      const muridId = Number(tr.getAttribute('data-murid-id'));
      const st = this.state.murid.find((m) => Number(m.id) === muridId);
      rows.push({
        No: idx + 1,
        murid_id: muridId,
        'Nama Murid': st?.nama_murid || '',
        'Sem 1': Number(tr.querySelector('.k9-sem-1')?.value || 0),
        'Sem 2': Number(tr.querySelector('.k9-sem-2')?.value || 0),
        'Sem 3': Number(tr.querySelector('.k9-sem-3')?.value || 0),
        'Sem 4': Number(tr.querySelector('.k9-sem-4')?.value || 0),
        'Sem 5': Number(tr.querySelector('.k9-sem-5')?.value || 0),
        'Sem 6': Number(tr.querySelector('.k9-sem-6')?.value || 0),
        'Rerata Rapor': Number(tr.querySelector('.k9-rr-cell')?.textContent || 0),
        'US Tulis': Number(tr.querySelector('.k9-us-tulis')?.value || 0),
        'US Praktik': Number(tr.querySelector('.k9-us-praktik')?.value || 0),
        'Rerata US': Number(tr.querySelector('.k9-rus-cell')?.textContent || 0),
        'Nilai Akhir': Number(tr.querySelector('.k9-na-cell')?.textContent || 0),
      });
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Analisis Kelas IX');
    XLSX.writeFile(wb, `Analisis_Kelas_IX_${kodeKelas}.xlsx`);
  },

  importKelas9Excel(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        const trs = document.querySelectorAll('#tbodyKelas9 tr[data-murid-id]');
        let matched = 0;
        json.forEach((r) => {
          const nama = String(r['Nama Murid'] || r.nama_murid || '').trim().toLowerCase();
          const mid = Number(r.murid_id || 0);
          trs.forEach((tr) => {
            const trMid = Number(tr.getAttribute('data-murid-id'));
            const st = this.state.murid.find((m) => Number(m.id) === trMid);
            if ((mid && trMid === mid) || (nama && st && st.nama_murid.toLowerCase() === nama)) {
              for (let i = 1; i <= 6; i++) {
                if (r[`Sem ${i}`] !== undefined) tr.querySelector(`.k9-sem-${i}`).value = r[`Sem ${i}`];
              }
              if (r['US Tulis'] !== undefined) tr.querySelector('.k9-us-tulis').value = r['US Tulis'];
              if (r['US Praktik'] !== undefined) tr.querySelector('.k9-us-praktik').value = r['US Praktik'];
              matched++;
            }
          });
        });
        this.recalcKelas9Live();
        this.toast(`${matched} baris nilai Kelas IX dimuat. Klik "Simpan Nilai" untuk menyimpan.`);
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // ==================== 4B/4C/4D. SKNR, SKL & TRANSKRIP ====================
  onKelas9DocClassChange(docType) {
    const kelasSel = document.getElementById(`${docType}KelasSelect`);
    const muridSel = document.getElementById(`${docType}MuridSelect`);
    if (!kelasSel || !muridSel) return;
    const kodeKelas = kelasSel.value;
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const cur = muridSel.value;
    muridSel.innerHTML = students.map((m) => `<option value="${m.id}">${this.esc(m.nama_murid)}</option>`).join('');
    if (cur && students.some((m) => String(m.id) === String(cur))) muridSel.value = cur;

    if (docType === 'sknr') this.renderSknrView();
    if (docType === 'skl') this.onSklStudentChange();
    if (docType === 'transkrip') this.onTranskripStudentChange();
  },

  getSklMetaMap() {
    try { return JSON.parse(this.state.settings.skl_meta_map || '{}') || {}; } catch { return {}; }
  },

  getTranskripMetaMap() {
    try { return JSON.parse(this.state.settings.transkrip_meta_map || '{}') || {}; } catch { return {}; }
  },

  onSklStudentChange() {
    const mid = document.getElementById('sklMuridSelect')?.value;
    const st = this.state.murid.find((m) => String(m.id) === String(mid));
    const meta = this.getSklMetaMap()[mid] || {};
    const ttlDef = st ? [st.tempat_lahir, st.tanggal_lahir].filter(Boolean).join(', ') : '';
    document.getElementById('sklTtlSiswa').value = meta.ttl ?? ttlDef;
    document.getElementById('sklNoPeserta').value = meta.no_peserta ?? '';
    this.renderSklView();
  },

  onSklMetaInput() {
    const mid = document.getElementById('sklMuridSelect')?.value;
    if (mid) {
      const map = this.getSklMetaMap();
      map[mid] = {
        ttl: document.getElementById('sklTtlSiswa').value,
        no_peserta: document.getElementById('sklNoPeserta').value,
      };
      this.state.settings.skl_meta_map = JSON.stringify(map);
    }
    this.renderSklView();
  },

  onTranskripStudentChange() {
    const mid = document.getElementById('transkripMuridSelect')?.value;
    const st = this.state.murid.find((m) => String(m.id) === String(mid));
    const meta = this.getTranskripMetaMap()[mid] || {};
    const ttlDef = st ? [st.tempat_lahir, st.tanggal_lahir].filter(Boolean).join(', ') : '';
    document.getElementById('transkripTtlSiswa').value = meta.ttl ?? ttlDef;
    document.getElementById('transkripNomorIjazah').value = meta.no_ijazah ?? '';
    this.renderTranskripView();
  },

  onTranskripMetaInput() {
    const mid = document.getElementById('transkripMuridSelect')?.value;
    if (mid) {
      const map = this.getTranskripMetaMap();
      map[mid] = {
        ttl: document.getElementById('transkripTtlSiswa').value,
        no_ijazah: document.getElementById('transkripNomorIjazah').value,
      };
      this.state.settings.transkrip_meta_map = JSON.stringify(map);
    }
    this.renderTranskripView();
  },

  getStudentK9Summary(muridId) {
    const orderedMapel = [...this.state.mapel].sort((a, b) => a.no_urut - b.no_urut);
    let sum15 = 0; let cnt15 = 0;
    let sumAkhir = 0; let cntAkhir = 0;

    const rows = orderedMapel.map((m) => {
      const rec = this.state.nilai_kelas9.find(
        (k9) => Number(k9.murid_id) === Number(muridId) && Number(k9.mapel_id) === Number(m.id)
      );
      const s1 = Number(rec?.sem1 || 0);
      const s2 = Number(rec?.sem2 || 0);
      const s3 = Number(rec?.sem3 || 0);
      const s4 = Number(rec?.sem4 || 0);
      const s5 = Number(rec?.sem5 || 0);
      const r15 = this.round2((s1 + s2 + s3 + s4 + s5) / 5);
      const na = Number(rec?.nilai_akhir || 0);
      if (rec) {
        sum15 += r15; cnt15++;
        sumAkhir += na; cntAkhir++;
      }
      return { mapel: m, rec, s1, s2, s3, s4, s5, r15, na };
    });

    return {
      rows,
      avg15: cnt15 ? this.round2(sum15 / cnt15) : 0,
      avgAkhir: cntAkhir ? this.round2(sumAkhir / cntAkhir) : 0,
    };
  },

  renderSknrView() {
    const kodeKelas = document.getElementById('sknrKelasSelect')?.value || '';
    const selMid = document.getElementById('sknrMuridSelect')?.value || '';
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const tbody = document.getElementById('tbodySknrStudentList');

    tbody.innerHTML = students
      .map((st, idx) => {
        const sum = this.getStudentK9Summary(st.id);
        const active = String(st.id) === String(selMid);
        return `
        <tr onclick="App.selectSknrStudent(${st.id})" class="cursor-pointer ${active ? 'bg-blue-50 font-bold' : 'hover:bg-slate-50'}">
          <td class="py-2 px-2 text-center">${idx + 1}</td>
          <td class="py-2 px-2 font-bold text-slate-800">${this.esc(st.nama_murid)}</td>
          <td class="py-2 px-2 text-center font-extrabold text-blue-700">${this.fmtNum(sum.avg15)}</td>
          <td class="py-2 px-2 text-center"><span class="text-[11px] text-blue-600 font-bold">Pratinjau</span></td>
        </tr>`;
      })
      .join('');

    const student = students.find((m) => String(m.id) === String(selMid)) || students[0];
    document.getElementById('previewSknrBox').innerHTML = student
      ? this.buildSknrDocumentHtml(student)
      : '<p class="text-center text-slate-400 py-8">Pilih siswa Kelas IX untuk pratinjau SKNR.</p>';
  },

  selectSknrStudent(id) {
    document.getElementById('sknrMuridSelect').value = String(id);
    this.renderSknrView();
  },

  renderSklView() {
    const kodeKelas = document.getElementById('sklKelasSelect')?.value || '';
    const selMid = document.getElementById('sklMuridSelect')?.value || '';
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const tbody = document.getElementById('tbodySklStudentList');

    tbody.innerHTML = students
      .map((st, idx) => {
        const sum = this.getStudentK9Summary(st.id);
        const active = String(st.id) === String(selMid);
        const lulus = sum.avgAkhir >= 60;
        return `
        <tr onclick="App.selectSklStudent(${st.id})" class="cursor-pointer ${active ? 'bg-emerald-50 font-bold' : 'hover:bg-slate-50'}">
          <td class="py-2 px-2 text-center">${idx + 1}</td>
          <td class="py-2 px-2 font-bold text-slate-800">${this.esc(st.nama_murid)}</td>
          <td class="py-2 px-2 text-center font-extrabold text-emerald-700">${this.fmtNum(sum.avgAkhir)}</td>
          <td class="py-2 px-2 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${lulus ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${lulus ? 'LULUS' : 'PROSES'}</span></td>
          <td class="py-2 px-2 text-center"><span class="text-[11px] text-emerald-700 font-bold">Pratinjau</span></td>
        </tr>`;
      })
      .join('');

    const student = students.find((m) => String(m.id) === String(selMid)) || students[0];
    document.getElementById('previewSklBox').innerHTML = student
      ? this.buildSklDocumentHtml(student)
      : '<p class="text-center text-slate-400 py-8">Pilih siswa Kelas IX untuk pratinjau SKL.</p>';
  },

  selectSklStudent(id) {
    document.getElementById('sklMuridSelect').value = String(id);
    this.onSklStudentChange();
  },

  renderTranskripView() {
    const kodeKelas = document.getElementById('transkripKelasSelect')?.value || '';
    const selMid = document.getElementById('transkripMuridSelect')?.value || '';
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const tbody = document.getElementById('tbodyTranskripStudentList');

    tbody.innerHTML = students
      .map((st, idx) => {
        const sum = this.getStudentK9Summary(st.id);
        const active = String(st.id) === String(selMid);
        return `
        <tr onclick="App.selectTranskripStudent(${st.id})" class="cursor-pointer ${active ? 'bg-purple-50 font-bold' : 'hover:bg-slate-50'}">
          <td class="py-2 px-2 text-center">${idx + 1}</td>
          <td class="py-2 px-2 font-bold text-slate-800">${this.esc(st.nama_murid)}</td>
          <td class="py-2 px-2 text-center font-extrabold text-purple-700">${this.fmtNum(sum.avgAkhir)}</td>
          <td class="py-2 px-2 text-center"><span class="text-[11px] text-purple-700 font-bold">Pratinjau</span></td>
        </tr>`;
      })
      .join('');

    const student = students.find((m) => String(m.id) === String(selMid)) || students[0];
    document.getElementById('previewTranskripBox').innerHTML = student
      ? this.buildTranskripDocumentHtml(student)
      : '<p class="text-center text-slate-400 py-8">Pilih siswa Kelas IX untuk pratinjau Transkrip.</p>';
  },

  selectTranskripStudent(id) {
    document.getElementById('transkripMuridSelect').value = String(id);
    this.onTranskripStudentChange();
  },

  buildSknrDocumentHtml(student) {
    const s = this.state.settings;
    const sum = this.getStudentK9Summary(student.id);
    const noSurat = document.getElementById('sknrNomorSurat')?.value || '400.3.11/157/2026';
    const jabatan = document.getElementById('sknrJabatanKepsek')?.value || `Kepala ${s.kop_baris2_sekolah || 'SMP Negeri 1 Nusantara'}`;
    const titimangsa = document.getElementById('sknrTitimangsa')?.value || 'Nusantara, 2 Juni 2026';

    const rowsHtml = sum.rows
      .map((r, i) => `
      <tr>
        <td class="border border-slate-400 px-2 py-1 text-center">${i + 1}</td>
        <td class="border border-slate-400 px-2 py-1">${this.esc(r.mapel.nama_mapel)}</td>
        <td class="border border-slate-400 px-2 py-1 text-center">${this.fmtNum(r.s1)}</td>
        <td class="border border-slate-400 px-2 py-1 text-center">${this.fmtNum(r.s2)}</td>
        <td class="border border-slate-400 px-2 py-1 text-center">${this.fmtNum(r.s3)}</td>
        <td class="border border-slate-400 px-2 py-1 text-center">${this.fmtNum(r.s4)}</td>
        <td class="border border-slate-400 px-2 py-1 text-center">${this.fmtNum(r.s5)}</td>
        <td class="border border-slate-400 px-2 py-1 text-center font-bold">${this.fmtNum(r.r15)}</td>
      </tr>`)
      .join('');

    return `
      ${this.buildKopSuratHtml()}
      <div class="text-center my-3">
        <h3 class="font-extrabold text-sm underline uppercase">SURAT KETERANGAN NILAI RAPOR (SKNR)</h3>
        <p class="text-[11px]">Nomor: ${this.esc(noSurat)}</p>
      </div>
      <div class="text-[11px] space-y-1 mb-3">
        <p>Yang bertanda tangan di bawah ini, ${this.esc(jabatan)}, menerangkan bahwa:</p>
        <table class="w-full text-[11px] my-2">
          <tr><td class="w-40 py-0.5">Nama Peserta Didik</td><td class="w-3">:</td><td class="font-bold">${this.esc(student.nama_murid)}</td></tr>
          <tr><td class="py-0.5">NIS / NISN</td><td>:</td><td>${this.esc(student.nis_nisn || '-')}</td></tr>
          <tr><td class="py-0.5">Kelas</td><td>:</td><td>${this.esc(student.kode_kelas)}</td></tr>
        </table>
        <p>Memiliki catatan nilai rapor Semester 1 sampai dengan Semester 5 sebagai berikut:</p>
      </div>
      <table class="w-full border-collapse border border-slate-400 text-[11px]">
        <thead>
          <tr class="bg-slate-100 font-bold">
            <th class="border border-slate-400 px-2 py-1 w-8">No</th>
            <th class="border border-slate-400 px-2 py-1 text-left">Mata Pelajaran</th>
            <th class="border border-slate-400 px-2 py-1">Sem 1</th>
            <th class="border border-slate-400 px-2 py-1">Sem 2</th>
            <th class="border border-slate-400 px-2 py-1">Sem 3</th>
            <th class="border border-slate-400 px-2 py-1">Sem 4</th>
            <th class="border border-slate-400 px-2 py-1">Sem 5</th>
            <th class="border border-slate-400 px-2 py-1">Rerata</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr class="bg-slate-50 font-bold">
            <td colspan="7" class="border border-slate-400 px-2 py-1 text-right">Rata-Rata Keseluruhan Semester 1–5</td>
            <td class="border border-slate-400 px-2 py-1 text-center">${this.fmtNum(sum.avg15)}</td>
          </tr>
        </tfoot>
      </table>
      <div class="flex justify-end mt-6 text-[11px]">
        <div class="text-center w-64">
          <p>${this.esc(titimangsa)}</p>
          <p>${this.esc(jabatan)},</p>
          <div class="h-14"></div>
          <p class="font-bold underline">${this.esc(s.kepsek_nama || '-')}</p>
          <p>NIP. ${this.esc(s.kepsek_nip || '-')}</p>
        </div>
      </div>`;
  },

  buildSklDocumentHtml(student) {
    const s = this.state.settings;
    const sum = this.getStudentK9Summary(student.id);
    const meta = this.getSklMetaMap()[student.id] || {};
    const ttl = meta.ttl || [student.tempat_lahir, student.tanggal_lahir].filter(Boolean).join(', ') || '-';
    const noPeserta = meta.no_peserta || document.getElementById('sklNoPeserta')?.value || '-';
    const noSurat = document.getElementById('sklNomorSurat')?.value || '400.3.11.1/156/2026';
    const titimangsa = document.getElementById('sklTitimangsa')?.value || 'Nusantara, 2 Juni 2026';

    const rowsHtml = sum.rows
      .map((r, i) => `
      <tr>
        <td class="border border-slate-400 px-2 py-1 text-center">${i + 1}</td>
        <td class="border border-slate-400 px-2 py-1">${this.esc(r.mapel.nama_mapel)}</td>
        <td class="border border-slate-400 px-2 py-1 text-center font-bold">${this.fmtNum(r.na)}</td>
      </tr>`)
      .join('');

    return `
      ${this.buildKopSuratHtml()}
      <div class="text-center my-3">
        <h3 class="font-extrabold text-sm underline uppercase">SURAT KETERANGAN LULUS (SKL)</h3>
        <p class="text-[11px]">Nomor: ${this.esc(noSurat)}</p>
      </div>
      <div class="text-[11px] space-y-1.5 mb-3">
        <p>Kepala ${this.esc(s.kop_baris2_sekolah || 'SMP Negeri 1 Nusantara')} menerangkan dengan sesungguhnya bahwa:</p>
        <table class="w-full text-[11px] my-1.5">
          <tr><td class="w-44 py-0.5">Nama Peserta Didik</td><td class="w-3">:</td><td class="font-bold">${this.esc(student.nama_murid)}</td></tr>
          <tr><td class="py-0.5">Tempat, Tanggal Lahir</td><td>:</td><td>${this.esc(ttl)}</td></tr>
          <tr><td class="py-0.5">NIS / NISN</td><td>:</td><td>${this.esc(student.nis_nisn || '-')}</td></tr>
          <tr><td class="py-0.5">Nomor Peserta Ujian</td><td>:</td><td>${this.esc(noPeserta)}</td></tr>
        </table>
        <p class="text-center font-extrabold text-xs py-1.5 border border-slate-400 bg-slate-50 uppercase tracking-wider">DINYATAKAN: LULUS</p>
        <p>Dari Satuan Pendidikan dengan daftar Nilai Akhir (Analisis Kelas IX) sebagai berikut:</p>
      </div>
      <table class="w-full border-collapse border border-slate-400 text-[11px]">
        <thead>
          <tr class="bg-slate-100 font-bold">
            <th class="border border-slate-400 px-2 py-1 w-10">No</th>
            <th class="border border-slate-400 px-2 py-1 text-left">Mata Pelajaran</th>
            <th class="border border-slate-400 px-2 py-1 w-28">Nilai Akhir</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr class="bg-slate-50 font-bold">
            <td colspan="2" class="border border-slate-400 px-2 py-1 text-right">Rata-Rata Nilai Akhir</td>
            <td class="border border-slate-400 px-2 py-1 text-center">${this.fmtNum(sum.avgAkhir)}</td>
          </tr>
        </tfoot>
      </table>
      <div class="flex justify-end mt-6 text-[11px]">
        <div class="text-center w-64">
          <p>${this.esc(titimangsa)}</p>
          <p>Kepala Sekolah,</p>
          <div class="h-14"></div>
          <p class="font-bold underline">${this.esc(s.kepsek_nama || '-')}</p>
          <p>NIP. ${this.esc(s.kepsek_nip || '-')}</p>
        </div>
      </div>`;
  },

  buildTranskripDocumentHtml(student) {
    const s = this.state.settings;
    const sum = this.getStudentK9Summary(student.id);
    const meta = this.getTranskripMetaMap()[student.id] || {};
    const ttl = meta.ttl || [student.tempat_lahir, student.tanggal_lahir].filter(Boolean).join(', ') || '-';
    const noIjazah = meta.no_ijazah || document.getElementById('transkripNomorIjazah')?.value || '-';
    const noSurat = document.getElementById('transkripNomorSurat')?.value || '400.3.11.1/158.1/2026';
    const tglLulus = document.getElementById('transkripTanggalLulus')?.value || s.tanggal_kelulusan || '2 Juni 2026';
    const titimangsa = document.getElementById('transkripTitimangsa')?.value || 'Nusantara, 2 Juni 2026';

    const rowsHtml = sum.rows
      .map((r, i) => `
      <tr>
        <td class="border border-slate-400 px-2 py-1 text-center">${i + 1}</td>
        <td class="border border-slate-400 px-2 py-1">${this.esc(r.mapel.nama_mapel)}</td>
        <td class="border border-slate-400 px-2 py-1 text-center font-bold">${this.fmtNum(r.na)}</td>
      </tr>`)
      .join('');

    return `
      ${this.buildKopSuratHtml()}
      <div class="text-center my-3">
        <h3 class="font-extrabold text-sm underline uppercase">TRANSKRIP NILAI</h3>
        <p class="text-[11px]">Nomor: ${this.esc(noSurat)}</p>
      </div>
      <table class="w-full text-[11px] my-2">
        <tr><td class="w-44 py-0.5">Satuan Pendidikan</td><td class="w-3">:</td><td class="font-bold">${this.esc(s.kop_baris2_sekolah || 'SMP Negeri 1 Nusantara')}</td></tr>
        <tr><td class="py-0.5">NPSN</td><td>:</td><td>${this.esc(s.npsn || '-')}</td></tr>
        <tr><td class="py-0.5">Nama Lengkap</td><td>:</td><td class="font-bold">${this.esc(student.nama_murid)}</td></tr>
        <tr><td class="py-0.5">Tempat, Tanggal Lahir</td><td>:</td><td>${this.esc(ttl)}</td></tr>
        <tr><td class="py-0.5">NIS / NISN</td><td>:</td><td>${this.esc(student.nis_nisn || '-')}</td></tr>
        <tr><td class="py-0.5">Nomor Ijazah</td><td>:</td><td>${this.esc(noIjazah)}</td></tr>
        <tr><td class="py-0.5">Tanggal Kelulusan</td><td>:</td><td>${this.esc(tglLulus)}</td></tr>
      </table>
      <table class="w-full border-collapse border border-slate-400 text-[11px] mt-2">
        <thead>
          <tr class="bg-slate-100 font-bold">
            <th class="border border-slate-400 px-2 py-1 w-10">No</th>
            <th class="border border-slate-400 px-2 py-1 text-left">Mata Pelajaran</th>
            <th class="border border-slate-400 px-2 py-1 w-28">Nilai Akhir</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr class="bg-slate-50 font-bold">
            <td colspan="2" class="border border-slate-400 px-2 py-1 text-right">Rata-Rata Transkrip</td>
            <td class="border border-slate-400 px-2 py-1 text-center">${this.fmtNum(sum.avgAkhir)}</td>
          </tr>
        </tfoot>
      </table>
      <div class="flex justify-end mt-6 text-[11px]">
        <div class="text-center w-64">
          <p>${this.esc(titimangsa)}</p>
          <p>Kepala Sekolah,</p>
          <div class="h-14"></div>
          <p class="font-bold underline">${this.esc(s.kepsek_nama || '-')}</p>
          <p>NIP. ${this.esc(s.kepsek_nip || '-')}</p>
        </div>
      </div>`;
  },

  printDokumenKelas9(docType, mode) {
    const kodeKelas = document.getElementById(`${docType}KelasSelect`)?.value || '';
    const selMid = document.getElementById(`${docType}MuridSelect`)?.value || '';
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const targets = mode === 'all' ? students : students.filter((m) => String(m.id) === String(selMid));
    if (!targets.length) {
      this.toast('Tidak ada siswa untuk dicetak.', 'warning');
      return;
    }

    const htmlPages = targets.map((st) => {
      let content = '';
      if (docType === 'sknr') content = this.buildSknrDocumentHtml(st);
      if (docType === 'skl') content = this.buildSklDocumentHtml(st);
      if (docType === 'transkrip') content = this.buildTranskripDocumentHtml(st);
      return `<div class="print-page-break p-4">${content}</div>`;
    });

    document.getElementById('printArea').innerHTML = htmlPages.join('');
    window.print();
  },

  exportDokumenKelas9Excel(docType) {
    const kodeKelas = document.getElementById(`${docType}KelasSelect`)?.value || '';
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const orderedMapel = [...this.state.mapel].sort((a, b) => a.no_urut - b.no_urut);

    const rows = students.map((st, idx) => {
      const sum = this.getStudentK9Summary(st.id);
      const obj = { No: idx + 1, 'Nama Siswa': st.nama_murid, 'NIS / NISN': st.nis_nisn };
      orderedMapel.forEach((m, mi) => {
        const r = sum.rows[mi];
        obj[m.nama_mapel] = docType === 'sknr' ? r.r15 : r.na;
      });
      obj['Rata-Rata'] = docType === 'sknr' ? sum.avg15 : sum.avgAkhir;
      return obj;
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, docType.toUpperCase());
    XLSX.writeFile(wb, `Rekap_${docType.toUpperCase()}_${kodeKelas}.xlsx`);
  },

  exportTemplateDataSkl() {
    const kodeKelas = document.getElementById('sklKelasSelect')?.value || '';
    const meta = this.getSklMetaMap();
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const rows = students.map((st, idx) => ({
      No: idx + 1,
      murid_id: st.id,
      'Nama Siswa': st.nama_murid,
      'NIS / NISN': st.nis_nisn,
      'Tempat, Tgl Lahir': meta[st.id]?.ttl || [st.tempat_lahir, st.tanggal_lahir].filter(Boolean).join(', '),
      'Nomor Peserta Ujian': meta[st.id]?.no_peserta || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data SKL');
    XLSX.writeFile(wb, `Template_Data_SKL_${kodeKelas}.xlsx`);
  },

  importTemplateDataSkl(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        const map = this.getSklMetaMap();
        let cnt = 0;
        json.forEach((r) => {
          const mid = Number(r.murid_id || 0);
          if (mid) {
            map[mid] = {
              ttl: String(r['Tempat, Tgl Lahir'] || ''),
              no_peserta: String(r['Nomor Peserta Ujian'] || ''),
            };
            cnt++;
          }
        });
        await this.api('settings_save', { settings: { skl_meta_map: JSON.stringify(map) } });
        this.state.settings.skl_meta_map = JSON.stringify(map);
        this.onSklStudentChange();
        this.toast(`${cnt} data SKL berhasil diimpor!`);
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  exportTemplateDataTranskrip() {
    const kodeKelas = document.getElementById('transkripKelasSelect')?.value || '';
    const meta = this.getTranskripMetaMap();
    const students = this.state.murid.filter((m) => m.kode_kelas === kodeKelas);
    const rows = students.map((st, idx) => ({
      No: idx + 1,
      murid_id: st.id,
      'Nama Lengkap': st.nama_murid,
      'NIS / NISN': st.nis_nisn,
      'Tempat, Tanggal Lahir': meta[st.id]?.ttl || [st.tempat_lahir, st.tanggal_lahir].filter(Boolean).join(', '),
      'Nomor Ijazah': meta[st.id]?.no_ijazah || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data Transkrip');
    XLSX.writeFile(wb, `Template_Data_Transkrip_${kodeKelas}.xlsx`);
  },

  importTemplateDataTranskrip(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        const map = this.getTranskripMetaMap();
        let cnt = 0;
        json.forEach((r) => {
          const mid = Number(r.murid_id || 0);
          if (mid) {
            map[mid] = {
              ttl: String(r['Tempat, Tanggal Lahir'] || ''),
              no_ijazah: String(r['Nomor Ijazah'] || ''),
            };
            cnt++;
          }
        });
        await this.api('settings_save', { settings: { transkrip_meta_map: JSON.stringify(map) } });
        this.state.settings.transkrip_meta_map = JSON.stringify(map);
        this.onTranskripStudentChange();
        this.toast(`${cnt} data Transkrip berhasil diimpor!`);
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // ==================== 5. PENGATURAN, KOP SURAT, KALENDER, BACKUP, LOCAL DB ====================
  SETTING_FIELDS: [
    'sistem_hari_sekolah', 'kop_baris1_pemda', 'kop_baris2_sekolah', 'kop_baris3_alamat',
    'telepon', 'kode_pos', 'email', 'website', 'npsn', 'nss', 'akreditasi',
    'jenjang_pendidikan', 'status_sekolah', 'alamat_jalan', 'kelurahan', 'kecamatan',
    'kabupaten', 'provinsi', 'kepsek_nama', 'kepsek_nip', 'titimangsa_kota',
    'titimangsa_tanggal', 'tanggal_kelulusan', 'tahun_ajaran', 'semester',
  ],

  populateSettingsForm() {
    const s = this.state.settings;
    this.SETTING_FIELDS.forEach((k) => {
      const el = document.getElementById(`set_${k}`);
      if (el && s[k] !== undefined) el.value = s[k];
    });
    this.renderLogoPreviewBoxes();
    this.updateKopPreview();
  },

  renderLogoPreviewBoxes() {
    const s = this.state.settings;
    const boxPemda = document.getElementById('previewBoxLogoPemda');
    const boxSekolah = document.getElementById('previewBoxLogoSekolah');
    if (boxPemda) {
      boxPemda.innerHTML = s.logo_pemda
        ? `<img src="${this.esc(s.logo_pemda)}" class="w-full h-full object-contain">`
        : '<i class="fa-solid fa-landmark text-2xl text-slate-300"></i>';
    }
    if (boxSekolah) {
      boxSekolah.innerHTML = s.logo_sekolah
        ? `<img src="${this.esc(s.logo_sekolah)}" class="w-full h-full object-contain">`
        : '<i class="fa-solid fa-school text-2xl text-slate-300"></i>';
    }
  },

  handleLogoUpload(event, key) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.state.settings[key] = reader.result;
      this.renderLogoPreviewBoxes();
      this.updateKopPreview();
    };
    reader.readAsDataURL(file);
  },

  clearLogo(key) {
    this.state.settings[key] = '';
    this.renderLogoPreviewBoxes();
    this.updateKopPreview();
  },

  buildKopSuratHtml(fromForm = false) {
    const s = this.state.settings;
    const get = (id, key, def = '') => {
      if (fromForm) {
        const el = document.getElementById(id);
        if (el) return el.value;
      }
      return s[key] ?? def;
    };

    const baris1 = get('set_kop_baris1_pemda', 'kop_baris1_pemda', 'PEMERINTAH KABUPATEN NUSANTARA DINAS PENDIDIKAN');
    const baris2 = get('set_kop_baris2_sekolah', 'kop_baris2_sekolah', 'SMP NEGERI 1 NUSANTARA');
    const baris3 = get('set_kop_baris3_alamat', 'kop_baris3_alamat', 'Jl. Pendidikan No. 45, Kec. Nusantara Pusat');
    const telp = get('set_telepon', 'telepon', '');
    const kp = get('set_kode_pos', 'kode_pos', '');
    const email = get('set_email', 'email', '');
    const web = get('set_website', 'website', '');

    const kontakParts = [
      telp ? `Telp. ${telp}` : '',
      kp ? `Kode Pos ${kp}` : '',
      email ? `Email: ${email}` : '',
      web ? `Web: ${web}` : '',
    ].filter(Boolean).join(' • ');

    const logoKiri = s.logo_pemda ? `<img src="${this.esc(s.logo_pemda)}" class="w-16 h-16 object-contain">` : '<div class="w-14"></div>';
    const logoKanan = s.logo_sekolah ? `<img src="${this.esc(s.logo_sekolah)}" class="w-16 h-16 object-contain">` : '<div class="w-14"></div>';

    return `
      <div class="flex items-center justify-between gap-4 pb-2.5 border-b-4 border-double border-slate-900">
        <div class="shrink-0">${logoKiri}</div>
        <div class="text-center flex-1 leading-tight">
          <p class="text-xs font-bold uppercase tracking-wide whitespace-pre-line">${this.esc(baris1)}</p>
          <p class="text-base font-extrabold uppercase tracking-wider mt-0.5">${this.esc(baris2)}</p>
          <p class="text-[11px] text-slate-700 mt-0.5">${this.esc(baris3)}</p>
          ${kontakParts ? `<p class="text-[10px] text-slate-600">${this.esc(kontakParts)}</p>` : ''}
        </div>
        <div class="shrink-0">${logoKanan}</div>
      </div>`;
  },

  updateKopPreview() {
    const preview = document.getElementById('liveKopSuratPreview');
    if (preview) preview.innerHTML = this.buildKopSuratHtml(true);
    const badge = document.getElementById('previewHariSekolahBadge');
    const hari = document.getElementById('set_sistem_hari_sekolah')?.value || '5 Hari Kerja';
    if (badge) badge.textContent = hari.split('(')[0].trim();
  },

  async saveSettings(e) {
    e.preventDefault();
    const settings = {
      logo_pemda: this.state.settings.logo_pemda || '',
      logo_sekolah: this.state.settings.logo_sekolah || '',
    };
    this.SETTING_FIELDS.forEach((k) => {
      const el = document.getElementById(`set_${k}`);
      if (el) settings[k] = el.value;
    });
    try {
      const res = await this.api('settings_save', { settings });
      this.toast(res.message);
      await this.loadAllData();
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  getKalenderList() {
    try {
      const arr = JSON.parse(this.state.settings.kalender_akademik || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  },

  renderKalenderAkademik() {
    const container = document.getElementById('kalenderAkademikList');
    if (!container) return;
    const list = this.getKalenderList();
    if (!list.length) {
      container.innerHTML = '<div class="px-6 py-5 text-xs text-slate-400">Belum ada data kalender akademik.</div>';
      return;
    }

    container.innerHTML = list
      .map((item) => `
      <div class="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl ${item.is_active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'} flex items-center justify-center">
            <i class="fa-solid fa-calendar-days"></i>
          </div>
          <div>
            <p class="text-sm font-extrabold text-slate-900">TA ${this.esc(item.tahun_ajaran)} • Semester ${this.esc(item.semester)}</p>
            <div class="flex items-center gap-2 mt-0.5">
              ${item.is_active ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">AKTIF</span>' : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">Arsip</span>'}
              ${item.is_locked ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold"><i class="fa-solid fa-lock mr-1"></i>Terkunci</span>' : ''}
            </div>
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${!item.is_active ? `<button type="button" onclick="App.activateKalender(${item.id})" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-xs font-bold transition">Aktifkan</button>` : ''}
          <button type="button" onclick="App.toggleLockKalender(${item.id})" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition">${item.is_locked ? 'Buka Kunci' : 'Kunci'}</button>
          <button type="button" onclick="App.deleteKalender(${item.id})" class="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-600 text-red-600 hover:text-white text-xs font-bold transition"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>`)
      .join('');
  },

  async saveKalenderList(list, activeItem = null) {
    const settings = { kalender_akademik: JSON.stringify(list) };
    if (activeItem) {
      settings.tahun_ajaran = activeItem.tahun_ajaran;
      settings.semester = activeItem.semester;
    }
    const res = await this.api('settings_save', { settings });
    this.toast(res.message);
    await this.loadAllData();
  },

  async addKalenderAkademik() {
    const ta = document.getElementById('newKalenderTaInput')?.value.trim();
    const sem = document.getElementById('newKalenderSemesterSelect')?.value || 'Ganjil';
    if (!ta) return this.toast('Tahun ajaran wajib diisi.', 'warning');
    const list = this.getKalenderList();
    const nextId = list.reduce((m, x) => Math.max(m, Number(x.id || 0)), 0) + 1;
    list.unshift({ id: nextId, tahun_ajaran: ta, semester: sem, is_active: false, is_locked: false });
    try {
      await this.saveKalenderList(list);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  async activateKalender(id) {
    const list = this.getKalenderList().map((x) => ({ ...x, is_active: Number(x.id) === Number(id) }));
    const active = list.find((x) => x.is_active);
    try {
      await this.saveKalenderList(list, active);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  async toggleLockKalender(id) {
    const list = this.getKalenderList().map((x) => (Number(x.id) === Number(id) ? { ...x, is_locked: !x.is_locked } : x));
    try {
      await this.saveKalenderList(list);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  async deleteKalender(id) {
    const list = this.getKalenderList().filter((x) => Number(x.id) !== Number(id));
    try {
      await this.saveKalenderList(list);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  downloadBackupJSON() {
    const payload = {
      exported_at: new Date().toISOString(),
      settings: this.state.settings,
      kelas: this.state.kelas,
      mapel: this.state.mapel,
      guru: this.state.guru,
      murid: this.state.murid,
      konfigurasi_sumatif: this.state.konfigurasi_sumatif,
      nilai_sumatif: this.state.nilai_sumatif,
      nilai_kelas9: this.state.nilai_kelas9,
    };
    const tag = new Date().toISOString().slice(0, 10);
    this.downloadFile(`backup_penilaian_${tag}.json`, JSON.stringify(payload, null, 2), 'application/json');
    this.toast('Backup JSON berhasil diunduh.');
  },

  async downloadBackupSQL() {
    try {
      const res = await this.api('backup_sql');
      this.downloadFile(res.filename, res.sql, 'application/sql');
      this.toast('Backup SQL berhasil diunduh.');
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  restoreFromJSON(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const backup_data = JSON.parse(e.target.result);
        const res = await this.api('restore_json', { backup_data });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsText(file);
  },

  restoreFromSQL(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const res = await this.api('restore_sql', { sql_content: e.target.result });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsText(file);
  },

  async loadLocalDbStatus() {
    if (!this.state.user || this.state.user.role !== 'admin') return;
    try {
      const res = await this.api('local_db_status');
      this.renderLocalDbPanel(res.status);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  renderLocalDbPanel(status) {
    if (!status) return;
    this.state.localDbStatus = status;
    document.getElementById('localDbFolderPath').textContent = status.base_dir || 'database_lokal/';
    document.getElementById('localDbLastSync').textContent = `${status.last_updated_at || '-'} (${status.driver || 'memory'})`;
    document.getElementById('localDbTotalChanges').textContent = `${status.total_changes || 0} perubahan`;
    document.getElementById('localDbTotalSizeBadge').textContent = this.formatBytes(status.total_size_bytes || 0);

    document.getElementById('tbodyLocalDbTables').innerHTML = (status.files || [])
      .map((f) => `
      <tr>
        <td class="py-2 px-3 font-mono font-bold text-slate-700">${this.esc(f.file)}</td>
        <td class="py-2 px-3 text-center font-bold">${f.rows}</td>
        <td class="py-2 px-3 text-right text-slate-500">${this.formatBytes(f.size_bytes)}</td>
      </tr>`)
      .join('');

    document.getElementById('localDbChangelogList').innerHTML = (status.changelog || []).length
      ? status.changelog
          .map((c) => `
        <div class="px-3 py-2 flex items-start justify-between gap-2">
          <div>
            <p class="font-bold text-slate-800">${this.esc(c.description)}</p>
            <span class="text-[10px] text-slate-400">${this.esc(c.actor)} • ${this.esc(c.timestamp)}</span>
          </div>
          <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-mono">${this.esc(c.action)}</span>
        </div>`)
          .join('')
      : '<div class="p-4 text-center text-slate-400">Belum ada riwayat perubahan.</div>';

    document.getElementById('localDbSnapshotsList').innerHTML = (status.snapshots || []).length
      ? status.snapshots
          .map((s) => `
        <div class="px-4 py-2.5 flex items-center justify-between gap-2">
          <div>
            <p class="font-mono font-bold text-slate-800">${this.esc(s.snapshot_name)}</p>
            <span class="text-[10px] text-slate-400">${this.esc(s.created_at)} • ${this.esc(s.actor)}</span>
          </div>
          <button type="button" onclick="App.restoreLocalDbSnapshot('${this.esc(s.snapshot_name)}')" class="px-3 py-1 rounded-lg bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white font-bold text-[11px] transition">
            Pulihkan Snapshot
          </button>
        </div>`)
          .join('')
      : '<div class="p-4 text-center text-slate-400">Belum ada snapshot tersimpan. Klik "Buat Snapshot Folder" untuk membuat titik pemulihan.</div>';
  },

  async syncLocalDbNow() {
    try {
      const res = await this.api('local_db_sync_now', {});
      this.renderLocalDbPanel(res.status);
      this.toast(res.message);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  async createLocalDbSnapshot() {
    try {
      const res = await this.api('local_db_create_snapshot', { label: 'manual' });
      this.renderLocalDbPanel(res.status);
      this.toast(res.message);
    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  restoreFromLocalFolder() {
    this.confirmDialog('Pulihkan dari Folder Lokal', 'Pulihkan database aktif dari snapshot folder database_lokal/?', async () => {
      try {
        const res = await this.api('local_db_restore_from_folder', {});
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },

  restoreLocalDbSnapshot(name) {
    this.confirmDialog('Pulihkan Snapshot', `Pulihkan database dari snapshot "${name}"?`, async () => {
      try {
        const res = await this.api('local_db_restore_snapshot', { snapshot_name: name });
        this.toast(res.message);
        await this.loadAllData();
      } catch (err) {
        this.toast(err.message, 'error');
      }
    });
  },
};

window.App = App;
document.addEventListener('DOMContentLoaded', () => App.init());
