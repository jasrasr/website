<?php
declare(strict_types=1);
// Debt Payoff 1.2.0: dated balance observations and account-level forecasts.
function dpToday(): string { return (new DateTimeImmutable('now',new DateTimeZone('America/New_York')))->format('Y-m-d'); }
function dpDateValid(string $date): bool {
    return preg_match('/^\d{4}-\d{2}-\d{2}$/D',$date) && checkdate((int)substr($date,5,2),(int)substr($date,8,2),(int)substr($date,0,4)) && $date<=dpToday();
}
function dpHistory(array $loan): array {
    if (isset($loan['observations'])) return $loan['observations'];
    $rows=[];
    foreach ($loan['balance_history']??[] as $i=>$old) {
        if (!is_string($old['date']??null) || !dpDateValid($old['date'])) continue;
        $rows[]=['id'=>'legacy-'.$i,'date'=>$old['date'],'balance'=>(float)$old['balance'],'apr'=>$old['apr']??null,'minimum'=>$old['monthly_payment']??null,'recorded_at'=>null];
    }
    $date=$loan['import_meta']['balance_date']??null;
    if (is_string($date) && dpDateValid($date)) $rows[]=['id'=>'initial','date'=>$date,'balance'=>(float)$loan['current_balance'],'apr'=>(float)$loan['apr'],'minimum'=>(float)$loan['monthly_payment'],'recorded_at'=>null];
    usort($rows,fn($a,$b)=>strcmp($a['date'],$b['date']));
    return $rows;
}
function dpReconcileHistory(array $loan,array $rows): array {
    usort($rows,fn($a,$b)=>strcmp($a['date'],$b['date']));
    $previous=null; $apr=$loan['history_terms_baseline']['apr']??$loan['apr']; $minimum=$loan['history_terms_baseline']['minimum']??$loan['monthly_payment'];
    foreach ($rows as &$row) {
        $activity=$row['activity']??[];
        $complete=count(array_filter($activity,fn($v)=>$v!==null))===5;
        $net=array_sum(array_map(fn($k)=>($activity[$k]??0)*(in_array($k,['payments','credits'],true)?-1:1),['payments','credits','debits','interest','fees']));
        if (($row['mode']??'quick')==='calculated') {
            if (!$complete || $previous===null) throw new InvalidArgumentException('Calculated entries require a prior dated balance and all five activity fields (enter 0 when known).');
            $row['balance']=round($previous+$net,2);
        }
        if ($row['balance']<0) throw new InvalidArgumentException('Calculated balance is negative. Enter the actual balance or correct activity.');
        $row['unclassified']=$previous===null || !$activity || !count(array_filter($activity,fn($v)=>$v!==null))?null:round($row['balance']-$previous-$net,2);
        $previous=$row['balance']; if (isset($row['apr'])) $apr=$row['apr']; if (isset($row['minimum'])) $minimum=$row['minimum'];
    } unset($row);
    if (!$rows) {
        if (!isset($loan['undated_baseline'])) throw new InvalidArgumentException('Cannot delete the only known balance without a previous balance. Edit it instead.');
        $baseline=$loan['undated_baseline']; $loan['current_balance']=$baseline['balance'];$loan['apr']=$baseline['apr'];$loan['monthly_payment']=$baseline['minimum'];
        unset($loan['import_meta']['balance_date']); $loan['observations']=[];
        $loan['flex_plans']=dpPlans($loan['flex_plans']??[],$loan['current_balance'],$loan['monthly_payment']);return $loan;
    }
    $latest=$rows[array_key_last($rows)];
    $loan['current_balance']=$latest['balance'];
    $loan['apr']=$apr??$loan['apr']; $loan['monthly_payment']=$minimum??$loan['monthly_payment'];
    $loan['import_meta']['balance_date']=$latest['date'];
    $loan['flex_plans']=dpPlans($loan['flex_plans']??[],$loan['current_balance'],$loan['monthly_payment']);
    $loan['observations']=$rows;
    return $loan;
}
function dpChangeObservation(array $loan,array $input,bool $delete=false): array {
    $loan['history_terms_baseline']??=['apr'=>$loan['apr'],'minimum'=>$loan['monthly_payment']];
    $rows=dpHistory($loan); $id=(string)($input['entry_id']??'');
    if (!$rows && $id==='') {
        // Preserve undated current principal as a recovery baseline, not invented history.
        $loan['undated_baseline']=['balance'=>$loan['current_balance'],'apr'=>$loan['apr'],'minimum'=>$loan['monthly_payment']];
    }
    $match=null; foreach ($rows as $i=>$row) if ($row['id']===$id) $match=$i;
    if ($id!=='' && $match===null) throw new InvalidArgumentException('Entry no longer exists.');
    if ($delete) { if ($match===null) throw new InvalidArgumentException('Select an entry.'); array_splice($rows,$match,1); return dpReconcileHistory($loan,$rows); }
    $date=(string)($input['date']??''); if (!dpDateValid($date)) throw new InvalidArgumentException('Use a valid effective date no later than today.');
    foreach ($rows as $i=>$row) if ($row['date']===$date && $i!==$match) throw new InvalidArgumentException('A balance already exists on this date. Edit that entry.');
    $mode=$input['mode']??'quick'; if (!in_array($mode,['quick','detailed','calculated'],true)) throw new InvalidArgumentException('Invalid update mode.');
    $balance=dpAmount($input['balance']??null,'balance',$mode==='calculated');
    $activity=[];
    if ($mode!=='quick') foreach (['payments','credits','debits','interest','fees'] as $key) $activity[$key]=dpAmount($input[$key]??null,$key,true);
    $apr=dpAmount($input['apr']??null,'APR',true); if ($apr!==null && $apr>100) throw new InvalidArgumentException('APR exceeds 100%.');
    $minimum=dpAmount($input['minimum']??null,'minimum payment',true);
    $notes=trim((string)($input['notes']??'')); if (strlen($notes)>2000) throw new InvalidArgumentException('Notes too long.');
    $row=['id'=>$id!==''?$id:bin2hex(random_bytes(12)),'date'=>$date,'balance'=>$balance,'mode'=>$mode,'activity'=>$activity,'apr'=>$apr,'minimum'=>$minimum,'notes'=>$notes,'recorded_at'=>$match===null?nowIso():($rows[$match]['recorded_at']??nowIso()),'modified_at'=>nowIso()];
    if ($match===null) $rows[]=$row; else $rows[$match]=$row;
    return dpReconcileHistory($loan,$rows);
}
function dpSaveObservations(string $owner,string $actor,array $updates,bool $delete=false): void {
    if (!canEditDataset($actor,$owner)) throw new InvalidArgumentException('Edit permission required.');
    $data=readUserData($owner); $changed=0;
    foreach ($data['loans'] as &$loan) {
        $id=$loan['id']; if (!isset($updates[$id]) || !is_array($updates[$id])) continue;
        $u=$updates[$id];
        if (!$delete && ($u['balance']??'')==='' && ($u['mode']??'quick')!=='calculated') continue;
        $loan=dpChangeObservation($loan,$u,$delete); $changed++;
    } unset($loan);
    if (!$changed) throw new InvalidArgumentException('Enter at least one balance or complete calculated update.');
    replaceUserDataWithAudit($owner,$data,$actor,'balance_observation',$delete?'Deleted historical balance entry.':'Saved dated balance entries.',['count'=>$changed]);
}
function dpForecast(array $loans,float $extra,string $strategy): array {
    $parts=[];$accounts=[];$budget=$strategy==='standard'?0:max(0,$extra);
    foreach ($loans as $loan) {
        $id=$loan['id']; $balance=(float)$loan['current_balance'];
        $accounts[$id]=['id'=>$id,'name'=>$loan['name'],'type'=>$loan['type'],'balance'=>$balance,'minimum'=>$balance>0?(float)$loan['monthly_payment']:0,'apr'=>(float)$loan['apr'],'due'=>$loan['import_meta']['payment_due_date']??null,'date'=>$loan['import_meta']['balance_date']??null,'history'=>dpHistory($loan),'first_payment'=>0,'payoff'=>null,'points'=>[]];
        $budget+=$accounts[$id]['minimum'];
        foreach (dpSegments($loan) as $segment) if ($segment['current_balance']>0) $parts[]=['id'=>$id,'balance'=>(float)$segment['current_balance'],'minimum'=>(float)$segment['monthly_payment'],'apr'=>(float)$segment['apr'],'fee'=>(float)($segment['monthly_fee']??0)];
    }
    $cost=0;$today=new DateTimeImmutable(dpToday()); $last=null;
    for ($month=1;$month<=1200 && $parts;$month++) {
        $date=$today->modify('first day of this month')->modify('+'.$month.' months')->format('Y-m-d');
        $paid=[];$remaining=[];$available=$budget;
        foreach ($parts as &$part) {
            $charge=round($part['balance']*$part['apr']/1200+$part['fee'],2);
            $cost+=$charge;$part['balance']=round($part['balance']+$charge,2);
            $pay=min($part['balance'],$part['minimum']);$part['balance']=round($part['balance']-$pay,2);
            $paid[$part['id']]=($paid[$part['id']]??0)+$pay;$available-=$pay;
        } unset($part);
        usort($parts,fn($a,$b)=>$strategy==='snowball'?($a['balance']<=>$b['balance'] ?: $b['apr']<=>$a['apr']):($b['apr']<=>$a['apr'] ?: $a['balance']<=>$b['balance']));
        foreach ($parts as &$part) {
            if ($strategy!=='standard') {
                $pay=min($part['balance'],max(0,round($available,2)));$part['balance']=round($part['balance']-$pay,2);$available-=$pay;$paid[$part['id']]=($paid[$part['id']]??0)+$pay;
            }
            $remaining[$part['id']]=($remaining[$part['id']]??0)+$part['balance'];
        } unset($part);
        foreach ($accounts as $id=>&$account) {
            $balance=round($remaining[$id]??0,2);
            if ($month===1) $account['first_payment']=round($paid[$id]??0,2);
            if ($account['balance']>0 && !$account['payoff']) { $account['points'][]=['date'=>$date,'balance'=>$balance]; if ($balance<=0) $account['payoff']=$date; }
        } unset($account);
        $parts=array_values(array_filter($parts,fn($p)=>$p['balance']>0.009));$last=$date;
    }
    return ['accounts'=>array_values($accounts),'budget'=>$budget,'cost'=>round($cost,2),'payoff'=>$parts?null:$last,'complete'=>!$parts];
}
