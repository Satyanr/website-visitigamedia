<?php
declare(strict_types=1);
// Only the fresh loopback database created by test-qwords-mariadb.ps1.
if (PHP_SAPI !== 'cli' || getenv('QWORDS_TEST_MYSQL_DATABASE') !== 'visitiga_release_test') exit(1);
$port = (int) getenv('QWORDS_TEST_MYSQL_PORT');
$db = new PDO("mysql:host=127.0.0.1;port=$port;dbname=migration_003_test;charset=utf8mb4",
    getenv('QWORDS_TEST_MYSQL_USER'), getenv('QWORDS_TEST_MYSQL_PASSWORD'),
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$dir = dirname(__DIR__, 2) . '/server/qwords/database/';
$run = static function (string $sql) use ($db): void {
    $query = $db->query($sql);
    do {
        if ($query->columnCount()) $query->fetchAll();
    } while ($query->nextRowset());
};
$check = static function (bool $ok, string $label): void {
    if (!$ok) throw new RuntimeException($label);
    echo "PASS $label\n";
};
$versions = static fn () => $db->query('SELECT version, applied_at FROM schema_versions ORDER BY version')->fetchAll(PDO::FETCH_KEY_PAIR);
$run(file_get_contents($dir . '001_initial.sql'));
$run(file_get_contents($dir . '002_report_index.sql'));
$sql = file_get_contents($dir . '003_news_slug_aliases.sql');
$before = $versions();
$check(array_keys($before) === [1, 2], 'Baseline 002');
$db->exec('RENAME TABLE news TO news_saved');
$failed = false;
try { $run($sql); } catch (PDOException $e) { $failed = $e->errorInfo[1] === 1005; }
// Simulate a client continuing after the failed CREATE.
$run(substr($sql, strpos($sql, 'SET @migration_003_ok')));
$check($failed && $versions() === $before, 'CREATE failure cannot mark 003');
$db->exec('RENAME TABLE news_saved TO news');
$ddl = strstr($sql, ';', true);
foreach ([
    'no_cascade' => str_replace('ON DELETE CASCADE', 'ON DELETE RESTRICT', $ddl),
    'no_fk' => preg_replace('/,\s+FOREIGN KEY[^\n]+/', '', $ddl),
    'short_slug' => str_replace('VARCHAR(120)', 'VARCHAR(80)', $ddl),
    'prefix_pk' => str_replace('PRIMARY KEY (old_slug)', 'PRIMARY KEY (old_slug(10))', $ddl),
    'unique_news' => str_replace('FOREIGN KEY', 'UNIQUE (news_id), FOREIGN KEY', $ddl),
] as $name=>$invalid) {
    $run($invalid);
    $run($sql);
    $check($versions() === $before, "Reject $name");
    $db->exec("RENAME TABLE news_slug_aliases TO $name");
}
$db->exec("INSERT INTO news (id,slug,title,cover_image,content,author,category,excerpt,seo_title,seo_description,cover_alt,target_keyword)
    VALUES (UUID(),'before-003','Fixture','','Existing content','Editor','News','','','','','')");
$news = static fn () => $db->query('SELECT * FROM news')->fetchAll(PDO::FETCH_ASSOC);
$content = $news();
$run($sql);
$after = $versions();
$check(array_keys($after) === [1,2,3] && array_slice($after,0,2,true) === $before && !empty($after[3]), '002 to 003');
$db->exec("INSERT INTO news_slug_aliases SELECT 'legacy',id FROM news");
sleep(1);
$run($sql);
$check($versions() === $after && $news() === $content
    && $db->query("SELECT news_id FROM news_slug_aliases WHERE old_slug='legacy'")->fetchColumn() === $content[0]['id'],
    'Rerun preserves timestamps, article and alias');
// Reproduce a database installed with the original, unversioned 003.
$db->exec('RENAME TABLE schema_versions TO full_history');
$db->exec('CREATE TABLE schema_versions LIKE full_history');
$db->exec('INSERT INTO schema_versions SELECT * FROM full_history WHERE version IN (1,2)');
$run($sql);
$check(array_keys($versions()) === [1,2,3] && $news() === $content
    && $db->query("SELECT news_id FROM news_slug_aliases WHERE old_slug='legacy'")->fetchColumn() === $content[0]['id'],
    'Backfill missing 003 on populated compatible table');
$db->beginTransaction();
try {
    $db->exec("DELETE FROM news WHERE slug='before-003'");
    $check((int) $db->query('SELECT COUNT(*) FROM news_slug_aliases')->fetchColumn() === 0, 'ON DELETE CASCADE');
} finally { $db->rollBack(); }
$check($news() === $content, 'Synthetic article restored after cascade test');
