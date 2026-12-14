<?php
declare(strict_types=1);
use function Visitiga\Qwords\{db, iso_db_date, json_encode_safe, media_file, media_id, media_info, schemas, validated_record};
require dirname(__DIR__) . '/server/qwords/tools/private-cli.php';

function json_file(string $file): array {
    return json_decode(file_get_contents($file),true,32,JSON_THROW_ON_ERROR);
}
function quoted(mixed $v): string {
    if ($v === null) return 'NULL';
    if (is_int($v)) return (string)$v;
    return $v === '' ? "''" : 'CONVERT(0x'.bin2hex((string)$v).' USING utf8mb4)';
}
function tuple(array $values): string {
    return '(' . implode(',',array_map('quoted',$values)) . ')';
}
function inserts(string $table,array $rows): string {
    return $rows ? "INSERT INTO $table (" . implode(',',array_keys($rows[0])) . ') VALUES '
        . implode(",\n",array_map('tuple',$rows)) . ";\n" : '';
}
function guard(array $tables,string $featured): string {
    $clauses = ['(SELECT BINARY featured_portfolio_ids FROM homepage_content WHERE id=1)=' . quoted($featured)];
    foreach ($tables as $table=>$rows) {
        $all = [];
        foreach ($rows as $row) {
            $fields = [];
            foreach ($row as $name=>$value) $fields[] = "BINARY $name <=> BINARY " . quoted($value);
            $all[] = '(' . implode(' AND ',$fields) . ')';
        }
        $count = count($rows);
        $where = $all ? implode(' OR ',$all) : '0';
        $clauses[] = "(SELECT COUNT(*) FROM $table)=$count AND (SELECT COUNT(*) FROM $table WHERE $where)=$count";
    }
    return implode("\nAND ",$clauses);
}
function changes(array $from,array $to,string $featured,string $media): string {
    $news = tuple(array_column($from['news'],'id'));
    $projects = tuple(array_column($from['portfolios'],'id'));
    $sql = "IF EXISTS (SELECT 1 FROM news_comments WHERE news_id IN $news) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Review linked comments'; END IF;\n";
    foreach (['service_landing_portfolios','portfolio_slug_aliases'] as $table) $sql .= "DELETE FROM $table WHERE portfolio_id IN $projects;\n";
    $sql .= "DELETE FROM news WHERE id IN $news;\nDELETE FROM portfolios WHERE id IN $projects;\n";
    foreach ($to as $table=>$rows) $sql .= inserts($table,$rows);
    return $sql . 'UPDATE homepage_content SET featured_portfolio_ids=' . quoted($featured) . ", updated_at=updated_at WHERE id=1;\n$media";
}
function block(string $before,string $after,string $changes): string {
    return "BEGIN NOT ATOMIC\nDECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;\nSTART TRANSACTION;\n"
        . "IF $before THEN\n$changes\nELSEIF NOT ($after) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Target differs from both reviewed states'; END IF;\nCOMMIT;\nEND";
}

