@echo off
chcp 65001 > nul
echo ========================================================
echo   تشغيل منظومة التحليل المالي للشركة (Streamlit)
echo ========================================================
cd /d "%~dp0"

set "UV_PATH=%USERPROFILE%\.local\bin\uv.exe"

if exist "%UV_PATH%" (
    "%UV_PATH%" run streamlit run app.py
) else (
    uv run streamlit run app.py
)

pause
