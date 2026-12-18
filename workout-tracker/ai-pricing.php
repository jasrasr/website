<?php
/* File Name: ai-pricing.php
Author: Jason Lamb (with help from ChatGPT)
Description: Dated illustrative standard text model pricing; no network requests or automatic selection.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
// USD per million uncached input and billed output tokens, short context.
// Sources verified 2026-12-18: https://developers.openai.com/api/docs/pricing
// https://platform.claude.com/docs/en/about-claude/pricing
// https://aistudio.google.com/docs/pricing
// Only exact known IDs, no guessed aliases or inference compatibility promise.
function workout_ai_cost(string $provider,string $id): array {
    $prices=[
        'openai'=>['gpt-6.3-astra'=>[8,40],'gpt-6.2-sol'=>[2,10],'gpt-6.1-terra'=>[1,5],'gpt-6-luna'=>[0.10,0.50],'gpt-4o-mini-2024-07-18'=>[0.15,0.60],'gpt-4.1-mini-2025-04-14'=>[0.40,1.60]],
        'anthropic'=>['claude-fable-5-2'=>[8,40],'claude-opus-5-5'=>[4,20],'claude-sonnet-5-5'=>[2,10],'claude-haiku-5-5'=>[0.10,0.50]],
        'gemini'=>['gemini-4-carbon'=>[4,20],'gemini-4-neon'=>[3,15],'gemini-3.8-flash'=>[0.75,3.75],'gemini-3.1-flash-lite'=>[0.25,1.50]],
    ];
    $p=$prices[$provider][$id]??null;
    if ($p===null) return ['estimated_usd'=>null,'cost_label'=>'Price unknown','pricing_as_of'=>null];
    $cost=round(($p[0]*2000+$p[1]*500)/1000000,6);
    $tier=$cost<0.002?'Low':($cost<0.01?'Medium':'High');
    return ['estimated_usd'=>$cost,'cost_label'=>$tier.' · ~$'.number_format($cost,5,'.','').' / example','pricing_as_of'=>'2026-12-18'];
}
function workout_ai_rank_models(string $provider,array $models): array {
    $out=array_map(static fn(array $m):array=>$m+workout_ai_cost($provider,$m['id']),$models);
    usort($out,static fn(array $a,array $b):int=>($a['estimated_usd']??INF)<=>($b['estimated_usd']??INF)?:strcmp($a['id'],$b['id']));
    return $out;
}
