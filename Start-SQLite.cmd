@echo off
setlocal
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>&1
if errorlevel 1 set "NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%NODE%" -v >nul 2>&1
if errorlevel 1 (
 echo Please install Node.js 24 LTS.
 pause
 exit /b 1
)
if not defined MYSQL_HOME if exist "%ProgramFiles%\MySQL\MySQL Server 8.0\bin\mysqld.exe" set "MYSQL_HOME=%ProgramFiles%\MySQL\MySQL Server 8.0"
set "DB_DRIVER=sqlite"
echo http://127.0.0.1:18114/
"%NODE%" server\start.mjs
if errorlevel 1 pause
