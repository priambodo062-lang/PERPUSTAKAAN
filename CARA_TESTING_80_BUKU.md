# 🧪 Cara Testing: 80 Buku & Sinkronisasi Admin-User

## 📋 Checklist Testing

### ✅ Test 1: Verifikasi 80 Buku di Admin
1. Buka file `admin.html` di browser
2. Lihat dashboard bagian atas
3. **Cek**: "Total Buku" harus menunjukkan **80**
4. Scroll ke bawah ke tabel "Daftar Buku"
5. **Cek**: Tabel menampilkan buku dari BC1001 sampai BC1080

**Expected Result:** ✅ Admin menampilkan tepat 80 buku

---

### ✅ Test 2: Verifikasi 80 Buku di User
1. Buka file `user.html` di browser (tab berbeda)
2. Login atau register terlebih dahulu
3. Lihat "Quick Stats" di bagian atas
4. **Cek**: "Jumlah buku" harus menunjukkan **80**
5. Scroll ke "Daftar Buku"
6. **Cek**: Menampilkan 80 buku yang sama dengan admin

**Expected Result:** ✅ User menampilkan tepat 80 buku yang sama

---

### ✅ Test 3: Sinkronisasi Peminjaman (User → Admin)
1. Di tab **User**: Pilih buku (misal: "Laskar Pelangi")
2. Klik buku → Klik "Pinjam Buku"
3. **Cek di User**: Stok berkurang (misal: dari 5 menjadi 4)
4. Pindah ke tab **Admin** (jangan refresh)
5. Tunggu 3 detik atau klik area tabel
6. **Cek di Admin**: Stok "Laskar Pelangi" juga berkurang menjadi 4

**Expected Result:** ✅ Stok tersinkronisasi otomatis tanpa refresh

---

### ✅ Test 4: Sinkronisasi Pengembalian (Admin → User)
1. Di tab **Admin**: Scroll ke "Peminjaman & Pengembalian"
2. Cari peminjaman yang baru dibuat
3. Klik tombol "Kembalikan"
4. **Cek di Admin**: Stok bertambah kembali
5. Pindah ke tab **User** (jangan refresh)
6. Tunggu 3 detik
7. **Cek di User**: Stok juga bertambah otomatis

**Expected Result:** ✅ Pengembalian tersinkronisasi ke user

---

### ✅ Test 5: Tombol Reset di Admin
1. Di tab **Admin**: Scroll ke form "Kelola Buku"
2. Klik tombol **"🔄 Reset 80 Buku"**
3. **Cek**: Muncul toast "Reset to exactly 80 books complete!"
4. **Cek**: Dashboard menunjukkan 80 buku
5. Pindah ke tab **User**
6. Tunggu 3 detik
7. **Cek di User**: Juga menampilkan 80 buku (ter-reset otomatis)

**Expected Result:** ✅ Reset di admin mempengaruhi user

---

### ✅ Test 6: Tombol Reset di User
1. Di tab **User**: Lihat "Quick Stats"
2. Klik tombol **"🔄 Reset 80 Buku"**
3. **Cek**: Muncul alert "Reset to 80 books complete!"
4. **Cek**: Stats menunjukkan 80 buku
5. Pindah ke tab **Admin**
6. Tunggu 3 detik
7. **Cek di Admin**: Juga ter-reset ke 80 buku

**Expected Result:** ✅ Reset di user mempengaruhi admin

---

### ✅ Test 7: Refresh Halaman (Data Persisten)
1. Pinjam beberapa buku di **User**
2. **Refresh** halaman user (F5)
3. **Cek**: Data peminjaman masih ada
4. **Cek**: Stok buku masih berkurang
5. Pindah ke **Admin** dan refresh
6. **Cek**: Data peminjaman juga masih ada di admin

**Expected Result:** ✅ Data tersimpan di localStorage

---

