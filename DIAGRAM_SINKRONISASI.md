# 🔄 Diagram Sinkronisasi Admin-User

## 📊 Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────────┐
│                    BROWSER LOCALSTORAGE                      │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  perpus_books (80 buku)                                │ │
│  │  perpus_loans (data peminjaman)                        │ │
│  │  perpus_users (data user)                              │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
           ↑                                    ↑
           │                                    │
    ┌──────┴──────┐                      ┌─────┴──────┐
    │             │                      │            │
┌───▼────────┐  ┌─▼──────────┐      ┌───▼────────┐  ┌─▼──────────┐
│  ADMIN     │  │  USER 1    │      │  USER 2    │  │  USER 3    │
│  (Tab 1)   │  │  (Tab 2)   │      │  (Tab 3)   │  │  (Tab 4)   │
└────────────┘  └────────────┘      └────────────┘  └────────────┘
```

---

## 🔄 Mekanisme Sinkronisasi (4 Layer)

### Layer 1: BroadcastChannel (Instant Sync)
```
┌──────────────┐                    ┌──────────────┐
│   ADMIN      │  ─── Message ───>  │   USER       │
│              │  <── Message ────  │              │
└──────────────┘                    └──────────────┘
        │                                  │
        └──────────── Channel ─────────────┘
              "perpus_sync"

Speed: ⚡ Instant (< 100ms)
Trigger: Setiap kali saveBooks() atau saveLoans()
```

### Layer 2: Storage Event (Cross-Tab Detection)
```
┌──────────────┐                    ┌──────────────┐
│   TAB 1      │                    │   TAB 2      │
│ localStorage │ ─── Change ───>    │ Detects      │
│   .setItem() │                    │ storage evt  │
└──────────────┘                    └──────────────┘

Speed: ⚡ Fast (< 500ms)
Trigger: Otomatis saat localStorage berubah
```

### Layer 3: Background Polling (Safety Net)
```
┌──────────────┐
│  setInterval │
│  (3 seconds) │
│              │
│  Check:      │
│  - Book count│
│  - Loan count│
│  - Stock diff│
└──────────────┘

Speed: 🐢 Slow (3 seconds)
Trigger: Setiap 3 detik otomatis
Purpose: Backup jika Layer 1 & 2 gagal
```

### Layer 4: Focus Event (Manual Refresh)
```
┌──────────────┐
│  User clicks │
│  tab/window  │
│      ↓       │
│  Focus event │
│      ↓       │
│  Reload data │
└──────────────┘

Speed: ⚡ Instant
Trigger: Saat user kembali ke tab
```

---

## 📝 Alur Peminjaman Buku

### Scenario: User meminjam buku "Laskar Pelangi"

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 1: User Action                                          │
└─────────────────────────────────────────────────────────────┘
    USER (Tab 2)
    │
    ├─ Klik buku "Laskar Pelangi"
    ├─ Klik "Pinjam Buku"
    │
    ↓

┌─────────────────────────────────────────────────────────────┐
│ STEP 2: Update Data                                          │
└─────────────────────────────────────────────────────────────┘
    USER (Tab 2)
    │
    ├─ books[0].stock = 5 → 4
    ├─ loanHistory.push({ ... })
    │
    ↓

┌─────────────────────────────────────────────────────────────┐
│ STEP 3: Save to localStorage                                 │
└─────────────────────────────────────────────────────────────┘
    USER (Tab 2)
    │
    ├─ localStorage.setItem('perpus_books', ...)
    ├─ localStorage.setItem('perpus_loans', ...)
    │
    ↓

┌─────────────────────────────────────────────────────────────┐
│ STEP 4: Broadcast Sync (Layer 1)                             │
└─────────────────────────────────────────────────────────────┘
    USER (Tab 2)
    │
    ├─ syncChannel.postMessage({ type: 'books', data: books })
    ├─ syncChannel.postMessage({ type: 'loans', data: loans })
    │
    ↓
    ┌──────────────────────────────────────────────────────┐
    │  BroadcastChannel "perpus_sync"                      │
    └──────────────────────────────────────────────────────┘
    │
    ├──> ADMIN (Tab 1) receives message
    ├──> USER 2 (Tab 3) receives message
    ├──> USER 3 (Tab 4) receives message
    │
    ↓

┌─────────────────────────────────────────────────────────────┐
│ STEP 5: All Tabs Update (< 100ms)                            │
└─────────────────────────────────────────────────────────────┘
    ADMIN (Tab 1)
    │
    ├─ onSyncMessage() triggered
    ├─ books = loadBooks()
    ├─ loans = loadLoans()
    ├─ renderBooksTable()
    ├─ renderLoansTable()
    ├─ renderDashboard()
    │
    ✅ Stok "Laskar Pelangi" = 4 (updated!)
    ✅ Peminjaman muncul di tabel
```

