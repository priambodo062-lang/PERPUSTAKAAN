# 🧪 Testing Checklist untuk Sinkronisasi Data Perpustakaan

## Prerequisites
- [ ] Buka Developer Tools (F12) di kedua browser tab
- [ ] Pastikan Network tab menunjukkan status
- [ ] Pastikan Console tab terbuka untuk melihat logs

---

## Test Group 1: Basic Synchronization

### Test 1.1: Admin & User Sama-sama 80 Buku
**Steps:**
1. Buka admin.html → Console log: berapa total buku?
2. Buka user.html → Console log: berapa total buku?
3. Kedua harus menunjukkan **80 buku**

**Expected Result:** ✅ Both show 80 books
```
📊 [ADMIN] Final: 80 books loaded
📊 [USER] Final: 80 books loaded
```

**Status:** [ ] Pass [ ] Fail

---

### Test 1.2: Background Sync Jalan
**Steps:**
1. Buka admin.html
2. Buka Console
3. Tunggu 5 detik dan lihat logs

**Expected Result:** ✅ Lihat logs setiap 3 detik
```
⚠️ [ADMIN BACKGROUND] Book count mismatch... (jika ada)
```
atau tidak ada log jika data konsisten

**Status:** [ ] Pass [ ] Fail

---

## Test Group 2: User Borrow / Return

### Test 2.1: Pinjam Buku - Admin Lihat Perubahan
**Steps:**
1. Buka admin.html di Tab 1 → lihat stock buku apapun (misalnya Laskar Pelangi stock 5)
2. Buka user.html di Tab 2
3. Login/Register dengan nama apapun
4. Di Tab 2: Cari dan pinjam "Laskar Pelangi"
5. Kembali ke Tab 1 admin
6. Lihat stock Laskar Pelangi

**Expected Result:** ✅ Stock berkurang dari 5 menjadi 4 dalam 3 detik
```
💾 [USER] Books saved and synced
📡 [USER] Broadcasting books to other tabs
🔔 [ADMIN] Received sync message: books
✅ [ADMIN] Books reloaded from sync
```

**Status:** [ ] Pass [ ] Fail

---

### Test 2.2: Return Buku - Admin Lihat Stock Bertambah
**Steps:**
1. Di Tab 2 (user): Klik "Kembalikan" pada buku yang dipinjam
2. Tunggu 1 detik
3. Lihat Tab 1 (admin): Stock harus kembali ke 5

**Expected Result:** ✅ Stock kembali meningkat
```
💾 [USER] Books saved and synced
📋 [USER] Loan history saved and synced
```

**Status:** [ ] Pass [ ] Fail

---

### Test 2.3: Pinjam 2 Buku Berbeda - Cek Stock Keduanya
**Steps:**
1. Di Tab 2: Pinjam buku kedua (misalnya "Bumi Manusia" stock 6)
2. Check admin: kedua buku stock berkurang
3. Laskar Pelangi seharusnya 3 (dari 4)
4. Bumi Manusia seharusnya 5 (dari 6)

**Expected Result:** ✅ Kedua stock berkurang
```
Laskar Pelangi: 3
Bumi Manusia: 5
```

**Status:** [ ] Pass [ ] Fail

---

## Test Group 3: Admin Edit / Admin Borrow

### Test 3.1: Admin Edit Buku Stock
**Steps:**
1. Di Tab 1 (admin): Klik "Edit" pada buku apapun
2. Ubah "Stok" dari nilai awal menjadi +10 (contoh: dari 3 menjadi 13)
3. Klik "Simpan"
4. Di Tab 2: Cek apakah stock berubah dalam 3 detik

**Expected Result:** ✅ User tab melihat stock baru
```
💾 [ADMIN] Books saved and synced
📡 [ADMIN] Broadcasting books to other tabs
```

**Status:** [ ] Pass [ ] Fail

---

### Test 3.2: Admin Borrow (Scan Barcode)
**Steps:**
1. Di Tab 1 (admin): Klik "Start Camera" atau gunakan Barcode lookup
2. Masukkan barcode buku yang ada
3. Buku harus ada di list
4. Lihat di Tab 2: Stock berkurang

**Expected Result:** ✅ Stock berkurang dari user view
```
Book borrowed: 📖 [Book Title]
Stock: X → X-1
```

**Status:** [ ] Pass [ ] Fail

---

## Test Group 4: Cross-Tab Synchronization

### Test 4.1: Switch Tab & Auto-Refresh
**Steps:**
1. Di Tab 2: Pinjam buku baru
2. JANGAN lihat Tab 1 dulu
3. Klik ke Tab 1 (admin)
4. Lihat logs di console

