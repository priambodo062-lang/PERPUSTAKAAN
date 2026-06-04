<?php
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/_helpers.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
  // query: borrowerId, borrowerUsername
  $borrowerId = isset($_GET['borrowerId']) ? (int)$_GET['borrowerId'] : 0;
  $borrowerUsername = trim($_GET['borrowerUsername'] ?? '');

  $where = [];
  $params = [];

  if ($borrowerId > 0) {
    $where[] = 'borrower_id=:bid';
    $params[':bid']=$borrowerId;
  }
  if ($borrowerUsername !== '') {
    $where[] = 'borrower=:bn';
    $params[':bn']=$borrowerUsername;
  }

  $sql = 'SELECT id, book_id as bookId, borrower_id as borrowerId, borrower, title, author, borrow_date as borrowDate, due_date as dueDate, returned_date as returnedDate, status, denda FROM loans';
  if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
  $sql .= ' ORDER BY id DESC';

  $stmt = $pdo->prepare($sql);
  $stmt->execute($params);
  $rows = $stmt->fetchAll();
  json_response(['loans'=>$rows]);
}

if ($method === 'POST') {
  // Create loan
  $data = read_json_body();
  require_fields($data, ['bookId','borrowerId','borrower','title','author','borrowDate','dueDate','status']);

  $status = $data['status'];
  $denda = (int)($data['denda'] ?? 0);

  // Optional: if status dipinjam, reduce stock transactionally
  $pdo->beginTransaction();
  try {
    $stmt = $pdo->prepare('INSERT INTO loans (book_id, borrower_id, borrower, title, author, borrow_date, due_date, returned_date, status, denda)
      VALUES (:bookId,:borrowerId,:borrower,:title,:author,:borrowDate,:dueDate,NULL,:status,:denda)');
    $stmt->execute([
      ':bookId'=>(int)$data['bookId'],
      ':borrowerId'=>(int)$data['borrowerId'],
      ':borrower'=>$data['borrower'],
      ':title'=>$data['title'],
      ':author'=>$data['author'],
      ':borrowDate'=>$data['borrowDate'],
      ':dueDate'=>$data['dueDate'],
      ':status'=>$status,
      ':denda'=>$denda,
    ]);

    $loanId = (int)$pdo->lastInsertId();

    if ($status === 'dipinjam') {
      // decrement stock if possible
      $stmt2 = $pdo->prepare('UPDATE books SET stock = stock - 1 WHERE id=:bid AND stock > 0');
      $stmt2->execute([':bid'=>(int)$data['bookId']]);
      if ($stmt2->rowCount() !== 1) {
        throw new Exception('Stock not available');
      }
    }

    $pdo->commit();
    json_response(['ok'=>true,'id'=>$loanId], 201);
  } catch (Exception $e) {
    $pdo->rollBack();
    json_response(['error'=>'Create loan failed','details'=>$e->getMessage()], 400);
  }
}

if ($method === 'PUT') {
  // update loan status (approve/return)
  $data = read_json_body();
  require_fields($data, ['id','status']);

  $loanId = (int)$data['id'];
  $status = $data['status'];

  $pdo->beginTransaction();
  try {
    if ($status === 'dikembalikan') {
      $returnedDate = $data['returnedDate'] ?? date('Y-m-d H:i:s');
      $stmt = $pdo->prepare('SELECT book_id FROM loans WHERE id=:id');
      $stmt->execute([':id'=>$loanId]);
      $row = $stmt->fetch();
      if (!$row) throw new Exception('Loan not found');

      $stmtU = $pdo->prepare('UPDATE loans SET status=:s, returned_date=:rd WHERE id=:id');
      $stmtU->execute([':s'=>$status, ':rd'=>$returnedDate, ':id'=>$loanId]);

      $stmtB = $pdo->prepare('UPDATE books SET stock = stock + 1 WHERE id=:bid');
      $stmtB->execute([':bid'=>(int)$row['book_id']]);
    } elseif ($status === 'dipinjam') {
      // approve pending -> dipinjam, decrement stock
      $stmt = $pdo->prepare('SELECT book_id FROM loans WHERE id=:id');
      $stmt->execute([':id'=>$loanId]);
      $row = $stmt->fetch();
      if (!$row) throw new Exception('Loan not found');

      $stmtDec = $pdo->prepare('UPDATE books SET stock = stock - 1 WHERE id=:bid AND stock > 0');
      $stmtDec->execute([':bid'=>(int)$row['book_id']]);
      if ($stmtDec->rowCount() !== 1) throw new Exception('Stock not available');

      $stmtU = $pdo->prepare('UPDATE loans SET status=:s WHERE id=:id');
      $stmtU->execute([':s'=>$status, ':id'=>$loanId]);
    } else {
      $stmtU = $pdo->prepare('UPDATE loans SET status=:s WHERE id=:id');
      $stmtU->execute([':s'=>$status, ':id'=>$loanId]);
    }

    $pdo->commit();
    json_response(['ok'=>true]);
  } catch (Exception $e) {
    $pdo->rollBack();
    json_response(['error'=>'Update loan failed','details'=>$e->getMessage()], 400);
  }
}

if ($method === 'DELETE') {
  $loanId = (int)($_GET['id'] ?? 0);
  if ($loanId <= 0) json_response(['error'=>'Missing/invalid id'], 400);

  $stmt = $pdo->prepare('DELETE FROM loans WHERE id=:id');
  $stmt->execute([':id'=>$loanId]);
  json_response(['ok'=>true]);
}

json_response(['error'=>'Method not allowed'], 405);

