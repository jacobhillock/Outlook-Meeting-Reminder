#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Removes the MeetingReminders Task Scheduler task.

.NOTES
    Run once from the project folder:
        .\uninstall.ps1
#>

$ErrorActionPreference = 'Stop'
$TaskName    = 'MeetingReminders'
$ProjectRoot = Split-Path $PSScriptRoot -Parent

# Stop the task if it is currently running
Write-Host "Stopping task '$TaskName' (if running)..."
try {
    Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
} catch {}

# Delete the task
Write-Host "Deleting task '$TaskName'..."
try {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "Task '$TaskName' removed."
} catch {
    Write-Error "Failed to remove task. Make sure you are running as Administrator."
    exit 1
}

# Kill any remaining node.exe process running main.js
$MainScript = Join-Path $ProjectRoot 'src\main.js'
Get-WmiObject Win32_Process -Filter "Name='node.exe'" |
    Where-Object { $_.CommandLine -like "*main.js*" } |
    ForEach-Object {
        Write-Host "Terminating node.exe process (PID $($_.ProcessId))..."
        $_.Terminate() | Out-Null
    }

# Remove node_modules
$ModulesPath = Join-Path $ProjectRoot 'node_modules'
if (Test-Path $ModulesPath) {
    Write-Host "Removing node_modules..."
    Remove-Item $ModulesPath -Recurse -Force
}

Write-Host "Done."
