<?php
declare(strict_types=1);
// Debt Payoff Planner 1.1.0: bounded CSV parsing and installment segmentation.
function dpCsvFields(): array {
    return explode(',', 'account_name,creditor,account_type,last_four,balance,balance_date,balance_type,apr_percent,apr_status,rate_type,monthly_payment,payment_type,payment_due_date,credit_limit,original_balance,origination_date,original_term_months,maturity_date,notes,flex_plans_json');
}
function dpAmount(mixed $value, string $field, bool $optional=false): ?float {
    if ($optional && ($value === null || $value === '')) return null;
    if ((!is_string($value) && !is_int($value) && !is_float($value)) || !is_numeric($value) || !is_finite((float)$value) || (float)$value < 0 || (float)$value > 1000000000) throw new InvalidArgumentException('Invalid '.$field);
    return round((float)$value, 2);
}
function dpPlans(mixed $plans, float $balance, float $payment): array {
    if (!is_array($plans) || !array_is_list($plans) || count($plans)>100) throw new InvalidArgumentException('Expected a list of up to 100 plans.');
    $seen=[]; $principal=0; $minimum=0;
    foreach ($plans as &$p) {
        if (!is_array($p)) throw new InvalidArgumentException('Invalid plan.');
        $number=$p['plan_number'] ?? '';
        if (!is_string($number) || !preg_match('/^[A-Za-z0-9_-]{1,40}$/D',$number) || isset($seen[$number])) throw new InvalidArgumentException('Missing or duplicate plan number.');
        $seen[$number]=true;
        if (!in_array($p['status'] ?? '', ['active','pending','paid_off'],true) || ($p['included_in_parent_balance'] ?? null)!==true) throw new InvalidArgumentException('Plans must be included in parent balance and have a valid status.');
        foreach (['original_principal','remaining_principal','monthly_payment','monthly_fee'] as $key) $p[$key]=dpAmount($p[$key]??null,$key);
        $p['interest_rate_percent']=dpAmount($p['interest_rate_percent']??null,'plan APR',true);
        if ($p['interest_rate_percent']!==null && $p['interest_rate_percent']>100) throw new InvalidArgumentException('Plan APR exceeds 100%.');
        if ($p['remaining_principal']>$p['original_principal'] || ($p['status']==='paid_off' && $p['remaining_principal']>0)) throw new InvalidArgumentException('Invalid remaining principal.');
        if ($p['status']==='active') { if ($p['monthly_payment'] <= $p['monthly_fee']) throw new InvalidArgumentException('Plan payment must exceed monthly fee.'); $principal+=$p['remaining_principal']; $minimum+=$p['monthly_payment']; }
    }
    unset($p);
    if (round($principal,2)>$balance || round($minimum,2)>$payment) throw new InvalidArgumentException('Active plan balances or payments exceed parent totals. Refresh the parent monthly payment before activating plans.');
    return $plans;
}
function dpCsvParse(string $raw): array {
    if (strlen($raw)>1048576 || str_contains($raw,"\0") || !preg_match('//u',$raw)) throw new InvalidArgumentException('CSV must be UTF-8 and under 1 MB.');
    $f=fopen('php://temp','w+'); fwrite($f,preg_replace('/^\xEF\xBB\xBF/','',$raw)); rewind($f);
    try {
        $header=fgetcsv($f,0,',','"','');
        if (!$header || count(array_unique($header))!==count($header) || array_diff(['account_name','creditor','account_type','last_four','balance','apr_percent','monthly_payment'],$header)) throw new InvalidArgumentException('Missing or duplicate CSV headers.');
        $rows=[];
        while (($values=fgetcsv($f,0,',','"',''))!==false) {
            if ($values===[null]) continue;
            if (count($rows)>=200 || count($values)!==count($header)) throw new InvalidArgumentException('Invalid row width or too many rows.');
            $row=array_combine($header,$values);
            $row=array_intersect_key($row,array_flip(dpCsvFields()));
            foreach (['account_name','creditor','account_type'] as $key) if (trim($row[$key])==='' || strlen($row[$key])>200) throw new InvalidArgumentException('Invalid '.$key);
            if (!preg_match('/^(?:[0-9]{4})?$/D',$row['last_four'])) throw new InvalidArgumentException('Invalid last four digits.');
            foreach (['balance','apr_percent','monthly_payment'] as $key) $row[$key]=dpAmount($row[$key],$key);
            if ($row['apr_percent']>100) throw new InvalidArgumentException('APR exceeds 100%.');
            foreach (['credit_limit','original_balance'] as $key) dpAmount($row[$key]??null,$key,true);
            foreach (['balance_date','origination_date','payment_due_date','maturity_date'] as $key) {
                $v=$row[$key]??''; if ($v!=='' && (!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v) || !checkdate((int)substr($v,5,2),(int)substr($v,8,2),(int)substr($v,0,4)))) throw new InvalidArgumentException('Invalid '.$key);
            }
            $row['plans']=dpPlans(empty($row['flex_plans_json'])?[]:json_decode($row['flex_plans_json'],true,32,JSON_THROW_ON_ERROR),$row['balance'],$row['monthly_payment']);
            $rows[]=$row;
        }
        if (!$rows) throw new InvalidArgumentException('No account rows.');
        return $rows;
    } finally { fclose($f); }
}
function dpIdentity(array $row): string {
    return strtolower(trim((string)($row['creditor']??''))).'|'.strtolower(trim((string)($row['account_type']??''))).'|'.(($row['last_four']??'')!==''?$row['last_four']:strtolower(trim((string)($row['account_name']??''))));
}
function dpImport(array $data, array $rows): array {
    $seen=[]; $changes=[];
    foreach ($rows as $row) {
        $key=dpIdentity($row); if (isset($seen[$key])) throw new InvalidArgumentException('Duplicate account in CSV.'); $seen[$key]=true;
        $matches=[];
        foreach ($data['loans'] as $i=>$loan) {
            $meta=$loan['import_meta']??[];
            if (($meta && dpIdentity($meta)===$key) || strcasecmp(trim($loan['name']),trim($row['account_name']))===0) $matches[]=$i;
        }
        if (count($matches)>1) throw new InvalidArgumentException('Ambiguous account match: '.$row['account_name']);
        $i=$matches[0]??null; $old=$i===null?null:$data['loans'][$i];
        if ($old && !empty($old['import_meta']['balance_date']) && !empty($row['balance_date']) && $row['balance_date']<$old['import_meta']['balance_date']) throw new InvalidArgumentException('Older balance would overwrite newer account: '.$row['account_name']);
        $type=match($row['account_type']) {'credit_card'=>'Credit Card','auto_loan'=>'Auto Loan','mortgage'=>'Mortgage','personal_loan'=>'Personal Loan',default=>'Loan'};
        $category=match($type) {'Credit Card'=>'Credit Cards','Auto Loan'=>'Auto Loans','Mortgage'=>'Mortgage','Personal Loan'=>'Personal Loans',default=>'Other'};
        $loan=$old??defaultLoan($row['account_name'],$type,$category,0,0,0,'',0);
        $loan['name']=$row['account_name']; $loan['type']=$type; $loan['category']=$category;
        $loan['current_balance']=$row['balance']; $loan['apr']=$row['apr_percent']; $loan['monthly_payment']=$row['monthly_payment'];
        if (!empty($row['origination_date'])) $loan['original_date']=$row['origination_date'];
        if (($row['original_balance']??'')!=='') $loan['original_balance']=(float)$row['original_balance'];
        if (isset($row['notes'])) $loan['notes']=$row['notes'];
        $meta=$row; unset($meta['plans'],$meta['flex_plans_json']);
        $loan['import_meta']=array_replace($old['import_meta']??[],$meta);
        $loan['flex_plans']=isset($row['flex_plans_json']) && $row['flex_plans_json']!==''?$row['plans']:($old['flex_plans']??[]);
        $loan['flex_plans']=dpPlans($loan['flex_plans'],$loan['current_balance'],$loan['monthly_payment']);
        if ($old && $old!==$loan) {
            $snapshot=['balance'=>$old['current_balance'],'date'=>$old['import_meta']['balance_date']??null,'apr'=>$old['apr'],'monthly_payment'=>$old['monthly_payment'],'flex_plans'=>$old['flex_plans']??[]];
            $history=$loan['balance_history']??[]; if (!in_array($snapshot,$history,true)) $history[]=$snapshot;
            $loan['balance_history']=$history;
        }
        if ($i===null) $data['loans'][]=$loan; else $data['loans'][$i]=$loan;
        $changes[]=['name'=>$loan['name'],'action'=>$old===null?'Create':($old===$loan?'Unchanged':'Update'),'balance'=>$loan['current_balance'],'plans'=>count($loan['flex_plans'])];
    }
    return [$data,$changes];
}
function dpCsvExport(array $loans): void {
    $f=fopen('php://output','w'); fputcsv($f,dpCsvFields(),',','"','');
    foreach ($loans as $loan) {
        $r=$loan['import_meta']??[];
        $r=array_replace($r,['account_name'=>$loan['name'],'creditor'=>$r['creditor']??$loan['name'],'account_type'=>$r['account_type']??str_replace(' ','_',strtolower($loan['type'])),'last_four'=>$r['last_four']??'','balance'=>$loan['current_balance'],'apr_percent'=>$loan['apr'],'monthly_payment'=>$loan['monthly_payment'],'origination_date'=>$loan['original_date'],'original_balance'=>$r['original_balance']??$loan['original_balance'],'notes'=>$loan['notes'],'flex_plans_json'=>json_encode($loan['flex_plans']??[],JSON_THROW_ON_ERROR)]);
        // Spreadsheet formula injection protection for human-entered text.
        $values=array_map(function($key) use($r) { $v=(string)($r[$key]??''); return preg_match('/^[\s]*[=+@-]|^[\t\r\n]/',$v)?"'".$v:$v; },dpCsvFields());
        fputcsv($f,$values,',','"','');
    } fclose($f);
}
function dpSegments(array $loan): array {
    $base=$loan; unset($base['flex_plans']); $segments=[];
    foreach ($loan['flex_plans']??[] as $p) {
        if ($p['status']!=='active' || $p['remaining_principal']<=0) continue;
        $base['current_balance']-=$p['remaining_principal']; $base['monthly_payment']-=$p['monthly_payment'];
        $segment=$base;
        $segment['name']=$loan['name'].' / '.$p['plan_number'];
        $segment['current_balance']=$p['remaining_principal']; $segment['monthly_payment']=$p['monthly_payment'];
        $segment['apr']=$p['interest_rate_percent']??0; $segment['monthly_fee']=$p['monthly_fee'];
        $segment['extra_monthly']=0; $segment['annual_extra']=0; $segment['lump_sum']=0;
        $segments[]=$segment;
    }
    $base['current_balance']=max(0,round($base['current_balance'],2)); $base['monthly_payment']=max(0,round($base['monthly_payment'],2));
    array_unshift($segments,$base); return $segments;
}
function dpAmortizeComposite(array $loan,bool $extras): array {
    $parts=array_map(fn($p)=>amortizeLoan($p,$extras),dpSegments($loan));
    $rows=[]; $out=$parts[0]; 
    foreach (['interest_total','principal_total','extra_total','remaining_balance'] as $key) $out[$key]=round(array_sum(array_column($parts,$key)),2);
    $out['months']=max(array_column($parts,'months')); $out['negative_amortization']=in_array(true,array_column($parts,'negative_amortization'),true);
    $dates=array_filter(array_column($parts,'payoff_date')); $out['payoff_date']=$out['remaining_balance']>0 || !$dates?null:max($dates);
    foreach ($parts as $part) foreach ($part['rows'] as $i=>$row) {
        if (!isset($rows[$i])) $rows[$i]=$row;
        else foreach (['starting_balance','payment','principal','interest','extra','ending_balance'] as $k) $rows[$i][$k]=round($rows[$i][$k]+$row[$k],2);
    }
    ksort($rows); $out['rows']=array_values($rows); return $out;
}
