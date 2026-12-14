# Run from repository root after preparing migration.json and its media files.
param([Parameter(Mandatory=$true)][string]$Dump, [string]$MariaBin='C:/xampp/mysql/bin', [int]$Port=43319)
$ErrorActionPreference='Stop'
$work=(Resolve-Path '.qwords-test/wp-migration').Path
$directory=Join-Path $work ('target-'+[guid]::NewGuid().ToString('N'))
$rootPassword=[guid]::NewGuid().ToString('N')
$password=[guid]::NewGuid().ToString('N')
$database='visitiga_cms_target_test'
$root=@('--no-defaults','--protocol=TCP','-h127.0.0.1',"-P$Port",'-uroot',"-p$rootPassword")
$mysql="$MariaBin/mysql.exe"
& "$MariaBin/mariadb-install-db.exe" "--datadir=$directory" "--password=$rootPassword" "--port=$Port"
if($LASTEXITCODE){throw 'Target bootstrap failed'}
$argsList=@('--no-defaults',('--datadir="{0}"' -f $directory),"--port=$Port",'--bind-address=127.0.0.1','--local-infile=0','--console')
$server=Start-Process "$MariaBin/mysqld.exe" -ArgumentList $argsList -WindowStyle Hidden -PassThru -RedirectStandardError "$directory/server.log" -RedirectStandardOutput "$directory/stdout.log"
try {
    $ready=$false
    for($i=0;$i -lt 40 -and !$server.HasExited;$i++){
        & $mysql @root -e 'SELECT 1' 2>$null|Out-Null
        if(!$LASTEXITCODE){$ready=$true;break}
        Start-Sleep -Milliseconds 250
    }
    if(!$ready){throw 'Target server unavailable'}
    @"
CREATE DATABASE $database CHARACTER SET utf8mb4;
CREATE USER 'target_fixture'@'127.0.0.1' IDENTIFIED BY '$password';
GRANT ALL ON $database.* TO 'target_fixture'@'127.0.0.1';
"@ | & $mysql @root
    if($LASTEXITCODE){throw 'Target database setup failed'}
    $client=@('--no-defaults','--protocol=TCP','-h127.0.0.1',"-P$Port",'-utarget_fixture',"-p$password",'--local-infile=0','--binary-mode','--default-character-set=utf8mb4',$database)
    $load=Start-Process $mysql -ArgumentList $client -WindowStyle Hidden -PassThru -Wait -RedirectStandardInput (Resolve-Path -LiteralPath $Dump).Path -RedirectStandardError "$directory/import.log"
    if($load.ExitCode){throw 'Target dump rejected'}
    $private=Join-Path $directory 'private'
    New-Item -ItemType Directory -Force $private,"$private/media","$private/sessions","$private/documents"|Out-Null
    $paths=$private.Replace('\','/')
    $appKey=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')
    [IO.File]::WriteAllText("$private/config.php","<?php return ['site_url'=>'https://qwords-stage.example.test','staging'=>true,'test_loopback'=>true,'app_secret'=>'$appKey','data_path'=>'$paths','media_path'=>'$paths/media','private_media_path'=>'$paths/documents','session_path'=>'$paths/sessions','db'=>['host'=>'127.0.0.1','port'=>$Port,'name'=>'$database','user'=>'target_fixture','password'=>'$password']];")
    $baseline='artifacts/qwords-staging-snapshot-candidate.json'
    foreach($mode in @('--dry-run','--apply','--replay','--rollback','--replay')){
        php scripts/wordpress-load.php $mode $work $baseline "$private/config.php"
        if($LASTEXITCODE){throw "Migration validation step failed: $mode"}
    }
    $php=(Get-Command php.exe).Source
    $out=Join-Path $PWD 'artifacts/qwords-wordpress-content-export.json'
    $job=Start-Process $php -ArgumentList @('server/qwords/tools/content-export.php',('"{0}/config.php"' -f $private)) -WindowStyle Hidden -PassThru -Wait -RedirectStandardOutput $out -RedirectStandardError "$directory/export.log"
    if($job.ExitCode){throw 'CMS public export failed'}
    $env:QWORDS_WP_TARGET_PRIVATE=$private
    $env:QWORDS_WP_MIGRATION_WORK=$work
    $source=Join-Path $work 'uploads'
    $offline=Join-Path $work 'uploads-disconnected'
    if(!(Test-Path -LiteralPath $source) -or (Test-Path -LiteralPath $offline)){throw 'Expected the extracted source upload folder'}
    Move-Item -LiteralPath $source -Destination $offline
    try {
        node tests/qwords/wordpress-acceptance.mjs
        if($LASTEXITCODE){throw 'WordPress-independent HTTP acceptance failed'}
    } finally {
        Move-Item -LiteralPath $offline -Destination $source
    }
} finally {
    if(!$server.HasExited){ & "$MariaBin/mysqladmin.exe" @root shutdown }
}
