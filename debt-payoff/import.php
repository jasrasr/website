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
            $encoded = ($row['dp_text_encoding'] ?? '') === 'apostrophe-v1';
            $row=array_intersect_key($row,array_flip(dpCsvFields()));
            if ($encoded) {
                foreach ($row as $field => $value) {
                    if (str_starts_with($value, "'") && dpCsvNeedsEscape(substr($value, 1))) {
                        $row[$field] = substr($value, 1);
                    }
                }
            }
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
    $seen=[]; $destinations=[]; $changes=[];
    $existing = $data['loans'];
    foreach ($rows as $row) {
        $key=dpIdentity($row); if (isset($seen[$key])) throw new InvalidArgumentException('Duplicate account in CSV.'); $seen[$key]=true;
        $matches=[]; $nameMatches=[];
        foreach ($existing as $i=>$loan) {
            $meta=$loan['import_meta']??[];
            if ($meta && dpIdentity($meta)===$key) $matches[]=$i;
            if (strcasecmp(trim($loan['name']),trim($row['account_name']))===0) $nameMatches[]=$i;
        }
        $matches = $matches ?: $nameMatches;
        if (count($matches)>1) throw new InvalidArgumentException('Ambiguous account match: '.$row['account_name']);
        $i=$matches[0]??null; $old=$i===null?null:$existing[$i];
        if ($i !== null) {
            if (isset($destinations[$i])) throw new InvalidArgumentException('Multiple CSV rows target the same account: '.$row['account_name']);
            $destinations[$i] = true;
        }
        $oldDate = $old['import_meta']['balance_date'] ?? '';
        if ($oldDate !== '' && ($row['balance_date'] ?? '') < $oldDate) {
            throw new InvalidArgumentException('An older or undated balance would overwrite a dated account: '.$row['account_name']);
        }
        [$type, $category] = match (strtolower(trim($row['account_type']))) {
            'credit_card' => ['Credit Card', 'Credit Cards'],
            'auto_loan' => ['Auto Loan', 'Auto Loans'],
            'mortgage' => ['Mortgage', 'Mortgage'],
            'personal_loan' => ['Personal Loan', 'Personal Loans'],
            'student_loan' => ['Student Loan', 'Student Loans'],
            'home_equity' => ['Home Equity', 'Home Equity'],
            'medical_debt' => ['Medical Debt', 'Medical'],
            default => ['Other', 'Other'],
        };
        if (($old['type'] ?? null) === $type) $category = $old['category'];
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
        if (isset($old['observations'])) {
            $date=$row['balance_date']??'';
            if ($date==='') throw new InvalidArgumentException('Dated history requires a CSV balance date.');
            $entryId=''; foreach ($old['observations'] as $entry) if ($entry['date']===$date) { $entryId=$entry['id']; break; }
            $unchanged=(float)$old['current_balance']===(float)$loan['current_balance'] && (float)$old['apr']===(float)$loan['apr'] && (float)$old['monthly_payment']===(float)$loan['monthly_payment'] && $date===($old['import_meta']['balance_date']??'');
            if (!$unchanged) {
                if ($entryId!=='') throw new InvalidArgumentException('A dated entry already exists for this CSV date; edit History instead.');
                $loan=dpChangeObservation($loan,['date'=>$date,'balance'=>$loan['current_balance'],'apr'=>$loan['apr'],'minimum'=>$loan['monthly_payment'],'mode'=>'quick','notes'=>'CSV import']);
            }
        }
        if ($old !== null && json_encode($old, JSON_THROW_ON_ERROR) === json_encode($loan, JSON_THROW_ON_ERROR)) {
            $loan = $old;
        }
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
function dpCsvNeedsEscape(string $value): bool
{
    return preg_match("/^'|^[\s]*[=+@-]|^[\t\r\n]/", $value) === 1;
}

function dpCsvExport(array $loans): void {
    $f=fopen('php://output','w'); $fields = dpCsvFields();
    fputcsv($f, [...$fields, 'dp_text_encoding'], ',', '"', '');
    foreach ($loans as $loan) {
        $r=$loan['import_meta']??[];
        $r=array_replace($r,['account_name'=>$loan['name'],'creditor'=>$r['creditor']??$loan['name'],'account_type'=>str_replace(' ','_',strtolower($loan['type'])),'last_four'=>$r['last_four']??'','balance'=>$loan['current_balance'],'apr_percent'=>$loan['apr'],'monthly_payment'=>$loan['monthly_payment'],'origination_date'=>$loan['original_date'],'original_balance'=>$loan['original_balance'],'notes'=>$loan['notes'],'flex_plans_json'=>json_encode($loan['flex_plans']??[],JSON_THROW_ON_ERROR)]);
        // Spreadsheet formula injection protection for human-entered text.
        $values = array_map(function (string $key) use ($r): string {
            $value = (string)($r[$key] ?? '');
            return dpCsvNeedsEscape($value) ? "'" . $value : $value;
        }, $fields);
        fputcsv($f, [...$values, 'apostrophe-v1'], ',', '"', '');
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
function dpAmortizeComposite(array $loan, bool $useExtras): array
{
    $segments = dpSegments($loan);
    if (count($segments) === 1) {
        return amortizeLoan($segments[0], $useExtras);
    }

    $rows = [];
    $interestTotal = $principalTotal = $extraTotal = 0.0;
    $remaining = round((float)$loan['current_balance'], 2);
    $monthlyPayment = max(0, (float)$loan['monthly_payment']);
    $start = new DateTimeImmutable('first day of this month');
    $negativeAmortization = false;

    for ($step = 0; $remaining > 0.009 && $step < 1200; $step++) {
        $period = $start->modify('+' . $step . ' month');
        $startingBalance = $remaining;
        $interest = $minimumPaid = 0.0;
        foreach ($segments as &$segment) {
            $balance = $segment['current_balance'];
            if ($balance <= 0.009) continue;
            $charge = round($balance * $segment['apr'] / 1200 + ($segment['monthly_fee'] ?? 0), 2);
            $due = round($balance + $charge, 2);
            $minimum = min($due, $segment['monthly_payment']);
            $segment['current_balance'] = round($due - $minimum, 2);
            $interest += $charge;
            $minimumPaid += $minimum;
        }
        unset($segment);

        $unusedMinimum = max(0, round($monthlyPayment - $minimumPaid, 2));
        $extraBudget = 0.0;
        if ($useExtras) {
            $extraBudget = max(0, (float)($loan['extra_monthly'] ?? 0));
            if ($step === 0) $extraBudget += max(0, (float)($loan['lump_sum'] ?? 0));
            $annualMonth = min(12, max(1, (int)($loan['annual_extra_month'] ?? 1)));
            if ((int)$period->format('n') === $annualMonth) {
                $extraBudget += max(0, (float)($loan['annual_extra'] ?? 0));
            }
        }

        $payment = $minimumPaid;
        $extraPaid = 0.0;
        // Pay the base balance first, then use any remainder on plans in stored order.
        foreach ($segments as &$segment) {
            $fromMinimum = min($segment['current_balance'], $unusedMinimum);
            $unusedMinimum = round($unusedMinimum - $fromMinimum, 2);
            $fromExtra = min(round($segment['current_balance'] - $fromMinimum, 2), $extraBudget);
            $extraBudget = round($extraBudget - $fromExtra, 2);
            $segment['current_balance'] = round($segment['current_balance'] - $fromMinimum - $fromExtra, 2);
            $payment += $fromMinimum + $fromExtra;
            $extraPaid += $fromExtra;
        }
        unset($segment);

        $remaining = round(array_sum(array_column($segments, 'current_balance')), 2);
        $principal = round($payment - $interest, 2);
        $interestTotal += $interest;
        $principalTotal += $principal;
        $extraTotal += $extraPaid;
        $negativeAmortization = $negativeAmortization || $remaining >= $startingBalance;
        $rows[] = [
            'payment_number' => $step + 1,
            'period' => $period->format('Y-m'),
            'starting_balance' => $startingBalance,
            'payment' => round($payment, 2),
            'principal' => $principal,
            'interest' => round($interest, 2),
            'extra' => round($extraPaid, 2),
            'ending_balance' => $remaining,
        ];
    }

    return [
        'rows' => $rows,
        'interest_total' => round($interestTotal, 2),
        'principal_total' => round($principalTotal, 2),
        'extra_total' => round($extraTotal, 2),
        'months' => count($rows),
        'payoff_date' => $remaining <= 0.009 && $rows ? $rows[array_key_last($rows)]['period'] . '-01' : null,
        'negative_amortization' => $negativeAmortization,
        'remaining_balance' => $remaining,
    ];
}
