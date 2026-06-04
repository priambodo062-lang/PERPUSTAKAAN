// =========================================================
//  script.js — Sistem Peminjaman Buku Perpustakaan
//  Konsep: Array, Perulangan, Percabangan, Fungsi, Validasi
// =========================================================


// =========================================================
//  DATA UTAMA (Array)
// =========================================================

/**
 * daftarPeminjaman[] — Array utama yang menyimpan semua objek peminjaman.
 * Setiap objek berisi:
 *   id             : number  — identifikasi unik
 *   namaSiswa      : string  — nama siswa peminjam
 *   judulBuku      : string  — judul buku yang dipinjam
 *   tglPinjam      : string  — tanggal pinjam (format YYYY-MM-DD)
 *   tglKembali     : string  — batas tanggal pengembalian
 *   status         : string  — "Dipinjam" atau "Dikembalikan"
 *   tglDikembalikan: string|null — tanggal aktual dikembalikan
 */
var daftarPeminjaman = [];

// Counter ID otomatis (bertambah setiap data baru ditambahkan)
var idCounter = 1;

// Filter aktif saat ini ("semua" | "dipinjam" | "terlambat" | "dikembalikan")
var filterAktif = "semua";


// =========================================================
//  FUNGSI: HITUNG DENDA
// =========================================================

/**
 * hitungDenda()
 * Menghitung total denda keterlambatan.
 * Denda = selisih hari × Rp 1.000
 *
 * @param {string} batasKembali      - batas tanggal kembali (YYYY-MM-DD)
 * @param {string|null} tglAktual    - tanggal aktual dikembalikan; null = hari ini
 * @returns {number} total denda dalam rupiah (0 jika tidak terlambat)
 */
function hitungDenda(batasKembali, tglAktual) {
  var tglBatas  = new Date(batasKembali);
  var tglSelesai = tglAktual ? new Date(tglAktual) : new Date();

  // Normalkan ke tengah malam agar selisih tepat per hari
  tglBatas.setHours(0, 0, 0, 0);
  tglSelesai.setHours(0, 0, 0, 0);

  // Hitung selisih dalam milidetik → konversi ke hari
  var selisihMs  = tglSelesai - tglBatas;
  var selisihHari = Math.floor(selisihMs / (1000 * 60 * 60 * 24));

  // Percabangan: jika terlambat (selisih > 0) → hitung denda
  if (selisihHari > 0) {
    return selisihHari * 1000; // Rp 1.000 per hari
  } else {
    return 0;
  }
}


// =========================================================
//  FUNGSI: CEK STATUS TERLAMBAT
// =========================================================

/**
 * cekTerlambat()
 * Mengembalikan true jika buku belum dikembalikan dan sudah melewati batas waktu.
 *
 * @param {Object} item - objek peminjaman
 * @returns {boolean}
 */
function cekTerlambat(item) {
  // Percabangan: jika sudah dikembalikan, pasti tidak terlambat
  if (item.status === "Dikembalikan") return false;

  var tglBatas = new Date(item.tglKembali);
  var hariIni  = new Date();
  tglBatas.setHours(0, 0, 0, 0);
  hariIni.setHours(0, 0, 0, 0);

  return hariIni > tglBatas;
}


// =========================================================
//  FUNGSI: FORMAT TANGGAL
// =========================================================

/**
 * formatTgl()
 * Mengubah string tanggal YYYY-MM-DD menjadi format "DD Bln YYYY".
 * Contoh: "2025-06-10" → "10 Jun 2025"
 *
 * @param {string} str - tanggal dalam format YYYY-MM-DD
 * @returns {string}
 */
function formatTgl(str) {
  if (!str) return "-";
  var d = new Date(str);
  var namaBulan = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  return d.getDate() + " " + namaBulan[d.getMonth()] + " " + d.getFullYear();
}


// =========================================================
//  FUNGSI: FORMAT RUPIAH
// =========================================================

/**
 * formatRupiah()
 * Mengubah angka menjadi format mata uang Rupiah.
 * Contoh: 5000 → "Rp 5.000"
 *
 * @param {number} angka
 * @returns {string}
 */
function formatRupiah(angka) {
  return "Rp " + angka.toLocaleString("id-ID");
}


// =========================================================
//  FUNGSI: TAMBAH PEMINJAMAN
// =========================================================

/**
 * tambahPeminjaman()
 * Dipanggil saat tombol "+ Tambah Peminjaman" diklik.
 * Melakukan validasi input, lalu menambahkan objek baru ke array.
 */
