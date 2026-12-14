<?php
declare(strict_types=1);

// Copy as qwords-private/config.php beside the packaged config.example.php.
// Supply credentials in that private copy on the hosting account.
$config = require __DIR__ . '/config.example.php';
$config['site_url'] = 'https://visitigamedia.com';
$config['staging'] = false;
$config['db']['name'] = 'visitiga_webcms_prod';

// Activate after validating the canonical HTTPS origin on Qwords.
$config['https_verified'] = false;
// Keep this JSON in qwords-private and validate it against the final artifact first.
$config['migration_routes'] = json_decode(
    file_get_contents(__DIR__ . '/wordpress-redirects.json'),
    true,
    32,
    JSON_THROW_ON_ERROR
);

return $config;