---

## 🔄 Alur Reset 80 Buku

### Scenario: Admin klik tombol "🔄 Reset 80 Buku"

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 1: Admin Action                                         │
└─────────────────────────────────────────────────────────────┘
    ADMIN (Tab 1)
    │
    ├─ Klik "🔄 Reset 80 Buku"
    ├─ forceResetBooks() called
    │
    ↓

┌─────────────────────────────────────────────────────────────┐
│ STEP 2: Clear & Reload                                       │
└─────────────────────────────────────────────────────────────┘
    ADMIN (Tab 1)
    │
    ├─ localStorage.removeItem('perpus_books')
    ├─ books = loadBooks() → triggers getDefaultBooks()
    ├─ books.length = 80 (enforced)
    │
    ↓

┌─────────────────────────────────────────────────────────────┐
│ STEP 3: Save & Broadcast                                     │
└─────────────────────────────────────────────────────────────┘
    ADMIN (Tab 1)
    │
    ├─ saveBooks() → localStorage + broadcast
    ├─ syncChannel.postMessage({ type: 'books', data: books })
    │
    ↓

┌─────────────────────────────────────────────────────────────┐
│ STEP 4: All Tabs Reset (< 100ms)                             │
└─────────────────────────────────────────────────────────────┘
    USER 1 (Tab 2)
    │
    ├─ onSyncMessage() triggered
    ├─ books = loadBooks()
    ├─ books.length = 80 ✅
    ├─ renderBooks()
    │
    USER 2 (Tab 3)
    │
    ├─ Same process
    ├─ books.length = 80 ✅
    │
    USER 3 (Tab 4)
    │
    ├─ Same process
    ├─ books.length = 80 ✅
```

---

## 🛡️ Enforcement Mechanism

### Automatic 80 Books Enforcement

```
┌─────────────────────────────────────────────────────────────┐
│ loadBooks() Function Logic                                   │
└─────────────────────────────────────────────────────────────┘

START
  │
  ├─ Load from localStorage
  │
  ├─ Parse JSON
  │
  ├─ Check: books.length === 80?
  │
  ├─ YES ──> Return books (OK)
  │
  ├─ NO ──> Force reset:
  │         │
  │         ├─ books = getDefaultBooks()
  │         ├─ books.length = 80 (guaranteed)
  │         ├─ Save to localStorage
  │         └─ Return books
  │
END

Result: ALWAYS 80 books, no exceptions!
```

---

## 📊 Data Flow Diagram

```
┌──────────────────────────────────────────────────────────────┐
│                    USER BORROWS BOOK                          │
└──────────────────────────────────────────────────────────────┘
                           │
                           ↓
┌──────────────────────────────────────────────────────────────┐
│  USER.JS                                                      │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ borrowBook()                                           │  │
│  │  ├─ Check: currentUser has < 3 loans?                 │  │
│  │  ├─ Check: book.stock > 0?                            │  │
│  │  ├─ book.stock--                                      │  │
│  │  ├─ loanHistory.push({ ... })                         │  │
│  │  ├─ saveBooks() ────────────────────────────────────┐ │  │
│  │  └─ saveLoanHistory() ──────────────────────────────┤ │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
                           │                                │
                           ↓                                ↓
