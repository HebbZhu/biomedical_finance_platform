param(
  [string]$Message,
  [string]$Branch = "master",
  [string]$ServerHost,
  [string]$ServerUser = "root",
  [string]$PemPath,
  [string]$RemoteDir = "/opt/biomedical_finance_platform",
  [switch]$SkipCheck,
  [switch]$SkipBuild,
  [switch]$NoDeploy
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-Step {
  param([string]$Text)
  Write-Host ""
  Write-Host "==> $Text" -ForegroundColor Cyan
}

function Fail {
  param([string]$Text)
  throw $Text
}

$repoRoot = (& git rev-parse --show-toplevel 2>$null)
if (-not $repoRoot) {
  Fail "Not in a Git repository. First run: cd D:\trac_project\biomedical_finance_platform"
}
$repoRoot = $repoRoot.Trim()
Set-Location $repoRoot

$configPath = Join-Path $repoRoot "deploy/aliyun/release.config.json"
if (Test-Path $configPath) {
  $cfg = Get-Content $configPath -Raw | ConvertFrom-Json
  if (-not $ServerHost -and $cfg.serverHost) { $ServerHost = [string]$cfg.serverHost }
  if (-not $ServerUser -and $cfg.serverUser) { $ServerUser = [string]$cfg.serverUser }
  if (-not $PemPath -and $cfg.pemPath) { $PemPath = [string]$cfg.pemPath }
  if (($Branch -eq "master") -and $cfg.branch) { $Branch = [string]$cfg.branch }
  if (($RemoteDir -eq "/opt/biomedical_finance_platform") -and $cfg.remoteDir) { $RemoteDir = [string]$cfg.remoteDir }
}

if (-not $Message) {
  $Message = "release: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
}

if (-not $SkipCheck) {
  Write-Step "Run pnpm check"
  & pnpm check
}

if (-not $SkipBuild) {
  Write-Step "Run pnpm build"
  & pnpm build
}

Write-Step "Commit and push to $Branch"
& git add -A
$pending = & git status --porcelain
if ($pending) {
  & git commit -m "$Message"
} else {
  Write-Host "No local changes, skip commit."
}
& git push origin $Branch

if ($NoDeploy) {
  Write-Host ""
  Write-Host "Push completed. Remote deploy skipped (-NoDeploy)." -ForegroundColor Yellow
  exit 0
}

if (-not $ServerHost) {
  Fail "Missing ServerHost. Set argument or deploy/aliyun/release.config.json"
}
if (-not $PemPath) {
  Fail "Missing PemPath. Set argument or deploy/aliyun/release.config.json"
}
if (-not (Test-Path $PemPath)) {
  Fail "PEM file not found: $PemPath"
}

$shortSha = (& git rev-parse --short HEAD).Trim()
$timePart = Get-Date -Format "yyyyMMdd-HHmmss"
$archiveName = "biomed-release-$timePart-$shortSha.tar.gz"
$localArchive = Join-Path $env:TEMP $archiveName
$remoteArchive = "/tmp/$archiveName"

if (Test-Path $localArchive) {
  Remove-Item $localArchive -Force
}

Write-Step "Create release archive ($shortSha)"
& git archive --format=tar.gz --output="$localArchive" HEAD

Write-Step "Upload release archive to server"
& scp -F NUL -i "$PemPath" "$localArchive" "${ServerUser}@${ServerHost}:$remoteArchive"

$remoteScriptTemplate = @'
set -euo pipefail
ENV_BAK=""
if [ -f "__REMOTE_DIR__/.env.production" ]; then
  ENV_BAK="/tmp/bioval_env_$(date +%s).production"
  cp "__REMOTE_DIR__/.env.production" "$ENV_BAK"
fi
rm -rf "__REMOTE_DIR__"
mkdir -p "__REMOTE_DIR__"
tar -xzf "__REMOTE_ARCHIVE__" -C "__REMOTE_DIR__"
if [ -n "$ENV_BAK" ] && [ -f "$ENV_BAK" ]; then
  mv "$ENV_BAK" "__REMOTE_DIR__/.env.production"
fi
cd "__REMOTE_DIR__"
chmod +x deploy/aliyun/*.sh
./deploy/aliyun/deploy.sh
rm -f "__REMOTE_ARCHIVE__"
'@

$remoteScript = $remoteScriptTemplate.
  Replace("__REMOTE_DIR__", $RemoteDir).
  Replace("__REMOTE_ARCHIVE__", $remoteArchive)

Write-Step "Run remote deployment"
$remoteScript | & ssh -F NUL -i "$PemPath" "${ServerUser}@${ServerHost}" "bash -s"

if (Test-Path $localArchive) {
  Remove-Item $localArchive -Force
}

Write-Host ""
Write-Host "Release completed: $shortSha" -ForegroundColor Green
Write-Host "Production URL: https://www.remnex.ai"
