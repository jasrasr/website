<?php
declare(strict_types=1);
// Fictional fixtures; no private financial data.
require_once dirname(__DIR__).'/import.php';
require_once dirname(__DIR__).'/dashboard.php';
function nowIso(): string {return '2026-12-07T12:00:00-05:00';}
function check(bool $v,string $m):void{if(!$v)throw new RuntimeException($m);}
$loan=['id'=>'a','name'=>'Example','type'=>'Credit Card','current_balance'=>1000.0,'apr'=>0.0,'monthly_payment'=>100.0,'import_meta'=>['balance_date'=>'2026-01-01']];
$loan=dpChangeObservation($loan,['date'=>'2026-02-01','balance'=>'900','mode'=>'quick']);
$loan=dpChangeObservation($loan,['date'=>'2026-01-15','balance'=>'950','mode'=>'quick']);
check($loan['current_balance']===900.0,'Backdated entry must not replace latest');
$loan=dpChangeObservation($loan,['date'=>'2026-03-01','mode'=>'calculated','payments'=>'100','credits'=>'0','debits'=>'20','interest'=>'5','fees'=>'0']);
check($loan['current_balance']===825.0,'Detailed activity calculation');
$entries=dpHistory($loan);$loan=dpChangeObservation($loan,['entry_id'=>$entries[array_key_last($entries)]['id']],true);
check($loan['current_balance']===900.0,'Delete restores prior balance');
$a=dpForecast([$loan],100,'avalanche');
check($a['accounts'][0]['first_payment']===200.0,'Extra allocation');
check(count($a['accounts'][0]['points'])===5,'Payoff forecast');
$b=dpForecast([$loan],100,'standard');
check($b['accounts'][0]['first_payment']===100.0,'Standard payment');
echo "Dashboard tests passed\n";
