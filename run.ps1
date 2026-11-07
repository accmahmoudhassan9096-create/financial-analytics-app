Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  تشغيل منظومة التحليل المالي للشركة (Streamlit)" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Cyan

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

$uvPath = "$env:USERPROFILE\.local\bin\uv.exe"
if (Test-Path $uvPath) {
    & $uvPath run streamlit run app.py
} else {
    uv run streamlit run app.py
}
