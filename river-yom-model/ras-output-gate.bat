@echo off
setlocal
set "DSSVUE_PATH=C:\Program Files\HEC\HEC-DSSVue\HEC-DSSVue.exe"
set "GATE_EXPORT_LOG=%TEMP%\river-yom-gate-%RANDOM%-%RANDOM%.log"

if exist "%GATE_EXPORT_LOG%" exit /b 1
start "" /wait "%DSSVUE_PATH%" "%~dp0ras-output-gate.py"
set "DSSVUE_STATUS=%ERRORLEVEL%"

if not exist "%GATE_EXPORT_LOG%" (
    echo [ERROR] The gate export script did not create its log. Check DSSVue Console Output.
    exit /b 1
)

type "%GATE_EXPORT_LOG%"
findstr /b /l /c:"[OK] Gate export completed." "%GATE_EXPORT_LOG%" >nul
set "GATE_EXPORT_STATUS=%ERRORLEVEL%"
del "%GATE_EXPORT_LOG%"

if not "%DSSVUE_STATUS%"=="0" exit /b %DSSVUE_STATUS%
exit /b %GATE_EXPORT_STATUS%
