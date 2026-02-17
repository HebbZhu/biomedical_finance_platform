param(
  [string]$Message,
  [string]$Branch = "master",
  [string]$ServerHost,
  [string]$ServerUser = "root",
  [string]$PemPath,
  [string]$RemoteDir = "/opt/biomedical_finance_platform",
  [switch]$SkipCheck,
  [switch]$SkipBuild,
  [switch]$SkipPush,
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

function Assert-LastExit {
  param([string]$Action)
  if ($LASTEXITCODE -ne 0) {
    Fail "$Action failed (exit code $LASTEXITCODE)."
  }
}

$repoRoot = (& git rev-parse --show-toplevel 2>$null)
Assert-LastExit "git rev-parse"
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
  Assert-LastExit "pnpm check"
}

if (-not $SkipBuild) {
  Write-Step "Run pnpm build"
  & pnpm build
  Assert-LastExit "pnpm build"
}

Write-Step "Commit and push to $Branch"
& git add -A
Assert-LastExit "git add"
$pending = & git status --porcelain
Assert-LastExit "git status"
if ($pending) {
  & git commit -m "$Message"
  Assert-LastExit "git commit"
} else {
  Write-Host "No local changes, skip commit."
}
if ($SkipPush) {
  Write-Host "Skip git push (-SkipPush)."
} else {
  & git push origin $Branch
  Assert-LastExit "git push"
}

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
Assert-LastExit "git rev-parse --short"
$timePart = Get-Date -Format "yyyyMMdd-HHmmss"
$archiveName = "biomed-release-$timePart-$shortSha.tar.gz"
$localArchive = Join-Path $env:TEMP $archiveName
$remoteArchive = "/tmp/$archiveName"

if (Test-Path $localArchive) {
  Remove-Item $localArchive -Force
}

Write-Step "Create release archive ($shortSha)"
& git archive --format=tar.gz --output="$localArchive" HEAD
Assert-LastExit "git archive"

Write-Step "Upload release archive to server"
& scp -F NUL -i "$PemPath" "$localArchive" "${ServerUser}@${ServerHost}:$remoteArchive"
Assert-LastExit "scp upload"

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
find deploy/aliyun -type f -name "*.sh" -exec sed -i 's/\r$//' {} \;
chmod +x deploy/aliyun/*.sh
./deploy/aliyun/deploy.sh
rm -f "__REMOTE_ARCHIVE__"
'@

$remoteScript = $remoteScriptTemplate.
  Replace("__REMOTE_DIR__", $RemoteDir).
  Replace("__REMOTE_ARCHIVE__", $remoteArchive)

Write-Step "Run remote deployment"
$remoteScript | & ssh -F NUL -i "$PemPath" "${ServerUser}@${ServerHost}" "bash -s"
Assert-LastExit "ssh remote deploy"

if (Test-Path $localArchive) {
  Remove-Item $localArchive -Force
}

Write-Host ""
Write-Host "Release completed: $shortSha" -ForegroundColor Green
Write-Host "Production URL: https://www.remnex.ai"
