# StarStory — Web 1 (Publik / Pembaca)

Website pembaca novel online terpisah (**tanpa database novel lokal dan tanpa panel admin**). Semua data novel, bab, views, dan ranking diambil langsung dari API **Web 2 (Panel)** menggunakan `fetch`.

## 1. Hubungkan ke API Web 2 (Panel)
Buat file `.env` dari `.env.example`, lalu isi URL Web 2 panel kamu:

```env
VITE_WEB2_API_URL=https://domain-panel-kamu.com
```

> Pembaca juga bisa mengganti Base URL API Web 2 sementara lewat tab **Akun → Pengaturan Koneksi API** untuk pengujian.

## 2. Jalankan Lokal & Build
```bash
npm install
npm run dev
npm run build
```

Hasil build statis berada di folder `dist/`.

## 3. Push ke GitHub / Deploy (GitHub Pages / Vercel / Netlify)
1. Upload seluruh isi folder `web-1` ini ke repository GitHub baru.
2. Untuk **Vercel / Netlify**:
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Tambahkan Environment Variable `VITE_WEB2_API_URL` sesuai URL Web 2 Panel kamu.
3. Untuk **GitHub Pages**:
   - `vite.config.ts` sudah memakai `base: './'` agar aman dijalankan di subpath repository.
   - Aktifkan GitHub Actions / Pages untuk deploy folder `dist`.
4. Di Web 2 Panel (`.env`), tambahkan domain Web 1 kamu ke `WEB2_CORS_ORIGINS` (contoh: `https://username.github.io`).

## 4. Firebase (Komentar, Login Google, Like & Bookmark)
Konfigurasi Firebase sudah disertakan di `firebase-applet-config.json` dan aturan keamanan di `firestore.rules`. Jangan lupa tambahkan domain GitHub Pages / Vercel kamu ke **Firebase Console → Authentication → Settings → Authorized domains** agar Login Google berjalan.
