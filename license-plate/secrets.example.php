<?php
// Copy this file to secrets.php and fill in one or both keys.
// secrets.php is ignored by git.
const OPENAI_API_KEY = '';
const OCRSPACE_API_KEY = '';
// Required for any delete. Generate with:
//   php -r "echo password_hash(readline('Password: '), PASSWORD_DEFAULT), PHP_EOL;"
// Keep single quotes so the $ characters in the hash are not interpolated.
const DELETE_PASSWORD_HASH = '';
