<?php
/**
 * File Name: bank.php
 * Author: Jason Lamb (with help from ChatGPT)
 * Description: Public question-bank API; intentionally unauthenticated.
 * Revision: 1.5.0
 * Created Date: 2026-12-03
 * Modified Date: 2026-12-03
 * Changelog: 1.5.0 - Accept Minecraft Christmas category. 1.4.0 - Preserve optional comedy style. 1.3.0 - Split category and difficulty; normalize legacy records. 1.2.0 - Accept expert secular category. 1.1.0 - Accept expert category. 1.0.0 - Shared server persistence.
 */
declare(strict_types=1);
use Jasr\Framework\JsonStore;
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function reply(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}
// Legacy categories are migrated in memory, then persisted on the next successful save.
function normalizeBank(array $rows): array {
    $legacy=['Biblical'=>['Christian','Medium'],'Secular'=>['Secular','Medium'],
        'Advanced Biblical'=>['Christian','Hard'],'Expert Biblical'=>['Christian','Expert'],
        'Expert Secular'=>['Secular','Expert']];
    foreach ($rows as &$q) {
        if (is_array($q) && !array_key_exists('difficulty',$q) && is_string($q['category']??null) && isset($legacy[$q['category']])) {
            [$q['category'],$q['difficulty']]=$legacy[$q['category']];
        }
    }
    unset($q);
    return $rows;
}
function validBank(mixed $rows): bool {
    if (!is_array($rows) || !array_is_list($rows) || count($rows)>1000) return false;
    $ids=[];
    foreach ($rows as $q) {
        if (!is_array($q) || !is_int($q['id']??null) || $q['id']<1 || $q['id']>9007199254740991 || isset($ids[$q['id']]) ||
            !in_array($q['category']??null,['Christian','Secular','Minecraft Christmas'],true) ||
            !in_array($q['difficulty']??null,['Easy','Medium','Hard','Expert'],true) ||
            (array_key_exists('style',$q) && $q['style']!=='Comedy') ||
            !is_string($q['question']??null) || trim($q['question'])==='' || strlen($q['question'])>4000 ||
            !is_array($q['answers']??null) || !array_is_list($q['answers']) || count($q['answers'])!==4 ||
            !is_int($q['correct']??null) || $q['correct']<0 || $q['correct']>3 ||
            !is_string($q['explanation']??null) || strlen($q['explanation'])>4000 || !is_bool($q['enabled']??null)) return false;
        foreach ($q['answers'] as $a) if (!is_string($a) || trim($a)==='' || strlen($a)>4000) return false;
        $ids[$q['id']]=true;
    }
    return true;
}
function versionOf(array $rows): string {
    return hash('sha256',json_encode($rows,JSON_THROW_ON_ERROR));
}
try {
    require_once __DIR__.'/../1-Framework/bootstrap.php';
    $path=__DIR__.'/../christmas-quiz/storage/questions.json';
    $defaults=json_decode((string)file_get_contents(__DIR__.'/questions.json'),true,512,JSON_THROW_ON_ERROR)['questions'];
    if (!validBank($defaults)) throw new RuntimeException('Invalid defaults');
    $method=$_SERVER['REQUEST_METHOD']??'GET';
    if ($method==='GET') {
        $rows=normalizeBank(is_file($path)?JsonStore::read($path)['records']:$defaults);
        if (!validBank($rows)) throw new RuntimeException('Invalid stored bank');
        reply(200,['questions'=>$rows,'version'=>versionOf($rows)]);
    }
    if ($method!=='POST') {header('Allow: GET, POST');reply(405,['error'=>'Method not allowed']);}
    // Custom header and JSON prevent ordinary cross-origin form submissions.
    // This is not authentication: anyone can directly use this public API.
    if (($_SERVER['HTTP_X_QUIZ_EDIT']??'')!=='1' || strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json' ||
        ($_SERVER['HTTP_SEC_FETCH_SITE']??'')==='cross-site') reply(403,['error'=>'Invalid edit request']);
    $raw=file_get_contents('php://input',false,null,0,2000001);
    if ($raw===false || strlen($raw)>2000000) reply(413,['error'=>'Request too large']);
    try {$body=json_decode($raw,true,512,JSON_THROW_ON_ERROR);} catch (JsonException $e) {reply(400,['error'=>'Invalid JSON']);}
    if (!is_array($body) || !validBank($body['questions']??null) || !is_string($body['version']??null)) reply(422,['error'=>'Invalid question bank']);
    $rows=JsonStore::update($path,function(array $old) use ($path,$defaults,$body): array {
        $existing=normalizeBank(is_file($path)?$old:$defaults);
        if (!validBank($existing)) throw new RuntimeException('Invalid stored bank');
        if (!hash_equals(versionOf($existing),$body['version'])) throw new DomainException('Stale version');
        return array_map(static fn(array $q): array => array_intersect_key($q,array_flip(['id','category','difficulty','question','answers','correct','explanation','enabled','style'])),$body['questions']);
    });
    reply(200,['questions'=>$rows,'version'=>versionOf($rows)]);
} catch (DomainException $e) {
    reply(409,['error'=>'Question bank changed. Reload before editing again.']);
} catch (Throwable $e) {
    error_log('Christmas quiz bank: '.$e->getMessage());
    reply(500,['error'=>'Question bank unavailable or not writable.']);
}