function tambahPeminjaman() {
  // Ambil nilai dari setiap input
  var namaSiswa  = document.getElementById("in-nama").value.trim();
  var judulBuku  = document.getElementById("in-judul").value.trim();
  var tglPinjam  = document.getElementById("in-pinjam").value;
  var tglKembali = document.getElementById("in-kembali").value;
  var elErr      = document.getElementById("err-msg");

  // ── Validasi input (Percabangan) ──
  var inputKosong = !namaSiswa || !judulBuku || !tglPinjam || !tglKembali;
  var tglTidakValid = tglKembali && tglPinjam && new Date(tglKembali) <= new Date(tglPinjam);

  if (inputKosong || tglTidakValid) {
    elErr.classList.add("show"); // tampilkan pesan error
    return;
  }

  // Sembunyikan pesan error jika valid
  elErr.classList.remove("show");

  // ── Buat objek data peminjaman baru ──
  var dataBaru = {
    id:              idCounter++,
    namaSiswa:       namaSiswa,
    judulBuku:       judulBuku,
    tglPinjam:       tglPinjam,
    tglKembali:      tglKembali,
    status:          "Dipinjam",
    tglDikembalikan: null
  };

  // Simpan ke Array
  daftarPeminjaman.push(dataBaru);

  // Reset form input
  document.getElementById("in-nama").value    = "";
  document.getElementById("in-judul").value   = "";
  document.getElementById("in-pinjam").value  = "";
  document.getElementById("in-kembali").value = "";

  // Perbarui tampilan
  renderTabel();
  updateStats();
  showToast("✅ Data peminjaman berhasil ditambahkan!");
}


// =========================================================
//  FUNGSI: KEMBALIKAN BUKU
// =========================================================

/**
 * kembalikanBuku()
 * Dipanggil saat tombol "Kembalikan" diklik pada sebuah baris tabel.
 * Mengubah status buku menjadi "Dikembalikan" dan menghitung denda jika ada.
 *
 * @param {number} id - ID unik peminjaman
 */
function kembalikanBuku(id) {
  // Perulangan: cari item yang sesuai dengan id-nya
  daftarPeminjaman.forEach(function (item) {
    if (item.id === id) {
      item.status          = "Dikembalikan";
      item.tglDikembalikan = new Date().toISOString().split("T")[0]; // hari ini

      // Percabangan: hitung dan tampilkan info denda
      var denda = hitungDenda(item.tglKembali, item.tglDikembalikan);
      if (denda > 0) {
        showToast("📕 Buku dikembalikan. Denda: " + formatRupiah(denda));
      } else {
        showToast("✅ Buku dikembalikan tepat waktu. Terima kasih!");
      }
    }
  });

  renderTabel();
  updateStats();
}


// =========================================================
//  FUNGSI: SET FILTER
// =========================================================

/**
 * setFilter()
 * Mengganti filter aktif dan memperbarui tampilan tab & tabel.
 *
 * @param {string} f   - nilai filter ("semua" | "dipinjam" | "terlambat" | "dikembalikan")
 * @param {Element} el - elemen tombol tab yang diklik
 */
function setFilter(f, el) {
  filterAktif = f;

  // Perulangan: hapus kelas "active" dari semua tab
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.classList.remove("active");
  });

  // Aktifkan tab yang diklik
  el.classList.add("active");

  renderTabel();
}


// =========================================================
//  FUNGSI: RENDER TABEL
// =========================================================

/**
 * renderTabel()
 * Menampilkan seluruh data peminjaman ke dalam tabel HTML.
 * Menerapkan filter aktif dan kata kunci pencarian.
 * Menggunakan perulangan forEach untuk merender setiap baris.
 */
