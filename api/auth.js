// api/auth.js
const {
  SHEET_NAMES, findRow, findAllRows, appendRow,
  updateRowById, deleteRowById, generateId, nowIso, logActivity
} = require('./_db');
const nodemailer = require('nodemailer');

const SESSION_HOURS    = 8  * 60 * 60 * 1000;
const SESSION_REMEMBER = 30 * 24 * 60 * 60 * 1000;
const RESET_VALID      = 15 * 60 * 1000;

function hashPassword(p) { return p; } // plain text

function isValidEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

function sanitize(s) {
  return String(s || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function getMailer() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS }
  });
}

const APP_URL = process.env.APP_URL || '';

async function registerUser(data) {
  try {
    const nama    = sanitize(data.nama).trim();
    const email   = String(data.email).trim().toLowerCase();
    const pass    = data.password;
    const confirm = data.confirmPassword;

    if (!nama || !email || !pass)  return { success:false, message:'Semua field wajib diisi.' };
    if (!isValidEmail(email))      return { success:false, message:'Format email tidak valid.' };
    if (pass.length < 6)           return { success:false, message:'Password minimal 6 karakter.' };
    if (pass !== confirm)          return { success:false, message:'Konfirmasi password tidak cocok.' };
    if (await findRow(SHEET_NAMES.USERS,'Email',email)) return { success:false, message:'Email sudah terdaftar.' };

    const id = generateId();
    await appendRow(SHEET_NAMES.USERS, {
      ID:id, Nama:nama, Email:email,
      PasswordHash:hashPassword(pass),
      Foto:'', Verified:false, CreatedAt:nowIso()
    });

    // Kirim email verifikasi
    const verifyUrl = `${APP_URL}/api/verify?uid=${id}`;
    await getMailer().sendMail({
      from: process.env.GMAIL_USER,
      to: email,
      subject: 'Verifikasi Akun My Drive',
      text: `Klik tautan berikut untuk memverifikasi email Anda:\n\n${verifyUrl}\n\nJika Anda tidak mendaftar, abaikan email ini.\n\nTim My Drive`
    });

    await logActivity(id, 'Registrasi', '');
    return { success:true, message:'Registrasi berhasil. Silakan cek email untuk verifikasi.' };
  } catch(e) { return { success:false, message:'Error: ' + e.message }; }
}

async function loginUser(data) {
  try {
    const email    = String(data.email).trim().toLowerCase();
    const pass     = data.password;
    const remember = !!data.remember;

    const user = await findRow(SHEET_NAMES.USERS,'Email',email);
    if (!user || user.PasswordHash !== hashPassword(pass))
      return { success:false, message:'Email atau password salah.' };

    const verified = user.Verified;
    if (verified !== true && String(verified).toUpperCase() !== 'TRUE')
      return { success:false, message:'Email belum diverifikasi. Silakan cek inbox.' };

    const token     = generateId().replace(/-/g,'') + generateId().replace(/-/g,'');
    const expiresAt = new Date(Date.now() + (remember ? SESSION_REMEMBER : SESSION_HOURS)).toISOString();
    await appendRow(SHEET_NAMES.SESSIONS,{ Token:token, UserID:user.ID, ExpiresAt:expiresAt, CreatedAt:nowIso() });
    await logActivity(user.ID,'Login','');
    return { success:true, token, user:{ id:user.ID, nama:user.Nama, email:user.Email, foto:user.Foto } };
  } catch(e) { return { success:false, message:'Error: ' + e.message }; }
}

async function checkSession(token) {
  if (!token) return { success:false };
  const s = await findRow(SHEET_NAMES.SESSIONS,'Token',token);
  if (!s) return { success:false };
  if (new Date(s.ExpiresAt).getTime() < Date.now()) {
    await deleteRowById(SHEET_NAMES.SESSIONS,'Token',token);
    return { success:false };
  }
  const user = await findRow(SHEET_NAMES.USERS,'ID',s.UserID);
  if (!user) return { success:false };
  return { success:true, user:{ id:user.ID, nama:user.Nama, email:user.Email, foto:user.Foto } };
}

