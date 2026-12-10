@echo off
setlocal
color F0
title Run Full Hydrology Workflow

set "MODEL_DIR=%~dp0"
set "HEC_API=https://wms-yom-right.rid.go.th/river-yom-model/hec_api"
set "DSSVUE_PATH=C:\Program Files\HEC\HEC-DSSVue\HEC-DSSVue.exe"
set "HEC_HMS_PATH=C:\Program Files\HEC\HEC-HMS\4.13"
set "JYTHON_PATH=C:\jython2.7.4\bin\jython"

echo ========= Start Full Workflow =========

set "STEP=1/10 Download rainfall grid"
echo [%STEP%]
curl --fail --silent --show-error "%HEC_API%/download_rain_grid.php"
if errorlevel 1 goto :failed

set "STEP=2/10 Build HEC-HMS input TXT"
echo.
echo [%STEP%]
curl --fail --silent --show-error "%HEC_API%/write_input_txt.php"
if errorlevel 1 goto :failed

set "STEP=3/10 Import HEC-HMS input into DSS"
echo.
echo [%STEP%]
if not exist "%DSSVUE_PATH%" goto :failed
if not exist "%MODEL_DIR%HMS-R-YR\input-hms\input-hms.py" goto :failed
start "" /wait "%DSSVUE_PATH%" "%MODEL_DIR%HMS-R-YR\input-hms\input-hms.py"
if errorlevel 1 goto :failed

set "STEP=4/10 Compute HEC-HMS forecast"
echo.
echo [%STEP%]
call :compute_hms
if errorlevel 1 goto :failed

set "STEP=5/10 Compute HEC-RAS unsteady flow"
echo.
echo [%STEP%]
py "%MODEL_DIR%hec_ras_run.py"
if errorlevel 1 goto :failed

set "STEP=6/10 Export HEC-RAS water levels and YOM station CSV"
echo.
echo [%STEP%]
py "%MODEL_DIR%ras-output.py"
if errorlevel 1 goto :failed

set "STEP=7/10 Export DSS gate openings"
echo.
echo [%STEP%]
call "%MODEL_DIR%ras-output-gate.bat"
if errorlevel 1 goto :failed

set "STEP=8/10 Back up RAS outputs"
echo.
echo [%STEP%]
py "%MODEL_DIR%backup_ras.py"
if errorlevel 1 goto :failed

set "STEP=9/10 Calculate gate opening recommendations"
echo.
echo [%STEP%]
py "%MODEL_DIR%gate_json.py"
if errorlevel 1 goto :failed

set "STEP=10/10 Send gate opening recommendations"
echo.
echo [%STEP%]
py "%MODEL_DIR%send_gate_open.py"
if errorlevel 1 goto :failed

echo.
echo ========= All Steps Completed Successfully =========
exit /b 0

:compute_hms
setlocal
set "USERPROFILE=C:\Users\Administrator"
set "PYTHONPATH=%HEC_HMS_PATH%\lib;%PYTHONPATH%"
set "JAVA_LIB_PATH=%HEC_HMS_PATH%\bin;%HEC_HMS_PATH%\bin\gdal"
set "JAVA_HOME=C:\Program Files\Java\jdk-17"
set "CLASSPATH=%JAVA_HOME%\lib;%HEC_HMS_PATH%\hms.jar;%HEC_HMS_PATH%\lib\*"
set "PATH=%HEC_HMS_PATH%\bin\gdal;%PATH%"
call "%JYTHON_PATH%" -Djava.library.path="%JAVA_LIB_PATH%" "%MODEL_DIR%hms-run.py"
exit /b %ERRORLEVEL%

:failed
echo.
echo [ERROR] Workflow stopped at %STEP%. 1>&2
exit /b 1
