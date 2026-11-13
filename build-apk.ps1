# Spot Showdown - manual APK build pipeline.
# Uses only the Android SDK command line tools + JDK. No Gradle required.
#
#   powershell -ExecutionPolicy Bypass -File build-apk.ps1
#   powershell -ExecutionPolicy Bypass -File build-apk.ps1 -Unsigned
#
# Output: dist/SpotShowdown-<manifest-version>.apk (or -unsigned.apk)

param([switch]$Unsigned)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$Root      = Split-Path -Parent $MyInvocation.MyCommand.Path
$Android   = Join-Path $Root "android"
$Web       = Join-Path $Root "web"
$Build     = Join-Path $Root "build"
$Dist      = Join-Path $Root "dist"

$Sdk       = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } elseif ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA "Android\Sdk" }
$BuildTools = Join-Path $Sdk "build-tools\34.0.0"
$Platform   = Join-Path $Sdk "platforms\android-34"
$AndroidJar = Join-Path $Platform "android.jar"

$JavaHome = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { "C:\Program Files\Java\jdk-21" }
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = $JavaHome }
$Javac    = Join-Path $JavaHome "bin\javac.exe"
$Keytool  = Join-Path $JavaHome "bin\keytool.exe"
$Jar      = Join-Path $JavaHome "bin\jar.exe"

$Aapt2     = Join-Path $BuildTools "aapt2.exe"
$D8        = Join-Path $BuildTools "d8.bat"
$ZipAlign  = Join-Path $BuildTools "zipalign.exe"
$ApkSigner = Join-Path $BuildTools "apksigner.bat"

$AppName    = "SpotShowdown"
$ManifestPath = Join-Path $Android "AndroidManifest.xml"
[xml]$ManifestXml = Get-Content -Raw $ManifestPath
$Version = $ManifestXml.manifest.GetAttribute("versionName", "http://schemas.android.com/apk/res/android")
$VersionCode = $ManifestXml.manifest.GetAttribute("versionCode", "http://schemas.android.com/apk/res/android")
if (-not $Version -or -not $VersionCode) { Fail "Manifest versionName/versionCode must be set" }
$ApkName    = "$AppName-$Version.apk"
$Keystore   = Join-Path $Root "keystore\spotshowdown.jks"
$KsAlias    = "spotshowdown"
$KsPass     = $env:SPOTSHOWDOWN_KEYSTORE_PASSWORD

function Step($msg) { Write-Host ""; Write-Host "==> $msg" -ForegroundColor Cyan }
function Fail($msg) { Write-Host "ERROR: $msg" -ForegroundColor Red; exit 1 }

foreach ($tool in @($Aapt2, $AndroidJar, $Javac, $D8, $ZipAlign) + $(if (-not $Unsigned) { @($ApkSigner, $Keytool) } else { @() })) {
  if (-not (Test-Path $tool)) { Fail "Missing tool: $tool" }
}
if (-not (Test-Path $Web)) { Fail "Missing web source: $Web" }
if (-not $Unsigned -and -not $KsPass) {
  $securePass = Read-Host "Keystore password" -AsSecureString
  $passPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePass)
  try { $KsPass = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passPtr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passPtr) }
}

# ---------------------------------------------------------------- clean
Step "Cleaning build output"
if (Test-Path $Build) { Remove-Item -Recurse -Force $Build }
New-Item -ItemType Directory -Force -Path $Build, $Dist | Out-Null