### ✅ Test 8: Multi-Tab Sync (3 Tab Sekaligus)
1. Buka **3 tab**:
   - Tab 1: `admin.html`
   - Tab 2: `user.html` (login sebagai user1)
   - Tab 3: `user.html` (login sebagai user2)
2. Di Tab 2 (user1): Pinjam buku "Dilan"
3. **Cek Tab 1 (admin)**: Stok "Dilan" berkurang (tunggu 3 detik)
4. **Cek Tab 3 (user2)**: Stok "Dilan" juga berkurang
5. Di Tab 1 (admin): Kembalikan buku "Dilan"
6. **Cek Tab 2 & 3**: Stok bertambah di kedua user

**Expected Result:** ✅ Semua tab tersinkronisasi real-time

---

## 🔧 Troubleshooting

### ❌ Masalah: Tidak menampilkan 80 buku
**Solusi:**
```javascript
// Buka Console (F12), ketik:
localStorage.clear()
location.reload()
```

### ❌ Masalah: Admin dan User tidak sinkron
**Solusi:**
1. Pastikan kedua tab di browser yang sama (bukan browser berbeda)
2. Klik tombol "🔄 Reset 80 Buku" di salah satu halaman
3. Tunggu 3-5 detik
4. Jika masih tidak sync, refresh kedua halaman

### ❌ Masalah: Data hilang setelah refresh
**Solusi:**
- Jangan gunakan mode **Incognito/Private Browsing**
- Pastikan browser tidak memblokir localStorage
- Cek di Console: `localStorage.getItem('perpus_books')`

### ❌ Masalah: Tombol reset tidak berfungsi
**Solusi:**
```javascript
// Buka Console (F12), ketik manual:
forceResetBooks()
```

---

## 📊 Expected Data Structure

### localStorage Keys:
- `perpus_books` → Array of 80 books
- `perpus_loans` → Array of loan records
- `perpus_users` → Array of registered users
- `perpus_books_timestamp` → Last update timestamp
- `perpus_loans_timestamp` → Last update timestamp

### Verify in Console:
```javascript
// Check book count
JSON.parse(localStorage.getItem('perpus_books')).length
// Should return: 80

// Check first book
JSON.parse(localStorage.getItem('perpus_books'))[0]
// Should return: { id: 1, title: "Laskar Pelangi", ... }

// Check last book
JSON.parse(localStorage.getItem('perpus_books'))[79]
// Should return: { id: 80, title: "Matahari", ... }
```

---

## 🎯 Success Criteria

✅ **Admin menampilkan 80 buku**  
✅ **User menampilkan 80 buku yang sama**  
✅ **Peminjaman di User mengurangi stok di Admin**  
✅ **Pengembalian di Admin menambah stok di User**  
✅ **Tombol reset berfungsi di kedua halaman**  
✅ **Sinkronisasi otomatis tanpa refresh manual**  
✅ **Data persisten setelah refresh**  
✅ **Multi-tab sync berfungsi**  

---

## 📝 Test Report Template

```
=== TEST REPORT ===
Tanggal: ___________
Browser: ___________

[ ] Test 1: Admin 80 buku - PASS / FAIL
[ ] Test 2: User 80 buku - PASS / FAIL
[ ] Test 3: Sync User→Admin - PASS / FAIL
[ ] Test 4: Sync Admin→User - PASS / FAIL
[ ] Test 5: Reset di Admin - PASS / FAIL
[ ] Test 6: Reset di User - PASS / FAIL
[ ] Test 7: Data Persisten - PASS / FAIL
[ ] Test 8: Multi-tab Sync - PASS / FAIL

Catatan:
_________________________________
_________________________________
_________________________________

Status Akhir: ✅ SEMUA PASS / ❌ ADA YANG FAIL
```

---

**Dokumentasi Lengkap**: Lihat `FIX_80_BOOKS_SYNC.md`  
**Status**: ✅ READY FOR TESTING  
**Versi**: 1.0 (2026-05-11)