┌──────────────────────────────────────────────────────────────┐
│  LOCALSTORAGE                                                 │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ perpus_books: [{ id:1, stock:4 }, ...]                │  │
│  │ perpus_loans: [{ borrower:"user1", ... }]             │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
                           │
                           ↓
┌──────────────────────────────────────────────────────────────┐
│  BROADCASTCHANNEL "perpus_sync"                               │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ Message: { type: 'books', data: [...] }               │  │
│  │ Message: { type: 'loans', data: [...] }               │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
                           │
                           ↓
┌──────────────────────────────────────────────────────────────┐
│  ADMIN.JS                                                     │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ onSyncMessage(event)                                   │  │
│  │  ├─ if (event.data.type === 'books')                  │  │
│  │  │   ├─ books = loadBooks()                           │  │
│  │  │   ├─ renderBooksTable()                            │  │
│  │  │   └─ renderDashboard()                             │  │
│  │  └─ if (event.data.type === 'loans')                  │  │
│  │      ├─ loans = loadLoans()                           │  │
│  │      ├─ renderLoansTable()                            │  │
│  │      └─ renderDashboard()                             │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
                           │
                           ↓
┌──────────────────────────────────────────────────────────────┐
│  ADMIN UI UPDATED                                             │
│  ✅ Stok buku berkurang                                       │
│  ✅ Peminjaman muncul di tabel                                │
│  ✅ Dashboard stats updated                                   │
└──────────────────────────────────────────────────────────────┘
```

---

## 🔍 Debug Console Logs

### Expected Console Output (Admin)

```
💾 [ADMIN] Books saved and synced
📡 [ADMIN] Broadcasting books to other tabs
📡 [ADMIN] Broadcasting loans to other tabs
🔔 [ADMIN] Received sync message: books
✅ [ADMIN] Books reloaded from sync
🔔 [ADMIN] Received sync message: loans
✅ [ADMIN] Loans reloaded from sync
```

### Expected Console Output (User)

```
💾 [USER] Books saved and synced
📡 [USER] Broadcasting books to other tabs
📡 [USER] Broadcasting loans to other tabs
🔔 [USER] Received sync message: books
✅ [USER] Books reloaded from sync
🔔 [USER] Received sync message: loans
✅ [USER] Loans reloaded from sync
```

### Background Sync Logs (Every 3 seconds)

```
⚠️ [ADMIN BACKGROUND] Book count mismatch detected, syncing...
⚠️ [USER BACKGROUND] Book stock changed, syncing...
```

### Focus Event Logs

```
👁️ [ADMIN] Window focused, refreshing data...
👁️ [USER] Window focused, refreshing data...
```

---

## 🎯 Key Features

### ✅ Real-time Sync
- **Latency**: < 100ms (BroadcastChannel)
- **Fallback**: 3 seconds (Background polling)
- **Manual**: Focus event (instant)

### ✅ Data Consistency
- **Enforcement**: Always 80 books
- **Validation**: loadBooks() checks count
- **Auto-fix**: Reset if count ≠ 80

### ✅ Multi-tab Support
- **Unlimited tabs**: All tabs sync automatically
- **Cross-user**: Different users see same data
- **Persistent**: Data survives refresh

### ✅ Error Handling
- **Corrupt data**: Auto-reset to default
- **Missing data**: Auto-create 80 books
- **Sync failure**: Background polling catches it

---

**Dokumentasi Lengkap**: Lihat `FIX_80_BOOKS_SYNC.md`  
**Testing Guide**: Lihat `CARA_TESTING_80_BUKU.md`  
**Status**: ✅ PRODUCTION READY  
**Versi**: 1.0 (2026-05-11)
