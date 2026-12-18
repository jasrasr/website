<?php
/* File Name: membership.php
Author: Jason Lamb (with help from ChatGPT)
Description: Validate private membership settings and corrected payment dates.
Revision: 1.0.0 | Created/modified 2026-12-17 */
declare(strict_types=1);

function workout_membership_date(mixed $value): string {
    if (!is_string($value) || !preg_match('/^20\d{2}-\d{2}-\d{2}$/D',$value)) {
        throw new InvalidArgumentException('Enter a valid date (2000–2099).');
    }
    $date=DateTimeImmutable::createFromFormat('!Y-m-d',$value,new DateTimeZone('UTC'));
    if (!$date || $date->format('Y-m-d')!==$value) throw new InvalidArgumentException('Invalid calendar date.');
    return $value;
}

function workout_membership_int(mixed $value,int $min,int $max): int {
    if (!is_int($value) || $value<$min || $value>$max) throw new InvalidArgumentException('Check the membership amount or billing day.');
    return $value;
}

function workout_membership_due(string $month,int $day): string {
    $date=new DateTimeImmutable($month.'-01',new DateTimeZone('UTC'));
    return $month.'-'.str_pad((string)min($day,(int)$date->format('t')),2,'0',STR_PAD_LEFT);
}

function workout_validate_membership(array $input): array {
    $start=workout_membership_date($input['start_date']??null);
    $first=$input['first_month']??null;
    $next=(new DateTimeImmutable(substr($start,0,7).'-01'))->modify('+1 month')->format('Y-m');
    if (!is_string($first) || $first!==$next || !preg_match('/^20\d{2}-(0[1-9]|1[0-2])$/D',$first)) {
        throw new InvalidArgumentException('First recurring month must follow the registration month.');
    }
    $day=workout_membership_int($input['billing_day']??null,1,31);
    $initial=workout_membership_int($input['initial_cents']??null,0,10000000);
    $monthly=workout_membership_int($input['monthly_cents']??null,0,10000000);
    $end=$input['end_date']??null;
    if ($end!==null && $end!=='') {
        $end=workout_membership_date($end);
        if ($end<=$start) throw new InvalidArgumentException('Membership end must follow registration.');
    } else $end=null;
    $group=$input['legacy_grouping']??'session';
    if (!in_array($group,['date','session'],true)) throw new InvalidArgumentException('Choose a historical grouping method.');
    $raw=$input['corrections']??[];
    if (!is_array($raw)||!array_is_list($raw)||count($raw)>1200) throw new InvalidArgumentException('Invalid payment correction list.');
    $corrections=[];
    foreach ($raw as $row) {
        if (!is_array($row)) throw new InvalidArgumentException('Invalid payment correction.');
        $month=$row['month']??null;
        if (!is_string($month)||!preg_match('/^20\d{2}-(0[1-9]|1[0-2])$/D',$month)||$month<$first||isset($corrections[$month])) {
            throw new InvalidArgumentException('Each recurring month can have only one correction.');
        }
        $date=workout_membership_date($row['date']??null);
        $due=new DateTimeImmutable(workout_membership_due($month,$day));
        if ($date<$due->modify('-31 days')->format('Y-m-d')||$date>$due->modify('+31 days')->format('Y-m-d')||($end!==null&&$date>=$end)) {
            throw new InvalidArgumentException('Payment date must be within 31 days of its scheduled date and before membership ends.');
        }
        $confirmed=$row['confirmed']??true;
        if (!is_bool($confirmed)) throw new InvalidArgumentException('Invalid payment status.');
        $corrections[$month]=['month'=>$month,'date'=>$date,'cents'=>workout_membership_int($row['cents']??null,0,10000000),'confirmed'=>$confirmed];
    }
    ksort($corrections);
    $prior=$start;
    // Check every nominal month, including uncorrected neighbors.
    $cursor=new DateTimeImmutable($first.'-01');
    for (; $cursor->format('Y')<'2100'; $cursor=$cursor->modify('+1 month')) {
        $month=$cursor->format('Y-m');
        $date=$corrections[$month]['date']??workout_membership_due($month,$day);
        if ($end!==null&&$date>=$end) {
            foreach ($corrections as $key=>$unused) if ($key>=$month) throw new InvalidArgumentException('Corrections cannot follow the end of recurring billing.');
            break;
        }
        if ($date<=$prior) throw new InvalidArgumentException('Payment dates must be in billing order, without duplicate dates.');
        $prior=$date;
    }
    return ['start_date'=>$start,'first_month'=>$first,'billing_day'=>$day,'initial_cents'=>$initial,
        'monthly_cents'=>$monthly,'end_date'=>$end,'legacy_grouping'=>$group,'corrections'=>array_values($corrections)];
}

function workout_membership_read(string $path): ?array {
    $records=\Jasr\Framework\JsonStore::read($path)['records'];
    if ($records===[]) return null;
    if (count($records)!==1||!isset($records[0])||!is_array($records[0])) throw new RuntimeException('Invalid membership storage.');
    return workout_validate_membership($records[0]);
}
function workout_membership_revision(?array $membership): string {
    return hash('sha256',json_encode($membership,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES));
}
function workout_membership_save(string $path,array $input,string $revision): array {
    $new=workout_validate_membership($input);
    \Jasr\Framework\JsonStore::update($path,static function(array $records) use ($new,$revision):array {
        if ($records!==[]&&(count($records)!==1||!isset($records[0])||!is_array($records[0]))) throw new RuntimeException('Invalid membership storage.');
        $old=$records===[]?null:workout_validate_membership($records[0]);
        if (!hash_equals(workout_membership_revision($old),$revision)) throw new WorkoutEditConflict('Membership changed elsewhere. Reload before saving.');
        return [$new];
    });
    return $new;
}
