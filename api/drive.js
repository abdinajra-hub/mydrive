// api/drive.js
const {
  SHEET_NAMES, findRow, findAllRows, appendRow,
  updateRowById, deleteRowById, generateId, nowIso, logActivity, getDrive
} = require('./_db');
const { checkSession } = require('./auth');

const APP_URL = process.env.APP_URL || '';

function sanitize(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function hashPassword(p) { return p; }

async function getAppRootFolder() {
  const drive = getDrive();
  const rootId = process.env.ROOT_FOLDER_ID;
  if (rootId) return rootId;
  // Buat folder baru jika belum ada
  const res = await drive.files.create({
    resource: { name: 'MyDrive - Storage', mimeType: 'application/vnd.google-apps.folder' },
    fields: 'id'
  });
  return res.data.id;
}

function mapFile(f) {
  return {
    id:f.ID, nama:f.NamaFile, driveId:f.DriveID,
    folderId:f.FolderID, ukuran:f.Ukuran, mimeType:f.MimeType,
    favorite:(f.Favorite === true || String(f.Favorite).toUpperCase() === 'TRUE'),
    hasShareLink:!!f.ShareToken, createdAt:f.CreatedAt
  };
}

/* ---- FOLDER ---- */
async function createFolder(token, nama, parentId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const id = generateId();
  await appendRow(SHEET_NAMES.FOLDERS,{
    ID:id, NamaFolder:sanitize(nama).trim(),
    ParentID:parentId||'', UserID:s.user.id, CreatedAt:nowIso()
  });
  await logActivity(s.user.id,'Buat folder',nama);
  return { success:true, id };
}

async function renameFolder(token, folderId, namaBaru) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  await updateRowById(SHEET_NAMES.FOLDERS,'ID',folderId,{ NamaFolder:sanitize(namaBaru).trim() });
  await logActivity(s.user.id,'Rename folder',namaBaru);
  return { success:true };
}

async function deleteFolder(token, folderId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };

  const subFolders = await findAllRows(SHEET_NAMES.FOLDERS,'ParentID',folderId);
  for (const sub of subFolders) await deleteFolder(token, sub.ID);

  const files = await findAllRows(SHEET_NAMES.FILES,'FolderID',folderId);
  for (const f of files) await deleteFile(token, f.ID);

  const folder = await findRow(SHEET_NAMES.FOLDERS,'ID',folderId);
  if (folder) {
    await appendRow(SHEET_NAMES.TRASH_FOLDERS, {
      ID:folder.ID, NamaFolder:folder.NamaFolder,
      ParentID:folder.ParentID, UserID:folder.UserID, DeletedAt:nowIso()
    });
    await deleteRowById(SHEET_NAMES.FOLDERS,'ID',folderId);
  }
  return { success:true };
}

async function listFolders(token, parentId) {
  const s = await checkSession(token);
  if (!s.success) return [];
  const rows = await findAllRows(SHEET_NAMES.FOLDERS,'UserID',s.user.id);
  return rows
    .filter(f => String(f.ParentID||'') === String(parentId||''))
    .map(f => ({ id:f.ID, nama:f.NamaFolder, parentId:f.ParentID, createdAt:f.CreatedAt }));
}

/* ---- FILE ---- */
async function uploadFile(token, fileData) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  try {
    const drive    = getDrive();
    const rootId   = await getAppRootFolder();
    const buffer   = Buffer.from(fileData.base64, 'base64');
    const { Readable } = require('stream');
    const stream   = Readable.from(buffer);
    const res      = await drive.files.create({
      resource: { name: fileData.filename, parents: [rootId] },
      media:    { mimeType: fileData.mimeType, body: stream },
      fields:   'id,size'
    });
    const driveId  = res.data.id;
    const size     = res.data.size || buffer.length;
    const id       = generateId();
    await appendRow(SHEET_NAMES.FILES,{
      ID:id, NamaFile:sanitize(fileData.filename), DriveID:driveId,
      FolderID:fileData.folderId||'', UserID:s.user.id, Ukuran:size,
      MimeType:fileData.mimeType, Favorite:false,
      ShareToken:'', SharePassword:'', ShareExpiry:'', CreatedAt:nowIso()
    });
    await logActivity(s.user.id,'Upload',fileData.filename);
    return { success:true, id, size };
  } catch(e) { return { success:false, message:'Gagal upload: ' + e.message }; }
}

async function listFiles(token, folderId) {
  const s = await checkSession(token);
  if (!s.success) return [];
  const rows = await findAllRows(SHEET_NAMES.FILES,'UserID',s.user.id);
  return rows
    .filter(f => String(f.FolderID||'') === String(folderId||''))
    .map(mapFile);
}

