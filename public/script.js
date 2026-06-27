
/* =======================================================
   My Drive - Frontend Script
   Semua karakter non-ASCII dihilangkan dari file ini.
   ======================================================= */

var state = {
  token: localStorage.getItem('mdToken') || null,
  user: null,
  currentFolderId: '',
  folderStack: [],
  viewMode: 'grid',
  filesCache: [],
  foldersCache: [],
  pdfImages: [],
  shareCurrentFileId: null,
  viewDataCache: {}
};

// API endpoint mapping
var API_ENDPOINTS = {
  // Auth
  loginUser: '/api/auth',
  registerUser: '/api/auth',
  logoutUser: '/api/auth',
  checkSession: '/api/auth',
  requestPasswordReset: '/api/auth',
  resetPassword: '/api/auth',
  updateProfile: '/api/auth',
  changePassword: '/api/auth',
  getUserPhoto: '/api/auth',
  uploadProfilePhoto: '/api/auth',
  // Drive
  createFolder: '/api/drive',
  renameFolder: '/api/drive',
  deleteFolder: '/api/drive',
  listFolders: '/api/drive',
  uploadFile: '/api/drive',
  listFiles: '/api/drive',
  searchFiles: '/api/drive',
  getFavoriteFiles: '/api/drive',
  renameFile: '/api/drive',
  deleteFile: '/api/drive',
  moveFile: '/api/drive',
  toggleFavorite: '/api/drive',
  getFileContent: '/api/drive',
  generateShareLink: '/api/drive',
  getSharedFileInfo: '/api/drive',
  getSharedFileContent: '/api/drive',
  getDashboardStats: '/api/drive',
  getActivityLog: '/api/drive',
  // Trash
  listTrash: '/api/trash',
  listTrashFolders: '/api/trash',
  restoreFromTrash: '/api/trash',
  deletePermanent: '/api/trash',
  emptyTrash: '/api/trash',
  restoreFolderFromTrash: '/api/trash',
  deleteFolderPermanent: '/api/trash',
  listFilesInTrashFolder: '/api/trash',
  getStorageInfo: '/api/trash',
  // PDF
  imagesToPdf: '/api/pdf'
};

function gsRun(fnName) {
  var args = Array.prototype.slice.call(arguments, 1);
  var endpoint = API_ENDPOINTS[fnName] || '/api/drive';
  
  // Build request body based on function signature
  var body = { action: fnName };
  
  // Map positional args to named params based on function name
  var argMap = {
    loginUser:            function(a){ return a[0] || {}; },
    registerUser:         function(a){ return a[0] || {}; },
    logoutUser:           function(a){ return { token: a[0] }; },
    checkSession:         function(a){ return { token: a[0] }; },
    requestPasswordReset: function(a){ return { email: a[0] }; },
    resetPassword:        function(a){ return a[0] || {}; },
    updateProfile:        function(a){ return { token: a[0], ...(a[1]||{}) }; },
    changePassword:       function(a){ return { token: a[0], ...(a[1]||{}) }; },
    getUserPhoto:         function(a){ return { token: a[0] }; },
    uploadProfilePhoto:   function(a){ return { token: a[0], base64Data: a[1], mimeType: a[2] }; },
    createFolder:         function(a){ return { token: a[0], nama: a[1], parentId: a[2] }; },
    renameFolder:         function(a){ return { token: a[0], folderId: a[1], namaBaru: a[2] }; },
    deleteFolder:         function(a){ return { token: a[0], folderId: a[1] }; },
    listFolders:          function(a){ return { token: a[0], parentId: a[1] }; },
    uploadFile:           function(a){ return { token: a[0], ...(a[1]||{}) }; },
    listFiles:            function(a){ return { token: a[0], folderId: a[1] }; },
    searchFiles:          function(a){ return { token: a[0], keyword: a[1] }; },
    getFavoriteFiles:     function(a){ return { token: a[0] }; },
    renameFile:           function(a){ return { token: a[0], fileId: a[1], namaBaru: a[2] }; },
    deleteFile:           function(a){ return { token: a[0], fileId: a[1] }; },
    moveFile:             function(a){ return { token: a[0], fileId: a[1], folderIdTujuan: a[2] }; },
    toggleFavorite:       function(a){ return { token: a[0], fileId: a[1] }; },
    getFileContent:       function(a){ return { token: a[0], fileId: a[1] }; },
    generateShareLink:    function(a){ return { token: a[0], fileId: a[1], options: a[2] }; },
    getSharedFileInfo:    function(a){ return { shareToken: a[0], password: a[1] }; },
    getSharedFileContent: function(a){ return { shareToken: a[0], password: a[1] }; },
    getDashboardStats:    function(a){ return { token: a[0] }; },
    getActivityLog:       function(a){ return { token: a[0] }; },
    listTrash:            function(a){ return { token: a[0] }; },
    listTrashFolders:     function(a){ return { token: a[0] }; },
    restoreFromTrash:     function(a){ return { token: a[0], fileId: a[1] }; },
    deletePermanent:      function(a){ return { token: a[0], fileId: a[1] }; },
    emptyTrash:           function(a){ return { token: a[0] }; },
    restoreFolderFromTrash: function(a){ return { token: a[0], folderId: a[1] }; },
    deleteFolderPermanent:  function(a){ return { token: a[0], folderId: a[1] }; },
    listFilesInTrashFolder: function(a){ return { token: a[0], folderId: a[1] }; },
    getStorageInfo:       function(a){ return { token: a[0] }; },
    imagesToPdf:          function(a){ return { token: a[0], ...(a[1]||{}) }; }
  };
  
  var params = argMap[fnName] ? argMap[fnName](args) : {};
  Object.assign(body, params);
  
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).then(function(r) { return r.json(); });
}

function showLoading(show) {
  document.getElementById('loadingOverlay').classList.toggle('d-none', !show);
}

function toast(icon, title) {
  Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2500, timerProgressBar: true })
    .fire({ icon: icon, title: title });
}

