<?php
// Stringboard: which story trophies a player has earned, so a game board can catch up to where they are.
// GET ?user=<PSN online ID>&title=<game name as on PSN>  ->  {"earned":[{"detail":"Complete Chapter 1.","at":"…"}], "title":"…"}
// Only earned trophies are returned (nothing about the rest of the game), and only for profiles whose trophies are public.
// The site signs in to PSN with its own account: the NPSSO is written to psn_secret.php at deploy time from a repository
// secret and is never in the repo. PSN has no official public API; this uses the same endpoints as the PlayStation app.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const MAX_PER_HOUR = 20;
const CLIENT = '09515159-7237-4370-9b40-3806e67c0891';
const BASIC = 'MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A=';
const REDIRECT = 'com.scee.psxandroid.scecompcall://redirect';

function fail(int $code, string $msg, string $why = ''): void { http_response_code($code); echo json_encode(['error' => $msg, 'why' => $why]); exit; }

function dataDir(): string {
  foreach ([dirname(__DIR__, 3) . '/stringboard-data', dirname(__DIR__) . '/.data'] as $d) {
    if (is_dir($d) || @mkdir($d, 0750, true)) {
      if (strpos($d, '/.data') !== false && !file_exists("$d/.htaccess")) @file_put_contents("$d/.htaccess", "Require all denied\nDeny from all\n");
      if (is_writable($d)) return $d;
    }
  }
  fail(500, 'storage unavailable');
}

function http(string $method, string $url, array $headers = [], ?string $body = null, bool $follow = true): array {
  $ch = curl_init($url);
  curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true,
    CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => 12, CURLOPT_HTTPHEADER => $headers]);
  if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
  $raw = curl_exec($ch);
  if ($raw === false) { curl_close($ch); return [0, [], '']; }
  $code = curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $hs = curl_getinfo($ch, CURLINFO_HEADER_SIZE); curl_close($ch);
  $head = substr($raw, 0, $hs); $hdr = [];
  foreach (explode("\r\n", $head) as $l) { $p = strpos($l, ':'); if ($p) $hdr[strtolower(trim(substr($l, 0, $p)))] = trim(substr($l, $p + 1)); }
  return [$code, $hdr, substr($raw, $hs)];
}

// --- sign in (cached access token, refreshed when it runs out) ---
function token(string $dir): string {
  $f = "$dir/psn_token.json";
  $t = json_decode((string)@file_get_contents($f), true) ?: [];
  if (($t['access'] ?? '') && ($t['exp'] ?? 0) > time() + 60) return $t['access'];
  $form = fn(array $a) => http_build_query($a);
  $hdr = ['Authorization: Basic ' . BASIC, 'Content-Type: application/x-www-form-urlencoded'];
  $got = null;
  if (($t['refresh'] ?? '') && ($t['rexp'] ?? 0) > time() + 60) {
    [$c, , $b] = http('POST', 'https://ca.account.sony.com/api/authz/v3/oauth/token', $hdr,
      $form(['refresh_token' => $t['refresh'], 'grant_type' => 'refresh_token', 'token_format' => 'jwt', 'scope' => 'psn:mobile.v2.core psn:clientapp']));
    if ($c === 200) $got = json_decode($b, true);
  }
  if (!$got) {
    $npsso = @include __DIR__ . '/psn_secret.php';
    if (!is_string($npsso) || strlen($npsso) < 40) fail(503, 'not set up', 'The site is not signed in to PlayStation yet.');
    [$c, $h] = http('GET', 'https://ca.account.sony.com/api/authz/v3/oauth/authorize?' . $form([
      'access_type' => 'offline', 'client_id' => CLIENT, 'redirect_uri' => REDIRECT, 'response_type' => 'code', 'scope' => 'psn:mobile.v2.core psn:clientapp']),
      ['Cookie: npsso=' . $npsso]);
    parse_str((string)parse_url($h['location'] ?? '', PHP_URL_QUERY), $q);
    if (empty($q['code'])) fail(503, 'sign-in expired', 'The site\'s PlayStation sign-in has run out.');
    [$c, , $b] = http('POST', 'https://ca.account.sony.com/api/authz/v3/oauth/token', $hdr,
      $form(['code' => $q['code'], 'redirect_uri' => REDIRECT, 'grant_type' => 'authorization_code', 'token_format' => 'jwt']));
    $got = $c === 200 ? json_decode($b, true) : null;
    if (!$got) fail(503, 'sign-in failed', 'PlayStation did not accept the site\'s sign-in.');
  }
  $t = ['access' => $got['access_token'], 'exp' => time() + (int)($got['expires_in'] ?? 3000),
        'refresh' => $got['refresh_token'] ?? ($t['refresh'] ?? ''), 'rexp' => time() + (int)($got['refresh_token_expires_in'] ?? 0)];
  @file_put_contents($f, json_encode($t), LOCK_EX);
  return $t['access'];
}