async function searchFiles(token, keyword) {
  const s = await checkSession(token);
  if (!s.success) return [];
  const kw   = String(keyword||'').toLowerCase();
  const rows = await findAllRows(SHEET_NAMES.FILES,'UserID',s.user.id);
  return rows.filter(f => String(f.NamaFile).toLowerCase().includes(kw)).map(mapFile);
}

async function getFavoriteFiles(token) {
  const s = await checkSession(token);
  if (!s.success) return [];
  const rows = await findAllRows(SHEET_NAMES.FILES,'UserID',s.user.id);
  return rows.filter(f => f.Favorite === true || String(f.Favorite).toUpperCase() === 'TRUE').map(mapFile);
}

async function renameFile(token, fileId, namaBaru) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const f = await findRow(SHEET_NAMES.FILES,'ID',fileId);
  if (!f) return { success:false, message:'File tidak ditemukan.' };
  const drive = getDrive();
  await drive.files.update({ fileId: f.DriveID, resource: { name: namaBaru } });
  await updateRowById(SHEET_NAMES.FILES,'ID',fileId,{ NamaFile:sanitize(namaBaru) });
  await logActivity(s.user.id,'Rename file',namaBaru);
  return { success:true };
}

async function deleteFile(token, fileId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const f = await findRow(SHEET_NAMES.FILES,'ID',fileId);
  if (!f) return { success:false, message:'File tidak ditemukan.' };
  await appendRow(SHEET_NAMES.TRASH,{
    ID:f.ID, NamaFile:f.NamaFile, DriveID:f.DriveID,
    FolderID:f.FolderID, UserID:s.user.id,
    Ukuran:f.Ukuran, MimeType:f.MimeType, DeletedAt:nowIso()
  });
  await deleteRowById(SHEET_NAMES.FILES,'ID',fileId);
  await logActivity(s.user.id,'Hapus file (trash)',f.NamaFile);
  return { success:true };
}

async function moveFile(token, fileId, folderIdTujuan) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  await updateRowById(SHEET_NAMES.FILES,'ID',fileId,{ FolderID:folderIdTujuan||'' });
  await logActivity(s.user.id,'Pindah file','');
  return { success:true };
}

async function toggleFavorite(token, fileId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const f = await findRow(SHEET_NAMES.FILES,'ID',fileId);
  if (!f) return { success:false, message:'File tidak ditemukan.' };
  const nv = !(f.Favorite === true || String(f.Favorite).toUpperCase() === 'TRUE');
  await updateRowById(SHEET_NAMES.FILES,'ID',fileId,{ Favorite:nv });
  return { success:true, favorite:nv };
}

async function getFileContent(token, fileId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const f = await findRow(SHEET_NAMES.FILES,'ID',fileId);
  if (!f || String(f.UserID) !== String(s.user.id)) return { success:false, message:'File tidak ditemukan.' };
  const drive = getDrive();
  const res   = await drive.files.get({ fileId: f.DriveID, alt: 'media' }, { responseType: 'arraybuffer' });
  const base64 = Buffer.from(res.data).toString('base64');
  await logActivity(s.user.id,'Download/Preview',f.NamaFile);
  return { success:true, nama:f.NamaFile, mimeType:f.MimeType, base64 };
}

/* ---- SHARE LINK ---- */
async function generateShareLink(token, fileId, options) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const f = await findRow(SHEET_NAMES.FILES,'ID',fileId);
  if (!f) return { success:false, message:'File tidak ditemukan.' };
  const shareToken = f.ShareToken || generateId().replace(/-/g,'').substring(0,10);
  const pwHash     = (options && options.password) ? hashPassword(options.password) : '';
  const expiry     = (options && options.expiryDate) ? options.expiryDate : '';
  await updateRowById(SHEET_NAMES.FILES,'ID',fileId,{ ShareToken:shareToken, SharePassword:pwHash, ShareExpiry:expiry });
  await logActivity(s.user.id,'Buat share link',f.NamaFile);
  const url = `${APP_URL}?share=${shareToken}`;
  return { success:true, url, token:shareToken };
}

async function getSharedFileInfo(shareToken, password) {
  const f = await findRow(SHEET_NAMES.FILES,'ShareToken',shareToken);
  if (!f) return { success:false, message:'Link tidak ditemukan atau sudah tidak berlaku.' };
  if (f.ShareExpiry && new Date(f.ShareExpiry).getTime() < Date.now())
    return { success:false, message:'Link berbagi ini sudah kedaluwarsa.' };
  if (f.SharePassword) {
    if (!password) return { success:false, requiresPassword:true };
    if (hashPassword(password) !== f.SharePassword)
      return { success:false, requiresPassword:true, message:'Password salah.' };
  }
  return { success:true, nama:f.NamaFile, ukuran:f.Ukuran, mimeType:f.MimeType, fileId:f.ID };
}

