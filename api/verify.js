// api/verify.js
const { SHEET_NAMES, findRow, updateRowById } = require('./_db');
const APP_URL = process.env.APP_URL || '/';

module.exports = async (req, res) => {
  const uid = req.query.uid;
  if (!uid) return res.status(400).send('<p>UID tidak ditemukan.</p>');

  try {
    const user = await findRow(SHEET_NAMES.USERS,'ID',uid);
    let success, message;
    if (!user) {
      success = false; message = 'Akun tidak ditemukan.';
    } else {
      await updateRowById(SHEET_NAMES.USERS,'ID',uid,{ Verified:true });
      success = true; message = 'Email berhasil diverifikasi. Silakan login.';
    }
    res.setHeader('Content-Type','text/html');
    res.send(`<html><body style="font-family:Arial,sans-serif;text-align:center;padding:60px;">
      <h2 style="color:${success?'#2563EB':'#DC2626'};">${success?'Verifikasi Berhasil':'Verifikasi Gagal'}</h2>
      <p>${message}</p>
      <a href="${APP_URL}" style="color:#2563EB;">Kembali ke My Drive</a>
    </body></html>`);
  } catch(e) {
    res.status(500).send('<p>Server error: ' + e.message + '</p>');
  }
};
