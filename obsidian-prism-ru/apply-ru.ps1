param(
  [string]$TargetDir = "$env:USERPROFILE\.gemini\config\plugins\obsidian-prism",
  [switch]$ApplyConfig
)

$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$filesDir = Join-Path $scriptDir 'files'

if (-not (Test-Path $TargetDir)) {
  throw "Не найдена папка плагина Obsidian Prism: $TargetDir"
}

Copy-Item -Path (Join-Path $filesDir '*') -Destination $TargetDir -Recurse -Force

$bundleCache = Join-Path $TargetDir '.bundle-cache'
if (Test-Path $bundleCache) {
  Remove-Item (Join-Path $bundleCache '*') -Force -ErrorAction SilentlyContinue
}

if ($ApplyConfig) {
  $cfgSrc = Join-Path $scriptDir 'obsidian-prism-config.json'
  $cfgDst = Join-Path $TargetDir 'config.json'
  Copy-Item -Path $cfgSrc -Destination $cfgDst -Force
  Write-Host "Конфигурация скопирована в $cfgDst"
}

Write-Host "Русский перевод Obsidian Prism применён в $TargetDir."
Write-Host "Перезапустите Antigravity или выполните: node `"$TargetDir\tools\install-plugin.cjs`" --install"
