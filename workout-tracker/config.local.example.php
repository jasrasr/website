<?php
/* File Name: config.local.example.php
Author: Jason Lamb (with help from ChatGPT)
Description: Safe host-only optional AI configuration template.
Revision: 2.0.0 | Created 2026-10-21 | Modified 2026-12-18
Changelog: 2.0.0 - Explicit shared-key opt-in, fixed provider/model and independent shared limits. */
declare(strict_types=1);
// Copy to config.local.php by removing only '.example'. Never commit actual credentials.
// Personal keys use a separate server-only WORKOUT_AI_MASTER_KEY (Base64 32 random bytes).
return [
    'shared_enabled' => false,
    'provider' => 'openai', // openai, anthropic, gemini; fixed official HTTPS endpoints.
    'model' => 'gpt-6-luna', // Illustrative; confirm availability on your provider account.
    'api_key' => 'REPLACE_WITH_PRIVATE_KEY',
    'request_limits' => [
        'per_minute' => 5,
        'per_day' => 50, // Rolling 24 hours.
        'exempt_user_ids' => [], // Immutable central account IDs only.
    ],
    // Global administrator-funded budget; no account, even super admin, is exempt.
    'shared_request_limits' => ['per_minute'=>10,'per_day'=>100],
];
