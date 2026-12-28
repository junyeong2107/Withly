# Dedicated, loopback-only disposable instance. Run from the project root.
$ErrorActionPreference='Stop'
$dir=Join-Path $PSScriptRoot '../.tmp/phase08'
$bin=Join-Path $dir 'mysql-8.4.10-winx64/bin'
$data=Join-Path $dir 'data'
if(Test-Path $data){throw 'Instance already exists. Reuse the running instance.'}
$env:WITHLY_DB_PORT='33847'
$env:WITHLY_DB_USER='withly_local'
$env:WITHLY_DB_PASSWORD=[guid]::NewGuid().ToString('N')
$client=Join-Path $dir 'client.cnf'
$init=Join-Path $dir 'first.sql'
$pw=$env:WITHLY_DB_PASSWORD
$admin=[guid]::NewGuid().ToString('N')
$enc=[Text.UTF8Encoding]::new($false)
[IO.File]::WriteAllText($client,"[client]`nuser=root`npassword=$admin`nhost=127.0.0.1`nport=33847`nprotocol=tcp`ndefault-character-set=utf8mb4`n",$enc)
$sql=@"
ALTER USER 'root'@'localhost' IDENTIFIED BY '$admin';
CREATE DATABASE withly_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE withly_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'withly_local'@'127.0.0.1' IDENTIFIED BY '$pw';
"@
[IO.File]::WriteAllText($init,$sql,$enc)
$server=Join-Path $bin 'mysqld.exe'
$baseArgs=@('--no-defaults',"--datadir=`"$data`"",'--mysqlx=OFF','--bind-address=127.0.0.1','--port=33847','--skip-log-bin','--secure-file-priv=NULL')
& $server @baseArgs --initialize-insecure
if($LASTEXITCODE){throw 'Isolated initialization failed'}
$serverProcess=Start-Process -FilePath $server -ArgumentList ($baseArgs+@("--init-file=`"$init`"")) -WindowStyle Hidden -PassThru
for($i=0;$i -lt 40;$i++){
    if($serverProcess.HasExited){throw "Check private MySQL data log: $($serverProcess.ExitCode)"}
    if(Test-NetConnection 127.0.0.1 -Port 33847 -InformationLevel Quiet -WarningAction SilentlyContinue){
        & "$bin/mysql.exe" "--defaults-file=$client" -e "SELECT VERSION(), @@port; SHOW DATABASES LIKE 'withly%';"
        if(!$LASTEXITCODE){
            $port=& "$bin/mysql.exe" "--defaults-file=$client" -N -e "SELECT @@port"
            if($port -ne '33847'){throw 'Unexpected instance'}
            & "$bin/mysql.exe" "--defaults-file=$client" -e "GRANT ALL ON withly_dev.* TO 'withly_local'@'127.0.0.1'; GRANT ALL ON withly_test.* TO 'withly_local'@'127.0.0.1';"
            if($LASTEXITCODE){throw 'Local schema grant failed'}
            Remove-Item -LiteralPath $init
            $pw | Set-Content -Encoding ascii (Join-Path $dir 'local.key')
            return
        }
    }
    Start-Sleep -Milliseconds 500
}
throw 'Instance not ready'
