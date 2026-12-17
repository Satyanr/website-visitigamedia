<?php
declare(strict_types=1);
namespace Visitiga\Qwords;

use PDO;
use RuntimeException;
use Throwable;

require __DIR__ . '/private-cli.php';

// Separate from the legacy importer: only explicitly selected new detail records.
// No updates, alias reclamation, relation rewrites or implicit publication.
function sync_require(bool $ok, string $reason): void
{
    if (!$ok) throw new RuntimeException($reason);
}

function sync_hash(array $row): string
{
    ksort($row);
    return hash('sha256', json_encode_safe($row));
}

function sync_media_refs(array $row): array
{
    $refs = [];
    array_walk_recursive($row, static function ($value, $field) use (&$refs) {
        if (!is_string($value)) return;
        sync_require(!preg_match('~staging\.visitigamedia\.com|/wp-content/|/api/admin/files/~i', $value), 'Invalid origin or private reference');
        $urls = in_array($field, ['image_url','cover_image'], true) && $value !== '' ? [$value] : [];
        preg_match_all('~\b(?:src|poster)\s*=\s*["\']([^"\']+)~i', $value, $matches);
        foreach (array_merge($urls, $matches[1]) as $url) {
            sync_require(str_starts_with($url, '/media/imported/'), 'Unverified embedded media');
            $refs[media_id(substr($url, 7))] = true;
        }
        preg_match_all('~(?:^|["\'])/media/([^"\'\s<>]+)~', $value, $matches);
        foreach ($matches[1] as $path) $refs[media_id($path)] = true;
    });
    return array_keys($refs);
}