function fmtSize(bytes) {
  bytes = Number(bytes) || 0;
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function fmtDate(iso) {
  if (!iso) return '-';
  var d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function fileToBase64(file) {
  return new Promise(function(resolve, reject) {
    var r = new FileReader();
    r.onload = function() { resolve(r.result.split(',')[1]); };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function iconForMime(mime, isFolder) {
  if (isFolder) return 'bi-folder-fill folder-icon';
  if (!mime) return 'bi-file-earmark-fill';
  if (mime === 'application/pdf') return 'bi-file-earmark-pdf-fill';
  if (mime.indexOf('image/') === 0) return 'bi-file-earmark-image-fill';
  return 'bi-file-earmark-fill';
}

function escHtml(s) {
  return String(s || '').replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function debounce(fn, ms) {
  var t;
  return function() {
    var args = arguments;
    clearTimeout(t);
    t = setTimeout(function() { fn.apply(null, args); }, ms);
  };
}

/* ---- INIT ---- */

document.addEventListener('DOMContentLoaded', function() {
  bindAuthEvents();
  bindAppEvents();
  bindModalEvents();
  bindPdfEvents();

  if (window.SHARE_TOKEN) {
    initPublicShare(window.SHARE_TOKEN);
    return;
  }

  if (state.token) {
    showLoading(true);
    google.script.run
      .withSuccessHandler(function(res) {
        showLoading(false);
        if (res && res.success) { state.user = res.user; enterApp(); }
        else { localStorage.removeItem('mdToken'); showAuthScreen(); }
      })
      .withFailureHandler(function() { showLoading(false); showAuthScreen(); })
      .checkSession(state.token);
  } else {
    showAuthScreen();
  }
});

function showAuthScreen() {
  document.getElementById('authScreen').classList.remove('d-none');
  document.getElementById('appScreen').classList.add('d-none');
}

/* ---- AUTH EVENTS ---- */

function bindAuthEvents() {
  document.getElementById('toggleLoginPass').addEventListener('click', function() {
    var inp  = document.getElementById('loginPassword');
    var icon = this.querySelector('i');
    if (inp.type === 'password') { inp.type = 'text';     icon.className = 'bi bi-eye-slash'; }
    else                         { inp.type = 'password'; icon.className = 'bi bi-eye'; }
  });

  function switchForm(id) {
    ['loginForm','registerForm','forgotForm','resetForm'].forEach(function(f) {
      document.getElementById(f).classList.toggle('d-none', f !== id);
    });
  }

  document.getElementById('goRegister').addEventListener('click',      function() { switchForm('registerForm'); });
  document.getElementById('goLoginFromReg').addEventListener('click',  function() { switchForm('loginForm'); });
  document.getElementById('goForgot').addEventListener('click',        function() { switchForm('forgotForm'); });
  document.getElementById('goLoginFromForgot').addEventListener('click', function() { switchForm('loginForm'); });
  document.getElementById('goLoginFromReset').addEventListener('click',  function() { switchForm('loginForm'); });

  document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showLoading(true);
    gsRun('loginUser', {
      email:    document.getElementById('loginEmail').value,
      password: document.getElementById('loginPassword').value,
      remember: document.getElementById('loginRemember').checked
    }).then(function(res) {
      showLoading(false);
      if (res && res.success) {
        state.token = res.token;
        state.user  = res.user;
        localStorage.setItem('mdToken', res.token);
        showLoginToast(res.user.nama, function() { enterApp(); });
      } else {
        toast('error', (res && res.message) || 'Login gagal.');
      }
    }).catch(function(err) { showLoading(false); toast('error', String(err)); });
  });

  document.getElementById('registerForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showLoading(true);
    gsRun('registerUser', {
      nama:            document.getElementById('regNama').value,
      email:           document.getElementById('regEmail').value,
      password:        document.getElementById('regPassword').value,
      confirmPassword: document.getElementById('regConfirm').value
    }).then(function(res) {
      showLoading(false);
      if (res && res.success) { toast('success', res.message); switchForm('loginForm'); }
      else toast('error', (res && res.message) || 'Registrasi gagal.');
    }).catch(function(err) { showLoading(false); toast('error', String(err)); });
  });

  document.getElementById('forgotForm').addEventListener('submit', function(e) {
    e.preventDefault();
    var email = document.getElementById('forgotEmail').value;
    showLoading(true);
    gsRun('requestPasswordReset', email).then(function(res) {
      showLoading(false);
      toast('info', (res && res.message) || 'Kode dikirim.');
      document.getElementById('resetEmail').value = email;
      switchForm('resetForm');
    }).catch(function(err) { showLoading(false); toast('error', String(err)); });
  });

  document.getElementById('resetForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showLoading(true);
    gsRun('resetPassword', {
      email:       document.getElementById('resetEmail').value,
      code:        document.getElementById('resetCode').value,
      newPassword: document.getElementById('resetNewPassword').value
    }).then(function(res) {
      showLoading(false);
      if (res && res.success) { toast('success', res.message); switchForm('loginForm'); }
      else toast('error', (res && res.message) || 'Reset gagal.');
    }).catch(function(err) { showLoading(false); toast('error', String(err)); });
  });
}

function showLoginToast(nama, onDone) {
  var overlay = document.createElement('div');
  overlay.id  = 'loginOverlay';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;' +
    'background:rgba(15,23,42,0.45);backdrop-filter:blur(6px);' +
    'opacity:0;transition:opacity .25s ease;';

  var box = document.createElement('div');
  box.style.cssText =
    'background:#fff;border-radius:16px;padding:32px 40px;text-align:center;' +
    'box-shadow:0 20px 60px rgba(0,0,0,0.2);' +
    'transform:scale(.88);transition:transform .3s cubic-bezier(.34,1.56,.64,1);';
  box.innerHTML =
    '<div style="width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#2563EB,#60A5FA);' +
    'display:flex;align-items:center;justify-content:center;margin:0 auto 14px;' +
    'box-shadow:0 6px 20px rgba(37,99,235,0.35);">' +
      '<svg width="26" height="26" fill="none" viewBox="0 0 24 24" stroke="#fff" stroke-width="2.2">' +
        '<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/>' +
      '</svg>' +
    '</div>' +
    '<p style="font-family:Poppins,sans-serif;font-weight:700;font-size:1.05rem;color:#1F2937;margin:0 0 4px;">Selamat datang, ' + escHtml(nama.split(' ')[0]) + '!</p>' +
    '<p style="font-size:.82rem;color:#6B7280;margin:0;">Login berhasil. Memuat aplikasi...</p>';

  overlay.appendChild(box);
  document.body.appendChild(overlay);

  requestAnimationFrame(function() {
    overlay.style.opacity = '1';
    box.style.transform   = 'scale(1)';
  });

  setTimeout(function() {
    overlay.style.opacity    = '0';
    box.style.transform      = 'scale(.92)';
    overlay.style.transition = 'opacity .3s ease';
    setTimeout(function() {
      overlay.remove();
      onDone();
    }, 300);
  }, 1400);
}

function enterApp() {
  // Fade out auth screen
  var auth = document.getElementById('authScreen');
  auth.style.transition = 'opacity .3s ease';
  auth.style.opacity    = '0';
  setTimeout(function() {
    auth.style.opacity = '';
    auth.style.transition = '';
    auth.classList.add('d-none');

    // Fade in app screen
    var app = document.getElementById('appScreen');
    app.style.opacity = '0';
    app.classList.remove('d-none');
    document.getElementById('topbarName').textContent = state.user.nama;
    var placeholderUrl = 'https://ui-avatars.com/api/?background=2563EB&color=fff&name=' + encodeURIComponent(state.user.nama);
    document.getElementById('topbarAvatar').src = placeholderUrl;
    if (state.user.foto) {
      gsRun('getUserPhoto', state.token).then(function(res) {
        if (res && res.success) {
          document.getElementById('topbarAvatar').src = 'data:' + res.mimeType + ';base64,' + res.base64;
        }
      }).catch(function() {});
    }
    var searchBox = document.querySelector('.search-box');
    if (searchBox) searchBox.style.visibility = 'hidden';
    loadDashboard();

    setTimeout(function() {
      app.style.transition = 'opacity .4s ease';
      app.style.opacity    = '1';
      setTimeout(function() { app.style.transition = ''; }, 450);
    }, 20);
  }, 320);
}

function doLogout() {
  // Tampilkan notif + animasi fade out
  showLogoutToast(function() {
    gsRun('logoutUser', state.token).catch(function() {}).finally(function() {
      localStorage.removeItem('mdToken');
      state.token = null;
      state.user  = null;
      // Fade out app screen
      var app = document.getElementById('appScreen');
      app.style.transition = 'opacity .4s ease';
      app.style.opacity    = '0';
      setTimeout(function() {
        app.style.opacity = '';
        app.style.transition = '';
        app.classList.add('d-none');
        // Reset & tampil auth dengan fade in
        document.getElementById('loginEmail').value    = '';
        document.getElementById('loginPassword').value = '';
        ['loginForm','registerForm','forgotForm','resetForm'].forEach(function(f) {
          document.getElementById(f).classList.toggle('d-none', f !== 'loginForm');
        });
        var auth = document.getElementById('authScreen');
        auth.style.opacity = '0';
        auth.classList.remove('d-none');
        setTimeout(function() {
          auth.style.transition = 'opacity .35s ease';
          auth.style.opacity    = '1';
          setTimeout(function() { auth.style.transition = ''; }, 400);
        }, 20);
      }, 420);
    });
  });
}

function showLogoutToast(onDone) {
  // Buat overlay notif keluar
  var overlay = document.createElement('div');
  overlay.id  = 'logoutOverlay';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;' +
    'background:rgba(15,23,42,0.45);backdrop-filter:blur(6px);' +
    'opacity:0;transition:opacity .25s ease;';

  var box = document.createElement('div');
  box.style.cssText =
    'background:#fff;border-radius:16px;padding:32px 40px;text-align:center;' +
    'box-shadow:0 20px 60px rgba(0,0,0,0.2);' +
    'transform:scale(.88);transition:transform .3s cubic-bezier(.34,1.56,.64,1);';
  box.innerHTML =
    '<div style="width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#EF4444,#F87171);' +
    'display:flex;align-items:center;justify-content:center;margin:0 auto 14px;' +
    'box-shadow:0 6px 20px rgba(239,68,68,0.35);">' +
      '<svg width="26" height="26" fill="none" viewBox="0 0 24 24" stroke="#fff" stroke-width="2.2">' +
        '<path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h6a2 2 0 012 2v1"/>' +
      '</svg>' +
    '</div>' +
    '<p style="font-family:Poppins,sans-serif;font-weight:700;font-size:1.05rem;color:#1F2937;margin:0 0 4px;">Anda telah keluar</p>' +
    '<p style="font-size:.82rem;color:#6B7280;margin:0;">Mengarahkan ke halaman login...</p>';

  overlay.appendChild(box);
  document.body.appendChild(overlay);

  // Animasi masuk
  requestAnimationFrame(function() {
    overlay.style.opacity = '1';
    box.style.transform   = 'scale(1)';
  });

  // Setelah 1.4 detik, jalankan logout
  setTimeout(function() {
    overlay.style.opacity   = '0';
    box.style.transform     = 'scale(.92)';
    overlay.style.transition = 'opacity .3s ease';
    setTimeout(function() {
      overlay.remove();
      onDone();
    }, 300);
  }, 1400);
}

/* ---- APP EVENTS ---- */

function bindAppEvents() {
  document.getElementById('btnLogout').addEventListener('click',  function(e) { e.preventDefault(); doLogout(); });
  document.getElementById('btnLogout2').addEventListener('click', function(e) { e.preventDefault(); doLogout(); });
  document.getElementById('btnToggleSidebar').addEventListener('click', function() {
    document.querySelector('.sidebar').classList.toggle('open');
  });

  document.querySelectorAll('[data-view]').forEach(function(el) {
    el.addEventListener('click', function(e) { e.preventDefault(); switchView(el.dataset.view); });
  });

  document.getElementById('globalSearch').addEventListener('input', debounce(function(e) {
    var kw = e.target.value.trim();
    if (!kw) { renderFileFolderGrid(); return; }
    gsRun('searchFiles', state.token, kw).then(function(results) {
      renderItems(document.getElementById('fileGrid'),   results, false);
      renderItems(document.getElementById('folderGrid'), [],      true);
    });
  }, 350));

  document.getElementById('viewGridBtn').addEventListener('click', function() { setViewMode('grid'); });
  document.getElementById('viewListBtn').addEventListener('click', function() { setViewMode('list'); });
  document.getElementById('sortSelect').addEventListener('change', renderFileFolderGrid);
  document.getElementById('btnNewFolder').addEventListener('click', function() { new bootstrap.Modal('#modalNewFolder').show(); });
  document.getElementById('btnUpload').addEventListener('click',    function() { new bootstrap.Modal('#modalUpload').show(); });

  // ── DRAG & DROP: Full-page overlay system ──
  var dragCounter = 0;

  function showDragOverlay(items) {
    var overlay = document.getElementById('dragOverlay');
    var sub     = document.getElementById('dragOverlayCount');
    overlay.classList.add('visible');
    var n = items ? items.length : 0;
    sub.textContent = n > 1
      ? n + ' file siap diupload'
      : 'Seret satu atau beberapa file sekaligus';
  }
  function hideDragOverlay() {
    document.getElementById('dragOverlay').classList.remove('visible');
  }

  window.addEventListener('dragenter', function(e) {
    e.preventDefault();
    if (!e.dataTransfer || !e.dataTransfer.types) return;
    var hasFiles = Array.prototype.includes
      ? e.dataTransfer.types.includes('Files')
      : Array.prototype.indexOf.call(e.dataTransfer.types,'Files') > -1;
    if (!hasFiles) return;
    dragCounter++;
    if (dragCounter === 1) showDragOverlay(e.dataTransfer.items);
  });
  window.addEventListener('dragleave', function(e) {
    dragCounter--;
    if (dragCounter <= 0) { dragCounter = 0; hideDragOverlay(); }
  });
  window.addEventListener('dragover', function(e) { e.preventDefault(); });
  window.addEventListener('drop', function(e) {
    e.preventDefault();
    dragCounter = 0;
    hideDragOverlay();
    var files = Array.prototype.slice.call(e.dataTransfer.files);
    if (!files.length) return;
    var filesView = document.getElementById('view-files');
    if (filesView && !filesView.classList.contains('d-none')) {
      uploadFiles(files);
    } else {
      switchView('files');
      setTimeout(function() { uploadFiles(files); }, 350);
    }
  });

  var dz = document.getElementById('dropZone');
  if (dz) {
    ['dragenter','dragover'].forEach(function(ev) {
      dz.addEventListener(ev, function(e) { e.preventDefault(); dz.classList.add('dragover'); });
    });
    ['dragleave','drop'].forEach(function(ev) {
      dz.addEventListener(ev, function(e) { dz.classList.remove('dragover'); });
    });
  }

  document.getElementById('profileForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showLoading(true);
    gsRun('updateProfile', state.token, { nama: document.getElementById('profileNama').value })
      .then(function(res) {
        showLoading(false);
        if (res && res.success) {
          state.user.nama = document.getElementById('profileNama').value;
          document.getElementById('topbarName').textContent = state.user.nama;
          toast('success', res.message);
        } else {
          toast('error', (res && res.message) || 'Gagal update profil.');
        }
      }).catch(function(err) { showLoading(false); toast('error', String(err)); });
  });

  document.getElementById('changePasswordForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showLoading(true);
    gsRun('changePassword', state.token, {
      oldPassword: document.getElementById('oldPassword').value,
      newPassword: document.getElementById('newPassword').value
    }).then(function(res) {
      showLoading(false);
      if (res && res.success) { toast('success', res.message); e.target.reset(); }
      else toast('error', (res && res.message) || 'Gagal ubah password.');
    }).catch(function(err) { showLoading(false); toast('error', String(err)); });
  });

  document.getElementById('profilePhotoInput').addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    showLoading(true);
    fileToBase64(file).then(function(b64) {
      return gsRun('uploadProfilePhoto', state.token, b64, file.type).then(function(res) {
        showLoading(false);
        if (res && res.success) {
          var dataUrl = 'data:' + file.type + ';base64,' + b64;
          document.getElementById('profilePhotoPreview').src = dataUrl;
          document.getElementById('topbarAvatar').src = dataUrl;
          state.user.foto = res.url;
          toast('success', 'Foto profil berhasil diperbarui.');
        } else {
          toast('error', (res && res.message) || 'Gagal upload foto.');
        }
      });
    }).catch(function(err) { showLoading(false); toast('error', String(err)); });
  });
}

