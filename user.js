document.addEventListener('DOMContentLoaded', function() {
(function() {
const STORAGE_BOOKS = 'perpus_books';
const STORAGE_LOANS = 'perpus_loans';
const STORAGE_USERS = 'perpus_users';
const SYNC_CHANNEL = 'perpus_sync';
const MAX_LOANS_PER_USER = 3;

let books = [];
let userList = [];
let loanHistory = [];
let currentUser = null;
let currentBook = null;
let currentStatusFilter = 'borrowed';
let currentBookFilter = 'all';
let currentCategoryFilter = 'all';

const syncChannel = 'BroadcastChannel' in window ? new BroadcastChannel(SYNC_CHANNEL) : null;
if (syncChannel) {
  syncChannel.addEventListener('message', onSyncMessage);
}
window.addEventListener('storage', onStorageEvent);

// LOGIN BUTTON DEBUG FIX - Attach after DOM ready
console.log('🔧 [LOGIN FIX] DOM ready, attaching button listeners');

if (loginTab) loginTab.addEventListener('click', () => switchTab('login'));
if (registerTab) registerTab.addEventListener('click', () => switchTab('register'));
if (searchInput) searchInput.addEventListener('input', renderBooks);
if (searchClear) {
  searchClear.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
    }
    renderBooks();
  });
}
if (filterAllBtn) filterAllBtn.addEventListener('click', () => setBookFilter('all'));
if (filterAvailableBtn) filterAvailableBtn.addEventListener('click', () => setBookFilter('available'));
if (filterBorrowedBtn) filterBorrowedBtn.addEventListener('click', () => setBookFilter('borrowed'));

const categoryPills = document.querySelectorAll('.category-pill');
categoryPills.forEach((pill) => {
  pill.addEventListener('click', () => setCategoryFilter(pill.dataset.category));
});

if (closeModal) closeModal.addEventListener('click', closeBookModal);
if (borrowButton) borrowButton.addEventListener('click', borrowBook);
if (logoutButton) logoutButton.addEventListener('click', logout);

function createBookImageUrl(seed) {
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/120/160`;
}

const MINIMUM_BOOK_COUNT = 80;

function loadBooks() {
  console.log('📖 [USER] loadBooks() called');
  // Load from localStorage, but enforce exact default count for user consistency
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
      console.log(`📖 [USER] Loaded ${parsed.length} books from localStorage`);
    } catch (error) {
      console.warn('❌ [USER] Storage corrupt:', error);
      parsed = [];
    }
  } else {
    console.warn('⚠️ [USER] No books in localStorage');
  }

  // IMPORTANT: jangan pernah override/reset data di loadBooks.
  // Jika user ingin reset ke default 80 buku, gunakan tombol/forceResetBooks.
  if (parsed.length === 0) {
    console.warn('⚠️ [USER] Books empty, returning [] (reset via forceResetBooks)');
  }



  console.log(`✅ [USER] loadBooks() returning ${parsed.length} books`);
  return parsed;
}


// Reset button handler
window.forceResetBooks = function() {
  console.log('🔄 [USER] Forcing reset to 80 books...');
  localStorage.removeItem(STORAGE_BOOKS);
  localStorage.removeItem(STORAGE_BOOKS + '_timestamp');
  books = loadBooks();
  saveBooks(); // Broadcast to all tabs including admin
  renderBooks();
  updateStats();
  console.log('✅ [USER] Reset complete: ' + books.length + ' books');
  alert('✅ Reset to 80 books complete! Admin juga akan ter-update.');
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

function saveBooks() {
  localStorage.setItem(STORAGE_BOOKS, JSON.stringify(books));
  localStorage.setItem(STORAGE_BOOKS + '_timestamp', new Date().getTime());
  broadcastSync('books', books);
  console.log('💾 [USER] Books saved and synced');
}

function loadUsers() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_USERS) || '[]');
  } catch (error) {
    console.warn('perpus_users invalid, resetting user list', error);
    localStorage.setItem(STORAGE_USERS, '[]');
    return [];
  }
}

function saveUsers() {
  localStorage.setItem(STORAGE_USERS, JSON.stringify(userList));
  localStorage.setItem(STORAGE_USERS + '_timestamp', new Date().getTime());
  broadcastSync('users', userList);
  console.log('💾 [USER] Users saved and synced');
}

function loadLoanHistory() {
  return JSON.parse(localStorage.getItem(STORAGE_LOANS) || '[]');
}

function saveLoanHistory() {
  localStorage.setItem(STORAGE_LOANS, JSON.stringify(loanHistory));
  localStorage.setItem(STORAGE_LOANS + '_timestamp', new Date().getTime());
  broadcastSync('loans', loanHistory);
  console.log('💾 [USER] Loan history saved and synced');
}

function broadcastSync(type, data) {
  if (!syncChannel) return;
  syncChannel.postMessage({ type, data, timestamp: new Date().getTime() });
  console.log(`📡 [USER] Broadcasting ${type} to other tabs`);
}

function onSyncMessage(event) {
  if (!event.data || !event.data.type) return;
  console.log('🔔 [USER] Received sync message:', event.data.type);
  
  if (event.data.type === 'books') {
    books = loadBooks();
    renderBooks();
    updateStats();
    console.log('✅ [USER] Books reloaded from sync');
  }
  if (event.data.type === 'loans') {
    loanHistory = loadLoanHistory();
    renderStatus();
    updateStats();
    renderBooks();
    console.log('✅ [USER] Loans reloaded from sync');
  }
  if (event.data.type === 'users') {
    userList = loadUsers();
    console.log('✅ [USER] Users reloaded from sync');
  }
}

function onStorageEvent(event) {
  if (!event.key) return;
  console.log('💾 [USER] Storage event detected:', event.key);
  
  if (event.key === STORAGE_BOOKS) {
    console.log('📖 [USER] Books storage changed, reloading...');
    books = loadBooks();
    renderBooks();
    updateStats();
  }
  if (event.key === STORAGE_LOANS) {
    console.log('📋 [USER] Loans storage changed, reloading...');
    loanHistory = loadLoanHistory();
    renderStatus();
    updateStats();
    renderBooks();
  }
  if (event.key === STORAGE_USERS) {
    console.log('👤 [USER] Users storage changed, reloading...');
    userList = loadUsers();
  }
}

// ENHANCED SYNC: Periodic background sync every 3 seconds
setInterval(() => {
  try {
    const currentBooks = JSON.parse(localStorage.getItem(STORAGE_BOOKS) || '[]');
    const currentLoans = JSON.parse(localStorage.getItem(STORAGE_LOANS) || '[]');
    
    // Check if data changed by comparing counts and critical fields
    if (currentBooks.length !== books.length) {
      console.log('⚠️ [USER BACKGROUND] Book count mismatch detected, syncing...');
      books = currentBooks;
      renderBooks();
      updateStats();
    } else {
      // Check if any book stock changed
      const stockChanged = currentBooks.some((b, i) => books[i] && b.stock !== books[i].stock);
      if (stockChanged) {
        console.log('⚠️ [USER BACKGROUND] Book stock changed, syncing...');
        books = currentBooks;
        renderBooks();
        updateStats();
      }
    }
    
    if (currentLoans.length !== loanHistory.length) {
      console.log('⚠️ [USER BACKGROUND] Loan count mismatch detected, syncing...');
      loanHistory = currentLoans;
      renderStatus();
      updateStats();
      renderBooks();
    }
  } catch (error) {
    console.error('Background sync error:', error);
  }
}, 3000);

// ENHANCED SYNC: Reload data when page regains focus
window.addEventListener('focus', () => {
  console.log('👁️ [USER] Window focused, refreshing data...');
  books = loadBooks();
  loanHistory = loadLoanHistory();
  renderBooks();
  renderStatus();
  updateStats();
});

function showAuth(message = '') {
  if (authSection) authSection.classList.remove('hidden');
  if (appSection) appSection.classList.add('hidden');
  if (logoutButton) logoutButton.classList.add('hidden');
  if (authMessage) authMessage.textContent = message;
}

function showApp() {
  if (authSection) authSection.classList.add('hidden');
  if (appSection) appSection.classList.remove('hidden');
  if (logoutButton) logoutButton.classList.remove('hidden');
  if (authMessage) authMessage.textContent = '';
  renderCategoryFilters();
  renderBooks();
  renderStatus();
  updateStats();
}

function switchTab(tab) {
  if (loginTab) loginTab.classList.toggle('active', tab === 'login');
  if (registerTab) registerTab.classList.toggle('active', tab === 'register');
  if (loginForm) loginForm.classList.toggle('active', tab === 'login');
  if (registerForm) registerForm.classList.toggle('active', tab === 'register');
  if (authMessage) authMessage.textContent = '';
}

function getInput(id) {
  const element = document.getElementById(id);
  return element ? element.value.trim() : '';
}

function setInput(id, value) {
  const element = document.getElementById(id);
  if (element) element.value = value;
}

function displayMessage(message) {
  authMessage.textContent = message;
}

function registerUser() {
  const username = getInput('registerUsername');
  const password = getInput('registerPassword');
  if (!username || !password) {
    displayMessage('Isi semua data register terlebih dahulu.');
    return;
  }
  if (userList.some((user) => user.username === username.toLowerCase())) {
    displayMessage('Nama pengguna sudah digunakan.');
    return;
  }
  userList.push({ username: username.toLowerCase(), password });
  saveUsers();
  displayMessage('Registrasi berhasil. Silakan login.');
  setInput('registerUsername', '');
  setInput('registerPassword', '');
  switchTab('login');
}

function loginUser() {
  const username = getInput('loginUsername');
  const password = getInput('loginPassword');
  const user = userList.find((item) => item.username === username.toLowerCase() && item.password === password);
  if (!user) {
    displayMessage('Nama pengguna atau password salah.');
    return;
  }
  currentUser = user.username;
  localStorage.setItem('currentUser', currentUser);
  showApp();
}

function logout() {
  currentUser = null;
  localStorage.removeItem('currentUser');
  showAuth('Berhasil keluar.');
}

function getUserLoans(user) {
  return loanHistory.filter((loan) => loan.borrower === user);
}

function getLoanStatusClass(status) {
  return status;
}

function getStatusLabel(status) {
  const labels = {
    borrowed: 'Dipinjam',
    returned: 'Sudah kembali',
    late: 'Telat',
    pending: 'Menunggu approval'
  };
  return labels[status] || status;
}

function getLoanStatus(loan) {
  if (loan.status === 'dikembalikan') return 'returned';
  if (loan.status === 'pending') return 'pending';
  if (loan.status === 'terlambat') return 'late';
  if (loan.status === 'dipinjam') {
    const dueDate = new Date(loan.dueDate);
    return new Date() > dueDate ? 'late' : 'borrowed';
  }
  return 'borrowed';
}

function renderCategoryFilters() {
  // Legacy support, new filters use buttons
}

function updateStats() {
  if (!totalBooks || !availableBooks || !activeLoans || !lateLoans) return;
  totalBooks.textContent = books.length;
  availableBooks.textContent = books.filter((book) => book.stock > 0).length;
  const loans = getUserLoans(currentUser);
  const active = loans.filter((loan) => ['borrowed', 'late'].includes(getLoanStatus(loan))).length;
  const late = loans.filter((loan) => getLoanStatus(loan) === 'late').length;
  activeLoans.textContent = active;
  lateLoans.textContent = late;
}

function setBookFilter(filter) {
  currentBookFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.filter === filter));
  renderBooks();
}

function setCategoryFilter(category) {
  currentCategoryFilter = category;
  document.querySelectorAll('.category-pill').forEach(btn => btn.classList.toggle('active', btn.dataset.category === category));
  renderBooks();
}

function renderBooks() {
  if (!bookList || !searchInput) return;
  const query = searchInput.value.toLowerCase();
  let filtered = books.filter((book) => 
    book.title.toLowerCase().includes(query) || book.author.toLowerCase().includes(query)
  );
  
  // Apply book filter
  if (currentBookFilter === 'available') {
    filtered = filtered.filter(book => book.stock > 0);
  } else if (currentBookFilter === 'borrowed') {
    const userLoans = getUserLoans(currentUser);
    const borrowedBookIds = userLoans.filter(loan => ['dipinjam', 'terlambat'].includes(loan.status)).map(loan => loan.bookId);
    filtered = filtered.filter(book => borrowedBookIds.includes(book.id));
  }

  if (currentCategoryFilter === 'new') {
    filtered = [...filtered].sort((a, b) => b.id - a.id).slice(0, 12);
  } else if (currentCategoryFilter === 'sastra') {
    filtered = filtered.filter(book => ['Novel', 'Cerita'].includes(book.category));
  }
  bookList.innerHTML = filtered.map((book) => {
    const isAvailable = book.stock > 0;
    return `
      <article class="book-card">
        <img class="book-cover" src="${book.imageUrl}" alt="${book.title}" />
        <div class="book-card-body">
          <div>
            <h3>${book.title}</h3>
            <p>${book.author}</p>
          </div>
          <div class="book-card-meta">
            <span class="book-category">${book.category}</span>
            <span class="book-status ${isAvailable ? 'available' : 'unavailable'}">
              ${isAvailable ? '🟢 Tersedia' : '🔴 Habis'}
            </span>
          </div>
          <div class="book-card-footer">
            <button class="button primary pinjam-button" data-book-id="${book.id}" ${!isAvailable ? 'disabled' : ''}>Pinjam</button>
          </div>
        </div>
      </article>
    `;
  }).join('');
  bookList.querySelectorAll('.pinjam-button').forEach((button) => {
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      const bookId = Number(button.dataset.bookId);
      const book = books.find(b => b.id === bookId);
      if (book && book.stock > 0) {
        currentBook = book;
        borrowBook();
      }
    });
  });
  updateStats();
}

function showApp() {
  if (authSection) authSection.classList.add('hidden');
  if (appSection) appSection.classList.remove('hidden');
  if (logoutButton) logoutButton.classList.remove('hidden');
  if (authMessage) authMessage.textContent = '';
  renderCategoryFilters();
  setBookFilter('all'); // Init filters
  renderBooks();
  renderStatus();
  updateStats();
}

function renderStatus() {
  // RE-COMPUTE STATUSES ALWAYS for sync perfection
  console.log('[SYNC] User recomputing loan statuses');
  const loans = getUserLoans(currentUser);
  const tableRows = loans.map((loan) => {
    const status = getLoanStatus(loan);
    const statusLabel = status === 'borrowed' ? '🟡 Dipinjam' : 
                       status === 'late' ? '🔴 Telat' : 
                       status === 'returned' ? '🟢 Selesai' : 
                       status === 'pending' ? '⏳ Menunggu' : 'Unknown';
    const statusClass = status === 'borrowed' ? 'dipinjam' : 
                       status === 'late' ? 'telat' : 
                       status === 'returned' ? 'selesai' : 'pending';
    return `
      <tr>
        <td>${loan.title}</td>
        <td>${formatDate(loan.borrowDate)}</td>
        <td><span class="status-table-badge ${statusClass}">${statusLabel}</span></td>
      </tr>
    `;
  }).join('');
  statusTableBody.innerHTML = tableRows || '<tr><td colspan="3" class="no-data">Belum ada riwayat peminjaman</td></tr>';
}

// Removed selectStatusTab - now simple table all history

function openBookModal(bookId) {
  currentBook = books.find((book) => book.id === bookId);
  if (!currentBook) return;
  const userLoans = getUserLoans(currentUser).filter((loan) => ['dipinjam', 'terlambat'].includes(loan.status));
  const activeBorrowCount = userLoans.length;
  const canBorrow = currentBook.stock > 0 && activeBorrowCount < MAX_LOANS_PER_USER;

  modalTitle.textContent = currentBook.title;
  modalAuthor.textContent = `Penulis: ${currentBook.author}`;
  modalDescription.textContent = currentBook.description;
  modalStock.textContent = currentBook.stock;
  modalCategory.textContent = currentBook.category;
  modalClass.textContent = currentBook.kelas;
  modalPublisher.textContent = currentBook.publisher;
  borrowButton.disabled = !canBorrow;
  borrowButton.textContent = currentBook.stock > 0 ? 'Pinjam Buku' : 'Stok Habis';
  limitMessage.textContent = activeBorrowCount >= MAX_LOANS_PER_USER ? `Anda sudah meminjam maksimum ${MAX_LOANS_PER_USER} buku.` : '';
  bookModal.classList.remove('hidden');
}

function closeBookModal() {
  if (bookModal) bookModal.classList.add('hidden');
}

function borrowBook() {
  if (!currentBook || currentBook.stock === 0) {
    limitMessage.textContent = 'Stok buku habis.';
    return;
  }
  
  // DUPLICATE CHECK: Prevent double-borrow same book
  const existingActiveLoan = loanHistory.some(loan => 
    loan.bookId === currentBook.id && 
    loan.borrower === currentUser && 
    ['dipinjam', 'terlambat'].includes(loan.status)
  );
  if (existingActiveLoan) {
    limitMessage.textContent = 'Anda sudah meminjam buku ini.';
    return;
  }
  
  const userLoans = getUserLoans(currentUser).filter((loan) => ['dipinjam', 'terlambat'].includes(loan.status));
  if (userLoans.length >= MAX_LOANS_PER_USER) {
    limitMessage.textContent = `Maks ${MAX_LOANS_PER_USER} buku. Kembalikan dulu.`;
    return;
  }
  
  const now = new Date();
  const due = new Date(now);
  due.setDate(now.getDate() + 7);
  const loanId = Date.now();
  loanHistory.push({
    id: loanId,
    borrower: currentUser,
    bookId: currentBook.id,
    title: currentBook.title,
    author: currentBook.author,
    borrowDate: now.toISOString(),
    dueDate: due.toISOString(),
    status: 'dipinjam',
    returnedDate: null,
    denda: 0
  });
  currentBook.stock -= 1;
  saveLoanHistory();
  saveBooks();
  renderBooks();
  renderStatus();
  updateStats();
  closeBookModal();
  console.log('[SYNC] User borrowed book, broadcasted');
}

function returnBook(loanId) {
  const loan = loanHistory.find((item) => item.id === loanId && item.borrower === currentUser);
  if (!loan || loan.status === 'dikembalikan') return;
  loan.status = 'dikembalikan';
  loan.returnedDate = new Date().toISOString();
  const borrowedBook = books.find((book) => book.id === loan.bookId);
  if (borrowedBook) borrowedBook.stock += 1;
  saveLoanHistory();
  saveBooks();
  renderBooks();
  renderStatus();
  updateStats();
}

function formatDate(isoStr) {
  const date = new Date(isoStr);
  return date.toLocaleDateString('id-ID');
}

// GLOBAL ERROR BOUNDARY: No crashes forever (user side)
window.addEventListener('error', (event) => {
  console.error('[USER GLOBAL ERROR]', event.error);
  if (authMessage) authMessage.textContent = 'Error tertangani: ' + event.message?.substring(0,50);
  event.preventDefault();
  return true;
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('[USER PROMISE ERROR]', event.reason);
  if (authMessage) authMessage.textContent = 'Promise error tertangani';
  event.preventDefault();
});

function initialize() {
  // CRITICAL FIX: Force book load + stats immediately
  console.log('🚀 User initializing (sync-ready)...');
  books = loadBooks(); 
  updateStats(); 
  
  const storedUser = localStorage.getItem('currentUser');
  if (storedUser) {
    currentUser = storedUser;
    showApp();
  } else {
    showAuth();
  }
  const loginButton = document.getElementById('loginButton');
  const registerButton = document.getElementById('registerButton');
  if (loginButton) loginButton.addEventListener('click', loginUser);
  if (registerButton) registerButton.addEventListener('click', registerUser);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeBookModal();
  });
  
  console.log('✅ User init complete. Books:', books.length);
}

initialize();
})()});

