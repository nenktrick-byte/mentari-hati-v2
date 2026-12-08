# 🚀 Setup Guide — Mentari Hati Android App

Panduan lengkap untuk build dan publish aplikasi **Mentari Hati** ke Google Play Store.

---

## 📋 Prasyarat

- [x] Android Studio Hedgehog (2023.1.1) atau lebih baru
- [x] JDK 11 atau lebih baru (sudah include di Android Studio)
- [x] Akun Google Play Console: **autadastudio**
- [x] Akses ke Firebase Console project: **mentari-hati-c844c**

---

## LANGKAH 1 — Download `google-services.json` (WAJIB)

File ini diperlukan agar Firebase berfungsi. **Tanpa file ini, app TIDAK bisa di-build.**

1. Buka → https://console.firebase.google.com
2. Pilih project **mentari-hati-c844c**
3. Klik ⚙️ → **Project Settings**
4. Scroll ke **Your apps** → klik **Add app** → pilih ikon **Android**
5. Isi:
   - Package name: `com.autadastudio.mentarihati`
   - App nickname: `Mentari Hati Android`
6. Klik **Register app**
7. Klik **Download google-services.json**
8. Letakkan file di: `android/app/google-services.json`

---

## LANGKAH 2 — Tambahkan SHA-1 ke Firebase

SHA-1 diperlukan untuk Google Sign-In native.

### Cara dapat SHA-1 (di Windows Command Prompt / PowerShell):

```bat
keytool -list -v ^
  -keystore "%USERPROFILE%\.android\debug.keystore" ^
  -alias androiddebugkey ^
  -storepass android ^
  -keypass android
```

Cari baris yang bertuliskan `SHA1:` dan copy nilai di sebelahnya.

### Tambahkan ke Firebase:
1. Firebase Console → Project Settings → Your apps → **Mentari Hati Android**
2. Klik **Add fingerprint**
3. Paste SHA-1 → **Save**

---

## LANGKAH 3 — Konfigurasi Google Sign-In Web Client ID

1. Firebase Console → **Authentication** → **Sign-in method** → **Google**
2. Pastikan Google Sign-In **Enabled**
3. Scroll ke **Web SDK configuration**
4. Copy **Web client ID** (format: `xxxxxx.apps.googleusercontent.com`)
5. Buka file `android/app/build.gradle.kts`
6. Ganti nilai:
   ```kotlin
   buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"PASTE_DI_SINI\"")
   ```

---

## LANGKAH 4 — Buka Proyek di Android Studio

1. Buka Android Studio
2. **File → Open** → pilih folder `C:\xampp\htdocs\app-mentari-hati-v5\android\`
3. Tunggu Gradle Sync selesai (mungkin 2–5 menit pertama kali)
4. Jika muncul dialog "Trust project?" → klik **Trust Project**

---

## LANGKAH 5 — Test di Emulator atau Device

### Emulator:
1. **Device Manager** → Create Virtual Device
2. Pilih **Pixel 8** atau **Pixel 7a**
3. System image: **API 34** (Android 14)
4. Klik ▶️ **Run** (Shift+F10)

### Device Fisik:
1. Aktifkan **Developer Options** di HP (tap Build Number 7x)
2. Aktifkan **USB Debugging**
3. Hubungkan ke PC → pilih device di dropdown Android Studio
4. Klik ▶️ **Run**

---

## LANGKAH 6 — Konfigurasi Remote Config (Opsional)

Firebase Remote Config memungkinkan mengubah URL atau settings tanpa build ulang.

1. Firebase Console → **Remote Config** → **Create configuration**
2. Tambah parameter:
   - Key: `base_url` | Value: `https://bkmz.my.id/mh/`
   - Key: `maintenance_mode` | Value: `false`
3. **Publish changes**

---

## LANGKAH 7 — Build Release untuk Play Store

### Buat Keystore (hanya sekali, simpan baik-baik!):