async function logoutUser(token) {
  await deleteRowById(SHEET_NAMES.SESSIONS,'Token',token);
  return { success:true };
}

async function requestPasswordReset(email) {
  email = String(email).trim().toLowerCase();
  const user = await findRow(SHEET_NAMES.USERS,'Email',email);
  const msg  = 'Jika email terdaftar, kode reset telah dikirim.';
  if (!user) return { success:true, message:msg };
  const code      = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + RESET_VALID).toISOString();
  try { await deleteRowById(SHEET_NAMES.RESETCODES,'Email',email); } catch(e) {}
  await appendRow(SHEET_NAMES.RESETCODES,{ Email:email, Code:code, ExpiresAt:expiresAt });
  await getMailer().sendMail({
    from: process.env.GMAIL_USER,
    to: email,
    subject: 'Kode Reset Password My Drive',
    text: `Kode reset password Anda: ${code}\nBerlaku selama 15 menit.`
  });
  return { success:true, message:msg };
}

async function resetPassword(data) {
  const email = String(data.email).trim().toLowerCase();
  const code  = String(data.code).trim();
  const newP  = data.newPassword;
  const rec   = await findRow(SHEET_NAMES.RESETCODES,'Email',email);
  if (!rec || rec.Code !== code)   return { success:false, message:'Kode reset tidak valid.' };
  if (new Date(rec.ExpiresAt).getTime() < Date.now()) return { success:false, message:'Kode reset sudah kedaluwarsa.' };
  if (!newP || newP.length < 6)   return { success:false, message:'Password minimal 6 karakter.' };
  const user = await findRow(SHEET_NAMES.USERS,'Email',email);
  if (!user) return { success:false, message:'Akun tidak ditemukan.' };
  await updateRowById(SHEET_NAMES.USERS,'ID',user.ID,{ PasswordHash:hashPassword(newP) });
  await deleteRowById(SHEET_NAMES.RESETCODES,'Email',email);
  await logActivity(user.ID,'Reset password','');
  return { success:true, message:'Password berhasil diubah. Silakan login.' };
}

async function updateProfile(token, data) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  if (data.nama) await updateRowById(SHEET_NAMES.USERS,'ID',s.user.id,{ Nama:sanitize(data.nama).trim() });
  await logActivity(s.user.id,'Update profil','');
  return { success:true, message:'Profil berhasil diperbarui.' };
}

async function changePassword(token, data) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const user = await findRow(SHEET_NAMES.USERS,'ID',s.user.id);
  if (user.PasswordHash !== hashPassword(data.oldPassword))
    return { success:false, message:'Password lama salah.' };
  if (!data.newPassword || data.newPassword.length < 6)
    return { success:false, message:'Password baru minimal 6 karakter.' };
  await updateRowById(SHEET_NAMES.USERS,'ID',user.ID,{ PasswordHash:hashPassword(data.newPassword) });
  await logActivity(user.ID,'Ubah password','');
  return { success:true, message:'Password berhasil diubah.' };
}

// Main handler
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { action, ...data } = req.body;

  try {
    let result;
    switch(action) {
      case 'register':         result = await registerUser(data); break;
      case 'login':            result = await loginUser(data); break;
      case 'logout':           result = await logoutUser(data.token); break;
      case 'checkSession':     result = await checkSession(data.token); break;
      case 'requestReset':     result = await requestPasswordReset(data.email); break;
      case 'resetPassword':    result = await resetPassword(data); break;
      case 'updateProfile':    result = await updateProfile(data.token, data); break;
      case 'changePassword':   result = await changePassword(data.token, data); break;
      default: result = { success:false, message:'Action tidak dikenal.' };
    }
    res.json(result);
  } catch(e) {
    res.status(500).json({ success:false, message:'Server error: ' + e.message });
  }
};

module.exports.checkSession = checkSession;