/* ---- NAVIGATION ---- */

function switchView(view) {
  document.querySelectorAll('.sidebar-nav .nav-link').forEach(function(a) {
    a.classList.toggle('active', a.dataset.view === view);
  });
  document.querySelectorAll('.view').forEach(function(s) { s.classList.add('d-none'); });
  document.getElementById('view-' + view).classList.remove('d-none');
  document.querySelector('.sidebar').classList.remove('open');

  // Tampilkan search hanya di File Saya dan Sampah
  var searchBox = document.querySelector('.search-box');
  if (searchBox) searchBox.style.visibility = (view === 'files' || view === 'trash') ? 'visible' : 'hidden';

  // Notify FAB system
  document.dispatchEvent(new CustomEvent('viewChanged', { detail: view }));

  if (view === 'dashboard') loadDashboard();
  if (view === 'files')     loadFilesView();
  if (view === 'favorites') loadFavorites();
  if (view === 'activity')  loadActivity();
  if (view === 'profile')   loadProfile();
  if (view === 'trash')     loadTrash();
  if (view === 'storage')   loadStorage();
}

/* ---- DASHBOARD ---- */

var chartInstance = null;

function loadDashboard() {
  var cached = state.viewDataCache.dashboard;
  if (cached) {
    renderDashboard(cached);
    fetchDashboard(false);
  } else {
    showLoading(true);
    fetchDashboard(true);
  }
}

function fetchDashboard(withLoading) {
  gsRun('getDashboardStats', state.token).then(function(stats) {
    if (withLoading) showLoading(false);
    if (!stats || !stats.success) return;
    state.viewDataCache.dashboard = stats;
    renderDashboard(stats);
  }).catch(function(err) { if (withLoading) showLoading(false); console.error(err); });
}

function renderDashboard(stats) {
    document.getElementById('statFile').textContent   = stats.totalFile;
    document.getElementById('statFolder').textContent = stats.totalFolder;
    document.getElementById('statPdf').textContent    = stats.totalPdf;
    document.getElementById('statShare').textContent  = stats.totalShareLink;
    document.getElementById('storageInfo').innerHTML  =
      'Total: <strong>' + fmtSize(stats.totalSize) + '</strong> dari ' + stats.totalFile + ' file.';

    var al = document.getElementById('recentActivityList');
    al.innerHTML = (stats.recentActivities && stats.recentActivities.length)
      ? stats.recentActivities.map(function(a) {
          return '<li><span>' + escHtml(a.aktivitas) + (a.file ? ' &middot; ' + escHtml(a.file) : '') + '</span>' +
            '<span class="act-time">' + fmtDate(a.waktu) + '</span></li>';
        }).join('')
      : '<li class="text-muted">Belum ada aktivitas.</li>';

    var fl = document.getElementById('recentFileList');
    fl.innerHTML = (stats.recentFiles && stats.recentFiles.length)
      ? stats.recentFiles.map(function(f) {
          return '<li><span><i class="bi ' + iconForMime(f.mimeType) + '"></i> ' + escHtml(f.nama) + '</span>' +
            '<span class="file-date">' + fmtDate(f.createdAt) + '</span></li>';
        }).join('')
      : '<li class="text-muted">Belum ada file.</li>';

    var labels = Object.keys(stats.monthlyChart).map(function(k) {
      var parts = k.split('-');
      return new Date(Number(parts[0]), Number(parts[1]) - 1).toLocaleDateString('id-ID', { month: 'short' });
    });
    var data = Object.keys(stats.monthlyChart).map(function(k) { return stats.monthlyChart[k]; });

    if (chartInstance) chartInstance.destroy();
    chartInstance = new Chart(document.getElementById('activityChart'), {
      type: 'bar',
      data: { labels: labels, datasets: [{ label: 'Aktivitas', data: data, backgroundColor: '#2563EB', borderRadius: 6 }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
}

/* ---- FILE MANAGER ---- */

function loadFilesView() {
  state.currentFolderId = '';
  state.folderStack = [];
  renderBreadcrumb();
  refreshData(true);
}

function refreshData(silent) {
  var cacheKey = 'files_' + state.currentFolderId;
  var cached = silent && state.viewDataCache[cacheKey];
  if (cached) {
    state.foldersCache = cached.folders;
    state.filesCache   = cached.files;
    renderFileFolderGrid();
  } else {
    showLoading(true);
  }

  var folderIdAtRequest = state.currentFolderId;
  Promise.all([
    gsRun('listFolders', state.token, state.currentFolderId),
    gsRun('listFiles',   state.token, state.currentFolderId)
  ]).then(function(results) {
    if (!cached) showLoading(false);
    var folders = results[0] || [];
    var files   = results[1] || [];
    state.viewDataCache[cacheKey] = { folders: folders, files: files };
    if (state.currentFolderId !== folderIdAtRequest) return; // user sudah pindah folder lain
    state.foldersCache = folders;
    state.filesCache   = files;
    renderFileFolderGrid();
  }).catch(function(err) { if (!cached) showLoading(false); console.error(err); });
}

function renderFileFolderGrid() {
  var sortBy = document.getElementById('sortSelect').value;
  var folders = state.foldersCache.slice();
  var files   = state.filesCache.slice();

  function sorter(a, b) {
    if (sortBy === 'name') return (a.nama || '').localeCompare(b.nama || '');
    if (sortBy === 'date') return new Date(b.createdAt) - new Date(a.createdAt);
    if (sortBy === 'size') return (Number(b.ukuran) || 0) - (Number(a.ukuran) || 0);
    return 0;
  }
  folders.sort(sorter);
  files.sort(sorter);

  renderItems(document.getElementById('folderGrid'), folders, true);
  renderItems(document.getElementById('fileGrid'),   files,   false);
  renderFileTable(files);
}

function renderItems(container, items, isFolder) {
  container.innerHTML = items.map(function(item) {
    if (isFolder) {
      return '<div class="item-card" data-folder-id="' + item.id + '">' +
        '<i class="bi ' + iconForMime(null, true) + ' item-icon"></i>' +
        '<div class="item-name">' + escHtml(item.nama) + '</div>' +
        '<div class="item-meta">Folder</div>' +
        itemMenu(item, true) + '</div>';
    }
    var isImage = item.mimeType && item.mimeType.indexOf('image/') === 0;
    var thumbHtml = isImage
      ? '<div class="item-thumb-wrap" id="thumb_' + item.id + '">' +
          '<span class="thumb-spinner"><i class="bi bi-image" style="font-size:1.6rem;color:#CBD5E1;"></i></span>' +
        '</div>'
      : '<i class="bi ' + iconForMime(item.mimeType) + ' item-icon"></i>';
    return '<div class="item-card" data-file-id="' + item.id + '" data-mime="' + escHtml(item.mimeType) + '">' +
      (item.favorite ? '<i class="bi bi-star-fill item-fav"></i>' : '') +
      thumbHtml +
      '<div class="item-name">' + escHtml(item.nama) + '</div>' +
      '<div class="item-meta">' + fmtSize(item.ukuran) + '</div>' +
      itemMenu(item, false) + '</div>';
  }).join('');

  container.querySelectorAll('.item-card').forEach(function(card) {
    card.addEventListener('click', function(e) {
      if (e.target.closest('.item-actions')) return;
      var fid = card.dataset.folderId;
      var fle = card.dataset.fileId;
      if (fid) openFolder(fid, card.querySelector('.item-name').textContent);
      else if (fle) previewFile(fle);
    });
  });

  // Lazy-load thumbnails untuk file gambar
  lazyLoadImageThumbs(container);
}

function itemMenu(item, isFolder) {
  var id   = item.id;
  var nama = item.nama ? item.nama.replace(/'/g, "\\'") : '';
  var favLabel = item.favorite ? 'Hapus dari Favorit' : 'Tambah ke Favorit';
  var folderOpts = '<li><a class="dropdown-item" href="javascript:void(0);" onclick="actionRenameFolder(\'' + id + '\',\'' + nama + '\')">Rename</a></li>' +
    '<li><a class="dropdown-item text-danger" href="javascript:void(0);" onclick="actionDeleteFolder(\'' + id + '\')">Hapus</a></li>';
  var fileOpts = '<li><a class="dropdown-item" href="javascript:void(0);" onclick="actionDownload(\'' + id + '\')">Download</a></li>' +
    '<li><a class="dropdown-item" href="javascript:void(0);" onclick="actionRenameFile(\'' + id + '\',\'' + nama + '\')">Rename</a></li>' +
    '<li><a class="dropdown-item" href="javascript:void(0);" onclick="actionToggleFavorite(\'' + id + '\')">' + favLabel + '</a></li>' +
    '<li><a class="dropdown-item" href="javascript:void(0);" onclick="actionMove(\'' + id + '\')">Pindahkan</a></li>' +
    '<li><a class="dropdown-item" href="javascript:void(0);" onclick="actionShare(\'' + id + '\')">Share Link</a></li>' +
    '<li><a class="dropdown-item text-danger" href="javascript:void(0);" onclick="actionDeleteFile(\'' + id + '\')">Hapus</a></li>';
  return '<div class="item-actions dropdown">' +
    '<button class="btn btn-light btn-sm" data-bs-toggle="dropdown" onclick="event.stopPropagation()"><i class="bi bi-three-dots-vertical"></i></button>' +
    '<ul class="dropdown-menu">' + (isFolder ? folderOpts : fileOpts) + '</ul></div>';
}

/* Lazy-load thumbnail gambar ke dalam .item-thumb-wrap
   Bisa dipanggil di File Saya, Sampah, Favorit, dll.
   Pakai IntersectionObserver supaya tidak banjir request.
   thumbFetcher: function(id) -> Promise<{success, base64, mimeType}>
*/
function lazyLoadImageThumbs(container, thumbFetcher) {
  // Default fetcher pakai getFileContent (butuh token, untuk File Saya / Favorit)
  var fetcher = thumbFetcher || function(id) {
    return gsRun('getFileContent', state.token, id);
  };

  var wraps = container.querySelectorAll('.item-thumb-wrap[id^="thumb_"]');
  if (!wraps.length) return;

  var loaded = {};

  function loadThumb(wrap) {
    var id = wrap.id.replace('thumb_', '');
    if (loaded[id]) return;
    loaded[id] = true;
    fetcher(id).then(function(res) {
      if (!res || !res.success) return;
      var img = document.createElement('img');
      img.src = 'data:' + res.mimeType + ';base64,' + res.base64;
      img.alt = '';
      img.style.opacity = '0';
      wrap.innerHTML = '';
      wrap.appendChild(img);
      // Fade in setelah load
      img.onload = function() {
        img.style.transition = 'opacity .3s';
        img.style.opacity = '1';
      };
    }).catch(function() { /* biarkan placeholder */ });
  }

  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          loadThumb(entry.target);
          obs.unobserve(entry.target);
        }
      });
    }, { rootMargin: '80px' });
    wraps.forEach(function(w) { obs.observe(w); });
  } else {
    // Fallback: load semua sekaligus
    wraps.forEach(function(w) { loadThumb(w); });
  }
}

