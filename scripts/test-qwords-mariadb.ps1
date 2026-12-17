# Run from the repository root with a local XAMPP/MariaDB installation.
param(
    [string]$MariaBin = 'C:/xampp/mysql/bin',
    [ValidateRange(1024, 65535)][int]$Port = 43316
)

$ErrorActionPreference = 'Stop'
function Assert-Exit([string]$Step) {
    if ($LASTEXITCODE -ne 0) { throw "$Step failed (exit $LASTEXITCODE)." }
}

Push-Location .
try {
    $directory = Join-Path $PWD ('.qwords-test/maria-' + [guid]::NewGuid().ToString('N'))
    $rootPassword = [guid]::NewGuid().ToString('N')
    $fixturePassword = [guid]::NewGuid().ToString('N')
    $database = 'visitiga_release_test'
    $fixtureUser = 'release_fixture'
    $client = @('--no-defaults', '--protocol=TCP', '-h127.0.0.1', "-P$Port", '-uroot', "-p$rootPassword")
    & "$MariaBin/mariadb-install-db.exe" "--datadir=$directory" "--password=$rootPassword" "--port=$Port"
    Assert-Exit 'MariaDB bootstrap'
    $arguments = @('--no-defaults', ('--datadir="{0}"' -f $directory), "--port=$Port", '--bind-address=127.0.0.1', '--console')
    $server = Start-Process -FilePath "$MariaBin/mysqld.exe" -ArgumentList $arguments -WindowStyle Hidden -PassThru `
        -RedirectStandardError "$directory/server.log" -RedirectStandardOutput "$directory/stdout.log"
    try {
        $ready = $false
        for ($attempt = 0; $attempt -lt 40 -and !$server.HasExited; $attempt++) {
            & "$MariaBin/mysql.exe" @client --batch --skip-column-names -e 'SELECT 1' 2>$null | Out-Null
            if ($LASTEXITCODE -eq 0) { $ready = $true; break }
            Start-Sleep -Milliseconds 250
        }
        if (!$ready) { throw "MariaDB failed to start. See $directory/server.log." }
        @"
CREATE DATABASE $database CHARACTER SET utf8mb4;
CREATE USER '$fixtureUser'@'127.0.0.1' IDENTIFIED BY '$fixturePassword';
GRANT ALL ON $database.* TO '$fixtureUser'@'127.0.0.1';
CREATE DATABASE migration_003_test CHARACTER SET utf8mb4;
GRANT ALL ON migration_003_test.* TO '$fixtureUser'@'127.0.0.1';
CREATE DATABASE content_sync_test CHARACTER SET utf8mb4;
GRANT ALL ON content_sync_test.* TO '$fixtureUser'@'127.0.0.1';
"@ | & "$MariaBin/mysql.exe" @client
        Assert-Exit 'Fixture database creation'
        foreach ($migration in (Get-ChildItem 'server/qwords/database/0*.sql' | Sort-Object Name)) {
            Get-Content -Raw -Encoding UTF8 -LiteralPath $migration.FullName |
                & "$MariaBin/mysql.exe" @client --default-character-set=utf8mb4 $database
            Assert-Exit $migration.Name
            Get-Content -Raw -Encoding UTF8 -LiteralPath $migration.FullName |
                & "$MariaBin/mysql.exe" @client --default-character-set=utf8mb4 content_sync_test
            Assert-Exit "Content sync fixture $($migration.Name)"
        }

        $settings = @{
            QWORDS_TEST_MYSQL_DATABASE = $database
            QWORDS_TEST_MYSQL_PORT = "$Port"
            QWORDS_TEST_MYSQL_USER = $fixtureUser
            QWORDS_TEST_MYSQL_PASSWORD = $fixturePassword
            QWORDS_REQUIRE_MYSQL = 'true'
            QWORDS_REQUIRE_PHP = 'true'
            QWORDS_REQUIRE_APACHE = 'true'
        }
        $previous = @{}
        try {
            foreach ($key in $settings.Keys) {
                $previous[$key] = [Environment]::GetEnvironmentVariable($key)
                [Environment]::SetEnvironmentVariable($key, $settings[$key])
            }
            & "$MariaBin/mysqld.exe" --version
            php tests/qwords/migration-003.php
            Assert-Exit 'Migration 003 integration'
            php tests/qwords/content-sync.php
            Assert-Exit 'Content sync integration'
            npm.cmd run test:qwords
            Assert-Exit 'Qwords regression'
        } finally {
            foreach ($key in $previous.Keys) {
                [Environment]::SetEnvironmentVariable($key, $previous[$key])
            }
        }
    } finally {
        if (!$server.HasExited) {
            & "$MariaBin/mysqladmin.exe" @client shutdown
            if (!$server.WaitForExit(5000)) { Stop-Process -Id $server.Id }
        }
    }
} finally {
    Pop-Location
}
