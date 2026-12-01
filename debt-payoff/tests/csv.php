<?php
declare(strict_types=1);
// Fictional fixtures only. Run with php debt-payoff/tests/csv.php.
require_once dirname(__DIR__).'/import.php';
function defaultLoan(...$unused): array { return ['id'=>'test','name'=>'','original_date'=>'','original_balance'=>0,'notes'=>'','extra_monthly'=>0,'annual_extra'=>0,'lump_sum'=>0]; }
function check(bool $ok,string $message): void { if (!$ok) throw new RuntimeException($message); }
function rejected(callable $fn): void { try { $fn(); } catch (InvalidArgumentException|JsonException $e) { return; } throw new RuntimeException('Expected rejection'); }
$p=['plan_number'=>'001','status'=>'active','original_principal'=>300,'remaining_principal'=>200,'monthly_payment'=>55,'monthly_fee'=>5,'interest_rate_percent'=>0,'included_in_parent_balance'=>true];
$q=$p; $q['plan_number']='002'; $q['status']='pending';
$f=fopen('php://temp','w+'); fputcsv($f,dpCsvFields(),',','"','');
$r=['account_name'=>'Example Card','creditor'=>'Example Bank','account_type'=>'credit_card','last_four'=>'1234','balance'=>'1000','balance_date'=>'2026-01-01','apr_percent'=>'24','monthly_payment'=>'100','flex_plans_json'=>json_encode([$p,$q])];
fputcsv($f,array_map(fn($key)=>$r[$key]??'',dpCsvFields()),',','"',''); rewind($f);
$rows=dpCsvParse(stream_get_contents($f)); fclose($f);
[$data,$preview]=dpImport(['loans'=>[]],$rows);
check(count($data['loans'])===1,'One parent only');
$segments=dpSegments($data['loans'][0]);
check(count($segments)===2,'Pending excluded');
check(array_sum(array_column($segments,'current_balance'))===1000.0,'No duplicate balance');
check(array_sum(array_column($segments,'monthly_payment'))===100.0,'No duplicate payment');
check($segments[1]['monthly_fee']===5.0,'Fee kept');
[$again,$preview]=dpImport($data,$rows);
check($again===$data,'Idempotent import');
rejected(fn()=>dpImport($data,[$rows[0],$rows[0]]));
rejected(fn()=>dpPlans([$p,$p],1000,200));
rejected(fn()=>dpPlans([$p],100,100));
rejected(fn()=>dpPlans([$p],1000,10));
$old=$rows; $old[0]['balance_date']='2025-12-31'; rejected(fn()=>dpImport($data,$old));
echo "CSV tests passed\n";
