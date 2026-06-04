<?php
require_once __DIR__ . '/config.php';

try {
  $pdo = new PDO($dsn, $dbUser, $dbPass, $options);
} catch (PDOException $e) {
  http_response_code(500);
  header('Content-Type: application/json');
  echo json_encode(['error' => 'DB connection failed', 'details' => $e->getMessage()]);
  exit;
}

