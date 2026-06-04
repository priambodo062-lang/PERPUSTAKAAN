<?php
function json_response($data, int $status = 200): void {
  http_response_code($status);
  header('Content-Type: application/json');
  echo json_encode($data);
  exit;
}

function read_json_body(): array {
  $raw = file_get_contents('php://input');
  if (!$raw) return [];
  $data = json_decode($raw, true);
  return is_array($data) ? $data : [];
}

function require_fields(array $data, array $fields): void {
  foreach ($fields as $f) {
    if (!array_key_exists($f, $data) || $data[$f] === null || $data[$f] === '') {
      json_response(['error' => "Missing field: {$f}"], 400);
    }
  }
}

