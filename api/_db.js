// api/_db.js
// Database helper menggunakan Google Sheets API

const { google } = require('googleapis');

const SHEET_NAMES = {
  USERS:         'USERS',
  FILES:         'FILES',
  FOLDERS:       'FOLDERS',
  ACTIVITY:      'ACTIVITY',
  SESSIONS:      'SESSIONS',
  RESETCODES:    'RESETCODES',
  TRASH:         'TRASH',
  TRASH_FOLDERS: 'TRASH_FOLDERS'
};

const SHEET_HEADERS = {
  USERS:         ['ID','Nama','Email','PasswordHash','Foto','Verified','CreatedAt'],
  FILES:         ['ID','NamaFile','DriveID','FolderID','UserID','Ukuran','MimeType','Favorite','ShareToken','SharePassword','ShareExpiry','CreatedAt'],
  FOLDERS:       ['ID','NamaFolder','ParentID','UserID','CreatedAt'],
  ACTIVITY:      ['ID','UserID','Aktivitas','File','Timestamp'],
  SESSIONS:      ['Token','UserID','ExpiresAt','CreatedAt'],
  RESETCODES:    ['Email','Code','ExpiresAt'],
  TRASH:         ['ID','NamaFile','DriveID','FolderID','UserID','Ukuran','MimeType','DeletedAt'],
  TRASH_FOLDERS: ['ID','NamaFolder','ParentID','UserID','DeletedAt']
};

function getAuth() {
  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT);
  return new google.auth.GoogleAuth({
    credentials,
    scopes: [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive'
    ]
  });
}

function getSheets() {
  const auth = getAuth();
  return google.sheets({ version: 'v4', auth });
}

function getDrive() {
  const auth = getAuth();
  return google.drive({ version: 'v3', auth });
}

const DB_ID = process.env.SPREADSHEET_ID;

async function sheetToObjects(name) {
  const sheets = getSheets();
  const headers = SHEET_HEADERS[name];
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: DB_ID,
    range: `${name}!A2:${String.fromCharCode(64 + headers.length)}10000`
  });
  const rows = res.data.values || [];
  return rows.map((row, idx) => {
    const obj = { _row: idx + 2 };
    headers.forEach((h, i) => { obj[h] = row[i] !== undefined ? row[i] : ''; });
    return obj;
  });
}

async function findRow(name, col, val) {
  const rows = await sheetToObjects(name);
  return rows.find(r => String(r[col]) === String(val)) || null;
}

async function findAllRows(name, col, val) {
  const rows = await sheetToObjects(name);
  return rows.filter(r => String(r[col]) === String(val));
}

async function appendRow(name, obj) {
  const sheets = getSheets();
  const headers = SHEET_HEADERS[name];
  const row = headers.map(h => obj.hasOwnProperty(h) ? obj[h] : '');
  await sheets.spreadsheets.values.append({
    spreadsheetId: DB_ID,
    range: `${name}!A1`,
    valueInputOption: 'RAW',
    resource: { values: [row] }
  });
}

async function updateRowById(name, idCol, idVal, updates) {
  const sheets = getSheets();
  const headers = SHEET_HEADERS[name];
  const row = await findRow(name, idCol, idVal);
  if (!row) return false;
  for (const [k, v] of Object.entries(updates)) {
    const ci = headers.indexOf(k);
    if (ci > -1) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: DB_ID,
        range: `${name}!${String.fromCharCode(65 + ci)}${row._row}`,
        valueInputOption: 'RAW',
        resource: { values: [[v]] }
      });
    }
  }
  return true;
}

async function deleteRowById(name, idCol, idVal) {
  const sheets = getSheets();
  const row = await findRow(name, idCol, idVal);
  if (!row) return false;
  // Get sheet ID
  const meta = await sheets.spreadsheets.get({ spreadsheetId: DB_ID });
  const sheet = meta.data.sheets.find(s => s.properties.title === name);
  if (!sheet) return false;
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: DB_ID,
    resource: {
      requests: [{
        deleteDimension: {
          range: {
            sheetId: sheet.properties.sheetId,
            dimension: 'ROWS',
            startIndex: row._row - 1,
            endIndex: row._row
          }
        }
      }]
    }
  });
  return true;
}

function generateId() {
  const { v4: uuidv4 } = require('uuid');
  return uuidv4();
}

function nowIso() { return new Date().toISOString(); }

async function logActivity(userId, aktivitas, fileName) {
  await appendRow(SHEET_NAMES.ACTIVITY, {
    ID: generateId(), UserID: userId,
    Aktivitas: aktivitas, File: fileName || '',
    Timestamp: nowIso()
  });
}

module.exports = {
  SHEET_NAMES, SHEET_HEADERS,
  getAuth, getSheets, getDrive,
  sheetToObjects, findRow, findAllRows,
  appendRow, updateRowById, deleteRowById,
  generateId, nowIso, logActivity
};
