// api/trash.js
const {
  SHEET_NAMES, findRow, findAllRows, appendRow,
  updateRowById, deleteRowById, generateId, nowIso, logActivity, getDrive
} = require('./_db');
const { checkSession } = require('./auth');

async function listTrash(token) {
  const s = await checkSession(token);
  if (!s.success) return [];
  const rows = await findAllRows(SHEET_NAMES.TRASH,'UserID',s.user.id);
  return rows
    .sort((a,b) => new Date(b.DeletedAt) - new Date(a.DeletedAt))
    .map(f => ({ id:f.ID, nama:f.NamaFile, ukuran:f.Ukuran, mimeType:f.MimeType, deletedAt:f.DeletedAt }));
}

async function listTrashFolders(token) {
  const s = await checkSession(token);
  if (!s.success) return [];
  const rows = await findAllRows(SHEET_NAMES.TRASH_FOLDERS,'UserID',s.user.id);
  return rows
    .sort((a,b) => new Date(b.DeletedAt) - new Date(a.DeletedAt))
    .map(f => ({ id:f.ID, nama:f.NamaFolder, parentId:f.ParentID, deletedAt:f.DeletedAt }));
}

async function restoreFromTrash(token, fileId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const f = await findRow(SHEET_NAMES.TRASH,'ID',fileId);
  if (!f || String(f.UserID) !== String(s.user.id))
    return { success:false, message:'File tidak ditemukan di trash.' };
  await appendRow(SHEET_NAMES.FILES,{
    ID:f.ID, NamaFile:f.NamaFile, DriveID:f.DriveID,
    FolderID:f.FolderID, UserID:f.UserID, Ukuran:f.Ukuran,
    MimeType:f.MimeType, Favorite:false,
    ShareToken:'', SharePassword:'', ShareExpiry:'', CreatedAt:nowIso()
  });
  await deleteRowById(SHEET_NAMES.TRASH,'ID',fileId);
  await logActivity(s.user.id,'Pulihkan file',f.NamaFile);
  return { success:true, message:'File berhasil dipulihkan.' };
}

async function deletePermanent(token, fileId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const f = await findRow(SHEET_NAMES.TRASH,'ID',fileId);
  if (!f || String(f.UserID) !== String(s.user.id))
    return { success:false, message:'File tidak ditemukan di trash.' };
  try {
    const drive = getDrive();
    await drive.files.delete({ fileId: f.DriveID });
  } catch(e) {}
  await deleteRowById(SHEET_NAMES.TRASH,'ID',fileId);
  await logActivity(s.user.id,'Hapus permanen',f.NamaFile);
  return { success:true };
}

async function emptyTrash(token) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const items   = await findAllRows(SHEET_NAMES.TRASH,'UserID',s.user.id);
  const folders = await findAllRows(SHEET_NAMES.TRASH_FOLDERS,'UserID',s.user.id);
  const drive   = getDrive();
  for (const f of items) {
    try { await drive.files.delete({ fileId: f.DriveID }); } catch(e) {}
    await deleteRowById(SHEET_NAMES.TRASH,'ID',f.ID);
  }
  for (const f of folders) {
    await deleteRowById(SHEET_NAMES.TRASH_FOLDERS,'ID',f.ID);
  }
  await logActivity(s.user.id,'Kosongkan trash','');
  return { success:true, count: items.length + folders.length };
}

async function restoreFolderFromTrash(token, folderId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const folder = await findRow(SHEET_NAMES.TRASH_FOLDERS,'ID',folderId);
  if (!folder || String(folder.UserID) !== String(s.user.id))
    return { success:false, message:'Folder tidak ditemukan di trash.' };
  await appendRow(SHEET_NAMES.FOLDERS,{
    ID:folder.ID, NamaFolder:folder.NamaFolder,
    ParentID:folder.ParentID, UserID:folder.UserID, CreatedAt:nowIso()
  });
  await deleteRowById(SHEET_NAMES.TRASH_FOLDERS,'ID',folderId);
  const files = await findAllRows(SHEET_NAMES.TRASH,'FolderID',folderId);
  let restoredFiles = 0;
  for (const f of files) {
    if (String(f.UserID) !== String(s.user.id)) continue;
    await appendRow(SHEET_NAMES.FILES,{
      ID:f.ID, NamaFile:f.NamaFile, DriveID:f.DriveID,
      FolderID:f.FolderID, UserID:f.UserID, Ukuran:f.Ukuran,
      MimeType:f.MimeType, Favorite:false,
      ShareToken:'', SharePassword:'', ShareExpiry:'', CreatedAt:nowIso()
    });
    await deleteRowById(SHEET_NAMES.TRASH,'ID',f.ID);
    restoredFiles++;
  }
  await logActivity(s.user.id,'Pulihkan folder',folder.NamaFolder);
  return { success:true, restoredFiles };
}