function sync_plan(PDO $db, array $config, array $bundle, array $approval, string $source): array
{
    sync_require($db->query('SELECT version FROM schema_versions ORDER BY version')->fetchAll(PDO::FETCH_COLUMN) === [1,2,3], 'Schema must be 003');
    sync_require((int)$db->query("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()
        AND TABLE_NAME IN ('news','portfolios','site_media','news_slug_aliases','portfolio_slug_aliases','app_locks') AND ENGINE='InnoDB'")->fetchColumn() === 6
        && (int)$db->query('SELECT @@foreign_key_checks')->fetchColumn() === 1, 'InnoDB and FK checks required');
    $selected = $approval['ids'];
    sync_require(is_array($selected) && array_is_list($selected) && count(array_unique($selected)) === count($selected), 'Invalid selection');
    $rows = $files = $diff = $seen = $conflicts = [];
    // Existing WordPress attachment URLs may require media even when the
    // corresponding article or project is deliberately held for review.
    $attachments = $approval['redirect_media'] ?? [];
    sync_require(is_array($attachments) && array_is_list($attachments), 'Invalid media selection');
    foreach ($attachments as $path) {
        sync_require(is_string($path) && str_starts_with($path,'imported/') && !array_key_exists($path,$files)
            && in_array($path,$bundle['redirect_media'] ?? [],true), 'Unknown or duplicate redirect media');
        $files[media_id($path)] = null;
    }
    foreach (['news','portfolios'] as $table) {
        $fields = schemas()[$table];
        $aliases = $table === 'news' ? 'news_slug_aliases' : 'portfolio_slug_aliases';
        foreach ($bundle[$table] as $item) {
            $id = $item['id'];
            sync_require(!isset($seen[$id]), 'Duplicate ID in package');
            $seen[$id] = true;
            if (!in_array($id, $selected, true)) continue;
            sync_require(!array_diff_key($fields, $item), 'Incomplete row');
            $row = validated_record($item, $fields);
            sync_require(sync_hash(decoded_row($row, $fields)) === sync_hash($item), "Validation changes $id");
            $slug = $row['slug'];
            $body = $table === 'news' ? 'content' : 'overview';
            sync_require(trim($row['title']) !== '' && ($table !== 'news' || trim($row['content']) !== ''), 'Empty title or article');
            $stored = sql($db, "SELECT * FROM $table WHERE id=?", [$id])->fetch();
            $alias = sql($db, "SELECT old_slug FROM $aliases WHERE old_slug=?", [$slug])->fetchColumn();
            $collision = sql($db, "SELECT id FROM $table WHERE id<>? AND (slug=? OR title=? OR (TRIM($body)<>'' AND BINARY $body=?)) LIMIT 1",
                [$id,$slug,$row['title'],$row[$body]])->fetchColumn();
            $keys = [$table.'/slug/'.$slug, $table.'/title/'.mb_strtolower(trim($row['title']))];
            if (trim($row[$body]) !== '') $keys[] = $table.'/body/'.hash('sha256',$row[$body]);
            foreach ($keys as $key) {
                sync_require(!isset($seen[$key]), 'Duplicate slug, title or body in selection');
                $seen[$key] = true;
            }
            $before = $stored ? sync_hash(decoded_row($stored, $fields)) : null;
            $after = sync_hash($item);
            $action = $alias || $collision || ($stored && $before !== $after) ? 'CONFLICT' : ($stored ? 'UNCHANGED' : 'INSERT');
            if ($action === 'CONFLICT') $conflicts[] = $id;
            $refs = sync_media_refs($item);
            $diff[] = compact('table','id','slug','before','after','action','alias','collision','refs');
            if ($action === 'INSERT') $rows[] = [$table,$row];
            foreach ($refs as $path) $files[$path] = null;
        }
    }
    sync_require(!array_diff($selected, array_keys($seen)) && count($diff) === count($selected), 'Unknown or held ID');
    $total = $db->query('SELECT COUNT(*) AS n, COALESCE(SUM(bytes),0) AS size FROM site_media')->fetch();
    foreach (array_keys($files) as $path) {
        $expected = $bundle['media'][$path] ?? null;
        sync_require(is_array($expected), "Missing manifest entry $path");
        $src = $source . DIRECTORY_SEPARATOR . hash('sha256', $path);
        $dest = media_file($config, $path, false);
        sync_require(is_file($src) && !is_link($src), "Missing source file $path");
        $info = media_info($src, $path, min(2097152,(int)($config['media_file_bytes'] ?? 2097152)));
        sync_require(sync_hash($info) === sync_hash($expected), "Media integrity mismatch $path");
        $existing = sql($db,'SELECT mime,bytes,sha256,visibility FROM site_media WHERE path=?',[$path])->fetch();
        $present = file_exists($dest);
        $bad = is_link($dest) || ($present && (!is_file($dest) || hash_file('sha256',$dest) !== $info['sha256']))
            || ($existing && (!$present || $existing !== $info + ['visibility'=>'public']));
        $action = $bad ? 'CONFLICT' : ($existing ? 'UNCHANGED' : 'INSERT');
        if ($bad) $conflicts[] = $path;
        if (!$existing) { $total['n']++; $total['size'] += $info['bytes']; }
        $files[$path] = compact('action','present','info');
    }
    sync_require($total['n'] <= ($config['media_max_files'] ?? 2000) && $total['size'] <= ($config['media_quota_bytes'] ?? 1073741824), 'Media quota exceeded');
    return [compact('diff','files','conflicts'), $rows];
}

function sync_run(PDO $db, array $config, array $bundle, array $approval, string $source, string $mode, string $expectedPlan): array
{
    sync_require(in_array($mode,['--dry-run','--stage-media','--apply'],true), 'Invalid mode');
    sync_require(is_array($bundle['news'] ?? null) && is_array($bundle['portfolios'] ?? null)
        && is_array($bundle['media'] ?? null), 'Incomplete package');
    $apply = $mode === '--apply';
    if (!$apply) $db->exec('SET TRANSACTION READ ONLY');
    return transaction($db, static function () use ($db,$config,$bundle,$approval,$source,$mode,$expectedPlan,$apply) {
        if ($apply) {
            foreach (['media','portfolio'] as $lock) {
                sync_require(sql($db,'SELECT name FROM app_locks WHERE name=? FOR UPDATE',[$lock])->fetchColumn() === $lock, 'Missing CMS lock');
            }
        }
        [$plan,$rows] = sync_plan($db,$config,$bundle,$approval,$source);
        $plan['database'] = $db->query('SELECT DATABASE()')->fetchColumn();
        $plan['bundle'] = $approval['sha256'];
        $plan['plan_sha256'] = sync_hash($plan);
        if ($mode === '--dry-run') return $plan;
        sync_require($approval['approved'] === true && ($plan['diff'] || $plan['files'])
            && $approval['database'] === $plan['database'], 'Explicit approval and target required');
        sync_require(!$plan['conflicts'], 'Conflict: no changes allowed');
        $pending = array_filter($plan['files'], static fn($f) => $f['action'] === 'INSERT');
        if (!$rows && !$pending) return $plan;
        sync_require(hash_equals($plan['plan_sha256'], $expectedPlan), 'Diff changed: repeat dry-run and review');
        foreach ($pending as $path=>$file) {
            if ($mode === '--stage-media') {
                if ($file['present']) continue;
                $dest = media_file($config,$path,false);
                $in = fopen($source . DIRECTORY_SEPARATOR . hash('sha256',$path), 'rb');
                $out = fopen($dest,'xb');
                sync_require($in && $out, "Exclusive creation failed $path");
                try { $bytes = stream_copy_to_stream($in, $out); }
                finally { fclose($out); fclose($in); }
                sync_require($bytes === $file['info']['bytes'] && hash_file('sha256',$dest) === $file['info']['sha256'], "Incomplete file $path");
                fwrite(STDERR,"Staged $path\n");
            } else {
                sync_require($file['present'], "Stage media first: $path");
                insert_values($db,'site_media',['path'=>$path,'visibility'=>'public'] + $file['info']);
            }
        }
        if ($apply) {
            foreach ($rows as [$table,$row]) insert_values($db,$table,$row);
            [$after,$remaining] = sync_plan($db,$config,$bundle,$approval,$source);
            sync_require(!$remaining && !$after['conflicts'] && !array_diff(array_column($after['files'],'action'),['UNCHANGED']), 'Post-import verification failed');
        }
        return $plan;
    });
}

if (realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    try {
        sync_require(count($argv) >= 5, 'Usage: content-sync.php --dry-run|--stage-media|--apply private-config.php bundle.json approval.json [plan_sha256]');
        [, $mode,$configPath,$package,$selection] = $argv;
        $raw = file_get_contents($package);
        $approval = json_decode(file_get_contents($selection),true,32,JSON_THROW_ON_ERROR);
        sync_require(hash_equals($approval['sha256'],hash('sha256',$raw)), 'Package checksum mismatch');
        $bundle = json_decode($raw,true,64,JSON_THROW_ON_ERROR);
        $config = \private_cli_config($configPath);
        $plan = sync_run(db($config),$config,$bundle,$approval,dirname($package).'/media',$mode,$argv[5] ?? '');
        echo json_encode(['mode'=>$mode]+$plan,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR),PHP_EOL;
        if ($plan['conflicts']) exit(2);
    } catch (Throwable $e) {
        fwrite(STDERR,($e instanceof \PDOException ? 'SQL failed. Recheck database state.' : $e->getMessage()).PHP_EOL);
        exit(1);
    }
}
