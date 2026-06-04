-- MySQL schema untuk perpustakaan (buku, user, peminjaman)
-- Jalankan lewat phpMyAdmin pada database: perpustakaan_fix_2

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL,
  kelas VARCHAR(16) NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  publisher VARCHAR(255) NOT NULL,
  barcode VARCHAR(64) NOT NULL UNIQUE,
  description TEXT,
  image_url VARCHAR(512),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS loans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL,
  borrower_id INT NOT NULL,
  borrower VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(255) NOT NULL,
  borrow_date DATETIME NOT NULL,
  due_date DATETIME NOT NULL,
  returned_date DATETIME NULL,
  status ENUM('pending','dipinjam','terlambat','dikembalikan') NOT NULL DEFAULT 'pending',
  denda INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_loans_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE RESTRICT,
  CONSTRAINT fk_loans_borrower FOREIGN KEY (borrower_id) REFERENCES users(id) ON DELETE RESTRICT,

  INDEX idx_loans_borrower (borrower_id),
  INDEX idx_loans_status (status),
  INDEX idx_loans_book (book_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

