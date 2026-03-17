#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Installs meeting-reminders as an at-login Task Scheduler task.

.DESCRIPTION
    Creates a Task Scheduler task named "MeetingReminders" that runs
    automatically when you log in. No password is stored anywhere —
    the task runs as the current logged-in user via Windows' built-in
    "run at logon" mechanism.

.NOTES
    Run once from the project folder:
        .\install.ps1
#>

$ErrorActionPreference = 'Stop'
$TaskName   = 'MeetingReminders'
$ProjectRoot = Split-Path $PSScriptRoot -Parent

# Locate node.exe
try {
    $NodeExe = (Get-Command node -ErrorAction Stop).Source
} catch {
    Write-Error "Node.js not found in PATH. Install it from https://nodejs.org and try again."
    exit 1
}

# Path to main.js — resolve relative to project root
$MainScript = Join-Path $ProjectRoot 'src\main.js'
if (-not (Test-Path $MainScript)) {
    Write-Error "Could not find src\main.js at: $MainScript"
    exit 1
}

# Install npm dependencies
Write-Host "Running npm install..."
push-location $ProjectRoot
try {
    npm install --prefer-offline 2>&1 | Write-Host
    if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
} finally {
    pop-location
}

Write-Host "Creating Task Scheduler task '$TaskName'..."
Write-Host "  Node  : $NodeExe"
Write-Host "  Script: $MainScript"

# Build the task action — run via PowerShell so no console window appears
$Action  = New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument "-WindowStyle Hidden -NonInteractive -Command `"& '$NodeExe' '$MainScript'`""
$Trigger = New-ScheduledTaskTrigger -AtLogOn
$Settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit (New-TimeSpan -Hours 0) `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1) `
    -StartWhenAvailable

# Register (or overwrite) the task — runs as current user, highest available privileges
Register-ScheduledTask `
    -TaskName $TaskName `
    -Action   $Action `
    -Trigger  $Trigger `
    -Settings $Settings `
    -RunLevel Highest `
    -Force | Out-Null

Write-Host "Task '$TaskName' created successfully."

# Start it immediately so you don't need to log off and back on
Write-Host "Starting task now..."
try {
    Start-ScheduledTask -TaskName $TaskName
    Write-Host "meeting-reminders is now running."
} catch {
    Write-Warning "Could not start the task immediately - it will start on next login."
}
