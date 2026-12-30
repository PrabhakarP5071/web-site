# MyDesk - Windows Desktop Build Script
# Builds the frontend and packages the Electron app into a Windows installer.

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  MyDesk - Windows Build" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Step 1: Build the frontend
Write-Host "`n[1/4] Building frontend..." -ForegroundColor Yellow
Set-Location ..\frontend
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "Frontend build failed!" -ForegroundColor Red
    exit 1
}

# Step 2: Generate icons
Write-Host "`n[2/4] Generating app icons..." -ForegroundColor Yellow
Set-Location ..\electron
node scripts\generate-icon.js
node scripts\generate-ico.js

# Step 3: Build the Electron app
Write-Host "`n[3/4] Building Electron Windows app..." -ForegroundColor Yellow
npm run build

# Step 4: Show result
Write-Host "`n[4/4] Build complete!" -ForegroundColor Green
Write-Host "Installer location: electron\dist\" -ForegroundColor Green
Write-Host "`nYou can now run the installer to install MyDesk on Windows." -ForegroundColor Green
