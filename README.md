# MyDrive

File manager berbasis Google Drive — dihosting di Vercel (gratis).

## Struktur File

```
mydrive/
├── api/
│   ├── _db.js       ← Database helper (Google Sheets)
│   ├── auth.js      ← Login, register, session
│   ├── drive.js     ← File & folder manager
│   ├── trash.js     ← Sampah & restore
│   ├── pdf.js       ← PDF generator
│   └── verify.js    ← Verifikasi email
├── public/
│   ├── index.html   ← Halaman utama
│   ├── style.css    ← Styling
│   └── script.js    ← Frontend logic
├── package.json
├── vercel.json
└── README.md
```

## Setup (Lakukan sekali saja)

### 1. Google Cloud Console
1. Buka https://console.cloud.google.com
2. Buat project baru → nama bebas
3. Enable APIs:
   - Google Sheets API
   - Google Drive API
   - Gmail API
4. Buat Service Account:
   - IAM & Admin → Service Accounts → Create
   - Download JSON key → simpan isinya untuk nanti

### 2. Google Sheets (Database)
1. Buat Google Spreadsheet baru di https://sheets.google.com
2. Bagi (share) spreadsheet ke email service account (dari JSON key) dengan akses **Editor**
3. Catat **Spreadsheet ID** dari URL: `https://docs.google.com/spreadsheets/d/[ID INI]/edit`
4. Buat sheet-sheet berikut (nama harus persis):
   - `USERS` — header: `ID, Nama, Email, PasswordHash, Foto, Verified, CreatedAt`
   - `FILES` — header: `ID, NamaFile, DriveID, FolderID, UserID, Ukuran, MimeType, Favorite, ShareToken, SharePassword, ShareExpiry, CreatedAt`
   - `FOLDERS` — header: `ID, NamaFolder, ParentID, UserID, CreatedAt`
   - `ACTIVITY` — header: `ID, UserID, Aktivitas, File, Timestamp`
   - `SESSIONS` — header: `Token, UserID, ExpiresAt, CreatedAt`
   - `RESETCODES` — header: `Email, Code, ExpiresAt`
   - `TRASH` — header: `ID, NamaFile, DriveID, FolderID, UserID, Ukuran, MimeType, DeletedAt`
   - `TRASH_FOLDERS` — header: `ID, NamaFolder, ParentID, UserID, DeletedAt`

### 3. Google Drive (Storage)
1. Buat folder baru di Google Drive → nama bebas (misal: `MyDrive - Storage`)
2. Bagi folder ke email service account dengan akses **Editor**
3. Catat **Folder ID** dari URL: `https://drive.google.com/drive/folders/[ID INI]`

### 4. Gmail (untuk kirim email)
- Buka Google Account → Security → App Passwords
- Buat App Password untuk "Mail"
- Catat email dan app password

### 5. Deploy ke Vercel
1. Upload semua file ke GitHub repository kamu
2. Buka https://vercel.com → Import repository
3. Tambahkan **Environment Variables**:

| Variable | Value |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT` | Isi JSON key service account (seluruh isinya) |
| `SPREADSHEET_ID` | ID spreadsheet dari langkah 2 |
| `ROOT_FOLDER_ID` | ID folder Drive dari langkah 3 |
| `GMAIL_USER` | Email Gmail kamu |
| `GMAIL_PASS` | App password dari langkah 4 |
| `APP_URL` | URL Vercel kamu (isi setelah deploy pertama) |

4. Klik **Deploy**
5. Setelah dapat URL → update `APP_URL` di environment variables

## Update Kode
Setiap ada perubahan, cukup push ke GitHub → Vercel otomatis deploy ulang. URL tidak berubah.
