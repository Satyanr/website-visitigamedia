<?php
declare(strict_types=1);
require __DIR__ . '/private-cli.php';
try {
    $mode = $argv[1] ?? '--dry-run';
    if (!in_array($mode, ['--dry-run','--apply','--rollback'],true)) throw new RuntimeException('Invalid mode.');
    $pdo = \Visitiga\Qwords\db(private_cli_config($argv[2] ?? dirname(__DIR__) . '/config.php'));
    $tables = $pdo->query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('news','news_slug_aliases','news_slug_aliases_archive')")->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('news',$tables,true)) throw new RuntimeException('Missing news table.');
    $active = in_array('news_slug_aliases',$tables,true);
    $archive = in_array('news_slug_aliases_archive',$tables,true);
    if ($active && $archive) throw new RuntimeException('Both alias tables exist. Review before continuing.');
    $apply = $archive ? 'RENAME TABLE news_slug_aliases_archive TO news_slug_aliases' : file_get_contents(dirname(__DIR__) . '/database/003_news_slug_aliases.sql');
    $rollback = 'RENAME TABLE news_slug_aliases TO news_slug_aliases_archive';
    if ($mode === '--dry-run') {
        echo $active ? "Alias table installed.\n" : "Pending SQL\n" . $apply . "\n";
        echo "Rollback preserves alias rows\n$rollback\n";
    } elseif ($mode === '--apply' && !$active) { $pdo->exec($apply); echo "Installed.\n"; }
    elseif ($mode === '--rollback' && $active) { $pdo->exec($rollback); echo "Archived.\n"; }
    else echo "Already in requested state.\n";
} catch (Throwable $error) { fwrite(STDERR,"Migration failed. Inspect the private database configuration and alias table state.\n"); exit(1); }