function renderFileTable(files) {
  var tbody = document.querySelector('#fileTable tbody');
  tbody.innerHTML = files.map(function(f) {
    return '<tr><td><i class="bi ' + iconForMime(f.mimeType) + '"></i> ' + escHtml(f.nama) + '</td>' +
      '<td>' + fmtSize(f.ukuran) + '</td>' +
      '<td>' + fmtDate(f.createdAt) + '</td>' +
      '<td>' + itemMenu(f, false) + '</td></tr>';
  }).join('');
}

function setViewMode(mode) {
  state.viewMode = mode;
  document.getElementById('viewGridBtn').classList.toggle('active', mode === 'grid');
  document.getElementById('viewListBtn').classList.toggle('active', mode === 'list');
  document.getElementById('folderGrid').classList.toggle('d-none', mode === 'list');
  document.getElementById('fileGrid').classList.toggle('d-none',   mode === 'list');
  document.getElementById('fileTable').classList.toggle('d-none',  mode === 'grid');
}

function openFolder(folderId, nama) {
  state.folderStack.push({ id: folderId, nama: nama });
  state.currentFolderId = folderId;
  renderBreadcrumb();
  refreshData(true);
}

function renderBreadcrumb() {
  var bc   = document.getElementById('breadcrumb');
  var html = '<li class="breadcrumb-item"><a href="javascript:void(0);" data-idx="-1">Root</a></li>';
  state.folderStack.forEach(function(f, i) {
    html += '<li class="breadcrumb-item"><a href="javascript:void(0);" data-idx="' + i + '">' + escHtml(f.nama) + '</a></li>';
  });
  bc.innerHTML = html;
  bc.querySelectorAll('a').forEach(function(a) {
    a.addEventListener('click', function(e) {
      e.preventDefault();
      var idx = parseInt(a.dataset.idx, 10);
      if (idx === -1) { state.folderStack = []; state.currentFolderId = ''; }
      else { state.folderStack = state.folderStack.slice(0, idx + 1); state.currentFolderId = state.folderStack[idx].id; }
      renderBreadcrumb();
      refreshData(true);
    });
  });
}

/* ---- FILE / FOLDER ACTIONS ---- */

function actionRenameFolder(id, currentName) {
  Swal.fire({ title: 'Rename Folder', input: 'text', inputValue: currentName, showCancelButton: true })
    .then(function(r) {
      if (!r.value) return;
      showLoading(true);
      gsRun('renameFolder', state.token, id, r.value).then(function() { showLoading(false); refreshData(); })
        .catch(function(e) { showLoading(false); toast('error', String(e)); });
    });
}

function actionDeleteFolder(id) {
  showDeleteConfirm('Hapus folder ini? Seluruh isi ikut terhapus.', 'Hapus', function() {
    showLoading(true);
    gsRun('deleteFolder', state.token, id).then(function() { showLoading(false); refreshData(); toast('success', 'Folder dipindahkan ke sampah.'); })
      .catch(function(e) { showLoading(false); toast('error', 'Gagal: ' + String(e)); });
  });
}

function actionRenameFile(id, currentName) {
  Swal.fire({ title: 'Rename File', input: 'text', inputValue: currentName, showCancelButton: true })
    .then(function(r) {
      if (!r.value) return;
      showLoading(true);
      gsRun('renameFile', state.token, id, r.value).then(function() { showLoading(false); refreshData(); })
        .catch(function(e) { showLoading(false); toast('error', String(e)); });
    });
}

function actionDeleteFile(id) {
  showDeleteConfirm('Hapus file ini?', 'Hapus', function() {
    showLoading(true);
    gsRun('deleteFile', state.token, id)
      .then(function() { showLoading(false); refreshData(); toast('success', 'File dipindahkan ke sampah.'); })
      .catch(function() { showLoading(false); toast('error', 'Gagal hapus file.'); });
  });
}

function showDeleteConfirm(title, btnLabel, onConfirm) {
  var existing = document.getElementById('deleteConfirmBar');
  if (existing) existing.remove();

  var bar = document.createElement('div');
  bar.id = 'deleteConfirmBar';
  bar.innerHTML =
    '<i class="bi bi-trash3-fill" style="color:#EF4444;font-size:1.15rem;"></i>' +
    '<span style="flex:1;font-size:.88rem;font-weight:500;">' + title + '</span>' +
    '<button id="dcBtnHapus" style="background:#EF4444;color:#fff;border:none;border-radius:7px;padding:6px 16px;font-size:.83rem;font-weight:600;cursor:pointer;">' + btnLabel + '</button>' +
    '<button id="dcBtnBatal" style="background:#F3F4F6;color:#374151;border:none;border-radius:7px;padding:6px 12px;font-size:.83rem;font-weight:600;cursor:pointer;">Batal</button>';

  bar.style.cssText = 'position:fixed;top:72px;right:20px;z-index:9999;' +
    'display:flex;align-items:center;gap:12px;' +
    'background:#fff;border:1px solid #FECACA;border-radius:12px;' +
    'padding:14px 18px;box-shadow:0 6px 24px rgba(239,68,68,0.18);' +
    'animation:dcSlideIn .18s ease;min-width:300px;';

  if (!document.getElementById('dcStyle')) {
    var s = document.createElement('style');
    s.id = 'dcStyle';
    s.textContent = '@keyframes dcSlideIn{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:translateY(0)}}';
    document.head.appendChild(s);
  }

  document.body.appendChild(bar);

  var autoClose = setTimeout(function() { bar.remove(); }, 5000);

  document.getElementById('dcBtnHapus').addEventListener('click', function() {
    clearTimeout(autoClose); bar.remove(); onConfirm();
  });
  document.getElementById('dcBtnBatal').addEventListener('click', function() {
    clearTimeout(autoClose); bar.remove();
  });
}

function actionToggleFavorite(id) {
  gsRun('toggleFavorite', state.token, id).then(function() { refreshData(); })
    .catch(function(e) { toast('error', String(e)); });
}

function actionDownload(id) {
  showLoading(true);
  gsRun('getFileContent', state.token, id).then(function(res) {
    showLoading(false);
    if (!res || !res.success) return toast('error', (res && res.message) || 'Gagal download.');
    var a = document.createElement('a');
    a.href = 'data:' + res.mimeType + ';base64,' + res.base64;
    a.download = res.nama;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }).catch(function(e) { showLoading(false); toast('error', String(e)); });
}

function actionMove(id) {
  gsRun('listFolders', state.token, '').then(function(folders) {
    var sel = document.getElementById('moveTargetSelect');
    sel.innerHTML = '<option value="">Root</option>' + (folders || []).map(function(f) {
      return '<option value="' + f.id + '">' + escHtml(f.nama) + '</option>';
    }).join('');
    document.getElementById('btnConfirmMove').dataset.fileId = id;
    new bootstrap.Modal('#modalMove').show();
  });
}

