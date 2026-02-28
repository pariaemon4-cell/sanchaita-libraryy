# 🏛 Sanchaita Library — Setup & Deployment Guide

**The Archive of Bound Knowledge**

---

## 📁 Project Structure

```
sanchaita/
├── index.html              # Main application
├── manifest.json           # PWA manifest
├── service-worker.js       # Offline support
├── css/
│   └── style.css           # Medieval parchment theme
├── js/
│   ├── app.js              # Main application logic
│   ├── db.js               # IndexedDB storage layer
│   └── seeddata.js         # Pre-loaded book data (242 books)
├── icons/
│   ├── icon-192.png        # PWA icon
│   └── icon-512.png        # PWA icon
├── google-apps-script.js   # Google Sheets backend (optional)
└── README.md               # This file
```

---

## 🚀 Quick Start (Local)

1. Open `index.html` in any modern browser
2. Click **"Browse the Stacks"** to enter as guest
3. Click **"Admin Enter"** and use password: `sanchaita2025`

That's it. The app works completely offline with no server needed.

---

## 🌐 Deployment to GitHub Pages

1. Create a GitHub repository
2. Upload all files to the repository
3. Go to **Settings → Pages**
4. Set source to **main branch / root**
5. Your app will be live at: `https://yourusername.github.io/repo-name/`

## 🌐 Deployment to Netlify

1. Create a free account at netlify.com
2. Drag and drop the `sanchaita/` folder onto the Netlify dashboard
3. Done! You'll get a live URL instantly.

---

## 🔐 Admin Password Configuration

The default admin password is: `sanchaita2025`

To change the password:
1. Open browser DevTools Console
2. Run: `localStorage.setItem('sl_pass_hash', 'your-sha256-hash')`

To generate a SHA-256 hash:
- Online: https://emn178.github.io/online-tools/sha256.html
- Or use the browser: `await crypto.subtle.digest('SHA-256', new TextEncoder().encode('yourpassword')).then(b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''))`

---

## ☁ Google Sheets Sync (Optional)

### Step 1: Create Google Sheet
1. Go to sheets.google.com
2. Create a new spreadsheet named "Sanchaita Library"

### Step 2: Deploy Apps Script
1. In the Google Sheet, go to **Extensions → Apps Script**
2. Delete default code
3. Paste the contents of `google-apps-script.js`
4. Click **Deploy → New deployment**
5. Type: Web app
6. Execute as: Me
7. Who has access: Anyone
8. Click Deploy and copy the Web App URL

### Step 3: Connect to the App
Add this to `js/app.js` at the top:
```javascript
const APPS_SCRIPT_URL = 'YOUR_WEB_APP_URL_HERE';
```

The app will auto-sync changes to Google Sheets when online.

---

## 📱 Install as PWA

On mobile browsers (Chrome, Safari):
- Tap the browser menu
- Select **"Add to Home Screen"** or **"Install App"**

On desktop Chrome/Edge:
- Click the install icon in the address bar

---

## 📊 Features Overview

| Feature | Status |
|---------|--------|
| Shelf View (spine display) | ✅ |
| Grid View | ✅ |
| List View | ✅ |
| Search by title/author | ✅ |
| Filter by genre/language/format/shelf | ✅ |
| Add/Edit/Delete books | ✅ (Admin only) |
| Cover image upload | ✅ |
| Statistics Dashboard | ✅ |
| Export CSV | ✅ |
| Export JSON backup | ✅ |
| Import CSV/JSON | ✅ |
| Dark/Light theme | ✅ |
| Offline support | ✅ |
| PWA installable | ✅ |
| 242 pre-loaded books | ✅ |
| IndexedDB storage | ✅ |
| Admin authentication | ✅ |

---

## 🎨 Design Notes

The interface is styled as a **medieval archive** — dark parchment tones, candlelight gold accents, and serif typography (Cinzel, Cormorant Garamond). Books appear as vertical spines on a wooden shelf, color-coded by genre.

---

## 🛡 Security

- Admin password is hashed with SHA-256 before comparison
- All user inputs are sanitized against XSS
- Read-only mode available for guests
- No sensitive data transmitted without explicit sync setup

---

*"Where ink meets parchment, memory becomes immortal."*