function renderTabel() {
  var keyword    = document.getElementById("search").value.toLowerCase();
  var elBody     = document.getElementById("tabel-body");
  var elEmpty    = document.getElementById("empty-state");
  var elTotalBar = document.getElementById("total-bar");

  // ── Filter data berdasarkan filter aktif & pencarian ──
  var dataFiltered = daftarPeminjaman.filter(function (item) {
    var cocokKeyword =
      item.namaSiswa.toLowerCase().includes(keyword) ||
      item.judulBuku.toLowerCase().includes(keyword);

    var terlambat = cekTerlambat(item);

    // Percabangan filter
    if (filterAktif === "dipinjam")    return cocokKeyword && item.status === "Dipinjam" && !terlambat;
    if (filterAktif === "terlambat")   return cocokKeyword && terlambat;
    if (filterAktif === "dikembalikan")return cocokKeyword && item.status === "Dikembalikan";
    return cocokKeyword; // "semua"
  });

  // ── Tampilkan empty state jika tidak ada data ──
  if (dataFiltered.length === 0) {
    elBody.innerHTML    = "";
    elEmpty.style.display = "block";
    elTotalBar.style.display = "none";
    return;
  }

  elEmpty.style.display = "none";

  // ── Bangun baris tabel menggunakan perulangan forEach ──
  var totalDenda = 0;
  var htmlBaris  = "";

  dataFiltered.forEach(function (item, index) {
    var terlambat = cekTerlambat(item);

    // Percabangan: hitung denda sesuai status
    var denda = 0;
    if (item.status === "Dikembalikan") {
      denda = hitungDenda(item.tglKembali, item.tglDikembalikan);
    } else if (terlambat) {
      denda = hitungDenda(item.tglKembali, null); // denda sementara (sampai hari ini)
    }

    totalDenda += denda;

    // ── Tentukan badge status ──
    var badgeHTML;
    if (item.status === "Dikembalikan") {
      badgeHTML = '<span class="badge badge-dikembalikan">Dikembalikan</span>';
    } else if (terlambat) {
      badgeHTML = '<span class="badge badge-terlambat">Terlambat</span>';
    } else {
      badgeHTML = '<span class="badge badge-dipinjam">Dipinjam</span>';
    }

    // ── Kolom denda ──
    var dendaHTML = denda > 0
      ? '<span class="denda">' + formatRupiah(denda) + '</span>'
      : '<span class="denda-ok">Rp 0</span>';

    // ── Kolom aksi ──
    var aksiHTML = item.status === "Dipinjam"
      ? '<button class="btn-kembali" onclick="kembalikanBuku(' + item.id + ')">Kembalikan</button>'
      : '<button class="btn-kembali" disabled>Selesai</button>';

    // ── Susun HTML baris ──
    htmlBaris +=
      "<tr>" +
        "<td style='color:#a09070;font-size:0.78rem'>" + (index + 1) + "</td>" +
        "<td style='font-weight:500'>"                 + item.namaSiswa + "</td>" +
        "<td style='color:#4a3c25'>"                   + item.judulBuku + "</td>" +
        "<td style='color:#6b5a3a'>"                   + formatTgl(item.tglPinjam) + "</td>" +
        "<td style='color:#6b5a3a'>"                   + formatTgl(item.tglKembali) + "</td>" +
        "<td>"                                         + badgeHTML + "</td>" +
        "<td>"                                         + dendaHTML + "</td>" +
        "<td>"                                         + aksiHTML  + "</td>" +
      "</tr>";
  });

  elBody.innerHTML = htmlBaris;

  // ── Tampilkan total denda jika ada ──
  if (totalDenda > 0) {
    elTotalBar.style.display = "flex";
    document.getElementById("total-denda").textContent = formatRupiah(totalDenda);
  } else {
    elTotalBar.style.display = "none";
  }
}


// =========================================================
//  FUNGSI: UPDATE STATISTIK
// =========================================================

/**
 * updateStats()
 * Memperbarui angka statistik di bagian atas halaman.
 * Menggunakan perulangan filter untuk menghitung masing-masing status.
 */
function updateStats() {
  var total    = daftarPeminjaman.length;
  var kembali  = daftarPeminjaman.filter(function (i) { return i.status === "Dikembalikan"; }).length;
  var terlambat= daftarPeminjaman.filter(function (i) { return cekTerlambat(i); }).length;
  var aktif    = total - kembali - terlambat;

  document.getElementById("s-total").textContent    = total;
  document.getElementById("s-aktif").textContent    = aktif;
  document.getElementById("s-terlambat").textContent= terlambat;
  document.getElementById("s-kembali").textContent  = kembali;
}


// =========================================================
//  FUNGSI: TAMPILKAN TOAST NOTIFIKASI
// =========================================================

/**
 * showToast()
 * Menampilkan notifikasi kecil di pojok kanan bawah selama 3 detik.
 *
 * @param {string} pesan - teks yang akan ditampilkan
 */
function showToast(pesan) {
  var elToast = document.getElementById("toast");
  elToast.textContent = pesan;
  elToast.classList.add("show");

  setTimeout(function () {
    elToast.classList.remove("show");
  }, 3000);
}


// =========================================================
//  INISIALISASI — Data contoh awal
// =========================================================

/**
 * Fungsi IIFE (Immediately Invoked Function Expression) untuk mengisi
 * data contoh agar tabel tidak kosong saat pertama kali dibuka.
 */
(function inisialisasiDataContoh() {
  var hari = new Date();

  // Helper: hasilkan tanggal relatif dari hari ini
  function tglOffset(offset) {
    var d = new Date(hari);
    d.setDate(d.getDate() + offset);
    return d.toISOString().split("T")[0];
  }

  // Data contoh — 3 skenario berbeda
  daftarPeminjaman = [
    {
      id: idCounter++,
      namaSiswa:       "Adit Pratama",
      judulBuku:       "Pemrograman Web Dasar",
      tglPinjam:       tglOffset(-14),
      tglKembali:      tglOffset(-7),   // sudah lewat → terlambat
      status:          "Dipinjam",
      tglDikembalikan: null
    },
    {
      id: idCounter++,
      namaSiswa:       "Sari Dewi",
      judulBuku:       "Matematika Diskrit",
      tglPinjam:       tglOffset(-5),
      tglKembali:      tglOffset(3),    // belum lewat → aman
      status:          "Dipinjam",
      tglDikembalikan: null
    },
    {
      id: idCounter++,
      namaSiswa:       "Budi Santoso",
      judulBuku:       "Algoritma & Struktur Data",
      tglPinjam:       tglOffset(-10),
      tglKembali:      tglOffset(-3),   // sudah dikembalikan terlambat
      status:          "Dikembalikan",
      tglDikembalikan: tglOffset(0)
    }
  ];

  // Render awal
  renderTabel();
  updateStats();
})();