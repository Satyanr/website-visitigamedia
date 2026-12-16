<?php
declare(strict_types=1);
ini_set('display_errors', '0');
// Fixed private sibling. This path never depends on request parameters.
$runtime = dirname(__DIR__) . '/qwords-private/runtime.php';
if (!is_readable($runtime)) {
    http_response_code(503);
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    header('Content-Type: text/plain; charset=utf-8');
    exit('Application temporarily unavailable');
}
require $runtime;
\Visitiga\Qwords\run(__DIR__);