function previewFile(id) {
  showLoading(true);
  gsRun('getFileContent', state.token, id).then(function(res) {
    showLoading(false);
    if (!res || !res.success) return toast('error', (res && res.message) || 'Gagal preview.');
    document.getElementById('previewFileName').textContent = res.nama;
    var body    = document.getElementById('previewBody');
    var dataUrl = 'data:' + res.mimeType + ';base64,' + res.base64;
    if (res.mimeType === 'application/pdf') {
      body.innerHTML = '<iframe src="' + dataUrl + '" style="width:100%;height:70vh;border:none;"></iframe>';
    } else if (res.mimeType && res.mimeType.indexOf('image/') === 0) {
      body.innerHTML = '<img src="' + dataUrl + '" style="max-width:100%;max-height:70vh;">';
    } else {
      body.innerHTML = '<p class="text-muted">Pratinjau tidak tersedia.</p>' +
        '<a class="btn btn-primary" href="' + dataUrl + '" download="' + escHtml(res.nama) + '">Download</a>';
    }
    new bootstrap.Modal('#modalPreview').show();
  }).catch(function(e) { showLoading(false); toast('error', String(e)); });
}

function actionShare(id) {
  state.shareCurrentFileId = id;
  document.getElementById('sharePassword').value = '';
  document.getElementById('shareExpiry').value   = '';
  document.getElementById('shareFormBox').classList.remove('d-none');
  document.getElementById('shareResultBox').classList.add('d-none');
  new bootstrap.Modal('#modalShare').show();
}

/* ---- MODALS ---- */

function bindModalEvents() {
  document.getElementById('btnConfirmNewFolder').addEventListener('click', function() {
    var name = document.getElementById('newFolderName').value.trim();
    if (!name) return;
    showLoading(true);
    gsRun('createFolder', state.token, name, state.currentFolderId).then(function() {
      showLoading(false);
      document.getElementById('newFolderName').value = '';
      bootstrap.Modal.getInstance(document.getElementById('modalNewFolder')).hide();
      refreshData();
    }).catch(function(e) { showLoading(false); toast('error', String(e)); });
  });

  // Auto-upload when files chosen in modal
  document.getElementById('uploadInput').addEventListener('change', function() {
    var files = Array.prototype.slice.call(this.files);
    if (!files.length) return;
    bootstrap.Modal.getInstance(document.getElementById('modalUpload')).hide();
    this.value = '';
    uploadFiles(files);
  });
  document.getElementById('btnConfirmUpload').addEventListener('click', function() {
    var files = Array.prototype.slice.call(document.getElementById('uploadInput').files);
    if (!files.length) return;
    bootstrap.Modal.getInstance(document.getElementById('modalUpload')).hide();
    document.getElementById('uploadInput').value = '';
    uploadFiles(files);
  });

  document.getElementById('btnConfirmMove').addEventListener('click', function() {
    var id     = this.dataset.fileId;
    var target = document.getElementById('moveTargetSelect').value;
    showLoading(true);
    gsRun('moveFile', state.token, id, target).then(function() {
      showLoading(false);
      bootstrap.Modal.getInstance(document.getElementById('modalMove')).hide();
      refreshData();
    }).catch(function(e) { showLoading(false); toast('error', String(e)); });
  });

  document.getElementById('toggleSharePass').addEventListener('click', function() {
    var inp = document.getElementById('sharePassword');
    var isHidden = inp.type === 'password';
    inp.type = isHidden ? 'text' : 'password';
    this.innerHTML = isHidden
      ? '<i class="bi bi-eye-slash me-1"></i>Sembunyikan password'
      : '<i class="bi bi-eye me-1"></i>Tampilkan password';
  });

  document.getElementById('btnConfirmShare').addEventListener('click', function() {
    var password   = document.getElementById('sharePassword').value;
    var expiryDate = document.getElementById('shareExpiry').value;
    showLoading(true);
    gsRun('generateShareLink', state.token, state.shareCurrentFileId, { password: password, expiryDate: expiryDate })
      .then(function(res) {
        showLoading(false);
        if (!res || !res.success) { toast('error', (res && res.message) || 'Gagal generate link.'); return; }
        document.getElementById('shareLinkResult').value = res.url;
        document.getElementById('shareQrImg').src =
          'https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(res.url);
        document.getElementById('shareFormBox').classList.add('d-none');
        document.getElementById('shareResultBox').classList.remove('d-none');
        toast('success', 'Link share berhasil dibuat!');
        refreshData();
      }).catch(function(e) { showLoading(false); toast('error', 'Gagal: ' + String(e)); });
  });

  document.getElementById('btnCopyShareLink').addEventListener('click', function() {
    var input = document.getElementById('shareLinkResult');
    input.select();
    try { document.execCommand('copy'); } catch(e) {}
    var icon = this.querySelector('i');
    icon.className = 'bi bi-check-lg';
    var self = this;
    setTimeout(function() { icon.className = 'bi bi-clipboard-fill'; }, 1500);
    toast('success', 'Link berhasil disalin!');
  });

  document.getElementById('btnShareNewLink').addEventListener('click', function() {
    document.getElementById('shareResultBox').classList.add('d-none');
    document.getElementById('shareFormBox').classList.remove('d-none');
  });
}

/* ---- UPLOAD ---- */

// File-type icon helper
function mimeIcon(mimeType) {
  var m = mimeType || '';
  if (m === 'application/pdf')          return '<i class="bi bi-file-earmark-pdf-fill" style="color:#EF4444"></i>';
  if (m.indexOf('image/') === 0)        return '<i class="bi bi-file-image-fill"        style="color:#8B5CF6"></i>';
  if (m.indexOf('video/') === 0)        return '<i class="bi bi-file-play-fill"          style="color:#F59E0B"></i>';
  if (m.indexOf('audio/') === 0)        return '<i class="bi bi-file-music-fill"         style="color:#10B981"></i>';
  if (m.indexOf('zip') > -1 || m.indexOf('rar') > -1) return '<i class="bi bi-file-zip-fill" style="color:#6B7280"></i>';
  if (m.indexOf('spreadsheet') > -1 || m.indexOf('excel') > -1) return '<i class="bi bi-file-spreadsheet-fill" style="color:#10B981"></i>';
  if (m.indexOf('document') > -1 || m.indexOf('word') > -1)     return '<i class="bi bi-file-word-fill"        style="color:#2563EB"></i>';
  return '<i class="bi bi-file-earmark-fill" style="color:#6B7280"></i>';
}

function showUploadPanel(files) {
  var panel = document.getElementById('uploadPanel');
  var body  = document.getElementById('upPanelBody');
  var count = document.getElementById('upPanelCount');
  count.textContent = files.length;
  body.innerHTML = files.map(function(f, i) {
    return '<div class="upload-item" id="upItem_' + i + '">' +
      '<div class="upload-item-icon">' + mimeIcon(f.type) + '</div>' +
      '<div class="upload-item-info">' +
        '<div class="upload-item-name" title="' + escHtml(f.name) + '">' + escHtml(f.name) + '</div>' +
        '<div class="upload-item-bar-wrap"><div class="upload-item-bar running" id="upBar_' + i + '"></div></div>' +
      '</div>' +
      '<span class="upload-item-status running" id="upStat_' + i + '">Menunggu</span>' +
    '</div>';
  }).join('');
  panel.classList.remove('hide');
  panel.classList.add('show');
}

function updateUploadItem(i, status) {
  var bar  = document.getElementById('upBar_'  + i);
  var stat = document.getElementById('upStat_' + i);
  if (!bar || !stat) return;
  bar.className  = 'upload-item-bar ' + status;
  stat.className = 'upload-item-status ' + status;
  stat.textContent = status === 'done' ? 'Selesai ✓' : status === 'error' ? 'Gagal ✗' : 'Uploading...';
}

function updateTotalBar(done, total) {
  var pct = total > 0 ? Math.round((done / total) * 100) : 0;
  document.getElementById('upTotalBar').style.width   = pct + '%';
  document.getElementById('upFooterPct').textContent  = pct + '%';
  document.getElementById('upFooterText').textContent = done + ' / ' + total + ' file';
}

function hideUploadPanel(delay) {
  setTimeout(function() {
    var panel = document.getElementById('uploadPanel');
    panel.classList.add('hide');
    setTimeout(function() { panel.classList.remove('show','hide'); }, 250);
  }, delay || 2000);
}

// Close button
document.addEventListener('DOMContentLoaded', function() {
  var closeBtn = document.getElementById('btnCloseUploadPanel');
  if (closeBtn) {
    closeBtn.addEventListener('click', function() {
      var panel = document.getElementById('uploadPanel');
      panel.classList.add('hide');
      setTimeout(function() { panel.classList.remove('show','hide'); }, 250);
    });
  }
});

function uploadFiles(files) {
  if (!files || !files.length) return;
  showUploadPanel(files);
  updateTotalBar(0, files.length);

  var done  = 0;
  var chain = Promise.resolve();

  files.forEach(function(file, i) {
    chain = chain.then(function() {
      updateUploadItem(i, 'running');
      return fileToBase64(file).then(function(b64) {
        return gsRun('uploadFile', state.token, {
          base64:   b64,
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          folderId: state.currentFolderId
        });
      }).then(function(res) {
        updateUploadItem(i, res && res.success ? 'done' : 'error');
        done++;
        updateTotalBar(done, files.length);
      }).catch(function() {
        updateUploadItem(i, 'error');
        done++;
        updateTotalBar(done, files.length);
      });
    });
  });

  chain.then(function() {
    var allDone = document.querySelectorAll('.upload-item-bar.done').length;
    var allErr  = document.querySelectorAll('.upload-item-bar.error').length;
    if (allErr > 0 && allDone === 0) {
      toast('error', 'Semua file gagal diupload.');
    } else if (allErr > 0) {
      toast('warning', allDone + ' file berhasil, ' + allErr + ' gagal.');
    } else {
      toast('success', files.length + ' file berhasil diupload!');
    }
    hideUploadPanel(1800);
    refreshData();
  });
}

