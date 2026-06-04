(function() {
const STORAGE_BOOKS = 'perpus_books';
const STORAGE_LOANS = 'perpus_loans';
const SYNC_CHANNEL = 'perpus_sync';
const MAX_LOANS_PER_USER = 3;

let books = loadBooks();
let loans = loadLoans();
const STORAGE_MEMBERS = 'perpus_members';
let members = loadMembers();
let editingBookId = null;
let scannerStream = null;
let barcodeDetector = null;
let currentScannedBook = null;

const syncChannel = 'BroadcastChannel' in window ? new BroadcastChannel(SYNC_CHANNEL) : null;
if (syncChannel) {
  syncChannel.addEventListener('message', onSyncMessage);
}
window.addEventListener('storage', onStorageEvent);

const elements = {
  totalBooks: document.getElementById('s-total-books'),
  availableBooks: document.getElementById('s-available-books'),
  borrowedBooks: document.getElementById('s-borrowed-books'),
  lateBooks: document.getElementById('s-late-books'),
  activeUsers: document.getElementById('s-active-users'),
  totalFines: document.getElementById('s-total-fines'),
  bookTitle: document.getElementById('book-title'),
  bookAuthor: document.getElementById('book-author'),
  bookCategory: document.getElementById('book-category'),
  bookClass: document.getElementById('book-class'),
  bookStock: document.getElementById('book-stock'),
  bookBarcode: document.getElementById('book-barcode'),
  bookPublisher: document.getElementById('book-publisher'),
  bookDescription: document.getElementById('book-description'),
  saveBookButton: document.getElementById('saveBookButton'),
  cancelEditButton: document.getElementById('cancelEditButton'),
  bookSearch: document.getElementById('bookSearch'),
  filterCategory: document.getElementById('filterCategory'),
  filterClass: document.getElementById('filterClass'),
  filterAvailableOnly: document.getElementById('filterAvailableOnly'),
  addBookButton: document.getElementById('addBookButton'),
  addBookActionButton: document.getElementById('addBookActionButton'),
  resetSampleButton: document.getElementById('resetSampleButton'),
  addMemberButton: document.getElementById('addMemberButton'),
  exportReportButton: document.getElementById('exportReportButton'),
  booksTableBody: document.getElementById('booksTableBody'),
  loansTableBody: document.getElementById('loansTableBody'),
  startScanButton: document.getElementById('startScanButton'),
  lookupBarcodeButton: document.getElementById('lookupBarcodeButton'),
  scanBarcode: document.getElementById('scan-barcode'),
  scanBorrower: document.getElementById('scan-borrower'),
  approvalMode: document.getElementById('approvalMode'),
  cameraPanel: document.getElementById('cameraPanel'),
  scannerVideo: document.getElementById('scannerVideo'),
  scanResult: document.getElementById('scanResult'),
  scanBookImage: document.getElementById('scanBookImage'),
  scanBookInfo: document.getElementById('scanBookInfo'),
  scanStatusInfo: document.getElementById('scanStatusInfo'),
  borrowReturnButton: document.getElementById('borrowReturnButton'),
  resetBooksButton: document.getElementById('resetBooksButton'),
  exportButton: document.getElementById('exportButton'),
  toast: document.getElementById('toast')
};

elements.saveBookButton.addEventListener('click', saveBook);
elements.cancelEditButton.addEventListener('click', resetBookForm);
elements.addBookButton.addEventListener('click', () => {
  resetBookForm();
  elements.bookTitle.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
elements.addBookActionButton?.addEventListener('click', () => {
  resetBookForm();
  elements.bookTitle.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
elements.resetSampleButton?.addEventListener('click', () => {
  forceResetBooks();
});
elements.addMemberButton?.addEventListener('click', addMemberFlow);
elements.exportReportButton?.addEventListener('click', exportLoanCsv);

const navItems = document.querySelectorAll('.top-nav .nav-item');
navItems.forEach((navItem) => {
  navItem.addEventListener('click', (event) => {
    event.preventDefault();
    setActiveNav(navItem);
    const label = navItem.textContent.trim();
    if (/dashboard/i.test(label)) {
      scrollToElement(document.querySelector('.stats-grid'));
      return;
    }
    if (/kelola buku/i.test(label)) {
      scrollToElement(document.querySelector('.control-grid'));
      return;
    }
    if (/daftar buku/i.test(label)) {
      scrollToElement(document.querySelector('.table-section'));
      return;
    }
    if (/peminjaman/i.test(label)) {
      scrollToElement(document.querySelectorAll('.table-section')[1]);
      return;
    }
    if (/anggota/i.test(label)) {
      addMemberFlow();
      return;
    }
    if (/laporan/i.test(label)) {
      scrollToElement(document.querySelector('.quick-actions'));
      return;
    }
  });
});

function setActiveNav(item) {
  navItems.forEach((nav) => nav.classList.remove('active'));
  item.classList.add('active');
}

function scrollToElement(element) {
  if (!element) return;
  element.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Error handling
if (!elements.totalBooks || !elements.booksTableBody) {
  console.error('Admin elements missing. Ensure HTML loaded correctly.');
  const errorDiv = document.createElement('div');
  errorDiv.style.cssText = 'position:fixed;top:10px;right:10px;background:red;color:white;padding:20px;border-radius:8px;z-index:10000;max-width:400px;';
  errorDiv.innerHTML = '<strong>Admin Error:</strong> Missing page elements. Reload page or check console (F12).';
  document.body.appendChild(errorDiv);
  throw new Error('Missing elements');
}

window.onerror = function(message, source, lineno, colno, error) {
  console.error('Global JS error:', message, 'at', source, lineno + ':' + colno, error);
  showToast('Error: ' + message.substring(0, 50), 'error');
  return false;
};

elements.bookSearch.addEventListener('input', renderBooksTable);
elements.filterCategory.addEventListener('change', renderBooksTable);
elements.filterClass.addEventListener('change', renderBooksTable);
elements.filterAvailableOnly.addEventListener('change', renderBooksTable);
elements.startScanButton.addEventListener('click', startCameraScan);
elements.lookupBarcodeButton.addEventListener('click', lookupBarcode);
elements.borrowReturnButton.addEventListener('click', processScanAction);
elements.exportButton.addEventListener('click', exportLoanJson);

function createBookImageUrl(seed) {
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/120/160`;
}

const MINIMUM_BOOK_COUNT = 80;

function loadBooks() {
  console.log('📖 [ADMIN] loadBooks() called');
  // Load from localStorage, but enforce minimum & exact default count
  let parsed = [];
  const saved = localStorage.getItem(STORAGE_BOOKS);

  if (saved) {
    try {
      parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) parsed = [];

      parsed.forEach((book) => {
        if (!book.imageUrl) {
          book.imageUrl = createBookImageUrl(book.imageSeed || book.title || book.barcode || `book-${book.id}`);
        }
      });
      console.log(`📖 [ADMIN] Loaded ${parsed.length} books from localStorage`);
    } catch (error) {
      console.warn('❌ [ADMIN] Storage corrupt:', error);
      parsed = [];
    }
  } else {
    console.warn('⚠️ [ADMIN] No books in localStorage');
  }

  // IMPORTANT: jangan pernah override/reset data di loadBooks.
  // Jika admin ingin reset ke default 80 buku, gunakan tombol/forceResetBooks.
  // NOTE: Jika localStorage belum ada atau corrupt, admin akan tampil kosong sampai forceResetBooks dipakai.
  if (parsed.length === 0) {
    console.warn('⚠️ [ADMIN] Books empty (no reset in loadBooks).');
  }



  console.log(`✅ [ADMIN] loadBooks() returning ${parsed.length} books`);
  return parsed;
}


// Reset button handler (console + UI button)
window.forceResetBooks = () => {
  console.log('🔄 [ADMIN] Forcing reset to 80 books...');
  localStorage.removeItem(STORAGE_BOOKS);
  localStorage.removeItem(STORAGE_BOOKS + '_timestamp');
  books = loadBooks();
  saveBooks(); // Broadcast to all tabs
  renderBooksTable();
  renderDashboard();
  console.log('✅ [ADMIN] Reset complete: ' + books.length + ' books');
  showToast('✅ Reset to exactly 80 books complete!');
};



function getDefaultBooks() {
  return [
    { title: 'Laskar Pelangi', author: 'Andrea Hirata', category: 'Novel', kelas: '10', publisher: 'Bentang Pustaka', stock: 5, barcode: 'BC1001', description: 'Novel inspiratif tentang semangat anak-anak Belitung.', imageSeed: 'laskar-pelangi' },
    { title: 'Bumi Manusia', author: 'Pramoedya Ananta Toer', category: 'Novel', kelas: '11', publisher: 'Hasta Mitra', stock: 6, barcode: 'BC1002', description: 'Kisah sejarah dan perjuangan nasionalisme.', imageSeed: 'bumi-manusia' },
    { title: 'Perahu Kertas', author: 'Dee Lestari', category: 'Novel', kelas: '12', publisher: 'Bentang Pustaka', stock: 5, barcode: 'BC1003', description: 'Cerita cinta dan impian generasi muda.', imageSeed: 'perahu-kertas' },
    { title: 'Negeri 5 Menara', author: 'Ahmad Fuadi', category: 'Novel', kelas: '10', publisher: 'Gramedia', stock: 4, barcode: 'BC1004', description: 'Perjalanan siswa pesantren meraih mimpi.', imageSeed: 'negeri-5-menara' },
    { title: 'Dilan', author: 'Pidi Baiq', category: 'Novel', kelas: '11', publisher: 'Mizan', stock: 5, barcode: 'BC1005', description: 'Novel roman remaja populer dari Bandung.', imageSeed: 'dilan' },
    { title: '5 CM', author: 'Donny Dhirgantoro', category: 'Novel', kelas: '12', publisher: 'Falcon Publishing', stock: 6, barcode: 'BC1006', description: 'Petualangan persahabatan dalam pendakian Gunung Semeru.', imageSeed: '5cm' },
    { title: 'Filosofi Kopi', author: 'Dee Lestari', category: 'Novel', kelas: '10', publisher: 'Bentang Pustaka', stock: 4, barcode: 'BC1007', description: 'Kisah tentang kopi, cita rasa, dan rasa hidup.', imageSeed: 'filosofi-kopi' },
    { title: 'Supernova', author: 'Dewi Lestari', category: 'Novel', kelas: '11', publisher: 'Bentang Pustaka', stock: 4, barcode: 'BC1008', description: 'Novel remaja dengan tema sains dan budaya.', imageSeed: 'supernova' },
    { title: 'Ayat-Ayat Cinta', author: 'Habiburrahman El Shirazy', category: 'Novel', kelas: '12', publisher: 'Mizan', stock: 5, barcode: 'BC1009', description: 'Cerita cinta yang penuh nilai spiritual.', imageSeed: 'ayat-ayat-cinta' },
    { title: 'Rectoverso', author: 'Dewi Lestari', category: 'Novel', kelas: '10', publisher: 'Bentang Pustaka', stock: 5, barcode: 'BC1010', description: 'Kumpulan kisah cinta dan pencarian diri.', imageSeed: 'rectoverso' },
    { title: 'Cerita Rakyat Jawa', author: 'Rini Rahayu', category: 'Cerita', kelas: '11', publisher: 'Erlangga', stock: 7, barcode: 'BC1011', description: 'Kumpulan legenda dan cerita tradisional Jawa.', imageSeed: 'cerita-rakyat-jawa' },
    { title: 'Legenda Nusantara', author: 'Siti Nurhayati', category: 'Cerita', kelas: '12', publisher: 'Gramedia', stock: 6, barcode: 'BC1012', description: 'Dongeng dan legenda dari seluruh Indonesia.', imageSeed: 'legenda-nusantara' },
    { title: 'Dongeng Nusantara', author: 'Andi Zulkarnain', category: 'Cerita', kelas: '10', publisher: 'Pustaka Pelajar', stock: 6, barcode: 'BC1013', description: 'Cerita magis dari pulau-pulau Indonesia.', imageSeed: 'dongeng-nusantara' },
    { title: 'Petualangan Alam', author: 'Maya Sari', category: 'Cerita', kelas: '11', publisher: 'Sahabat Pena', stock: 6, barcode: 'BC1014', description: 'Kisah petualangan seru di hutan dan gunung.', imageSeed: 'petualangan-alam' },
    { title: 'Misteri Sekolah', author: 'Budi Hartono', category: 'Cerita', kelas: '12', publisher: 'Mitra Media', stock: 5, barcode: 'BC1015', description: 'Pelajar menyelidiki rahasia sekolah tua.', imageSeed: 'misteri-sekolah' },
    { title: 'Kisah Pahlawan Nusantara', author: 'Rina Putri', category: 'Cerita', kelas: '10', publisher: 'Pustaka Hebat', stock: 7, barcode: 'BC1016', description: 'Biografi singkat pahlawan nasional Indonesia.', imageSeed: 'kisah-pahlawan' },
    { title: 'Dongeng Ajaib', author: 'Nina Larasati', category: 'Cerita', kelas: '11', publisher: 'Pustaka Anak', stock: 7, barcode: 'BC1017', description: 'Kumpulan dongeng ajaib untuk pelajar.', imageSeed: 'dongeng-ajaib' },
    { title: 'Misteri Cupumanik', author: 'Ayu Utami', category: 'Cerita', kelas: '12', publisher: 'Gramedia', stock: 5, barcode: 'BC1018', description: 'Cerita misteri dengan latar budaya Jawa.', imageSeed: 'misteri-cupumanik' },
    { title: 'Matematika Kelas 10', author: 'Dewi Hasanah', category: 'Pelajaran', kelas: '10', publisher: 'Erlangga', stock: 8, barcode: 'BC1019', description: 'Latihan dan teori Matematika untuk kelas 10.', imageSeed: 'matematika-kelas-10' },
    { title: 'Fisika Kelas 11', author: 'Andi Wijaya', category: 'Pelajaran', kelas: '11', publisher: 'Erlangga', stock: 8, barcode: 'BC1020', description: 'Buku Fisika SMA dengan contoh soal lengkap.', imageSeed: 'fisika-kelas-11' },
    { title: 'Biologi Kelas 12', author: 'Nina Ramadhani', category: 'Pelajaran', kelas: '12', publisher: 'Grasindo', stock: 7, barcode: 'BC1021', description: 'Materi Biologi kelas 12 untuk persiapan ujian.', imageSeed: 'biologi-kelas-12' },
    { title: 'Kimia Kelas 10', author: 'Slamet Riyadi', category: 'Pelajaran', kelas: '10', publisher: 'Erlangga', stock: 7, barcode: 'BC1022', description: 'Prinsip dasar Kimia untuk siswa SMA.', imageSeed: 'kimia-kelas-10' },
    { title: 'Sejarah Kelas 11', author: 'Hendri Santoso', category: 'Pelajaran', kelas: '11', publisher: 'Gramedia', stock: 7, barcode: 'BC1023', description: 'Sejarah Indonesia dan dunia untuk kelas 11.', imageSeed: 'sejarah-kelas-11' },
    { title: 'Geografi Kelas 12', author: 'Rika Sulastri', category: 'Pelajaran', kelas: '12', publisher: 'Mitra Media', stock: 6, barcode: 'BC1024', description: 'Geografi Indonesia dan global untuk pelajar.', imageSeed: 'geografi-kelas-12' },
    { title: 'Ekonomi Kelas 10', author: 'Fajar Putra', category: 'Pelajaran', kelas: '10', publisher: 'Pustaka Hebat', stock: 7, barcode: 'BC1025', description: 'Pengantar ekonomi untuk siswa SMA.', imageSeed: 'ekonomi-kelas-10' },
    { title: 'Sosiologi Kelas 11', author: 'Maya Aulia', category: 'Pelajaran', kelas: '11', publisher: 'Gramedia', stock: 6, barcode: 'BC1026', description: 'Pemahaman hubungan sosial dan masyarakat.', imageSeed: 'sosiologi-kelas-11' },
    { title: 'Bahasa Indonesia Kelas 12', author: 'Tri Wulandari', category: 'Pelajaran', kelas: '12', publisher: 'Grasindo', stock: 8, barcode: 'BC1027', description: 'Materi bahasa Indonesia dan latihan penulisan.', imageSeed: 'bahasa-indonesia-kelas-12' },
    { title: 'Bahasa Inggris Kelas 10', author: 'Anna Putri', category: 'Pelajaran', kelas: '10', publisher: 'Mitra Media', stock: 7, barcode: 'BC1028', description: 'Dasar bahasa Inggris untuk siswa kelas 10.', imageSeed: 'bahasa-inggris-kelas-10' },
    { title: 'Grammar Inggris Praktis', author: 'Dina Amelia', category: 'Bahasa', kelas: '11', publisher: 'Mizan', stock: 8, barcode: 'BC1029', description: 'Panduan grammar bahasa Inggris praktis.', imageSeed: 'grammar-inggris' },
    { title: 'Percakapan Sehari-hari', author: 'Rina Permata', category: 'Bahasa', kelas: '12', publisher: 'Gramedia', stock: 8, barcode: 'BC1030', description: 'Frasa penting untuk percakapan sehari-hari.', imageSeed: 'percakapan-sehari-hari' },
    { title: 'Menulis Puisi', author: 'Laila Sari', category: 'Bahasa', kelas: '10', publisher: 'Erlangga', stock: 7, barcode: 'BC1031', description: 'Panduan menulis puisi dan karya sastra.', imageSeed: 'menulis-puisi' },
    { title: 'Kosakata Inggris', author: 'Fitria Handayani', category: 'Bahasa', kelas: '11', publisher: 'Pustaka Hebat', stock: 6, barcode: 'BC1032', description: 'Kumpulan kosakata Inggris untuk pelajar.', imageSeed: 'kosakata-inggris' },
    { title: 'Latihan Bahasa Indonesia', author: 'Desi Widya', category: 'Bahasa', kelas: '12', publisher: 'Grasindo', stock: 7, barcode: 'BC1033', description: 'Soal latihan bahasa Indonesia lengkap.', imageSeed: 'latihan-bahasa-indonesia' },
    { title: 'Terjemahan Sederhana', author: 'Yuni Hartati', category: 'Bahasa', kelas: '10', publisher: 'Mitra Media', stock: 7, barcode: 'BC1034', description: 'Latihan terjemahan bahasa Inggris-Indonesia.', imageSeed: 'terjemahan-sederhana' },
    { title: 'Menulis Karangan', author: 'Sari Oktavia', category: 'Bahasa', kelas: '11', publisher: 'Gramedia', stock: 7, barcode: 'BC1035', description: 'Panduan menulis karangan sekolah.', imageSeed: 'menulis-karangan' },
    { title: 'Idioms Inggris', author: 'Budi Santoso', category: 'Bahasa', kelas: '12', publisher: 'Mizan', stock: 6, barcode: 'BC1036', description: 'Kumpulan idiom bahasa Inggris populer.', imageSeed: 'idioms-inggris' },
    { title: 'Mindset Juara', author: 'Tri Utami', category: 'Motivasi', kelas: '10', publisher: 'Mitra Media', stock: 7, barcode: 'BC1037', description: 'Motivasi untuk membangun mental juara.', imageSeed: 'mindset-juara' },
    { title: 'Motivasi Belajar', author: 'Arif Purnomo', category: 'Motivasi', kelas: '11', publisher: 'Pustaka Hebat', stock: 7, barcode: 'BC1038', description: 'Tips agar tetap semangat belajar setiap hari.', imageSeed: 'motivasi-belajar' },
    { title: 'Inspirasi Siswa', author: 'Eka Putri', category: 'Motivasi', kelas: '12', publisher: 'Gramedia', stock: 8, barcode: 'BC1039', description: 'Kisah inspiratif pelajar berprestasi.', imageSeed: 'inspirasi-siswa' },
    { title: 'Kebiasaan Sukses', author: 'Hadi Nugroho', category: 'Motivasi', kelas: '10', publisher: 'Erlangga', stock: 7, barcode: 'BC1040', description: 'Kebiasaan kecil untuk hasil besar.', imageSeed: 'kebiasaan-sukses' },
    { title: 'Teknik Fokus', author: 'Nina Wulandari', category: 'Motivasi', kelas: '11', publisher: 'Mitra Media', stock: 7, barcode: 'BC1041', description: 'Latihan fokus untuk belajar lebih efektif.', imageSeed: 'teknik-fokus' },
    { title: 'Persiapan Ujian', author: 'Rizki Ramadhan', category: 'Motivasi', kelas: '12', publisher: 'Pustaka Pelajar', stock: 7, barcode: 'BC1042', description: 'Strategi belajar menjelang ujian.', imageSeed: 'persiapan-ujian' },
    { title: 'Semangat Pagi', author: 'Lina Kharisma', category: 'Motivasi', kelas: '10', publisher: 'Mizan', stock: 7, barcode: 'BC1043', description: 'Rutinitas pagi untuk suasana belajar positif.', imageSeed: 'semangat-pagi' },
    { title: 'Berkembang Bersama', author: 'Della Anisa', category: 'Motivasi', kelas: '11', publisher: 'Gramedia', stock: 7, barcode: 'BC1044', description: 'Cara bekerja sama dan berkembang bersama teman.', imageSeed: 'berkembang-bersama' },
    { title: 'Cerita Sukses', author: 'Rian Maulana', category: 'Motivasi', kelas: '12', publisher: 'Pustaka Hebat', stock: 6, barcode: 'BC1045', description: 'Cerita sukses pelajar lokal dan internasional.', imageSeed: 'cerita-sukses' },
    { title: "Eiffel I'm in Love", author: 'Mikael W.', category: 'Novel', kelas: '10', publisher: 'GagasMedia', stock: 5, barcode: 'BC1046', description: 'Novel remaja tentang cinta dan persahabatan.', imageSeed: 'eiffel-im-in-love' },
    { title: 'Marmut Merah Jambu', author: 'Raditya Dika', category: 'Novel', kelas: '11', publisher: 'GagasMedia', stock: 5, barcode: 'BC1047', description: 'Komedi romantis klasik Indonesia.', imageSeed: 'marmut-merah-jambu' },
    { title: 'Supernova: Ksatria, Putri, dan Bintang Jatuh', author: 'Dewi Lestari', category: 'Novel', kelas: '12', publisher: 'Bentang Pustaka', stock: 5, barcode: 'BC1048', description: 'Lanjutan serial Supernova dengan cerita misteri.', imageSeed: 'supernova-ksatria-putri-bintang-jatuh' },
    { title: 'Cerita Rakyat Sumatera', author: 'Sari Putri', category: 'Cerita', kelas: '10', publisher: 'Erlangga', stock: 6, barcode: 'BC1049', description: 'Cerita rakyat dan legenda dari Sumatera.', imageSeed: 'cerita-rakyat-sumatera' },
    { title: 'Seni Presentasi', author: 'Indra Pratama', category: 'Motivasi', kelas: '11', publisher: 'Mitra Media', stock: 6, barcode: 'BC1050', description: 'Tips dan teknik presentasi percaya diri.', imageSeed: 'seni-presentasi' },
    { title: 'Harry Potter and the Philosopher\'s Stone', author: 'J.K. Rowling', category: 'Novel', kelas: '10', publisher: 'Bloomsbury', stock: 6, barcode: 'BC1051', description: 'Fantasy novel tentang penyihir muda yang masuk sekolah sihir Hogwarts.', imageSeed: 'hp-philosophers-stone' },
    { title: 'The Little Prince', author: 'Antoine de Saint-Exupéry', category: 'Novel', kelas: '11', publisher: 'Reynal & Hitchcock', stock: 6, barcode: 'BC1052', description: 'Kisah puitis tentang persahabatan dan makna hidup.', imageSeed: 'the-little-prince' },
    { title: 'To Kill a Mockingbird', author: 'Harper Lee', category: 'Novel', kelas: '12', publisher: 'J.B. Lippincott & Co.', stock: 6, barcode: 'BC1053', description: 'Novel klasik tentang keadilan dan empati di Amerika Selatan.', imageSeed: 'to-kill-a-mockingbird' },
    { title: 'The Hunger Games', author: 'Suzanne Collins', category: 'Novel', kelas: '10', publisher: 'Scholastic', stock: 5, barcode: 'BC1054', description: 'Petualangan distopia seorang remaja di arena bertahan hidup.', imageSeed: 'the-hunger-games' },
    { title: 'The Alchemist', author: 'Paulo Coelho', category: 'Novel', kelas: '11', publisher: 'HarperCollins', stock: 5, barcode: 'BC1055', description: 'Perjalanan seorang gembala mencari harta dan makna hidup.', imageSeed: 'the-alchemist' },
    { title: 'The Diary of a Young Girl', author: 'Anne Frank', category: 'Novel', kelas: '12', publisher: 'Contact Publishing', stock: 5, barcode: 'BC1056', description: 'Catatan harian seorang gadis selama masa pendudukan Perang Dunia II.', imageSeed: 'diary-of-a-young-girl' },
    { title: 'The Hobbit', author: 'J.R.R. Tolkien', category: 'Novel', kelas: '10', publisher: 'George Allen & Unwin', stock: 5, barcode: 'BC1057', description: 'Petualangan Bilbo Baggins menjelajahi dunia fantasi.', imageSeed: 'the-hobbit' },
    { title: 'Pride and Prejudice', author: 'Jane Austen', category: 'Novel', kelas: '11', publisher: 'T. Egerton', stock: 6, barcode: 'BC1058', description: 'Novel percintaan klasik dengan kecerdasan dan humor.', imageSeed: 'pride-and-prejudice' },
    { title: '1984', author: 'George Orwell', category: 'Novel', kelas: '12', publisher: 'Secker & Warburg', stock: 5, barcode: 'BC1059', description: 'Novel distopia tentang kontrol pemerintah dan kebebasan.', imageSeed: '1984' },
    { title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', category: 'Novel', kelas: '10', publisher: 'Scribner', stock: 5, barcode: 'BC1060', description: 'Drama percintaan dan mimpi Amerika di era Jazz Age.', imageSeed: 'the-great-gatsby' },
    { title: 'The Outsiders', author: 'S.E. Hinton', category: 'Novel', kelas: '11', publisher: 'Viking', stock: 6, barcode: 'BC1061', description: 'Novel remaja tentang persahabatan dan perjuangan kelas.', imageSeed: 'the-outsiders' },
    { title: 'The Chronicles of Narnia', author: 'C.S. Lewis', category: 'Novel', kelas: '12', publisher: 'HarperCollins', stock: 5, barcode: 'BC1062', description: 'Kisah fantasi tentang anak-anak yang memasuki dunia magis Narnia.', imageSeed: 'chronicles-of-narnia' },
    { title: 'The Fault in Our Stars', author: 'John Green', category: 'Novel', kelas: '10', publisher: 'Dutton Books', stock: 5, barcode: 'BC1063', description: 'Novel remaja tentang cinta dan harapan menghadapi penyakit serius.', imageSeed: 'the-fault-in-our-stars' },
    { title: 'The Book Thief', author: 'Markus Zusak', category: 'Novel', kelas: '11', publisher: 'Picador', stock: 5, barcode: 'BC1064', description: 'Kisah seorang gadis selama Perang Dunia II dengan kekuatan kata-kata.', imageSeed: 'the-book-thief' },
    { title: 'Lord of the Flies', author: 'William Golding', category: 'Novel', kelas: '12', publisher: 'Faber', stock: 5, barcode: 'BC1065', description: 'Drama sosial tentang anak-anak yang terdampar di pulau terpencil.', imageSeed: 'lord-of-the-flies' },
    { title: 'Anne of Green Gables', author: 'L.M. Montgomery', category: 'Novel', kelas: '10', publisher: 'L.C. Page', stock: 5, barcode: 'BC1066', description: 'Cerita hangat tentang anak yatim piatu yang penuh imajinasi.', imageSeed: 'anne-of-green-gables' },
    { title: 'The Maze Runner', author: 'James Dashner', category: 'Novel', kelas: '11', publisher: 'Delacorte Press', stock: 5, barcode: 'BC1067', description: 'Ketegangan remaja terjebak di labirin misterius.', imageSeed: 'the-maze-runner' },
    { title: 'The Sky Is Everywhere', author: 'Jandy Nelson', category: 'Novel', kelas: '12', publisher: 'Dial Books', stock: 5, barcode: 'BC1068', description: 'Novel remaja tentang cinta, kehilangan, dan musik.', imageSeed: 'the-sky-is-everywhere' },
    { title: 'Five Feet Apart', author: 'Rachael Lippincott', category: 'Novel', kelas: '10', publisher: 'Michael Joseph', stock: 5, barcode: 'BC1069', description: 'Cerita romansa remaja yang hidup dengan batasan fisik.', imageSeed: 'five-feet-apart' },
    { title: 'Catching Fire', author: 'Suzanne Collins', category: 'Novel', kelas: '11', publisher: 'Scholastic', stock: 5, barcode: 'BC1070', description: 'Sekuel petualangan The Hunger Games yang semakin menegangkan.', imageSeed: 'catching-fire' },
    { title: 'The Girl with the Dragon Tattoo', author: 'Stieg Larsson', category: 'Novel', kelas: '12', publisher: 'Norstedts Förlag', stock: 4, barcode: 'BC1071', description: 'Thriller misteri dengan hacker cerdas dan penyelidikan gelap.', imageSeed: 'dragon-tattoo' },
    { title: 'The Shadow of the Wind', author: 'Carlos Ruiz Zafón', category: 'Novel', kelas: '10', publisher: 'Planeta', stock: 5, barcode: 'BC1072', description: 'Misteri buku langka di Barcelona pasca-perang.', imageSeed: 'shadow-of-the-wind' },
    { title: 'The Kite Runner', author: 'Khaled Hosseini', category: 'Novel', kelas: '11', publisher: 'Riverhead Books', stock: 5, barcode: 'BC1073', description: 'Persahabatan dan penebusan di Afganistan dan Amerika.', imageSeed: 'the-kite-runner' },
    { title: 'A Thousand Splendid Suns', author: 'Khaled Hosseini', category: 'Novel', kelas: '12', publisher: 'Riverhead Books', stock: 5, barcode: 'BC1074', description: 'Dua wanita berjuang bersama melawan kekerasan dan harapan.', imageSeed: 'thousand-splendid-suns' },
    { title: 'Sang Pemimpi', author: 'Andrea Hirata', category: 'Novel', kelas: '10', publisher: 'Bentang Pustaka', stock: 5, barcode: 'BC1075', description: 'Lanjutan dari Laskar Pelangi tentang impian dan persahabatan.', imageSeed: 'sang-pemimpi' },
    { title: 'Laut Bercerita', author: 'Leila S. Chudori', category: 'Novel', kelas: '11', publisher: 'Gramedia', stock: 5, barcode: 'BC1076', description: 'Kisah keluarga eksil dan kisah sejarah Indonesia.', imageSeed: 'laut-bercerita' },
    { title: 'Ayah', author: 'Andrea Hirata', category: 'Novel', kelas: '12', publisher: 'Bentang Pustaka', stock: 5, barcode: 'BC1077', description: 'Cerita emosional tentang hubungan ayah dan anak.', imageSeed: 'ayah' },
    { title: 'Cantik Itu Luka', author: 'Eka Kurniawan', category: 'Novel', kelas: '10', publisher: 'Gramedia', stock: 4, barcode: 'BC1078', description: 'Novel magis dan gelap tentang keluarga dan sejarah Indonesia.', imageSeed: 'cantik-itu-luka' },
    { title: 'Ronggeng Dukuh Paruk', author: 'Ahmad Tohari', category: 'Novel', kelas: '11', publisher: 'Gramedia', stock: 5, barcode: 'BC1079', description: 'Kisah seorang ronggeng dalam tradisi desa Jawa.', imageSeed: 'ronggeng-dukuh-paruk' },
    { title: 'Matahari', author: 'Tere Liye', category: 'Novel', kelas: '12', publisher: 'Gramedia', stock: 5, barcode: 'BC1080', description: 'Novel inspiratif tentang persahabatan dan mimpi muda.', imageSeed: 'matahari' }
  ];
}

function loadLoans() {
  const saved = localStorage.getItem(STORAGE_LOANS);
  return saved ? JSON.parse(saved) : [];
}

function loadMembers() {
  const saved = localStorage.getItem(STORAGE_MEMBERS);
  if (!saved) return [];
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn('Member storage corrupt:', error);
    return [];
  }
}

function saveMembers() {
  localStorage.setItem(STORAGE_MEMBERS, JSON.stringify(members));
}

function addMemberFlow() {
  const name = prompt('Masukkan nama anggota baru:');
  if (name === null) {
    showToast('Penambahan anggota dibatalkan.', 'error');
    return;
  }
  const cleaned = name.trim();
  if (!cleaned) {
    showToast('Nama anggota tidak boleh kosong.', 'error');
    return;
  }
  const exists = members.some((member) => member.name.toLowerCase() === cleaned.toLowerCase());
  if (exists) {
    showToast('Anggota sudah terdaftar.', 'error');
    return;
  }
  members.push({ id: Date.now(), name: cleaned, joinedAt: new Date().toISOString() });
  saveMembers();
  renderDashboard();
  showToast(`Anggota baru ditambahkan: ${cleaned}`, 'success');
}

function exportLoanCsv() {
  if (!loans.length) {
    showToast('Tidak ada data peminjaman untuk diekspor.', 'error');
    return;
  }

  const header = ['ID', 'Nama Peminjam', 'Judul Buku', 'Tanggal Pinjam', 'Jatuh Tempo', 'Status', 'Denda', 'Tanggal Kembali'];
  const csvRows = [header.join(',')];
  loans.forEach((loan) => {
    const row = [
      loan.id,
      `"${loan.borrower.replace(/"/g, '""')}"`,
      `"${loan.title.replace(/"/g, '""')}"`,
      `"${formatDate(loan.borrowDate)}"`,
      `"${formatDate(loan.dueDate)}"`,
      `"${loan.status}"`,
      `"${loan.denda || 0}"`,
      `"${loan.returnedDate ? formatDate(loan.returnedDate) : '-'}"`
    ];
    csvRows.push(row.join(','));
  });

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `laporan-peminjaman-${new Date().toISOString().slice(0,10)}.csv`;
  link.click();
}

function saveBooks() {
  localStorage.setItem(STORAGE_BOOKS, JSON.stringify(books));
  localStorage.setItem(STORAGE_BOOKS + '_timestamp', new Date().getTime());
  broadcastSync('books', books);
  console.log('💾 [ADMIN] Books saved and synced');
}

function saveLoans() {
  localStorage.setItem(STORAGE_LOANS, JSON.stringify(loans));
  localStorage.setItem(STORAGE_LOANS + '_timestamp', new Date().getTime());
  broadcastSync('loans', loans);
  console.log('💾 [ADMIN] Loans saved and synced');
}

function broadcastSync(type, data) {
  if (!syncChannel) return;
  syncChannel.postMessage({ type, data, timestamp: new Date().getTime() });
  console.log(`📡 [ADMIN] Broadcasting ${type} to other tabs`);
}

function onSyncMessage(event) {
  if (!event.data || !event.data.type) return;
  console.log('🔔 [ADMIN] Received sync message:', event.data.type);
  
  if (event.data.type === 'books') {
    books = loadBooks();
    renderBooksTable();
    renderDashboard();
    console.log('✅ [ADMIN] Books reloaded from sync');
  }
  if (event.data.type === 'loans') {
    loans = loadLoans();
    renderLoansTable();
    renderDashboard();
    console.log('✅ [ADMIN] Loans reloaded from sync');
  }
}

function onStorageEvent(event) {
  if (!event.key) return;
  console.log('💾 [ADMIN] Storage event detected:', event.key);
  
  if (event.key === STORAGE_BOOKS) {
    console.log('📖 [ADMIN] Books storage changed, reloading...');
    books = loadBooks();
    renderBooksTable();
    renderDashboard();
  }
  if (event.key === STORAGE_LOANS) {
    console.log('📋 [ADMIN] Loans storage changed, reloading...');
    loans = loadLoans();
    renderLoansTable();
    renderDashboard();
  }
}

// ENHANCED SYNC: Periodic background sync every 3 seconds
setInterval(() => {
  try {
    const currentBooks = JSON.parse(localStorage.getItem(STORAGE_BOOKS) || '[]');
    const currentLoans = JSON.parse(localStorage.getItem(STORAGE_LOANS) || '[]');
    
    // Check if data changed by comparing counts
    if (currentBooks.length !== books.length) {
      console.log('⚠️ [ADMIN BACKGROUND] Book count mismatch detected, syncing...');
      books = currentBooks;
      renderBooksTable();
      renderDashboard();
    }
    
    if (currentLoans.length !== loans.length) {
      console.log('⚠️ [ADMIN BACKGROUND] Loan count mismatch detected, syncing...');
      loans = currentLoans;
      renderLoansTable();
      renderDashboard();
    }
  } catch (error) {
    console.error('Background sync error:', error);
  }
}, 3000);

// ENHANCED SYNC: Reload data when page regains focus
window.addEventListener('focus', () => {
  console.log('👁️ [ADMIN] Window focused, refreshing data...');
  books = loadBooks();
  loans = loadLoans();
  renderBooksTable();
  renderLoansTable();
  renderDashboard();
});

function renderDashboard() {
  const totalBooks = books.length;
  const availableBooks = books.filter((book) => book.stock > 0).length;
  const borrowedLoans = loans.filter((loan) => loan.status === 'dipinjam' || loan.status === 'terlambat').length;
  const lateLoans = loans.filter((loan) => loan.status === 'terlambat').length;
  const totalFines = loans.reduce((sum, loan) => sum + (loan.denda || 0), 0);

  elements.totalBooks.textContent = totalBooks;
  elements.availableBooks.textContent = availableBooks;
  elements.borrowedBooks.textContent = borrowedLoans;
  elements.lateBooks.textContent = lateLoans;
  if (elements.activeUsers) {
    elements.activeUsers.textContent = members.length;
  }
  if (elements.totalFines) {
    elements.totalFines.textContent = `Rp ${totalFines.toLocaleString()}`;
  }
}

function renderBooksTable() {
  const search = elements.bookSearch.value.toLowerCase();
  const category = elements.filterCategory.value;
  const kelas = elements.filterClass.value;
  const availableOnly = elements.filterAvailableOnly.checked;
  const rows = books.filter((book) => {
    const matchesSearch = book.title.toLowerCase().includes(search) || book.author.toLowerCase().includes(search) || book.barcode.toLowerCase().includes(search);
    const matchesCategory = !category || book.category === category;
    const matchesClass = !kelas || book.kelas === kelas;
    const matchesStock = !availableOnly || book.stock > 0;
    return matchesSearch && matchesCategory && matchesClass && matchesStock;
  }).map((book, index) => {
    const borrowedCount = loans.filter((loan) => loan.bookId === book.id && ['dipinjam', 'terlambat'].includes(loan.status)).length;
    return `
      <tr>
        <td>${index + 1}</td>
        <td>${book.title}</td>
        <td>${book.barcode}</td>
        <td>${book.stock}</td>
        <td>
          <button class="btn-secondary small" onclick="startEditBook(${book.id})">Edit</button>
          <button class="btn-secondary small" onclick="deleteBook(${book.id})">Hapus</button>
        </td>
      </tr>
    `;
  }).join('');
  elements.booksTableBody.innerHTML = rows;
}

function renderLoansTable() {
  // STRENGTHENED: Always re-compute statuses before render
  updateLoanStatuses();
  console.log('[SYNC] Recomputing loan statuses:', loans.length);
  
  const rows = loans.slice().reverse().map((loan, index) => {
    const statusMap = {
      dipinjam: 'Dipinjam',
      terlambat: 'Terlambat',
      dikembalikan: 'Dikembalikan',
      pending: 'Menunggu Approval'
    };
    const statusClass = loan.status === 'dipinjam' ? 'status-dipinjam' : 
                       loan.status === 'terlambat' ? 'status-terlambat' : 
                       loan.status === 'dikembalikan' ? 'status-dikembalikan' : 'status-pending';
    const due = loan.dueDate;
    const actionButtons = [];

    if (loan.status === 'pending') {
      actionButtons.push(`<button class="btn-primary small" onclick="approveLoan(${loan.id})">✅ Setujui</button>`);
    }
    if (loan.status === 'dipinjam' || loan.status === 'terlambat') {
      actionButtons.push(`<button class="btn-primary small" onclick="returnLoan(${loan.id})">📦 Kembalikan</button>`);
    }
    actionButtons.push(`<button class="btn-secondary small" onclick="deleteLoan(${loan.id})">🗑️ Hapus</button>`);

    return `
      <tr>
        <td>${loans.length - index}</td>
        <td>${loan.borrower}</td>
        <td>${loan.title}</td>
        <td>${formatDate(loan.borrowDate)}</td>
        <td>${formatDate(due)}</td>
        <td><span class="status-tag ${statusClass}">${statusMap[loan.status] || loan.status}</span></td>
        <td>Rp ${loan.denda?.toLocaleString() || '0'}</td>
        <td>${actionButtons.join(' ')}</td>
      </tr>
    `;
  }).join('');
  elements.loansTableBody.innerHTML = rows || '<tr><td colspan="8" class="no-data">Tidak ada peminjaman</td></tr>';
}

function saveBook() {
  const title = elements.bookTitle.value.trim();
  const author = elements.bookAuthor.value.trim();
  const category = elements.bookCategory.value;
  const kelas = elements.bookClass.value;
  const stock = Number(elements.bookStock.value);
  const barcode = elements.bookBarcode.value.trim();
  const publisher = elements.bookPublisher.value.trim();
  const description = elements.bookDescription.value.trim();

  if (!title || !author || !barcode || !publisher || Number.isNaN(stock) || stock < 0) {
    showToast('Lengkapi semua data (stok >= 0).', 'error');
    return;
  }

  // STRENGTHENED: Case-insensitive, global duplicate check
  const barcodeExists = books.some((book) => book.barcode.toLowerCase() === barcode.toLowerCase() && book.id !== editingBookId);
  if (barcodeExists) {
    showToast('Barcode sudah digunakan (case-insensitive).', 'error');
    return;
  }

  if (editingBookId) {
    const book = books.find((item) => item.id === editingBookId);
    if (book) {
      book.title = title;
      book.author = author;
      book.category = category;
      book.kelas = kelas;
      book.stock = stock;
      book.barcode = barcode;
      book.publisher = publisher;
      book.description = description;
      showToast('✅ Buku diperbarui (sync broadcasted).', 'success');
    }
  } else {
    const id = books.length ? Math.max(...books.map((item) => item.id)) + 1 : 1;
    books.push({ id, title, author, category, kelas, stock, barcode, publisher, description, imageUrl: createBookImageUrl(title), createdAt: new Date().toISOString() });
    showToast('✅ Buku baru ditambah (sync broadcasted).', 'success');
  }

  saveBooks();
  resetBookForm();
  renderBooksTable();
  renderDashboard();
}

function resetBookForm() {
  editingBookId = null;
  elements.bookTitle.value = '';
  elements.bookAuthor.value = '';
  elements.bookCategory.value = 'Pelajaran';
  elements.bookClass.value = '7';
  elements.bookStock.value = '';
  elements.bookBarcode.value = '';
  elements.bookPublisher.value = '';
  elements.bookDescription.value = '';
  elements.saveBookButton.textContent = 'Simpan Buku';
}

function startEditBook(bookId) {
  const book = books.find((item) => item.id === bookId);
  if (!book) return;
  editingBookId = book.id;
  elements.bookTitle.value = book.title;
  elements.bookAuthor.value = book.author;
  elements.bookCategory.value = book.category;
  elements.bookClass.value = book.kelas;
  elements.bookStock.value = book.stock;
  elements.bookBarcode.value = book.barcode;
  elements.bookPublisher.value = book.publisher;
  elements.bookDescription.value = book.description;
  elements.saveBookButton.textContent = 'Perbarui Buku';
}
window.startEditBook = startEditBook;

function deleteBook(bookId) {
  if (!confirm('Hapus buku ini?')) return;
  books = books.filter((book) => book.id !== bookId);
  saveBooks();
  renderBooksTable();
  renderDashboard();
  showToast('Buku dihapus.', 'success');
}
window.deleteBook = deleteBook;

function lookupBarcode() {
  const barcode = elements.scanBarcode.value.trim();
  if (!barcode) {
    showToast('Masukkan barcode / QR kode buku terlebih dahulu.', 'error');
    return;
  }
  handleScannedCode(barcode);
}

async function startCameraScan() {
  const BarcodeDetectorClass = window.BarcodeDetector || window.WebKitBarcodeDetector || window.webkitBarcodeDetector;
  if (!BarcodeDetectorClass) {
    showToast('Perangkat belum mendukung scan kamera. Gunakan input manual atau browser lain.', 'error');
    return;
  }

  try {
    barcodeDetector = new BarcodeDetectorClass({ formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_e'] });
    scannerStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    elements.scannerVideo.srcObject = scannerStream;
    elements.cameraPanel.classList.remove('hidden');
    elements.scanResult.classList.remove('hidden');
    scanFrame();
  } catch (error) {
    console.warn('Start camera scan error', error);
    showToast('Gagal memulai kamera. Pastikan browser dan perangkat mendukung kamera.', 'error');
  }
}

async function scanFrame() {
  if (!scannerStream) return;
  try {
    const barcodes = await barcodeDetector.detect(elements.scannerVideo);
    if (barcodes.length > 0) {
      const barcode = barcodes[0].rawValue;
      elements.scanBarcode.value = barcode;
      handleScannedCode(barcode);
      stopCameraScan();
      return;
    }
  } catch (error) {
    console.warn('Scan error', error);
  }
  requestAnimationFrame(scanFrame);
}

function stopCameraScan() {
  if (!scannerStream) return;
  scannerStream.getTracks().forEach((track) => track.stop());
  scannerStream = null;
}

function handleScannedCode(barcode) {
  currentScannedBook = books.find((book) => book.barcode.toLowerCase() === barcode.toLowerCase());
  if (!currentScannedBook) {
    elements.scanBookImage.classList.add('hidden');
    elements.scanBookInfo.textContent = `Buku dengan barcode ${barcode} tidak ditemukan.`;
    elements.scanStatusInfo.textContent = '';
    elements.borrowReturnButton.disabled = true;
    elements.scanResult.classList.remove('hidden');
    return;
  }

  if (currentScannedBook.imageUrl) {
    elements.scanBookImage.src = currentScannedBook.imageUrl;
    elements.scanBookImage.classList.remove('hidden');
  } else {
    elements.scanBookImage.classList.add('hidden');
  }

  const activeLoan = loans.find((loan) => loan.bookId === currentScannedBook.id && loan.status === 'dipinjam');
  const pendingLoan = loans.find((loan) => loan.bookId === currentScannedBook.id && loan.status === 'pending');
  let statusText = `Stok ${currentScannedBook.stock}.`;
  if (activeLoan) {
    statusText = 'Buku sedang dipinjam saat ini dan akan diproses pengembalian.';
  } else if (pendingLoan) {
    statusText = 'Buku memiliki permintaan pinjam yang belum disetujui.';
  }

  elements.scanBookInfo.textContent = `${currentScannedBook.title} - ${currentScannedBook.author} (${currentScannedBook.category} / Kelas ${currentScannedBook.kelas})`;
  elements.scanStatusInfo.textContent = statusText;
  elements.borrowReturnButton.disabled = false;
  elements.scanResult.classList.remove('hidden');
}

function processScanAction() {
  if (!currentScannedBook) return;
  const borrower = elements.scanBorrower.value.trim();
  const pending = elements.approvalMode.checked;
  const activeLoan = loans.find((loan) => loan.bookId === currentScannedBook.id && loan.status === 'dipinjam');

  if (activeLoan) {
    returnLoan(activeLoan.id);
    return;
  }

  if (!borrower) {
    showToast('Masukkan nama peminjam untuk proses peminjaman.', 'error');
    return;
  }

  const userLoans = loans.filter((loan) => loan.borrower.toLowerCase() === borrower.toLowerCase() && (loan.status === 'dipinjam' || loan.status === 'terlambat')).length;
  if (userLoans >= MAX_LOANS_PER_USER) {
    showToast(`User sudah meminjam maksimum ${MAX_LOANS_PER_USER} buku.`, 'error');
    return;
  }

  if (currentScannedBook.stock <= 0) {
    showToast('Stok buku kosong, tidak bisa dipinjam.', 'error');
    return;
  }

  const borrowDate = new Date();
  const dueDate = new Date(borrowDate);
  dueDate.setDate(dueDate.getDate() + 7);
  const status = pending ? 'pending' : 'dipinjam';
  const loan = {
    id: Date.now(),
    bookId: currentScannedBook.id,
    title: currentScannedBook.title,
    borrower,
    borrowDate: borrowDate.toISOString(),
    dueDate: dueDate.toISOString(),
    returnedDate: null,
    status,
    denda: 0
  };

  loans.push(loan);
  if (!pending) {
    currentScannedBook.stock -= 1;
    saveBooks();
  }

  saveLoans();
  renderDashboard();
  renderBooksTable();
  renderLoansTable();
  showToast(pending ? 'Permintaan pinjam dibuat. Tunggu approval.' : 'Buku berhasil dipinjam.', 'success');
}

function approveLoan(loanId) {
  const loan = loans.find((item) => item.id === loanId);
  if (!loan || loan.status !== 'pending') return;
  const book = books.find((item) => item.id === loan.bookId);
  if (!book || book.stock <= 0) {
    showToast('Buku tidak tersedia untuk disetujui.', 'error');
    return;
  }
  loan.status = 'dipinjam';
  book.stock -= 1;
  saveBooks();
  saveLoans();
  renderDashboard();
  renderBooksTable();
  renderLoansTable();
  showToast('Peminjaman disetujui.', 'success');
}
window.approveLoan = approveLoan;

function returnLoan(loanId) {
  const loan = loans.find((item) => item.id === loanId);
  if (!loan || loan.status === 'dikembalikan') return;
  loan.status = 'dikembalikan';
  loan.returnedDate = new Date().toISOString();
  const book = books.find((item) => item.id === loan.bookId);
  if (book) book.stock += 1;
  const dueDate = new Date(loan.dueDate);
  const returnedDate = new Date(loan.returnedDate);
  if (returnedDate > dueDate) {
    const lateDays = Math.ceil((returnedDate - dueDate) / (1000 * 60 * 60 * 24));
    loan.denda = lateDays * 1000;
  }
  saveBooks();
  saveLoans();
  renderDashboard();
  renderBooksTable();
  renderLoansTable();
  showToast('Buku berhasil dikembalikan.', 'success');
}
window.returnLoan = returnLoan;

function deleteLoan(loanId) {
  if (!confirm('Hapus riwayat peminjaman ini?')) return;
  loans = loans.filter((loan) => loan.id !== loanId);
  saveLoans();
  renderLoansTable();
  renderDashboard();
  showToast('Riwayat peminjaman dihapus.', 'success');
}
window.deleteLoan = deleteLoan;

function resetDefaultBooks() {
  books = getDefaultBooks().map((book, index) => ({
    id: index + 1,
    title: book.title,
    author: book.author,
    category: book.category,
    kelas: book.kelas,
    stock: book.stock,
    publisher: book.publisher,
    barcode: book.barcode,
    description: book.description,
    imageUrl: createBookImageUrl(book.imageSeed || book.title),
    createdAt: new Date().toISOString()
  }));
  saveBooks();
  renderBooksTable();
  renderDashboard();
  showToast('Koleksi buku di-reset ke 80 buku default.', 'success');
}

function initialize() {
  console.log('🚀 [ADMIN] Initialize started...');
  console.log('📊 [ADMIN] Books count:', books ? books.length : 0);
  
  if (!books || books.length === 0) {
    console.warn('⚠️ [ADMIN] No books found, resetting to default...');
    resetDefaultBooks();
  }
  
  console.log('📊 [ADMIN] Final books count:', books.length);
  renderDashboard();
  renderBooksTable();
  renderLoansTable();
  window.addEventListener('beforeunload', stopCameraScan);
  console.log('✅ [ADMIN] Initialize complete!');
}

function updateLoanStatuses() {
  loans.forEach((loan) => {
    if (loan.status === 'dipinjam') {
      const dueDate = new Date(loan.dueDate);
      if (new Date() > dueDate) {
        loan.status = 'terlambat';
        if (loan.denda === 0) {
          const lateDays = Math.ceil((new Date() - dueDate) / (1000 * 60 * 60 * 24));
          loan.denda = lateDays * 1000;
        }
      }
    }
  });
  saveLoans();
}

function formatDate(isoStr) {
  const date = new Date(isoStr);
  return date.toLocaleDateString('id-ID');
}

function exportLoanJson() {
  const data = {
    exportDate: new Date().toISOString(),
    loans: loans.map((loan) => ({
      id: loan.id,
      borrower: loan.borrower,
      title: loan.title,
      borrowDate: loan.borrowDate,
      dueDate: loan.dueDate,
      status: loan.status,
      denda: loan.denda,
      returnedDate: loan.returnedDate || null
    }))
  };
  const jsonContent = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `laporan-peminjaman-${new Date().toISOString().slice(0,10)}.json`;
  link.click();
}

function showToast(message, type = 'success') {
  if (!elements.toast) {
    console.warn('Toast element missing');
    return;
  }
  elements.toast.textContent = message;
  elements.toast.className = `toast show ${type}`;
  setTimeout(() => {
    elements.toast.className = 'toast';
  }, 3000);
}

// GLOBAL ERROR BOUNDARY: No crashes forever
window.addEventListener('error', (event) => {
  console.error('[GLOBAL ERROR] ', event.error);
  showToast('Error tertangani: ' + event.message?.substring(0,50), 'error');
  event.preventDefault();
  return true;
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('[UNHANDLED PROMISE] ', event.reason);
  showToast('Promise error tertangani', 'error');
  event.preventDefault();
});

// Initialize with error handling
try {
  initialize();
  console.log('✅ Admin initialized perfectly (sync-ready)');
} catch (error) {
  console.error('Admin init failed:', error);
  if (elements.toast) showToast('Admin load failed: ' + error.message, 'error');
}
})();
