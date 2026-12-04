# Publish: copies the game from ..\train-trip, then commits and pushes.  .\deploy.ps1 "what changed"
param([string]$Message = "Update Slow Train")
Set-Location $PSScriptRoot
$src = "..\train-trip"
Copy-Item "$src\index.html" . -Force
foreach ($d in "src", "mockups") { Remove-Item $d -Recurse -Force -ErrorAction SilentlyContinue; Copy-Item "$src\$d" . -Recurse }
git add -A
git diff --cached --quiet
if ($LASTEXITCODE -eq 0) { Write-Host "Nothing to commit."; exit }
git commit -m $Message
git push -u origin main
