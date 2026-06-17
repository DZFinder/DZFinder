# AgentiX Native Messaging Host Installer
# Run this ONCE (as Administrator) after loading the extension in Chrome.
#
# Usage:
#   .\install-host.ps1                          # Install
#   .\install-host.ps1 -Uninstall               # Uninstall
#   .\install-host.ps1 -ExtensionId abcdefgh...  # Specify extension ID

param(
  [switch]$Uninstall,
  [string]$ExtensionId = ""
)

$hostName = "com.agentix.native-host"
$regPath = "HKLM:\SOFTWARE\Google\Chrome\NativeMessagingHosts\$hostName"
$manifestSrc = Join-Path $PSScriptRoot "$hostName.json"
$batPath = (Join-Path $PSScriptRoot "agentix-host.bat")

if ($Uninstall) {
    if (Test-Path $regPath) { Remove-Item $regPath -Force; Write-Host "Uninstalled native host." }
    else { Write-Host "Native host not registered." }
    exit 0
}

# Prompt for extension ID if not provided
if (-not $ExtensionId) {
    Write-Host ""
    Write-Host "To find your extension ID:" -ForegroundColor Cyan
    Write-Host "  1. Open chrome://extensions"
    Write-Host "  2. Enable 'Developer mode'"
    Write-Host "  3. Find 'Agentic Automation Companion' and copy its ID"
    Write-Host ""
    $ExtensionId = Read-Host "Enter the Chrome extension ID"
}

if (-not $ExtensionId) {
    Write-Host "Extension ID is required. Aborting." -ForegroundColor Red
    exit 1
}

# Build the manifest with the correct paths
$batPathEscaped = $batPath.Replace("\", "\\")
$manifestJson = @"
{
  "name": "$hostName",
  "description": "AgentiX Native Messaging Host - starts the backend API server",
  "path": "$batPathEscaped",
  "type": "stdio",
  "allowed_origins": [
    "chrome-extension://$ExtensionId/"
  ]
}
"@

Set-Content -LiteralPath $manifestSrc -Value $manifestJson -Encoding UTF8
Write-Host "Manifest written to: $manifestSrc"

# Register in Windows registry
if (-not (Test-Path (Split-Path $regPath))) {
    New-Item -Path (Split-Path $regPath) -Force | Out-Null
}
Set-ItemProperty -Path (Split-Path $regPath) -Name $hostName -Value $manifestSrc
Write-Host ""
Write-Host "Native messaging host registered successfully!" -ForegroundColor Green
Write-Host "  Extension ID: $ExtensionId"
Write-Host "  Host script:  $batPath"
Write-Host "  Manifest:     $manifestSrc"
Write-Host ""
Write-Host "Restart Chrome for changes to take effect." -ForegroundColor Yellow