/* ---- FAVORITES ---- */

function loadFavorites() {
  var cached = state.viewDataCache.favorites;
  if (cached) renderItems(document.getElementById('favoriteGrid'), cached, false);
  else showLoading(true);

  gsRun('getFavoriteFiles', state.token).then(function(favs) {
    if (!cached) showLoading(false);
    state.viewDataCache.favorites = favs || [];
    renderItems(document.getElementById('favoriteGrid'), favs || [], false);
  }).catch(function(e) { if (!cached) showLoading(false); console.error(e); });
}

/* ---- ACTIVITY ---- */

function loadActivity() {
  var cached = state.viewDataCache.activity;
  if (cached) renderActivityTable(cached);
  else showLoading(true);

  gsRun('getActivityLog', state.token).then(function(logs) {
    if (!cached) showLoading(false);
    state.viewDataCache.activity = logs || [];
    renderActivityTable(logs || []);
  }).catch(function(e) { if (!cached) showLoading(false); console.error(e); });
}

function renderActivityTable(logs) {
  var tbody = document.querySelector('#activityTable tbody');
  tbody.innerHTML = logs.map(function(l) {
    return '<tr><td>' + fmtDate(l.waktu) + '</td><td>' + escHtml(l.aktivitas) + '</td><td>' + escHtml(l.file || '-') + '</td></tr>';
  }).join('');
  if ($.fn.DataTable.isDataTable('#activityTable')) $('#activityTable').DataTable().destroy();
  $('#activityTable').DataTable({ order: [], pageLength: 10,
    language: { search: 'Cari:', paginate: { previous: 'Sebelumnya', next: 'Berikutnya' } } });
}

/* ---- PROFILE ---- */

function loadProfile() {
  document.getElementById('profileNama').value  = state.user.nama;
  document.getElementById('profileEmail').value = state.user.email;
  var placeholderUrl = 'https://ui-avatars.com/api/?background=2563EB&color=fff&name=' + encodeURIComponent(state.user.nama);
  document.getElementById('profilePhotoPreview').src = placeholderUrl;
  if (state.user.foto) {
    gsRun('getUserPhoto', state.token).then(function(res) {
      if (res && res.success) {
        document.getElementById('profilePhotoPreview').src = 'data:' + res.mimeType + ';base64,' + res.base64;
      }
    }).catch(function() {});
  }
}

/* ---- PDF TOOLS ---- */

function bindPdfEvents() {
  document.getElementById('pdfImageInput').addEventListener('change', function(e) {
    var files = Array.prototype.slice.call(e.target.files);
    var chain = Promise.resolve();
    files.forEach(function(file) {
      chain = chain.then(function() {
        return fileToBase64(file).then(function(b64) {
          state.pdfImages.push({
            base64: b64, mimeType: file.type, filename: file.name,
            dataUrl: 'data:' + file.type + ';base64,' + b64
          });
        });
      });
    });
    chain.then(function() { e.target.value = ''; renderPdfImageList(); });
  });

  document.getElementById('pdfOptCover').addEventListener('change', function(e) {
    document.getElementById('pdfCoverText').classList.toggle('d-none', !e.target.checked);
  });
  document.getElementById('pdfOptWatermark').addEventListener('change', function(e) {
    document.getElementById('pdfWatermarkText').classList.toggle('d-none', !e.target.checked);
  });

  document.getElementById('btnGeneratePdf').addEventListener('click', function() {
    if (!state.pdfImages.length) return toast('info', 'Pilih minimal satu gambar.');
    var filename = document.getElementById('pdfFilename').value.trim() || 'Dokumen';
    var options  = {
      cover:       document.getElementById('pdfOptCover').checked
                     ? (document.getElementById('pdfCoverText').value || filename) : '',
      pageNumbers: document.getElementById('pdfOptPageNumber').checked,
      watermark:   document.getElementById('pdfOptWatermark').checked
                     ? document.getElementById('pdfWatermarkText').value : ''
    };
    showLoading(true);
    gsRun('imagesToPdf', state.token, {
      images:   state.pdfImages.map(function(img) { return { base64: img.base64, mimeType: img.mimeType, filename: img.filename }; }),
      filename: filename, options: options, folderId: ''
    }).then(function(res) {
      showLoading(false);
      if (res && res.success) {
        toast('success', 'PDF berhasil dibuat: ' + res.nama);
        state.pdfImages = [];
        renderPdfImageList();
        document.getElementById('pdfFilename').value = '';
      } else {
        toast('error', (res && res.message) || 'Gagal generate PDF.');
      }
    }).catch(function(e) { showLoading(false); toast('error', 'Gagal: ' + String(e)); });
  });
}

function renderPdfImageList() {
  var list = document.getElementById('pdfImageList');
  list.innerHTML = state.pdfImages.map(function(img, i) {
    return '<li draggable="true" data-idx="' + i + '">' +
      '<img src="' + img.dataUrl + '" alt="">' +
      '<div>' + escHtml(img.filename) + '</div>' +
      '<button class="btn btn-sm btn-link text-danger p-0" onclick="removePdfImage(' + i + ')"><i class="bi bi-x-circle"></i></button>' +
      '</li>';
  }).join('');

  var dragSrc = null;
  list.querySelectorAll('li').forEach(function(li) {
    li.addEventListener('dragstart', function() { dragSrc = li; li.classList.add('dragging'); });
    li.addEventListener('dragend',   function() { li.classList.remove('dragging'); });
    li.addEventListener('dragover',  function(e) { e.preventDefault(); });
    li.addEventListener('drop', function() {
      var from = parseInt(dragSrc.dataset.idx, 10);
      var to   = parseInt(li.dataset.idx, 10);
      var moved = state.pdfImages.splice(from, 1)[0];
      state.pdfImages.splice(to, 0, moved);
      renderPdfImageList();
    });
  });
}

function removePdfImage(idx) {
  state.pdfImages.splice(idx, 1);
  renderPdfImageList();
}

/* ---- PUBLIC SHARE ---- */

function initPublicShare(token) {
  document.getElementById('authScreen').classList.add('d-none');
  document.getElementById('shareScreen').classList.remove('d-none');
  loadSharedFile(token, '');

  document.getElementById('btnSubmitSharePassword').addEventListener('click', function() {
    var pwd = document.getElementById('sharePasswordInput').value;
    loadSharedFile(token, pwd);
  });
}

function loadSharedFile(token, password) {
  showLoading(true);
  gsRun('getSharedFileInfo', token, password).then(function(info) {
    showLoading(false);
    document.getElementById('sharePasswordBox').classList.add('d-none');
    document.getElementById('shareFileBox').classList.add('d-none');
    document.getElementById('shareErrorBox').classList.add('d-none');

    if (info && info.requiresPassword) {
      document.getElementById('sharePasswordBox').classList.remove('d-none');
      document.getElementById('sharePasswordError').textContent = info.message || '';
      return;
    }
    if (!info || !info.success) {
      document.getElementById('shareErrorBox').classList.remove('d-none');
      document.getElementById('shareErrorMsg').textContent = (info && info.message) || 'File tidak dapat diakses.';
      return;
    }

    document.getElementById('shareFileBox').classList.remove('d-none');
    document.getElementById('shareFileName').textContent = info.nama;
    document.getElementById('shareFileSize').textContent = fmtSize(info.ukuran);

    var dlUrl = window.APP_URL + '?action=download&share=' + encodeURIComponent(token) +
      (password ? '&pwd=' + encodeURIComponent(password) : '');
    document.getElementById('btnShareDownload').href = dlUrl;

    var box = document.getElementById('sharePreviewBox');
    box.innerHTML = '';

    var isPreviewable = info.mimeType && (info.mimeType.indexOf('image/') === 0 || info.mimeType === 'application/pdf');
    if (isPreviewable) {
      box.innerHTML = '<div class="text-muted small py-3"><span class="spinner-border spinner-border-sm me-2"></span>Memuat preview...</div>';
      gsRun('getSharedFileContent', token, password).then(function(res) {
        if (!res || !res.success) {
          box.innerHTML = '<p class="text-muted small">Pratinjau tidak tersedia.</p>';
          return;
        }
        var dataUrl = 'data:' + res.mimeType + ';base64,' + res.base64;
        if (res.mimeType.indexOf('image/') === 0) {
          box.innerHTML = '<img src="' + dataUrl + '" alt="preview">';
        } else if (res.mimeType === 'application/pdf') {
          box.innerHTML = '<iframe src="' + dataUrl + '" style="width:100%;height:50vh;"></iframe>';
        }
      }).catch(function() {
        box.innerHTML = '<p class="text-muted small">Pratinjau tidak tersedia.</p>';
      });
    }
  }).catch(function(e) {
    showLoading(false);
    document.getElementById('shareErrorBox').classList.remove('d-none');
    document.getElementById('shareErrorMsg').textContent = 'Terjadi kesalahan: ' + String(e);
  });
}


/* ---- TRASH ---- */

var storageChartInstance = null;