function api(string $tok, string $url): array {
  [$c, , $b] = http('GET', $url, ['Authorization: Bearer ' . $tok, 'Accept-Language: en-US']);
  return [$c, json_decode($b, true) ?: []];
}

// --- input and a simple per-address limit ---
$user = trim((string)($_GET['user'] ?? '')); $title = trim((string)($_GET['title'] ?? ''));
if (!preg_match('/^[A-Za-z][A-Za-z0-9_-]{2,15}$/', $user)) fail(400, 'bad name', 'That doesn\'t look like a PSN online ID.');
if ($title === '' || strlen($title) > 80) fail(400, 'bad title');
$dir = dataDir();
$ip = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . 'sb-psn');
$lf = fopen("$dir/psn_rate.json", 'c+'); flock($lf, LOCK_EX);
$rate = json_decode(stream_get_contents($lf) ?: '{}', true) ?: []; $now = time();
foreach ($rate as $k => $v) $rate[$k] = array_values(array_filter($v, fn($t) => $t > $now - 3600));
$rate = array_filter($rate);
if (count($rate[$ip] ?? []) >= MAX_PER_HOUR) { flock($lf, LOCK_UN); fail(429, 'slow down', 'Too many checks in an hour. Try again later.'); }
$rate[$ip][] = $now; ftruncate($lf, 0); rewind($lf); fwrite($lf, json_encode($rate)); flock($lf, LOCK_UN); fclose($lf);

$tok = token($dir);

// player -> account id
[$c, $p] = api($tok, 'https://us-prof.np.community.playstation.net/userProfile/v1/users/' . rawurlencode($user) . '/profile2?fields=accountId,onlineId');
$acc = $p['profile']['accountId'] ?? '';
if (!$acc) fail(404, 'no such player', 'No PlayStation player with that online ID.');

// their games -> this one
[$c, $tt] = api($tok, "https://m.np.playstation.com/api/trophy/v1/users/$acc/trophyTitles?limit=800");
if ($c === 403 || $c === 404) fail(403, 'private', 'Their trophies are private. In PlayStation settings, let "Anyone" see Gaming and Media.');
$want = strtolower(preg_replace('/[^a-z0-9 ]+/i', ' ', $title));
$game = null;
foreach ($tt['trophyTitles'] ?? [] as $g) {
  $n = strtolower(preg_replace('/[^a-z0-9 ]+/i', ' ', (string)$g['trophyTitleName']));
  if (strpos(" $n ", " $want ") !== false) { $game = $g; break; }
}
if (!$game) fail(404, 'not played', 'No trophies for this game on that profile yet.');
$id = rawurlencode($game['npCommunicationId']); $svc = rawurlencode($game['npServiceName'] ?? 'trophy2');

// which trophies they have, and what each one is for
[$c, $mine] = api($tok, "https://m.np.playstation.com/api/trophy/v1/users/$acc/npCommunicationIds/$id/trophyGroups/all/trophies?npServiceName=$svc");
if ($c === 403) fail(403, 'private', 'Their trophies are private. In PlayStation settings, let "Anyone" see Gaming and Media.');
[$c, $all] = api($tok, "https://m.np.playstation.com/api/trophy/v1/npCommunicationIds/$id/trophyGroups/all/trophies?npServiceName=$svc");
$detail = [];
foreach ($all['trophies'] ?? [] as $t) $detail[$t['trophyId']] = (string)($t['trophyDetail'] ?? '');
$earned = [];
foreach ($mine['trophies'] ?? [] as $t) if (!empty($t['earned'])) $earned[] = ['detail' => $detail[$t['trophyId']] ?? '', 'at' => $t['earnedDateTime'] ?? ''];
echo json_encode(['title' => $game['trophyTitleName'], 'earned' => $earned]);
