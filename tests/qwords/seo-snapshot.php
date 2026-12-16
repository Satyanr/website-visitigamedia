<?php
// Optional offline acceptance against a freshly initialized loopback fixture and public export.
declare(strict_types=1);
require dirname(__DIR__, 2) . '/server/qwords/runtime.php';
use function Visitiga\Qwords\{db,detail_languages,handle,insert_values,media_id,schemas,validated_record};
$config = require $argv[1];
if ($config['db']['host'] !== '127.0.0.1' || !str_ends_with($config['db']['name'], '_test')) throw new RuntimeException('Dedicated loopback test database required');
$tables = json_decode(file_get_contents($argv[2]),true,64,JSON_THROW_ON_ERROR)['tables'];
$media = json_decode(file_get_contents($argv[3] . '/media-manifest.json'),true,32,JSON_THROW_ON_ERROR)['files'];
$root = realpath($argv[4]);
$build = json_decode(file_get_contents($argv[5]),true,32,JSON_THROW_ON_ERROR);
$site = 'https://visitigamedia.com';
$build['site_url'] = $site; $build['staging'] = false;
$config['site_url'] = $site; $config['staging'] = false;
$config['data_path'] = realpath($argv[3]); $config['media_path'] = realpath($argv[3] . '/storage');
$config['migration_routes'] = json_decode(file_get_contents('docs/wordpress-redirects.json'),true,32,JSON_THROW_ON_ERROR);
$pdo = db($config);
$config['_connection'] = static fn() => $pdo;
$config['_public_root'] = $root;
$pdo->beginTransaction();
function check(bool $ok, string $message): void { if (!$ok) throw new RuntimeException($message); }
try {
    foreach (['news','portfolios'] as $table) foreach ($tables[$table] as $row) {
        insert_values($pdo,$table,validated_record($row,schemas()[$table]));
    }
    foreach ($media as $file) {
        $path = media_id($file['target']);
        $disk = $config['media_path'] . '/' . hash('sha256',$path);
        check(is_file($disk) && hash_file('sha256',$disk) === $file['sha256'], 'Missing or changed media ' . $path);
        insert_values($pdo,'site_media',['path'=>$path,'visibility'=>'public','sha256'=>$file['sha256'],'mime'=>$file['mime'],'bytes'=>$file['bytes']]);
    }
    $shell = '<html><head><meta charset="utf-8"></head><body><div id="root"></div></body></html>';
    $call = static fn($uri,$method) => handle(['uri'=>$uri,'method'=>$method],$config,$build,$shell,$root,static fn()=>throw new RuntimeException('Unexpected network access'));
    $xml = $call('/sitemap.xml','GET');
    check($xml['status'] === 200,'Sitemap unavailable');
    $details = 0;
    foreach (['news'=>'news','portfolios'=>'portfolio'] as $table=>$kind) foreach ($tables[$table] as $row) foreach (['en','id'] as $requested) {
        $languages = detail_languages($row);
        $language = in_array($requested,$languages,true) ? $requested : $languages[0];
        $path = '/' . $requested . '/' . $kind . '/' . $row['slug'] . '/';
        $response = $call($path,'GET');
        check($response['status'] === 200,$path);
        $doc = new DOMDocument(); @$doc->loadHTML($response['body']); $x = new DOMXPath($doc);
        check(trim($x->evaluate('string(//meta[@name="description"]/@content)')) !== '', $path . ' empty description');
        check($x->evaluate('count(//head/title)') === 1.0 && $x->evaluate('count(//link[@rel="canonical"])') === 1.0,$path . ' head');
        check($x->evaluate('string(//link[@rel="canonical"]/@href)') === $site . '/' . $language . '/' . $kind . '/' . $row['slug'] . '/', $path . ' canonical');
        check(str_contains($xml['body'],'<loc>' . $site . $path . '</loc>') === ($language === $requested),$path . ' sitemap');
        check($x->evaluate('string(//meta[@name="robots"]/@content)') === ($language === $requested ? 'index, follow' : 'noindex, follow'),$path . ' robots');
        json_decode($x->evaluate('string(//script[@type="application/ld+json"])'),true,32,JSON_THROW_ON_ERROR);
        $details++;
    }
    foreach ($config['migration_routes'] as $map) foreach (['HEAD','GET'] as $method) {
        $r = $call($map['source'],$method);
        check($r['status'] === 301 && $r['headers']['Location'] === $map['target'],$method . ' ' . $map['source']);
        $target = $r['headers']['Location'];
        if (preg_match('~\.(?:webp|jpe?g|png|pdf)$~i',$target) && !str_starts_with($target,'/media/')) {
            check(is_file($root . rawurldecode($target)), $target);
        } else check($call($target,$method)['status'] === 200,$target);
    }
    printf("Verified %d detail responses, %d redirect mappings (GET/HEAD), %d media hashes.\n",$details,count($config['migration_routes']),count($media));
} finally { $pdo->rollBack(); }
