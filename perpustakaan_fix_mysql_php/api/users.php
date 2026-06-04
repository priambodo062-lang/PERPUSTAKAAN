<?php
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/_helpers.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = $_GET['action'] ?? '';

// POST /api/users.php?action=register (JSON {username,password})
if ($method === 'POST' && $action === 'register') {
  $data = read_json_body();
  require_fields($data, ['username','password']);

  $username = strtolower(trim($data['username']));
  $passwordHash = password_hash($data['password'], PASSWORD_BCRYPT);

  try {
    $stmt = $pdo->prepare('INSERT INTO users (username, password_hash) VALUES (:u,:p)');
    $stmt->execute([':u' => $username, ':p' => $passwordHash]);
    json_response(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()], 201);
  } catch (PDOException $e) {
    json_response(['error'=>'Register failed','details'=>$e->getMessage()], 500);
  }
}

// POST /api/users.php?action=login (JSON {username,password})
if ($method === 'POST' && $action === 'login') {
  $data = read_json_body();
  require_fields($data, ['username','password']);

  $username = strtolower(trim($data['username']));

  $stmt = $pdo->prepare('SELECT id, username, password_hash FROM users WHERE username=:u');
  $stmt->execute([':u' => $username]);
  $user = $stmt->fetch();

  if (!$user || !password_verify($data['password'], $user['password_hash'])) {
    json_response(['error'=>'Invalid credentials'], 401);
  }

  json_response(['ok'=>true,'user'=>['id'=>(int)$user['id'], 'username'=>$user['username']]]);
}

json_response(['error'=>'Method not allowed'], 405);