function loadTrash() {
  // Selalu kembali ke root trash dulu
  showTrashRoot();

  showLoading(true);
  Promise.all([
    gsRun('listTrashFolders', state.token),
    gsRun('listTrash', state.token)
  ]).then(function(results) {
    showLoading(false);
    var folders = results[0] || [];
    // Filter: hanya file yang tidak punya folder (root-level trash)
    // File yang ada di dalam folder trash ditampilkan saat folder dibuka
    var allFiles = results[1] || [];
    var folderIds = folders.map(function(f) { return f.id; });
    var files = allFiles.filter(function(f) {
      return !f.folderId || folderIds.indexOf(f.folderId) === -1;
    });

    var grid  = document.getElementById('trashGrid');
    var empty = document.getElementById('trashEmpty');

    if (folders.length === 0 && allFiles.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('d-none');
      return;
    }
    empty.classList.add('d-none');

    var folderHTML = folders.map(function(item) {
      return '<div class="item-card" style="cursor:pointer;" onclick="openTrashFolder(\'' + item.id + '\',\'' + escHtml(item.nama).replace(/'/g,"\\\\\'"
) + '\')">' +
        '<i class="bi bi-folder-fill item-icon" style="color:#F59E0B;"></i>' +
        '<div class="item-name">' + escHtml(item.nama) + '</div>' +
        '<div class="item-meta"><i class="bi bi-box-arrow-in-right me-1"></i>Klik untuk lihat isi</div>' +
        '<div class="mt-2 d-flex gap-1 justify-content-center">' +
        '<button class="btn btn-sm btn-outline-primary" title="Pulihkan folder" onclick="event.stopPropagation();actionRestoreFolder(\'' + item.id + '\')">' +
        '<i class="bi bi-arrow-counterclockwise"></i></button>' +
        '<button class="btn btn-sm btn-outline-danger" title="Hapus permanen" onclick="event.stopPropagation();actionDeleteFolderPermanent(\'' + item.id + '\')">' +
        '<i class="bi bi-trash3"></i></button>' +
        '</div>' +
        '<div class="item-meta mt-1">Dihapus: ' + fmtDate(item.deletedAt) + '</div>' +
        '</div>';
    }).join('');

    var fileHTML = allFiles.map(function(item) {
      var isImage = item.mimeType && item.mimeType.indexOf('image/') === 0;
      var thumbHtml = isImage
        ? '<div class="item-thumb-wrap" id="thumb_' + item.id + '">' +
            '<span class="thumb-spinner"><i class="bi bi-image" style="font-size:1.6rem;color:#CBD5E1;"></i></span>' +
          '</div>'
        : '<i class="bi ' + iconForMime(item.mimeType) + ' item-icon"></i>';
      return '<div class="item-card" data-file-id="' + item.id + '" data-mime="' + escHtml(item.mimeType) + '">' +
        thumbHtml +
        '<div class="item-name">' + escHtml(item.nama) + '</div>' +
        '<div class="item-meta">' + fmtSize(item.ukuran) + '</div>' +
        '<div class="mt-2 d-flex gap-1 justify-content-center">' +
        '<button class="btn btn-sm btn-outline-primary" title="Pulihkan" onclick="actionRestore(\'' + item.id + '\')">' +
        '<i class="bi bi-arrow-counterclockwise"></i></button>' +
        '<button class="btn btn-sm btn-outline-danger" title="Hapus permanen" onclick="actionDeletePermanent(\'' + item.id + '\')">' +
        '<i class="bi bi-trash3"></i></button>' +
        '</div>' +
        '<div class="item-meta mt-1">Dihapus: ' + fmtDate(item.deletedAt) + '</div>' +
        '</div>';
    }).join('');

    grid.innerHTML = folderHTML + fileHTML;
    // Lazy-load thumbnail untuk file gambar di trash
    lazyLoadImageThumbs(grid, function(id) {
      return gsRun('getFileContent', state.token, id);
    });
  }).catch(function(e) { showLoading(false); console.error(e); });

  document.getElementById('btnEmptyTrash').onclick = function() {
    showDeleteConfirm('Kosongkan semua sampah?', 'Kosongkan', function() {
      showLoading(true);
      gsRun('emptyTrash', state.token).then(function(res) {
        showLoading(false);
        if (res && res.success) { toast('success', res.count + ' item dihapus permanen.'); loadTrash(); }
        else toast('error', (res && res.message) || 'Gagal.');
      }).catch(function() { showLoading(false); toast('error', 'Gagal.'); });
    });
  };

  document.getElementById('btnTrashBack').onclick = function() {
    showTrashRoot();
  };
}

function showTrashRoot() {
  document.getElementById('trashRootPanel').classList.remove('d-none');
  document.getElementById('trashFolderPanel').classList.add('d-none');
}

function openTrashFolder(folderId, folderName) {
  document.getElementById('trashRootPanel').classList.add('d-none');
  document.getElementById('trashFolderPanel').classList.remove('d-none');
  document.getElementById('trashFolderName').textContent = folderName;

  var grid  = document.getElementById('trashFolderGrid');
  var empty = document.getElementById('trashFolderEmpty');
  grid.innerHTML = '<div class="text-center p-3"><div class="spinner-border spinner-border-sm text-primary"></div></div>';
  empty.classList.add('d-none');

  gsRun('listFilesInTrashFolder', state.token, folderId).then(function(items) {
    if (!items || items.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('d-none');
      return;
    }
    grid.innerHTML = items.map(function(item) {
      var isImage = item.mimeType && item.mimeType.indexOf('image/') === 0;
      var thumbHtml = isImage
        ? '<div class="item-thumb-wrap" id="thumb_' + item.id + '">' +
            '<span class="thumb-spinner"><i class="bi bi-image" style="font-size:1.6rem;color:#CBD5E1;"></i></span>' +
          '</div>'
        : '<i class="bi ' + iconForMime(item.mimeType) + ' item-icon"></i>';
      return '<div class="item-card" data-file-id="' + item.id + '" data-mime="' + escHtml(item.mimeType) + '">' +
        thumbHtml +
        '<div class="item-name">' + escHtml(item.nama) + '</div>' +
        '<div class="item-meta">' + fmtSize(item.ukuran) + '</div>' +
        '<div class="mt-2 d-flex gap-1 justify-content-center">' +
        '<button class="btn btn-sm btn-outline-primary" title="Pulihkan file ini" onclick="actionRestore(\'' + item.id + '\')">' +
        '<i class="bi bi-arrow-counterclockwise"></i></button>' +
        '<button class="btn btn-sm btn-outline-danger" title="Hapus permanen" onclick="actionDeletePermanent(\'' + item.id + '\')">' +
        '<i class="bi bi-trash3"></i></button>' +
        '</div>' +
        '<div class="item-meta mt-1">Dihapus: ' + fmtDate(item.deletedAt) + '</div>' +
        '</div>';
    }).join('');
    // Lazy-load thumbnail untuk file gambar di dalam folder trash
    lazyLoadImageThumbs(grid, function(id) {
      return gsRun('getFileContent', state.token, id);
    });
  }).catch(function(e) {
    grid.innerHTML = '<p class="text-danger small">Gagal memuat isi folder.</p>';
    console.error(e);
  });
}

function actionRestoreFolder(id) {
  showDeleteConfirm('Pulihkan folder dan semua isinya?', 'Pulihkan', function() {
    showLoading(true);
    gsRun('restoreFolderFromTrash', state.token, id).then(function(res) {
      showLoading(false);
      if (res && res.success) {
        toast('success', 'Folder dan ' + (res.restoredFiles || 0) + ' file berhasil dipulihkan.');
        loadTrash();
      } else toast('error', (res && res.message) || 'Gagal memulihkan folder.');
    }).catch(function(e) { showLoading(false); toast('error', 'Gagal: ' + String(e)); });
  });
}

function actionDeleteFolderPermanent(id) {
  showDeleteConfirm('Hapus folder permanen? File di dalamnya ikut terhapus.', 'Hapus', function() {
    showLoading(true);
    gsRun('deleteFolderPermanent', state.token, id).then(function(res) {
      showLoading(false);
      if (res && res.success) { toast('success', 'Folder dihapus permanen.'); loadTrash(); }
      else toast('error', (res && res.message) || 'Gagal.');
    }).catch(function() { showLoading(false); toast('error', 'Gagal.'); });
  });
}

function actionRestore(id) {
  showLoading(true);
  gsRun('restoreFromTrash', state.token, id).then(function(res) {
    showLoading(false);
    if (res && res.success) { toast('success', 'File berhasil dipulihkan.'); loadTrash(); }
    else toast('error', (res && res.message) || 'Gagal memulihkan file.');
  }).catch(function(e) { showLoading(false); toast('error', 'Gagal: ' + String(e)); });
}

function actionDeletePermanent(id) {
  showDeleteConfirm('Hapus permanen?', 'Hapus', function() {
    showLoading(true);
    gsRun('deletePermanent', state.token, id).then(function(res) {
      showLoading(false);
      if (res && res.success) { toast('success', 'File dihapus permanen.'); loadTrash(); }
      else toast('error', (res && res.message) || 'Gagal.');
    }).catch(function() { showLoading(false); toast('error', 'Gagal.'); });
  });
}

/* ---- STORAGE ---- */

