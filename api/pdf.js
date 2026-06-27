// api/pdf.js
// PDF generator - menggunakan pdf-lib (pure JS, tanpa DocumentApp)
const { SHEET_NAMES, appendRow, generateId, nowIso, logActivity, getDrive } = require('./_db');
const { checkSession } = require('./auth');

function sanitize(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

async function getAppRootFolder() {
  return process.env.ROOT_FOLDER_ID || '';
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { action, token, ...data } = req.body;

  if (action !== 'imagesToPdf') {
    return res.json({ success:false, message:'Action tidak dikenal.' });
  }

  try {
    const s = await checkSession(token);
    if (!s.success) return res.json({ success:false, message:'Sesi tidak valid.' });

    const { PDFDocument, rgb } = require('pdf-lib');
    const images   = data.images || [];
    const filename = sanitize(data.filename || 'Dokumen') + '.pdf';
    const options  = data.options || {};
    const folderId = data.folderId || '';

    if (!images.length) return res.json({ success:false, message:'Tidak ada gambar.' });

    const pdfDoc = await PDFDocument.create();

    // Cover page
    if (options.cover) {
      const page = pdfDoc.addPage([595, 842]);
      const { width, height } = page.getSize();
      page.drawText(String(options.cover), {
        x: 50, y: height / 2 + 30,
        size: 28, color: rgb(0.15, 0.15, 0.15)
      });
      const now = new Date().toLocaleDateString('id-ID', { day:'2-digit', month:'long', year:'numeric' });
      page.drawText(now, { x: 50, y: height / 2 - 10, size: 14, color: rgb(0.4, 0.4, 0.4) });
    }

    // Images
    for (const img of images) {
      const bytes = Buffer.from(img.base64, 'base64');
      let embedded;
      try {
        if (img.mimeType === 'image/png') embedded = await pdfDoc.embedPng(bytes);
        else embedded = await pdfDoc.embedJpg(bytes);
      } catch(e) { continue; }

      const page   = pdfDoc.addPage([595, 842]);
      const margin = 18;
      const maxW   = 595 - margin * 2;
      const maxH   = 842 - margin * 2;
      const scale  = Math.min(maxW / embedded.width, maxH / embedded.height);
      const w      = embedded.width  * scale;
      const h      = embedded.height * scale;
      page.drawImage(embedded, {
        x: (595 - w) / 2,
        y: (842 - h) / 2,
        width: w, height: h
      });

      // Watermark
      if (options.watermark) {
        page.drawText(String(options.watermark), {
          x: 50, y: 30, size: 10, color: rgb(0.7, 0.7, 0.7), opacity: 0.5
        });
      }

      // Page numbers
      if (options.pageNumbers) {
        const pageNum = pdfDoc.getPageCount();
        page.drawText(`- ${pageNum} -`, { x: 270, y: 20, size: 10, color: rgb(0.5, 0.5, 0.5) });
      }
    }

    const pdfBytes = await pdfDoc.save();
    const base64   = Buffer.from(pdfBytes).toString('base64');

    // Upload ke Google Drive
    const drive  = getDrive();
    const rootId = await getAppRootFolder();
    const { Readable } = require('stream');
    const stream = Readable.from(Buffer.from(pdfBytes));
    const driveRes = await drive.files.create({
      resource: { name: filename, parents: rootId ? [rootId] : [] },
      media:    { mimeType: 'application/pdf', body: stream },
      fields:   'id,size'
    });
    const driveId = driveRes.data.id;
    const size    = driveRes.data.size || pdfBytes.length;
    const id      = generateId();
    await appendRow(SHEET_NAMES.FILES,{
      ID:id, NamaFile:filename, DriveID:driveId,
      FolderID:folderId, UserID:s.user.id, Ukuran:size,
      MimeType:'application/pdf', Favorite:false,
      ShareToken:'', SharePassword:'', ShareExpiry:'', CreatedAt:nowIso()
    });
    await logActivity(s.user.id,'Generate PDF',filename);
    return res.json({ success:true, id, nama:filename });
  } catch(e) {
    return res.status(500).json({ success:false, message:'Gagal membuat PDF: ' + e.message });
  }
};