# ---------------------------------------------------------------- assets
Step "Staging web assets"
$Assets = Join-Path $Build "assets"
$Www    = Join-Path $Assets "www"
New-Item -ItemType Directory -Force -Path $Www | Out-Null
Copy-Item -Path (Join-Path $Web "*") -Destination $Www -Recurse -Force
$webFiles = Get-ChildItem -Recurse -File $Www
if (-not (Test-Path (Join-Path $Www "index.html"))) { Fail "index.html missing from staged assets" }
$VersionJs = Join-Path $Www "version.js"
$VersionLine = 'window.SS_VERSION = { name: "' + $Version + '", code: ' + [int]$VersionCode + ' };'
Set-Content -Path $VersionJs -Value $VersionLine -Encoding ascii
if (-not (Select-String -Path $VersionJs -Pattern ([regex]::Escape($Version)) -Quiet)) {
  Fail "version.js was not generated correctly"
}
# Optional: bake your relay address into the app so players never type it.
#   $env:SPOT_RELAY_URL = "wss://your-relay.onrender.com"; .\build-apk.ps1
if ($env:SPOT_RELAY_URL) {
  if ($env:SPOT_RELAY_URL -notmatch '^wss://[A-Za-z0-9.\-]+(:\d+)?(/[A-Za-z0-9._~\-/]*)?$') { Fail "SPOT_RELAY_URL must look like wss://host[:port][/path]" }
  $ConfigJs = Join-Path $Www "multiplayer-config.js"
  $ConfigLine = 'window.SPOTSHOWDOWN_MULTIPLAYER_URL = "' + $env:SPOT_RELAY_URL + '";'
  Set-Content -Path $ConfigJs -Value $ConfigLine -Encoding ascii
  Write-Host ("    relay URL baked in: {0}" -f $env:SPOT_RELAY_URL)
}
Write-Host ("    {0} web files staged" -f $webFiles.Count)

# ---------------------------------------------------------------- resources
Step "Compiling resources (aapt2 compile)"
$ResZip = Join-Path $Build "resources.zip"
& $Aapt2 compile --dir (Join-Path $Android "res") -o $ResZip
if ($LASTEXITCODE -ne 0) { Fail "aapt2 compile failed" }

Step "Linking resources (aapt2 link)"
$GenDir = Join-Path $Build "gen"
New-Item -ItemType Directory -Force -Path $GenDir | Out-Null
$BaseApk = Join-Path $Build "base.apk"
$Manifest = Join-Path $Android "AndroidManifest.xml"

& $Aapt2 link `
  -o $BaseApk `
  -I $AndroidJar `
  --manifest $Manifest `
  -A $Assets `
  --java $GenDir `
  --min-sdk-version 26 `
  --target-sdk-version 34 `
  --version-code $VersionCode `
  --version-name $Version `
  $ResZip
if ($LASTEXITCODE -ne 0) { Fail "aapt2 link failed" }
Write-Host ("    base.apk {0:N0} bytes" -f (Get-Item $BaseApk).Length)

# ---------------------------------------------------------------- java
Step "Compiling Java sources"
$Classes = Join-Path $Build "classes"
New-Item -ItemType Directory -Force -Path $Classes | Out-Null
$JavaFiles = @(Get-ChildItem -Recurse -File -Filter *.java (Join-Path $Android "src") | ForEach-Object { $_.FullName })
$JavaFiles += @(Get-ChildItem -Recurse -File -Filter *.java $GenDir | ForEach-Object { $_.FullName })
if ($JavaFiles.Count -eq 0) { Fail "No Java sources found" }
Write-Host ("    {0} source files" -f $JavaFiles.Count)

& $Javac `
  --release 8 `
  -classpath $AndroidJar `
  -encoding UTF-8 `
  -nowarn `
  -d $Classes `
  @JavaFiles
if ($LASTEXITCODE -ne 0) { Fail "javac failed" }

# d8 8.2.2 crashes on the empty-name MethodParameters attribute that JDK 21 writes
# onto synthetic inner-class constructors, so drop that metadata before dexing.
$StripScript = Join-Path $Root "tools\strip_method_parameters.py"
if (-not (Test-Path $StripScript)) { Fail "Missing $StripScript" }
& python $StripScript $Classes
if ($LASTEXITCODE -ne 0) { Fail "failed to strip MethodParameters" }

# ---------------------------------------------------------------- dex
Step "Dexing (d8)"
$DexDir = Join-Path $Build "dex"
New-Item -ItemType Directory -Force -Path $DexDir | Out-Null
$ClassFiles = @(Get-ChildItem -Recurse -File -Filter *.class $Classes | ForEach-Object { $_.FullName })
if ($ClassFiles.Count -eq 0) { Fail "No class files produced" }

