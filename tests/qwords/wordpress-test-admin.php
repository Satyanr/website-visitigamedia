<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/server/qwords/tools/private-cli.php';
$config = private_cli_config($argv[1]);
if (($config['db']['host'] ?? '') !== '127.0.0.1' || !str_ends_with($config['db']['name'] ?? '', '_target_test')) exit(1);
$id = \Visitiga\Qwords\uuid();
$email = "$id@example.test";
$password = bin2hex(random_bytes(24));
\Visitiga\Qwords\insert_values(\Visitiga\Qwords\db($config),'admin_users',[
    'id'=>$id,'email'=>$email,'password_hash'=>password_hash($password,PASSWORD_DEFAULT),'role'=>'admin',
]);
echo \Visitiga\Qwords\json_encode_safe(compact('email','password'));
