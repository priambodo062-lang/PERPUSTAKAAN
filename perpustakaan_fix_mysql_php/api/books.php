<?php
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/_helpers.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
  // Query params: category, kelas, availableOnly, search
  $category = $_GET['category'] ?? '';
  $kelas = $_GET['kelas'] ?? '';
  $availableOnly = ($_GET['availableOnly'] ?? '0') === '1' || ($_GET['availableOnly'] ?? '') === 'true';
  $search = trim($_GET['search'] ?? '');

  $where = [];
  $params = [];

  if ($category !== '') {
    $where[] = 'category = :category';
    $params[':category'] = $category;
  }
  if ($kelas !== '') {
    $where[] = 'kelas = :kelas';
    $params[':kelas'] = $kelas;
  }
  if ($availableOnly) {
    $where[] = 'stock > 0';
  }
  if ($search !== '') {
    $where[] = '(title LIKE :q OR author LIKE :q OR barcode LIKE :q)';
    $params[':q'] = '%' . $search . '%';
  }

  $sql = 'SELECT id, title, author, category, kelas, stock, publisher, barcode, description, image_url as imageUrl FROM books';
  if ($where) {
    $sql .= ' WHERE ' . implode(' AND ', $where);
  }
  $sql .= ' ORDER BY id ASC';

  $stmt = $pdo->prepare($sql);
  $stmt->execute($params);
  $rows = $stmt->fetchAll();
  json_response(['books' => $rows]);
}

if ($method === 'POST') {
  $data = read_json_body();
  require_fields($data, ['title','author','category','kelas','stock','publisher','barcode','description']);

  $title = $data['title'];
  $author = $data['author'];
  $category = $data['category'];
  $kelas = $data['kelas'];
  $stock = (int)$data['stock'];
  $publisher = $data['publisher'];
  $barcode = $data['barcode'];
  $description = $data['description'];
  $imageUrl = $data['imageUrl'] ?? null;

  try {
    $stmt = $pdo->prepare('INSERT INTO books (title, author, category, kelas, stock, publisher, barcode, description, image_url) VALUES (:title,:author,:category,:kelas,:stock,:publisher,:barcode,:description,:imageUrl)');
    $stmt->execute([
      ':title'=>$title,
      ':author'=>$author,
      ':category'=>$category,
      ':kelas'=>$kelas,
      ':stock'=>$stock,
      ':publisher'=>$publisher,
      ':barcode'=>$barcode,
      ':description'=>$description,
      ':imageUrl'=>$imageUrl,
    ]);

    json_response(['ok'=>true, 'id'=>$pdo->lastInsertId()], 201);
  } catch (PDOException $e) {
    json_response(['error'=>'Insert book failed','details'=>$e->getMessage()], 500);
  }
}

if ($method === 'PUT') {
  // Update requires id
  $data = read_json_body();
  require_fields($data, ['id','title','author','category','kelas','stock','publisher','barcode','description']);

  $id = (int)$data['id'];

  try {
    $stmt = $pdo->prepare('UPDATE books SET title=:title, author=:author, category=:category, kelas=:kelas, stock=:stock, publisher=:publisher, barcode=:barcode, description=:description, image_url=:imageUrl WHERE id=:id');
    $stmt->execute([
      ':id'=>$id,
      ':title'=>$data['title'],
      ':author'=>$data['author'],
      ':category'=>$data['category'],
      ':kelas'=>$data['kelas'],
      ':stock'=>(int)$data['stock'],
      ':publisher'=>$data['publisher'],
      ':barcode'=>$data['barcode'],
      ':description'=>$data['description'],
      ':imageUrl'=>$data['imageUrl'] ?? null,
    ]);

    json_response(['ok'=>true]);
  } catch (PDOException $e) {
    json_response(['error'=>'Update book failed','details'=>$e->getMessage()], 500);
  }
}

if ($method === 'DELETE') {
  // expects ?id=...
  $id = (int)($_GET['id'] ?? 0);
  if ($id <= 0) json_response(['error'=>'Missing/invalid id'], 400);

  $stmt = $pdo->prepare('DELETE FROM books WHERE id=:id');
  $stmt->execute([':id'=>$id]);
  json_response(['ok'=>true]);
}

json_response(['error'=>'Method not allowed'], 405);

