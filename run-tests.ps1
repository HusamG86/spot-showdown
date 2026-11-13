$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Get-ChildItem -File (Join-Path $Root "web\*.js") | ForEach-Object {
  & node --check $_.FullName
  if ($LASTEXITCODE -ne 0) { exit 1 }
}
& node --test (Join-Path $Root "tests\rules.test.js") (Join-Path $Root "tests\progress.test.js")
if ($LASTEXITCODE -ne 0) { exit 1 }
& python -m unittest discover -s (Join-Path $Root "tests") -p "test_*.py"
if ($LASTEXITCODE -ne 0) { exit 1 }
& python (Join-Path $Root "tests\relay_integration.py")
if ($LASTEXITCODE -ne 0) { exit 1 }
& python (Join-Path $Root "tests\relay_lobby_integration.py")
if ($LASTEXITCODE -ne 0) { exit 1 }
Write-Host "ALL TESTS PASSED" -ForegroundColor Green