try {
    [$script,$mode,$work,$baselinePath,$configPath] = array_pad($argv,5,'');
    if (!in_array($mode,['--dry-run','--apply','--replay','--rollback'],true) || !$configPath) {
        throw new RuntimeException('Usage: wordpress-load.php --dry-run|--apply|--replay|--rollback WORK DUMMY_SNAPSHOT PRIVATE_LOCAL_CONFIG');
    }
    $work = realpath($work);
    $config = private_cli_config($configPath);
    if (($config['db']['host'] ?? '') !== '127.0.0.1' || !str_ends_with($config['db']['name'] ?? '', '_target_test')) throw new RuntimeException('CLI requires isolated loopback CMS.');
    $pdo = db($config);
    if (in_array($mode,['--rollback','--replay'],true)) {
        $file = $mode === '--replay' ? 'apply' : 'rollback';
        $sql = file_get_contents("$work/$file.sql");
        if (!preg_match('~DELIMITER \$\$\R(.+)\$\$\RDELIMITER ;~s',$sql,$match)) throw new RuntimeException('Missing generated patch.');
        $pdo->exec($match[1]);
        echo "$mode OK\n";
        exit;
    }
    $plan = json_file("$work/migration.json");
    $baseline = json_file($baselinePath)['tables'];
    $before = $after = [];
    foreach (['news','portfolios'] as $table) {
        $before[$table] = $pdo->query("SELECT * FROM $table ORDER BY id")->fetchAll();
        $approved = array_column($baseline[$table],null,'id');
        if (!$approved || count($before[$table]) !== count($approved)) throw new RuntimeException("Unexpected rows in $table");
        foreach ($before[$table] as $row) {
            $expected = $approved[$row['id']] ?? [];
            if ($row['slug'] !== ($expected['slug'] ?? null) || $row['title'] !== ($expected['title'] ?? null)
                || $row['updated_at'] !== iso_db_date($expected['updated_at'] ?? null)) throw new RuntimeException("Unapproved row in $table");
        }
        $fields = schemas()[$table];
        $after[$table] = [];
        foreach ($plan['tables'][$table] as $row) {
            if (array_diff_key($row,$fields) || array_diff_key($fields,$row)) throw new RuntimeException("Invalid fields in $table");
            $valid = validated_record(array_replace($fields,$row),$fields);
            if (preg_match('~wp-content/uploads|staging\.visitigamedia\.com~i',json_encode_safe($valid))) throw new RuntimeException('Residual WordPress or staging dependency.');
            $after[$table][] = $valid;
        }
        if (!$after[$table] || count(array_unique(array_column($after[$table],'slug'))) !== count($after[$table])
            || count(array_unique(array_column($after[$table],'id'))) !== count($after[$table])) throw new RuntimeException("Missing or duplicate $table rows");
    }
    $source = array_column(json_file("$work/source-inventory.json"),null,'wp_id');
    $oldSlugs = array_column($before['portfolios'],'slug','id');
    $newSlugs = array_column($after['portfolios'],'slug','id');
    $replacements = array_column($after['portfolios'],'id','slug');
    foreach (json_file(dirname(__DIR__) . '/docs/wordpress-dummy-portfolio-crosswalk.json') as $slug => $wpId) {
        if (($source[$wpId]['type'] ?? '') !== 'dt_portfolio') throw new RuntimeException('Portfolio crosswalk references an absent source project.');
        $replacements[$slug] = $source[$wpId]['id'];
    }
    $relink = static fn ($id) => $replacements[$oldSlugs[$id] ?? ''] ?? throw new RuntimeException('Unresolved portfolio reference: '.($oldSlugs[$id] ?? $id));
    $before['service_landing_portfolios'] = $pdo->query('SELECT service_slug,portfolio_id,position FROM service_landing_portfolios ORDER BY service_slug,position')->fetchAll();
    $after['service_landing_portfolios'] = array_map(static function ($row) use ($relink) {
        $row['portfolio_id'] = $relink($row['portfolio_id']);
        return $row;
    },$before['service_landing_portfolios']);
    $before['portfolio_slug_aliases'] = $pdo->query('SELECT old_slug,portfolio_id FROM portfolio_slug_aliases ORDER BY old_slug')->fetchAll();
    $aliases = [];
    foreach ($before['portfolio_slug_aliases'] as $row) $aliases[$row['old_slug']] = $relink($row['portfolio_id']);
    foreach ($oldSlugs as $slug) if (isset($replacements[$slug])) $aliases[$slug] = $replacements[$slug];
    $after['portfolio_slug_aliases'] = [];
    foreach ($aliases as $slug=>$id) {
        if (!in_array($slug,$newSlugs,true)) $after['portfolio_slug_aliases'][] = ['old_slug'=>$slug,'portfolio_id'=>$id];
        elseif ($newSlugs[$id] !== $slug) throw new RuntimeException('Conflicting project alias.');
    }
    $oldFeatured = $pdo->query('SELECT featured_portfolio_ids FROM homepage_content WHERE id=1')->fetchColumn();
    $newFeatured = json_encode_safe(array_map($relink,json_decode($oldFeatured,true,16,JSON_THROW_ON_ERROR)));
    if (!is_dir("$work/storage")) mkdir("$work/storage",0700);
    $media = $files = [];
    foreach ($plan['media'] as $entry) {
        $id = media_id($entry['target']);
        $input = "$work/files/" . basename($entry['file']);
        if (!is_file($input) || is_link($input) || isset($files[$id])) throw new RuntimeException('Invalid media location.');
        $info = media_info($input,$id,(int)($config['media_file_bytes'] ?? 2097152));
        if ($info['sha256'] !== $entry['sha256'] || $info['bytes'] !== $entry['bytes'] || $info['mime'] !== $entry['mime']) throw new RuntimeException('Media verification failed.');
        $filename = hash('sha256',$id);
        if (!copy($input,"$work/storage/$filename")) throw new RuntimeException('Could not prepare media package.');
        $media[] = ['path'=>$id,'visibility'=>'public'] + $info;
        $files[$id] = ["$work/storage/$filename",media_file($config,$id,false)];
    }
    if (!$media) throw new RuntimeException('Expected verified media.');
    $paths = tuple(array_column($media,'path'));
    $old = guard($before,$oldFeatured) . "\nAND (SELECT COUNT(*) FROM site_media WHERE path IN $paths)=0";
    $new = guard($after,$newFeatured);
    foreach ($media as $row) $new .= "\nAND (SELECT COUNT(*) FROM site_media WHERE path=" . quoted($row['path'])
        . " AND visibility='public' AND sha256=" . quoted($row['sha256']) . ' AND bytes=' . $row['bytes'] . ')=1';
    $apply = block($old,$new,changes($before,$after,$newFeatured,inserts('site_media',$media)));
    $rollback = block($new,$old,changes($after,$before,$oldFeatured,"DELETE FROM site_media WHERE path IN $paths;"));
    foreach (['apply'=>$apply,'rollback'=>$rollback] as $name=>$sql) {
        file_put_contents("$work/$name.sql","SET NAMES utf8mb4;\nSET time_zone='+00:00';\nDELIMITER $$\n$sql" . "$$\nDELIMITER ;\n");
    }
    file_put_contents("$work/relationship-review.json",json_encode_safe([
        'service_before'=>$before['service_landing_portfolios'],'service_after'=>$after['service_landing_portfolios'],
        'homepage_before'=>json_decode($oldFeatured,true),'homepage_after'=>json_decode($newFeatured,true),'aliases'=>$after['portfolio_slug_aliases'],
    ]));
    if ($mode === '--apply') {
        $created = [];
        try {
            foreach ($files as [$file,$destination]) {
                if (file_exists($destination)) throw new RuntimeException('Existing file collides with migration path.');
                $temporary = "$destination.upload-" . bin2hex(random_bytes(8));
                if (!copy($file,$temporary) || !rename($temporary,$destination)) {
                    @unlink($temporary);
                    throw new RuntimeException('Media copy failed.');
                }
                $created[] = $destination;
            }
            $pdo->exec($apply);
        } catch (Throwable $error) {
            foreach ($created as $file) @unlink($file);
            throw $error;
        }
        if (!(int)$pdo->query("SELECT ($new)")->fetchColumn()) throw new RuntimeException('Post-import verification failed.');
    }
    echo json_encode_safe(['mode'=>$mode,'news'=>count($after['news']),'portfolios'=>count($after['portfolios']),
        'media'=>count($media),'service_links'=>count($after['service_landing_portfolios']),
        'homepage_links'=>count(json_decode($newFeatured,true))]) . PHP_EOL;
} catch (Throwable $error) {
    fwrite(STDERR, ($error instanceof PDOException ? 'Database operation failed: '.$error->getCode() : $error->getMessage()) . PHP_EOL);
    exit(1);
}