function loadStorage() {
  showLoading(true);
  gsRun('getStorageInfo', state.token).then(function(info) {
    showLoading(false);
    if (!info || !info.success) return;

    var pct = Math.min(100, (info.totalSize / info.quota * 100));
    document.getElementById('storageBar').style.width = pct.toFixed(1) + '%';
    document.getElementById('storageDetail').innerHTML =
      '<strong>' + fmtSize(info.totalSize) + '</strong> digunakan dari ' +
      fmtSize(info.quota) + ' (' + pct.toFixed(1) + '%) - ' + info.fileCount + ' file';

    document.getElementById('trashStorageInfo').innerHTML =
      'Ukuran sampah: <strong>' + fmtSize(info.trashSize) + '</strong> (' +
      info.trashCount + ' file). ' +
      '<a href="javascript:void(0);" onclick="switchView(' + "'" + 'trash' + "'" + ')">Buka Tempat Sampah</a>';

    // === GRADIENT CIRCULAR GAUGE ===
    var labels = Object.keys(info.byType);
    var data   = labels.map(function(k) { return info.byType[k]; });

    var wrap = document.getElementById('storageChart').parentElement;
    wrap.innerHTML =
      '<h6 class="panel-title">Per Tipe File</h6>' +
      '<div style="display:flex;flex-direction:column;align-items:center;gap:20px;">' +
        '<canvas id="storageGauge" width="220" height="220"></canvas>' +
        '<div id="storageTypeLegend" style="display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:center;"></div>' +
      '</div>';

    var canvas = document.getElementById('storageGauge');
    var ctx    = canvas.getContext('2d');
    var cx = 110, cy = 110, r = 88, lw = 18;
    var total  = data.reduce(function(s, v) { return s + v; }, 0);

    var palette = [
      ['#00f2fe','#4facfe'],
      ['#f093fb','#f5576c'],
      ['#43e97b','#38f9d7'],
      ['#fa709a','#fee140'],
      ['#a18cd1','#fbc2eb'],
      ['#fccb90','#d57eeb'],
      ['#a1c4fd','#c2e9fb']
    ];

    ctx.clearRect(0, 0, 220, 220);

    if (total === 0) {
      // Ring penuh abu-abu kalau kosong
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth   = lw;
      ctx.stroke();
    } else {
      var startAngle = -Math.PI / 2;
      var gap = 0.03; // celah antar segmen

      data.forEach(function(val, i) {
        var sweep = (val / total) * (Math.PI * 2) - gap;
        if (sweep <= 0) { startAngle += gap; return; }

        var grad = ctx.createLinearGradient(
          cx + r * Math.cos(startAngle),
          cy + r * Math.sin(startAngle),
          cx + r * Math.cos(startAngle + sweep),
          cy + r * Math.sin(startAngle + sweep)
        );
        var col = palette[i % palette.length];
        grad.addColorStop(0, col[0]);
        grad.addColorStop(1, col[1]);

        ctx.beginPath();
        ctx.arc(cx, cy, r, startAngle, startAngle + sweep);
        ctx.strokeStyle = grad;
        ctx.lineWidth   = lw;
        ctx.lineCap     = 'round';
        ctx.stroke();

        startAngle += sweep + gap;
      });
    }

    // Teks di tengah: persentase pemakaian
    ctx.fillStyle   = '#1F2937';
    ctx.font        = 'bold 28px Poppins, sans-serif';
    ctx.textAlign   = 'center';
    ctx.textBaseline= 'middle';
    ctx.fillText(pct.toFixed(1) + '%', cx, cy - 10);
    ctx.fillStyle   = '#6B7280';
    ctx.font        = '12px Inter, sans-serif';
    ctx.fillText('terpakai', cx, cy + 16);

    // Legend
    var legend = document.getElementById('storageTypeLegend');
    legend.innerHTML = labels.map(function(lbl, i) {
      var col = palette[i % palette.length];
      return '<div style="display:flex;align-items:center;gap:6px;font-size:.78rem;">' +
        '<span style="width:10px;height:10px;border-radius:50%;background:linear-gradient(135deg,' + col[0] + ',' + col[1] + ');flex-shrink:0;"></span>' +
        '<span>' + lbl + ' <span style="color:#6B7280;">(' + fmtSize(info.byType[lbl]) + ')</span></span>' +
      '</div>';
    }).join('');

    if (labels.length === 0) {
      legend.innerHTML = '<p class="text-muted">Belum ada file.</p>';
    }

  }).catch(function(e) { showLoading(false); console.error(e); });
}

/* ═══════════════════════════════════════
   FAB "+ BARU" — Floating Action Button
   ═══════════════════════════════════════ */
(function() {
  var fab     = document.getElementById('fabNew');
  var fabBtn  = document.getElementById('fabMainBtn');
  var fabBd   = document.getElementById('fabBackdrop');
  if (!fab || !fabBtn) return;

  function openFab() {
    fab.classList.add('active');
    fabBtn.classList.add('open');
    fabBd.classList.add('active');
  }
  function closeFab() {
    fab.classList.remove('active');
    fabBtn.classList.remove('open');
    fabBd.classList.remove('active');
  }
  function toggleFab() {
    fab.classList.contains('active') ? closeFab() : openFab();
  }

  fabBtn.addEventListener('click', function(e) { e.stopPropagation(); toggleFab(); });
  fabBd.addEventListener('click', closeFab);

  // Only show FAB on files view
  document.addEventListener('viewChanged', function(e) {
    if (e.detail === 'files') {
      fab.style.display = '';
    } else {
      fab.style.display = 'none';
      closeFab();
    }
  });
  // Hide by default, shown when files view is active
  fab.style.display = 'none';
})();

/* ══════════════════════════════════════════════
   BACKGROUND SYSTEM — preset, upload, opacity
   ══════════════════════════════════════════════ */
(function() {
  var PRESETS = {
    'preset-aurora':   'linear-gradient(135deg,#667eea,#764ba2)',
    'preset-sunset':   'linear-gradient(135deg,#f093fb,#f5576c)',
    'preset-ocean':    'linear-gradient(135deg,#4facfe,#00f2fe)',
    'preset-forest':   'linear-gradient(135deg,#43e97b,#38f9d7)',
    'preset-midnight': 'linear-gradient(135deg,#0f0c29,#302b63,#24243e)',
    'preset-peach':    'linear-gradient(135deg,#ffecd2,#fcb69f)',
    'preset-sky':      'linear-gradient(135deg,#a1c4fd,#c2e9fb)',
  };
  var LS_BG      = 'mydrive_bg';
  var LS_OVERLAY = 'mydrive_bg_overlay';
  var LS_IMG     = 'mydrive_bg_img';

  function applyBg(bg, overlayPct, imgDataUrl) {
    var body = document.body;
    var root = document.documentElement;
    overlayPct = overlayPct !== undefined ? overlayPct : 18;

    if (!bg && !imgDataUrl) {
      // Reset — kembali ke gradient default CSS
      body.classList.remove('has-bg');
      body.style.backgroundImage = '';
      body.style.background = '';
      root.style.setProperty('--glass-bg',      'rgba(255,255,255,0.72)');
      root.style.setProperty('--glass-sidebar',  'rgba(255,255,255,0.60)');
      root.style.setProperty('--glass-topbar',   'rgba(255,255,255,0.72)');
      root.style.setProperty('--glass-card',     'rgba(255,255,255,0.55)');
      root.style.setProperty('--bg-overlay',     'rgba(30,60,120,0.18)');
      root.style.setProperty('--text',           '#1F2937');
      root.style.setProperty('--muted',          '#6B7280');
      return;
    }

    body.classList.add('has-bg');

    if (imgDataUrl) {
      body.style.backgroundImage = 'url(' + imgDataUrl + ')';
    } else if (PRESETS[bg]) {
      body.style.backgroundImage = PRESETS[bg];
    }

    // Dark presets → lighter glass panels
    var isDark = (bg === 'preset-midnight');
    if (isDark) {
      root.style.setProperty('--glass-bg',      'rgba(20,20,40,0.72)');
      root.style.setProperty('--glass-sidebar',  'rgba(15,15,35,0.80)');
      root.style.setProperty('--glass-topbar',   'rgba(15,15,35,0.80)');
      root.style.setProperty('--glass-card',     'rgba(20,20,40,0.65)');
      root.style.setProperty('--text',            '#f1f5f9');
      root.style.setProperty('--muted',           '#94a3b8');
    } else {
      root.style.setProperty('--glass-bg',      'rgba(255,255,255,0.55)');
      root.style.setProperty('--glass-sidebar',  'rgba(255,255,255,0.45)');
      root.style.setProperty('--glass-topbar',   'rgba(255,255,255,0.60)');
      root.style.setProperty('--glass-card',     'rgba(255,255,255,0.45)');
      root.style.setProperty('--text',            '#1F2937');
      root.style.setProperty('--muted',           '#6B7280');
    }

    var alpha = (overlayPct / 100).toFixed(2);
    var overlay = isDark
      ? 'rgba(5,8,24,' + alpha + ')'
      : 'rgba(30,60,120,' + alpha + ')';
    root.style.setProperty('--bg-overlay', overlay);
  }

  function loadSaved() {
    var bg  = localStorage.getItem(LS_BG)      || '';
    var pct = parseInt(localStorage.getItem(LS_OVERLAY)) || 18;
    var img = localStorage.getItem(LS_IMG)     || '';
    applyBg(bg, pct, img);
    syncUI(bg, pct);
  }

  function syncUI(bg, pct) {
    document.querySelectorAll('.bg-preset').forEach(function(el) {
      el.classList.toggle('active', el.dataset.bg === bg);
    });
    var slider = document.getElementById('bgOverlaySlider');
    var valEl  = document.getElementById('bgOverlayVal');
    if (slider) { slider.value = pct; }
    if (valEl)  { valEl.textContent = pct + '%'; }
  }

  // Init presets click
  function initBgPicker() {
    document.querySelectorAll('.bg-preset').forEach(function(el) {
      el.addEventListener('click', function() {
        var bg  = el.dataset.bg;
        var pct = parseInt(document.getElementById('bgOverlaySlider').value) || 18;
        // Clear custom image if preset chosen
        if (bg !== '') localStorage.removeItem(LS_IMG);
        else           localStorage.removeItem(LS_IMG);
        localStorage.setItem(LS_BG, bg);
        applyBg(bg, pct, bg ? '' : '');
        syncUI(bg, pct);
      });
    });

    var slider = document.getElementById('bgOverlaySlider');
    if (slider) {
      slider.addEventListener('input', function() {
        var pct = parseInt(this.value);
        var bg  = localStorage.getItem(LS_BG) || '';
        var img = localStorage.getItem(LS_IMG) || '';
        document.getElementById('bgOverlayVal').textContent = pct + '%';
        localStorage.setItem(LS_OVERLAY, pct);
        applyBg(bg, pct, img);
      });
    }

    var uploadInput = document.getElementById('bgUploadInput');
    if (uploadInput) {
      uploadInput.addEventListener('change', function() {
        var file = this.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(e) {
          var dataUrl = e.target.result;
          var pct = parseInt(document.getElementById('bgOverlaySlider').value) || 18;
          try { localStorage.setItem(LS_IMG, dataUrl); } catch(err) {
            // If too large for localStorage, compress
            alert('Gambar terlalu besar. Coba gambar yang lebih kecil (< 2MB).');
            return;
          }
          localStorage.setItem(LS_BG, 'custom');
          applyBg('custom', pct, dataUrl);
          // Mark "custom" as active — unmark presets
          document.querySelectorAll('.bg-preset').forEach(function(el) {
            el.classList.remove('active');
          });
        };
        reader.readAsDataURL(file);
      });
    }

    var resetBtn = document.getElementById('btnResetBg');
    if (resetBtn) {
      resetBtn.addEventListener('click', function() {
        localStorage.removeItem(LS_BG);
        localStorage.removeItem(LS_OVERLAY);
        localStorage.removeItem(LS_IMG);
        applyBg('', 18, '');
        syncUI('', 18);
      });
    }
  }

  // Load on page ready
  loadSaved();
  // Init picker controls after DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBgPicker);
  } else {
    initBgPicker();
  }
})();
