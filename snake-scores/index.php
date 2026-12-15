<?php
/*
File Name: index.php
Author: Jason Lamb (with help from ChatGPT)
Description: Contribution Snake global high scores
Revision: 1.0.0
Created Date: 2026-12-15
Modified Date: 2026-12-15
Changelog: 1.0.0 Initial opt-in top ten.
*/
declare(strict_types=1);
use Jasr\Framework\JsonStore;

ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: https://jasrasr.github.io');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

function rejectScore(int $code): void {
    http_response_code($code);
    exit('{"error":"Score request declined"}');
}

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if (!in_array($method, ['GET','POST'], true)) rejectScore(405);
$file = __DIR__.'/storage/scores.json';
try {
    require_once dirname(__DIR__).'/1-Framework/bootstrap.php';
    if ($method === 'GET') {
        $records = JsonStore::read($file)['records'];
    } else {
        if (($_SERVER['HTTP_ORIGIN'] ?? '') !== 'https://jasrasr.github.io') rejectScore(403);
        if (($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') rejectScore(415);
        $body = file_get_contents('php://input', false, null, 0, 513);
        if (strlen($body)>512) rejectScore(413);
        $data = json_decode($body, true, 4);
        $name = $data['name'] ?? null;
        $score = $data['score'] ?? null;
        $level = $data['level'] ?? null;
        $id = $data['id'] ?? null;
        if (!is_string($name) || !preg_match('/^[A-Z]{1,3}$/D',$name)
            || !is_string($id) || !preg_match('/^[a-f0-9-]{36}$/D',$id)
            || !is_int($level) || $level<1 || $level>89
            || !is_int($score) || $score<max(1,4*($level-1)) || $score>100000) rejectScore(422);
        $records = JsonStore::update($file, static function(array $records) use ($name,$score,$level,$id) {
            $top = $records['top'] ?? [];
            $key = hash('sha256',$id);
            if (in_array($key,array_column($top,'key'),true)) return $records;
            $now = time();
            $recent = array_filter($records['recent'] ?? [],static fn($t)=>$t>$now-60);
            $client = hash('sha256',gmdate('Ymd').($_SERVER['REMOTE_ADDR'] ?? ''));
            if (isset($recent[$client]) || count($recent)>=120) throw new OverflowException();
            $recent[$client] = $now;
            $date = gmdate(DATE_ATOM);
            $top[] = compact('name','score','level','date','key');
            usort($top,static fn($a,$b)=>$b['score'] <=> $a['score']);
            return ['top'=>array_slice($top,0,10),'recent'=>$recent];
        });
    }
    $scores = $records['top'] ?? [];
    foreach ($scores as &$row) unset($row['key']);
    echo json_encode(['scores'=>$scores], JSON_THROW_ON_ERROR);
} catch (OverflowException $e) {
    header('Retry-After: 60');
    rejectScore(429);
} catch (Throwable $e) {
    rejectScore(503);
}
