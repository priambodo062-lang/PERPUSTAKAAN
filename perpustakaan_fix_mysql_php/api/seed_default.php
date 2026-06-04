<?php
// seed_default.php - isi 80 buku default (basic) jika books kosong.
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/_helpers.php';

$stmt = $pdo->query('SELECT COUNT(*) AS c FROM books');
$row = $stmt->fetch();
$count = (int)($row['c'] ?? 0);

if ($count > 0) {
  json_response(['ok'=>true,'message'=>'Books already seeded','count'=>$count]);
}

// Minimal seed: Anda bisa mengganti/menambah sesuai daftar buku di JS.
// Di sini pakai data contoh dari aplikasi.
$books = [
  ['Laskar Pelangi','Andrea Hirata','Novel','10',5,'Bentang Pustaka','BC1001','Novel inspiratif tentang semangat anak-anak Belitung.',null],
  ['Bumi Manusia','Pramoedya Ananta Toer','Novel','11',6,'Hasta Mitra','BC1002','Kisah sejarah dan perjuangan nasionalisme.',null],
];

$ins = $pdo->prepare('INSERT INTO books (title, author, category, kelas, stock, publisher, barcode, description, image_url) VALUES (?,?,?,?,?,?,?,?,?)');

foreach ($books as $b) {
  $ins->execute([$b[0],$b[1],$b[2],$b[3],(int)$b[4],$b[5],$b[6],$b[7],$b[8]]);
}

json_response(['ok'=>true,'message'=>'Seed done','countInserted'=>count($books)]);

