$ErrorActionPreference = "Stop"

$BACKUP_DIR = "D:\trac_project\biomedical_finance_platform\backups"
$CONTAINER_NAME = "biomedical-finance-db"
$DB_NAME = "biomedical_finance"
$DB_USER = "postgres"
$RETENTION_DAYS = 7

if (-not (Test-Path $BACKUP_DIR)) {
    New-Item -ItemType Directory -Path $BACKUP_DIR -Force
}

$TIMESTAMP = Get-Date -Format "yyyyMMdd_HHmmss"
$BACKUP_FILE = "$BACKUP_DIR\backup_$TIMESTAMP.sql"

Write-Host "开始备份数据库: $DB_NAME" -ForegroundColor Green

docker exec -t $CONTAINER_NAME pg_dump -U $DB_USER $DB_NAME | Out-File -FilePath $BACKUP_FILE -Encoding utf8

if ($LASTEXITCODE -eq 0) {
    $BACKUP_SIZE = (Get-Item $BACKUP_FILE).Length / 1MB
    Write-Host "备份成功: $BACKUP_FILE (${BACKUP_SIZE:.2f} MB)" -ForegroundColor Green

    Write-Host "压缩备份文件..." -ForegroundColor Yellow
    Compress-Archive -Path $BACKUP_FILE -DestinationPath "$BACKUP_FILE.gz" -Force
    Remove-Item $BACKUP_FILE

    $COMPRESSED_SIZE = (Get-Item "$BACKUP_FILE.gz").Length / 1MB
    Write-Host "压缩完成: ${COMPRESSED_SIZE:.2f} MB" -ForegroundColor Green

    Write-Host "清理 $RETENTION_DAYS 天前的旧备份..." -ForegroundColor Yellow
    $CUTOFF_DATE = (Get-Date).AddDays(-$RETENTION_DAYS)
    Get-ChildItem -Path $BACKUP_DIR -Filter "backup_*.sql.gz" | Where-Object { $_.LastWriteTime -lt $CUTOFF_DATE } | Remove-Item -Force

    Write-Host "备份任务完成!" -ForegroundColor Green
} else {
    Write-Host "备份失败!" -ForegroundColor Red
    exit 1
}