async function getSharedFileContent(shareToken, password) {
  const info = await getSharedFileInfo(shareToken, password);
  if (!info.success) return info;
  const f     = await findRow(SHEET_NAMES.FILES,'ID',info.fileId);
  const drive = getDrive();
  const res   = await drive.files.get({ fileId: f.DriveID, alt: 'media' }, { responseType: 'arraybuffer' });
  const base64 = Buffer.from(res.data).toString('base64');
  return { success:true, nama:f.NamaFile, mimeType:f.MimeType, base64 };
}

/* ---- DASHBOARD & ACTIVITY ---- */
async function getDashboardStats(token) {
  const s = await checkSession(token);
  if (!s.success) return { success:false };
  const files   = await findAllRows(SHEET_NAMES.FILES,'UserID',s.user.id);
  const folders = await findAllRows(SHEET_NAMES.FOLDERS,'UserID',s.user.id);
  const pdfCount = files.filter(f => f.MimeType === 'application/pdf').length;
  const shrCount = files.filter(f => !!f.ShareToken).length;
  const totSize  = files.reduce((sum,f) => sum + (Number(f.Ukuran)||0), 0);

  const { sheetToObjects } = require('./_db');
  const allActs = await sheetToObjects(SHEET_NAMES.ACTIVITY);
  const acts    = allActs.filter(a => String(a.UserID) === String(s.user.id));
  acts.sort((a,b) => new Date(b.Timestamp) - new Date(a.Timestamp));

  const recent = [...files].sort((a,b) => new Date(b.CreatedAt) - new Date(a.CreatedAt))
    .slice(0,5).map(mapFile);

  const monthly = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    monthly[`${d.getFullYear()}-${d.getMonth()+1}`] = 0;
  }
  acts.forEach(a => {
    const d = new Date(a.Timestamp);
    const k = `${d.getFullYear()}-${d.getMonth()+1}`;
    if (monthly.hasOwnProperty(k)) monthly[k]++;
  });

  return {
    success:true,
    totalFile:files.length, totalFolder:folders.length,
    totalPdf:pdfCount, totalShareLink:shrCount, totalSize:totSize,
    recentFiles:recent,
    recentActivities:acts.slice(0,8).map(a => ({ aktivitas:a.Aktivitas, file:a.File, waktu:a.Timestamp })),
    monthlyChart:monthly
  };
}

async function getActivityLog(token) {
  const s = await checkSession(token);
  if (!s.success) return [];
  const { sheetToObjects } = require('./_db');
  const allActs = await sheetToObjects(SHEET_NAMES.ACTIVITY);
  const acts    = allActs.filter(a => String(a.UserID) === String(s.user.id));
  acts.sort((a,b) => new Date(b.Timestamp) - new Date(a.Timestamp));
  return acts.map(a => ({ aktivitas:a.Aktivitas, file:a.File, waktu:a.Timestamp }));
}

// Main handler
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { action, token, ...data } = req.body;

  try {
    let result;
    switch(action) {
      case 'createFolder':        result = await createFolder(token, data.nama, data.parentId); break;
      case 'renameFolder':        result = await renameFolder(token, data.folderId, data.namaBaru); break;
      case 'deleteFolder':        result = await deleteFolder(token, data.folderId); break;
      case 'listFolders':         result = await listFolders(token, data.parentId); break;
      case 'uploadFile':          result = await uploadFile(token, data); break;
      case 'listFiles':           result = await listFiles(token, data.folderId); break;
      case 'searchFiles':         result = await searchFiles(token, data.keyword); break;
      case 'getFavoriteFiles':    result = await getFavoriteFiles(token); break;
      case 'renameFile':          result = await renameFile(token, data.fileId, data.namaBaru); break;
      case 'deleteFile':          result = await deleteFile(token, data.fileId); break;
      case 'moveFile':            result = await moveFile(token, data.fileId, data.folderIdTujuan); break;
      case 'toggleFavorite':      result = await toggleFavorite(token, data.fileId); break;
      case 'getFileContent':      result = await getFileContent(token, data.fileId); break;
      case 'generateShareLink':   result = await generateShareLink(token, data.fileId, data.options); break;
      case 'getSharedFileInfo':   result = await getSharedFileInfo(data.shareToken, data.password); break;
      case 'getSharedFileContent':result = await getSharedFileContent(data.shareToken, data.password); break;
      case 'getDashboardStats':   result = await getDashboardStats(token); break;
      case 'getActivityLog':      result = await getActivityLog(token); break;
      default: result = { success:false, message:'Action tidak dikenal.' };
    }
    res.json(result);
  } catch(e) {
    res.status(500).json({ success:false, message:'Server error: ' + e.message });
  }
};