& $D8 `
  --min-api 26 `
  --release `
  --lib $AndroidJar `
  --output $DexDir `
  @ClassFiles
if ($LASTEXITCODE -ne 0) { Fail "d8 failed" }
$DexFile = Join-Path $DexDir "classes.dex"
if (-not (Test-Path $DexFile)) { Fail "d8 produced no classes.dex" }
Write-Host ("    classes.dex {0:N0} bytes" -f (Get-Item $DexFile).Length)

# ---------------------------------------------------------------- package
Step "Packaging classes.dex into the APK"
$UnsigndApk = Join-Path $Build "unsigned.apk"
Copy-Item $BaseApk $UnsigndApk -Force

$py = (Get-Command python -ErrorAction SilentlyContinue)
if (-not $py) { Fail "Python is required to add classes.dex to the APK" }
$pyScript = @'
import sys, zipfile, shutil
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(dex, "classes.dex")
print("classes.dex added")
'@
$pyFile = Join-Path $Build "add_dex.py"
Set-Content -Path $pyFile -Value $pyScript -Encoding UTF8
& python $pyFile $UnsigndApk $DexFile
if ($LASTEXITCODE -ne 0) { Fail "failed to add classes.dex" }

# ---------------------------------------------------------------- align
Step "Aligning (zipalign)"
$AlignedApk = Join-Path $Build "aligned.apk"
& $ZipAlign -f -p 4 $UnsigndApk $AlignedApk
if ($LASTEXITCODE -ne 0) { Fail "zipalign failed" }

if ($Unsigned) {
  # Preserve the existing signed release and clearly mark this package unsigned.
  $FinalApk = Join-Path $Dist "$AppName-$Version-unsigned.apk"
  Copy-Item $AlignedApk $FinalApk -Force
  Step "Checking unsigned APK alignment"
  & $ZipAlign -c -p 4 $FinalApk
  if ($LASTEXITCODE -ne 0) { Fail "zipalign check failed" }
} else {
  # ---------------------------------------------------------------- keystore
  Step "Preparing signing key"
  New-Item -ItemType Directory -Force -Path (Split-Path $Keystore) | Out-Null
  if (-not (Test-Path $Keystore)) {
    & $Keytool -genkeypair `
      -keystore $Keystore `
      -storetype JKS `
      -alias $KsAlias `
      -keyalg RSA -keysize 2048 -validity 10000 `
      -storepass $KsPass -keypass $KsPass `
      -dname "CN=Spot Showdown, OU=Games, O=Spot Showdown, L=Offline, S=Offline, C=US"
    if ($LASTEXITCODE -ne 0) { Fail "keytool failed" }
    Write-Host "    new keystore created"
  } else {
    Write-Host "    reusing existing keystore"
  }

  # ---------------------------------------------------------------- sign
  Step "Signing APK (apksigner)"
  $FinalApk = Join-Path $Dist $ApkName
  if (Test-Path $FinalApk) { Remove-Item $FinalApk -Force }

  & $ApkSigner sign `
    --ks $Keystore `
    --ks-key-alias $KsAlias `
    --ks-pass "pass:$KsPass" `
    --key-pass "pass:$KsPass" `
    --v1-signing-enabled true `
    --v2-signing-enabled true `
    --v3-signing-enabled true `
    --out $FinalApk `
    $AlignedApk
  if ($LASTEXITCODE -ne 0) { Fail "apksigner sign failed" }

  # ---------------------------------------------------------------- verify
  Step "Verifying signature"
  & $ApkSigner verify --verbose --print-certs $FinalApk
  if ($LASTEXITCODE -ne 0) { Fail "apksigner verify failed" }
}

Step "APK summary"
& $Aapt2 dump badging $FinalApk | Select-String -Pattern "^package:|^application-label|^sdkVersion|^targetSdkVersion|launchable-activity|uses-permission" | ForEach-Object { Write-Host ("    " + $_.Line) }
Write-Host ""
Write-Host ("    {0}" -f $FinalApk) -ForegroundColor Green
Write-Host ("    {0:N0} bytes" -f (Get-Item $FinalApk).Length) -ForegroundColor Green
exit 0
