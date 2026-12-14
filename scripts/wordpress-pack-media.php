<?php
declare(strict_types=1);

try {
    if (PHP_SAPI !== 'cli' || count($argv) !== 3) throw new RuntimeException('Usage: wordpress-pack-media.php WORK_DIR OUTPUT_ZIP');
    $work = realpath($argv[1]);
    $manifest = file_get_contents("$work/media-manifest.json");
    $files = json_decode($manifest,true,32,JSON_THROW_ON_ERROR)['files'];
    $zip = new ZipArchive();
    $temporary = $argv[2] . '.tmp';
    if ($zip->open($temporary, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) throw new RuntimeException('Could not open ZIP.');
    try {
        $names = [];
        foreach ($files as $file) {
            $name = hash('sha256',$file['target']);
            $path = "$work/storage/$name";
            if (isset($names[$name]) || !is_file($path) || is_link($path) || filesize($path) !== $file['bytes']
                || hash_file('sha256',$path) !== $file['sha256']) throw new RuntimeException('Media package input failed verification.');
            if (!$zip->addFile($path,"media/$name")) throw new RuntimeException('Could not add media.');
            $names[$name] = $file['sha256'];
        }
        if (!$zip->addFromString('media-manifest.json',$manifest) || !$zip->close()
            || $zip->open($temporary,ZipArchive::CHECKCONS) !== true) throw new RuntimeException('Media ZIP integrity failed.');
        if ($zip->numFiles !== count($names)+1 || $zip->getFromName('media-manifest.json') !== $manifest) throw new RuntimeException('Unexpected media ZIP contents.');
        foreach ($names as $name=>$expected) {
            $stream = $zip->getStream("media/$name");
            if (!$stream) throw new RuntimeException('Missing media ZIP member.');
            $hash = hash_init('sha256');
            hash_update_stream($hash,$stream);
            fclose($stream);
            if (hash_final($hash) !== $expected) throw new RuntimeException('Media ZIP SHA-256 member mismatch.');
        }
        $zip->close();
        if (!rename($temporary,$argv[2])) throw new RuntimeException('Could not publish verified local ZIP.');
        echo 'Verified '.count($names).' media files. SHA-256 '.hash_file('sha256',$argv[2]).PHP_EOL;
    } finally {
        if (is_file($temporary)) unlink($temporary);
    }
} catch (Throwable $error) {
    fwrite(STDERR,$error->getMessage().PHP_EOL);
    exit(1);
}
