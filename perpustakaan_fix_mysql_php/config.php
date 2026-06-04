<?php
// config.php - edit sesuai setup XAMPP kamu

// Untuk XAMPP umumnya MySQL host: localhost, user: root, password kosong
$dbHost = 'localhost';
$dbUser = 'root';
$dbPass = '';
$dbName = 'perpustakaan_fix_2';

// DSN
$dsn = "mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4";

$options = [
  PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
  PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  PDO::ATTR_EMULATE_PREPARES => false,
];

