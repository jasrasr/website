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

$pending=['plan_number'=>'P1','status'=>'pending','original_principal'=>'100','remaining_principal'=>null,'monthly_payment'=>'35','monthly_fee'=>'1','included_in_parent_balance'=>true];
$tsv="account_name\tcreditor\taccount_type\tlast_four\tbalance\tbalance_date\tapr_percent\tmonthly_payment\tflex_plans_json\n";
$tsv.="Pending Card\tExample Bank\tcredit_card\t9999\t1000\t11/30/2026\t20\t100\t".json_encode([$pending])."\n";
$parsedTsv=dpCsvParse($tsv);
check($parsedTsv[0]['balance_date']==='2026-11-30','US dates normalize');
check($parsedTsv[0]['plans'][0]['remaining_principal']===0.0,'Pending null principal normalizes');
[$again,$preview]=dpImport($data,$rows);
check($again===$data,'Idempotent import');
rejected(fn()=>dpImport($data,[$rows[0],$rows[0]]));
rejected(fn()=>dpPlans([$p,$p],1000,200));
rejected(fn()=>dpPlans([$p],100,100));
rejected(fn()=>dpPlans([$p],1000,10));
$old=$rows; $old[0]['balance_date']='2025-12-31'; rejected(fn()=>dpImport($data,$old));
$blank = $rows[0]; $blank['balance_date'] = '';
rejected(fn()=>dpImport($data, [$blank]));
unset($blank['balance_date']);
rejected(fn()=>dpImport($data, [$blank]));
$otherIdentity = $rows[0]; $otherIdentity['last_four'] = '5678';
rejected(fn()=>dpImport($data, [$rows[0], $otherIdentity]));
[$sameName] = dpImport(['loans'=>[]], [$rows[0], $otherIdentity]);
check(count($sameName['loans']) === 2, 'Distinct new identities with the same name stay separate');

foreach (['Student Loan'=>'Student Loans', 'Home Equity'=>'Home Equity', 'Medical Debt'=>'Medical', 'Other'=>'Other'] as $type => $category) {
    $current = $data['loans'][0];
    $current['type'] = $type;
    $current['category'] = $category;
    $current['original_balance'] = 1345.67;
    $current['name'] = '- Example';
    $current['notes'] = "'- Keep this apostrophe";
    $current['import_meta']['creditor'] = '=Example';
    $current['import_meta']['original_balance'] = 1234;
    ob_start();
    dpCsvExport([$current]);
    $export = ob_get_clean();
    check(str_contains($export, "'- Example") && str_contains($export, "'=Example"), 'Spreadsheet formulas escaped');
    $decoded = dpCsvParse($export);
    check($decoded[0]['creditor'] === '=Example', 'Formula escaping round-trips');
    [$roundTrip] = dpImport(['loans'=>[$current]], $decoded);
    check(count($roundTrip['loans']) === 1, 'Escaped name still matches');
    $restored = $roundTrip['loans'][0];
    foreach (['name', 'notes', 'type', 'category', 'original_balance'] as $field) {
        check($current[$field] === $restored[$field], 'Round trip retains '.$field);
    }
}

$composite = $data['loans'][0];
$composite['apr'] = 0;
$composite['current_balance'] = 1000;
$composite['monthly_payment'] = 100;
$composite['extra_monthly'] = 100;
$composite['flex_plans'] = [array_replace($p, [
    'original_principal'=>1000, 'remaining_principal'=>1000, 'monthly_payment'=>100, 'monthly_fee'=>0
])];
check(dpAmortizeComposite($composite, false)['months'] === 10, 'Plan baseline pays its minimum');
check(dpAmortizeComposite($composite, true)['months'] === 5, 'Monthly extras reach a plan-only balance');
$composite['extra_monthly'] = 0;
$composite['annual_extra'] = 250;
$composite['annual_extra_month'] = (int)date('n');
$composite['lump_sum'] = 250;
$composite['current_balance'] = 1050;
$composite['monthly_payment'] = 200;
$projection = dpAmortizeComposite($composite, true);
check($projection['rows'][0]['payment'] === 700.0, 'Unused minimum, annual extra and lump sum reach outstanding segments');
check($projection['rows'][0]['extra'] === 500.0 && $projection['months'] === 3, 'Payoff carries the parent capacity forward');
echo "CSV and installment tests passed\n";
