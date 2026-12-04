<?php
// Stringboard board requests. No database: one JSON file outside the web root, locked while writing.
// POST {"text":"…","cat":"game|series|movie|book"}  -> {"ok":true}            (anyone, rate-limited)
// GET  ?since=<id> with header X-Token               -> {"requests":[…]}       (the GitHub workflow only)
// The token is written to token.php at deploy time from a repository secret; it is never in the repo.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const MAX_PER_DAY = 10;
const MAX_KEPT = 2000;
const CATS = ['game', 'series', 'movie', 'book'];

function fail(int $code, string $msg): void { http_response_code($code); echo json_encode(['error' => $msg]); exit; }

function dataDir(): string {
  foreach ([dirname(__DIR__, 3) . '/stringboard-data', dirname(__DIR__) . '/.data'] as $d) {
    if (is_dir($d) || @mkdir($d, 0750, true)) {
      if (strpos($d, '/.data') !== false && !file_exists("$d/.htaccess")) @file_put_contents("$d/.htaccess", "Require all denied\nDeny from all\n");
      if (is_writable($d)) return $d;
    }
  }
  fail(500, 'storage unavailable');
}

$dir = dataDir();
$fh = fopen("$dir/requests.json", 'c+');
if (!$fh) fail(500, 'storage unavailable');

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $token = @include __DIR__ . '/token.php';
  if (!is_string($token) || strlen($token) < 32 || !hash_equals($token, (string)($_SERVER['HTTP_X_TOKEN'] ?? ''))) fail(403, 'forbidden');
  flock($fh, LOCK_SH);
  $db = json_decode(stream_get_contents($fh) ?: '{}', true) ?: [];
  flock($fh, LOCK_UN);
  $since = (int)($_GET['since'] ?? 0);
  echo json_encode(['requests' => array_values(array_filter($db['list'] ?? [], fn($r) => $r['id'] > $since))]);
  exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'method not allowed');

$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) fail(400, 'bad request');
if (!empty($in['website'])) { echo json_encode(['ok' => true]); exit; }   // honeypot: bots fill every field

$text = preg_replace('/[^\P{C}\n]+/u', '', strip_tags((string)($in['text'] ?? '')));
$text = trim(preg_replace("/[ \t]+/u", ' ', preg_replace("/\n{3,}/", "\n\n", $text)));
if (mb_strlen($text) < 2 || mb_strlen($text) > 500) fail(400, 'Please write 2–500 characters.');
$cat = in_array($in['cat'] ?? '', CATS, true) ? $in['cat'] : '';

// Senders are kept only as a salted hash of their address, for the daily limit.
$saltFile = "$dir/salt";
if (!file_exists($saltFile)) @file_put_contents($saltFile, bin2hex(random_bytes(16)));
$who = substr(hash('sha256', trim((string)@file_get_contents($saltFile)) . '|' . ($_SERVER['REMOTE_ADDR'] ?? '')), 0, 20);

flock($fh, LOCK_EX);
$db = json_decode(stream_get_contents($fh) ?: '{}', true) ?: [];
$today = gmdate('Y-m-d');
if (($db['rate']['day'] ?? '') !== $today) $db['rate'] = ['day' => $today, 'n' => []];
$db['rate']['n'][$who] = ($db['rate']['n'][$who] ?? 0) + 1;
if ($db['rate']['n'][$who] > MAX_PER_DAY) { flock($fh, LOCK_UN); fail(429, 'That’s plenty for today, thanks! Try again tomorrow.'); }

$db['next'] = ($db['next'] ?? 0) + 1;
$db['list'][] = ['id' => $db['next'], 'at' => gmdate('Y-m-d H:i'), 'cat' => $cat, 'text' => $text];
$db['list'] = array_slice($db['list'], -MAX_KEPT);

ftruncate($fh, 0); rewind($fh);
fwrite($fh, json_encode($db, JSON_UNESCAPED_UNICODE));
fflush($fh);
flock($fh, LOCK_UN);
echo json_encode(['ok' => true]);