async function deleteFolderPermanent(token, folderId) {
  const s = await checkSession(token);
  if (!s.success) return { success:false, message:'Sesi tidak valid.' };
  const folder = await findRow(SHEET_NAMES.TRASH_FOLDERS,'ID',folderId);
  if (!folder || String(folder.UserID) !== String(s.user.id))
    return { success:false, message:'Folder tidak ditemukan di trash.' };
  const drive = getDrive();
  const files = await findAllRows(SHEET_NAMES.TRASH,'FolderID',folderId);
  for (const f of files) {
    if (String(f.UserID) !== String(s.user.id)) continue;
    try { await drive.files.delete({ fileId: f.DriveID }); } catch(e) {}
    await deleteRowById(SHEET_NAMES.TRASH,'ID',f.ID);
  }
  await deleteRowById(SHEET_NAMES.TRASH_FOLDERS,'ID',folderId);
  await logActivity(s.user.id,'Hapus permanen folder',folder.NamaFolder);
  return { success:true };
}

async function listFilesInTrashFolder(token, folderId) {
  const s = await checkSession(token);
  if (!s.success) return [];
  const folder = await findRow(SHEET_NAMES.TRASH_FOLDERS,'ID',folderId);
  if (!folder || String(folder.UserID) !== String(s.user.id)) return [];
  const rows = await findAllRows(SHEET_NAMES.TRASH,'FolderID',folderId);
  return rows
    .filter(f => String(f.UserID) === String(s.user.id))
    .map(f => ({ id:f.ID, nama:f.NamaFile, ukuran:f.Ukuran, mimeType:f.MimeType, deletedAt:f.DeletedAt }));
}

async function getStorageInfo(token) {
  const s = await checkSession(token);
  if (!s.success) return { success:false };
  const files = await findAllRows(SHEET_NAMES.FILES,'UserID',s.user.id);
  const trash = await findAllRows(SHEET_NAMES.TRASH,'UserID',s.user.id);
  let totalSize = 0, trashSize = 0;
  const byType = {};
  files.forEach(f => {
    const sz = Number(f.Ukuran)||0;
    totalSize += sz;
    const type = f.MimeType||'other';
    let label;
    if (type === 'application/pdf')          label = 'PDF';
    else if (type.startsWith('image/'))      label = 'Gambar';
    else if (type.startsWith('video/'))      label = 'Video';
    else if (type.startsWith('audio/'))      label = 'Audio';
    else if (type.includes('spreadsheet') || type.includes('excel')) label = 'Spreadsheet';
    else if (type.includes('document') || type.includes('word'))     label = 'Dokumen';
    else label = 'Lainnya';
    byType[label] = (byType[label]||0) + sz;
  });
  trash.forEach(f => { trashSize += Number(f.Ukuran)||0; });
  return {
    success:true, totalSize, trashSize,
    quota: 15*1024*1024*1024, byType,
    fileCount:files.length, trashCount:trash.length
  };
}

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
      case 'listTrash':              result = await listTrash(token); break;
      case 'listTrashFolders':       result = await listTrashFolders(token); break;
      case 'restoreFromTrash':       result = await restoreFromTrash(token, data.fileId); break;
      case 'deletePermanent':        result = await deletePermanent(token, data.fileId); break;
      case 'emptyTrash':             result = await emptyTrash(token); break;
      case 'restoreFolderFromTrash': result = await restoreFolderFromTrash(token, data.folderId); break;
      case 'deleteFolderPermanent':  result = await deleteFolderPermanent(token, data.folderId); break;
      case 'listFilesInTrashFolder': result = await listFilesInTrashFolder(token, data.folderId); break;
      case 'getStorageInfo':         result = await getStorageInfo(token); break;
      default: result = { success:false, message:'Action tidak dikenal.' };
    }
    res.json(result);
  } catch(e) {
    res.status(500).json({ success:false, message:'Server error: ' + e.message });
  }
};
