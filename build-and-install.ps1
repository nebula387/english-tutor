$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
$adb = "C:\Users\user\AppData\Local\Android\Sdk\platform-tools\adb.exe"
$builtApk = "android\app\build\outputs\apk\debug\app-debug.apk"
$outApk = "EnglishTutor.apk"

Write-Host "Building web assets..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "Vite build failed" -ForegroundColor Red; exit 1 }

Write-Host "Syncing to Android..." -ForegroundColor Cyan
npx cap sync android
if ($LASTEXITCODE -ne 0) { Write-Host "Cap sync failed" -ForegroundColor Red; exit 1 }

Write-Host "Building APK..." -ForegroundColor Cyan
Set-Location android
.\gradlew assembleDebug
if ($LASTEXITCODE -ne 0) { Write-Host "Gradle build failed" -ForegroundColor Red; Set-Location ..; exit 1 }
Set-Location ..

# Copy to the project root so the newest build is always EnglishTutor.apk
Copy-Item $builtApk $outApk -Force
$apkInfo = Get-Item $outApk
Write-Host ("APK ready: {0}  ({1:N1} MB, {2})" -f $apkInfo.FullName, ($apkInfo.Length / 1MB), $apkInfo.LastWriteTime) -ForegroundColor Green

# Install only if a phone/emulator is connected
$devices = & $adb devices | Select-Object -Skip 1 | Where-Object { $_ -match "\tdevice$" }
if (-not $devices) {
    Write-Host "No device connected via USB - not installed." -ForegroundColor Yellow
    Write-Host "Copy $outApk to the phone and install it, or connect the phone with USB debugging and run the script again." -ForegroundColor Yellow
    exit 0
}

Write-Host "Installing on device..." -ForegroundColor Cyan
& $adb install -r $outApk
if ($LASTEXITCODE -ne 0) { Write-Host "Install failed (see the message above)" -ForegroundColor Red; exit 1 }
Write-Host "Done! Installed on the device." -ForegroundColor Green