**Expected Result:** ✅ Ada log focus event dan data refresh
```
👁️ [ADMIN] Window focused, refreshing data...
📊 [ADMIN] Final: 80 books loaded
```

**Status:** [ ] Pass [ ] Fail

---

### Test 4.2: Multiple Admin Tabs
**Steps:**
1. Buka admin.html di Tab 1
2. Buka admin.html lagi di Tab 3 (kedua admin tab)
3. Di Tab 2 (user): Pinjam buku
4. Cek Tab 1 & Tab 3: Kedua harus update

**Expected Result:** ✅ Kedua admin tab melihat perubahan
```
Tab 1: Stock berkurang
Tab 3: Stock berkurang (via BroadcastChannel)
```

**Status:** [ ] Pass [ ] Fail

---

## Test Group 5: Data Persistence

### Test 5.1: Refresh Browser - Data Tetap
**Steps:**
1. Pinjam 2 buku di Tab 2 (user)
2. Refresh Tab 1 (admin)
3. Admin harus masih melihat stock berkurang

**Expected Result:** ✅ Stock tetap berkurang setelah refresh
```
Loan masih tercatat di admin
```

**Status:** [ ] Pass [ ] Fail

---

### Test 5.2: Close & Reopen Tab
**Steps:**
1. Pinjam buku di Tab 2
2. Tutup Tab 2 sepenuhnya
3. Buka user.html baru di Tab 2
4. Login dengan nama yang sama
5. Cek riwayat pinjaman

**Expected Result:** ✅ Riwayat pinjaman masih tersimpan
```
Loan history tetap ada
Stock tetap berkurang di admin
```

**Status:** [ ] Pass [ ] Fail

---

## Test Group 6: Edge Cases

### Test 6.1: Borrow Lebih Dari Stok
**Steps:**
1. Di Tab 2: Cari buku dengan stock 1
2. Coba pinjam 2x
3. Klik pinjam kedua kalinya

**Expected Result:** ✅ Tidak bisa pinjam, muncul pesan error
```
Stok buku habis.
```

**Status:** [ ] Pass [ ] Fail

---

### Test 6.2: Max Loans Per User (3 buku)
**Steps:**
1. Pinjam 3 buku berbeda
2. Coba pinjam buku ke-4

**Expected Result:** ✅ Tidak bisa, muncul pesan
```
Maks 3 buku. Kembalikan dulu.
```

**Status:** [ ] Pass [ ] Fail

---

### Test 6.3: Duplicate Borrow (Buku Sama 2x)
**Steps:**
1. Pinjam buku "Laskar Pelangi"
2. Coba pinjam "Laskar Pelangi" lagi

**Expected Result:** ✅ Tidak bisa, muncul pesan
```
Anda sudah meminjam buku ini.
```

**Status:** [ ] Pass [ ] Fail

---

## Test Group 7: Console Logging

### Test 7.1: Verify All Log Types Muncul
**Steps:**
1. Di admin tab: Buka console (F12)
2. Clear console
3. Di user tab: Pinjam buku, return buku, edit buku
4. Lihat semua log di admin console

**Expected Result:** ✅ Lihat berbagai jenis logs
- 💾 Saving events
- 📡 Broadcasting events
- 🔔 Receiving sync events
- ⚠️ Mismatch detection
- 👁️ Focus events
- ✅ Reload confirmation

**Status:** [ ] Pass [ ] Fail

---

## Final Verification Checklist

- [ ] **Data Consistency**: Admin & User always see same 80 books count
- [ ] **Stock Sync**: Stock changes visible in both tabs within 3 seconds
- [ ] **Loan Tracking**: All loans tracked correctly in both interfaces
- [ ] **Fallback**: Background sync catches any missed updates
- [ ] **Tab Switching**: Focus event auto-refreshes data
- [ ] **Error Handling**: Edge cases handled properly
- [ ] **Logging**: Console shows detailed sync flow
- [ ] **Performance**: No lag or slowdown noticed

---

## Summary

**Total Tests:** 21  
**Passed:** ___ / 21  
**Failed:** ___ / 21  
**Issues Found:** 

---

## Notes for Developer

If any test fails, check:
1. Browser console (F12) for error messages
2. localStorage state: `localStorage.getItem('perpus_books')` should have 80 items
3. BroadcastChannel support: `typeof BroadcastChannel !== 'undefined'`
4. Timestamp tracking: `localStorage.getItem('perpus_books_timestamp')`

If sync still not working:
1. Clear localStorage: `localStorage.clear()`
2. Reload all tabs
3. Try in different browser (some browsers have storage event limitations)