```bat
keytool -genkey -v ^
  -keystore mentarihati-release.jks ^
  -alias mentarihati ^
  -keyalg RSA ^
  -keysize 2048 ^
  -validity 10000
```

⚠️ **PENTING**: Simpan file `.jks` dan password-nya di tempat aman. 
Jika hilang, Anda tidak bisa update app di Play Store!

### Build di Android Studio:
1. **Build → Generate Signed Bundle / APK**
2. Pilih **Android App Bundle** (.aab) — format wajib Play Store
3. Pilih keystore → isi password
4. Build type: **release**
5. Klik **Finish**
6. File `.aab` ada di: `android/app/release/app-release.aab`

---

## LANGKAH 8 — Upload ke Google Play Console

1. Buka → https://play.google.com/console (login sebagai autadastudio)
2. Klik **Create app**
3. App name: **Mentari Hati**
4. Default language: **Indonesian**
5. App or game: **App**
6. Free or paid: **Free**
7. Isi semua informasi yang diperlukan:
   - Short description (80 karakter)
   - Full description
   - Screenshots (min 2, ukuran 320–3840px)
   - Feature graphic (1024×500px)
   - App icon (512×512px, format PNG)
8. **Production → Create new release** → upload file `.aab`
9. Submit untuk review

---

## 🔧 Konfigurasi URL

Jika domain berubah dari `bkmz.my.id` ke domain lain:

1. Buka `android/app/build.gradle.kts`
2. Ubah:
   ```kotlin
   buildConfigField("String", "BASE_URL", "\"https://DOMAIN-BARU.com/mh/\"")
   ```
3. Sync Gradle → build ulang

Tidak perlu ubah kode Kotlin lain!

---

## 🔌 Menambah Halaman Baru ke Bottom Nav

Edit satu baris di `NavMenuItem.kt`:

```kotlin
object HalamanBaru : NavMenuItem(
    id      = R.id.nav_halaman_baru,   // tambah juga di bottom_nav_menu.xml
    title   = "Halaman Baru",
    path    = "halaman-baru.html",
    iconRes = R.drawable.ic_nav_halaman_baru
)
```

Tambahkan di `all` list:
```kotlin
val all = listOf(Materi, Games, Refleksi, Profil, HalamanBaru, Pengaturan)
```

---

## 🌐 JavaScript Bridge di Web App

Web pages bisa detect dan gunakan native features:

```javascript
// Cek apakah berjalan di native app
const isNativeApp = typeof window.AndroidBridge !== 'undefined' 
                    && window.AndroidBridge.isAndroid();

if (isNativeApp) {
    // Gunakan native share
    AndroidBridge.share("Materi Mentari Hati", "Baca materi ini!", window.location.href);
} else {
    // Fallback browser share
    navigator.share({ title: "...", url: window.location.href });
}

// Fungsi-fungsi lain yang tersedia:
AndroidBridge.toast("Tersimpan!");        // Toast native
AndroidBridge.vibrate(50);               // Haptic feedback
AndroidBridge.copy("teks");              // Copy ke clipboard
AndroidBridge.download(url, "file.pdf"); // Download via DownloadManager
AndroidBridge.openUrl("https://...");    // Buka di browser
AndroidBridge.notification("Judul", "Isi"); // Notifikasi lokal
AndroidBridge.version();                 // "1.0.0"
AndroidBridge.isOffline();               // true/false
```

---

## ❓ Troubleshooting

| Masalah | Solusi |
|---|---|
| Gradle sync gagal | Pastikan internet aktif, coba File → Invalidate Caches |
| `google-services.json` not found | Download dari Firebase Console → letakkan di `app/` |
| Google Sign-In gagal | Pastikan SHA-1 sudah ditambahkan ke Firebase |
| WebView kosong/blank | Periksa apakah `BASE_URL` benar dan web sedang online |
| Build error `YOUR_WEB_CLIENT_ID` | Isi Web Client ID di `build.gradle.kts` |
| App crash saat pertama jalan | Cek logcat Android Studio untuk error detail |
