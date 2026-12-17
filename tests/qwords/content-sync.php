<?php
declare(strict_types=1);
namespace Visitiga\Qwords;

require dirname(__DIR__,2) . '/server/qwords/runtime.php';
if (PHP_SAPI !== 'cli' || getenv('QWORDS_TEST_MYSQL_DATABASE') !== 'visitiga_release_test') exit(1);
$dir = dirname(__DIR__,2) . '/.qwords-test/content-sync-' . uuid();
mkdir("$dir/media",0700,true);
mkdir("$dir/target",0700);
file_put_contents("$dir/config.php", <<<'PHP'
<?php
return ['data_path'=>__DIR__,'media_path'=>__DIR__.'/target','db'=>[
    'host'=>'127.0.0.1','port'=>(int)getenv('QWORDS_TEST_MYSQL_PORT'),'name'=>'content_sync_test',
    'user'=>getenv('QWORDS_TEST_MYSQL_USER'),'password'=>getenv('QWORDS_TEST_MYSQL_PASSWORD')]];
PHP);
$db = db(require "$dir/config.php");
$check = static function (bool $ok,string $test): void {
    if (!$ok) throw new \RuntimeException($test);
    echo "PASS sync $test\n";
};
$run = static function (string $mode, string $hash='', int $status=0) use ($dir): array {
    $process = proc_open([PHP_BINARY,dirname(__DIR__,2).'/server/qwords/tools/content-sync.php',$mode,
        "$dir/config.php","$dir/bundle.json","$dir/approval.json",$hash],[1=>['pipe','w'],2=>['pipe','w']],$pipes);
    $json = stream_get_contents($pipes[1]);
    $error = stream_get_contents($pipes[2]);
    fclose($pipes[1]); fclose($pipes[2]);
    if (proc_close($process) !== $status) throw new \RuntimeException("Unexpected $mode result $error");
    return $json ? json_decode($json,true,64,JSON_THROW_ON_ERROR) : [];
};
$path = 'imported/'.uuid().'.png';
$bytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
$file = hash('sha256',$path);
file_put_contents("$dir/media/$file",$bytes);
$at = '2026-01-01T00:00:00.000000Z';
$article = ['id'=>uuid(),'slug'=>'published','title'=>'Published','content'=>'<p>Article</p>','author'=>'A',
    'category'=>'News','excerpt'=>'','cover_image'=>'/media/'.$path,'seo_title'=>'','seo_description'=>'',
    'cover_alt'=>'','target_keyword'=>'','published_at'=>$at,'created_at'=>$at,'updated_at'=>$at,'content_id'=>null,'content_en'=>null];
$draft = ['id'=>uuid(),'slug'=>'draft','title'=>'Draft','content'=>'<p>Hidden</p>','published_at'=>null]+$article;
$project = ['id'=>uuid(),'slug'=>'project','title'=>'Project','image_url'=>'/media/'.$path,'client'=>'A',
    'project_date'=>null,'category'=>'Test','description'=>'Project','overview'=>'<p>Project</p>',
    'seo_title'=>'','seo_description'=>'','content_id'=>null,'content_en'=>null,'created_at'=>$at,'updated_at'=>$at];
$bundle = ['news'=>[$article,$draft],'portfolios'=>[$project],
    'media'=>[$path=>media_info("$dir/media/$file",$path,2097152)]];
file_put_contents("$dir/bundle.json",json_encode_safe($bundle));
$selection = ['sha256'=>hash_file('sha256',"$dir/bundle.json"),'approved'=>false,'database'=>'content_sync_test',
    'ids'=>[$article['id'],$draft['id'],$project['id']]];
file_put_contents("$dir/approval.json",json_encode_safe($selection));
$plan = $run('--dry-run');
$check(count($plan['diff'])===3 && !file_exists("$dir/target/$file") && !$db->query('SELECT COUNT(*) FROM news')->fetchColumn(),'read-only dry-run');
$run('--stage-media',$plan['plan_sha256'],1);
$check(!file_exists("$dir/target/$file"),'unapproved staging blocked');
$selection['approved']=true;
file_put_contents("$dir/approval.json",json_encode_safe($selection));
$run('--stage-media',$plan['plan_sha256']);
$check(file_get_contents("$dir/target/$file")===$bytes,'verified exclusive media staging');
$run('--apply',$plan['plan_sha256'],1);
$ready = $run('--dry-run');
$db->exec("CREATE TRIGGER fail_draft BEFORE INSERT ON news FOR EACH ROW BEGIN IF NEW.slug='draft' AND @allow_sync IS NULL AND (SELECT COUNT(*) FROM admin_users)=0 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test failure'; END IF; END");
$run('--apply',$ready['plan_sha256'],1);
$check(!$db->query('SELECT COUNT(*) FROM news')->fetchColumn() && !$db->query('SELECT COUNT(*) FROM site_media')->fetchColumn(),'rollback includes media metadata');
insert_values($db,'admin_users',['id'=>uuid(),'email'=>'example@example.test','role'=>'disabled','password_hash'=>'disabled']);
$run('--apply',$ready['plan_sha256']);
$again = $run('--apply',$ready['plan_sha256']);
$check(array_column($again['diff'],'action')===['UNCHANGED','UNCHANGED','UNCHANGED'],'idempotent replay');
$public = export_content($db)['tables'];
$check(array_column($public['news'],'id')===[$article['id']] && count($public['portfolios'])===1
    && $db->query('SELECT COUNT(*) FROM news WHERE published_at IS NULL')->fetchColumn()===1,'published, draft and portfolio');
insert_values($db,'news_slug_aliases',['old_slug'=>'protected-alias','news_id'=>$article['id']]);
foreach (['slug'=>'draft','title'=>'Draft','alias'=>'protected-alias','id'=>$draft['id']] as $case=>$value) {
    $extra = ['id'=>uuid(),'slug'=>'unique','content'=>'<p>Unique</p>','title'=>'Unique']+$article;
    $extra[$case==='alias'?'slug':$case]=$value;
    $bundle['news']=[$extra];
    $selection['ids']=[$extra['id']];
    file_put_contents("$dir/bundle.json",json_encode_safe($bundle));
    $selection['sha256']=hash_file('sha256',"$dir/bundle.json");
    file_put_contents("$dir/approval.json",json_encode_safe($selection));
    $conflict=$run('--dry-run','',2);
    $check($conflict['diff'][0]['action']==='CONFLICT',"reject $case collision");
}
file_put_contents("$dir/bundle.json"," \n",FILE_APPEND);
$run('--dry-run','',1);
$check($db->query('SELECT COUNT(*) FROM news')->fetchColumn()===2,'reject modified package');

