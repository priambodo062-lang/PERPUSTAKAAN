# Perpustakaan Fix - MySQL + PHP API (XAMPP)

## 1) Pindahkan folder ke htdocs
Copy folder `perpustakaan_fix_mysql_php` ke:
- `C:\xampp\htdocs\perpustakaan_fix_mysql_php`

## 2) Buat database
Di phpMyAdmin, buat database:
- `perpustakaan_fix_2`

Lalu import:
- `perpustakaan_fix_mysql_php/schema.sql`

## 3) Update config
Edit `config.php` (kalau password MySQL beda).

## 4) Uji endpoint
Base URL:
- http://localhost/perpustakaan_fix_mysql_php/api/books.php

Contoh:
- GET books: `?search=...&category=...&kelas=...&availableOnly=1`

- POST create book: send JSON ke books.php

## 5) Integrasi front-end
`admin-script.js` dan `user.js` nanti perlu diubah supaya:
- register/login pakai `api/users.php?action=register|login`
- buku pakai `api/books.php`
- pinjam/kembalikan pakai `api/loans.php`

Catatan: front-end integrasi akan menyertakan perubahan cukup besar, jadi dikerjakan setelah endpoint & DB berjalan.
