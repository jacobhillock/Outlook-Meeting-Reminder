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

function Escape-TaskXml([string]$Value) {
    return [System.Security.SecurityElement]::Escape($Value)
}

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

$CurrentIdentity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
$UserSid = $CurrentIdentity.User.Value
$TaskArguments = "-WindowStyle Hidden -NonInteractive -Command `"& '$NodeExe' '$MainScript'`""
$TaskXml = @"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
    <RegistrationInfo>
        <Description>Moves the Outlook reminder popup to the mouse cursor until dismissed.</Description>
        <URI>\$TaskName</URI>
    </RegistrationInfo>
    <Triggers>
        <LogonTrigger>
            <Enabled>true</Enabled>
            <UserId>$(Escape-TaskXml $UserSid)</UserId>
        </LogonTrigger>
        <SessionStateChangeTrigger>
            <Enabled>true</Enabled>
            <StateChange>SessionUnlock</StateChange>
            <UserId>$(Escape-TaskXml $UserSid)</UserId>
        </SessionStateChangeTrigger>
    </Triggers>
    <Principals>
        <Principal id="Author">
            <UserId>$(Escape-TaskXml $UserSid)</UserId>
            <LogonType>InteractiveToken</LogonType>
            <RunLevel>HighestAvailable</RunLevel>
        </Principal>
    </Principals>
    <Settings>
        <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
        <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
        <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
        <AllowHardTerminate>true</AllowHardTerminate>
        <StartWhenAvailable>true</StartWhenAvailable>
        <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
        <IdleSettings>
            <StopOnIdleEnd>false</StopOnIdleEnd>
            <RestartOnIdle>false</RestartOnIdle>
        </IdleSettings>
        <AllowStartOnDemand>true</AllowStartOnDemand>
        <Enabled>true</Enabled>
        <Hidden>false</Hidden>
        <RunOnlyIfIdle>false</RunOnlyIfIdle>
        <WakeToRun>false</WakeToRun>
        <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
        <Priority>7</Priority>
        <RestartOnFailure>
            <Interval>PT1M</Interval>
            <Count>3</Count>
        </RestartOnFailure>
    </Settings>
    <Actions Context="Author">
        <Exec>
            <Command>powershell.exe</Command>
            <Arguments>$(Escape-TaskXml $TaskArguments)</Arguments>
            <WorkingDirectory>$(Escape-TaskXml $ProjectRoot)</WorkingDirectory>
        </Exec>
    </Actions>
</Task>
"@

Register-ScheduledTask -TaskName $TaskName -Xml $TaskXml -Force | Out-Null

Write-Host "Task '$TaskName' created successfully."
Write-Host "  Triggers: logon + workstation unlock"
Write-Host "  Multiple instances: ignore new trigger if already running"

# Start it immediately so you don't need to log off and back on
Write-Host "Starting task now..."
try {
    Start-ScheduledTask -TaskName $TaskName
    Write-Host "meeting-reminders is now running."
} catch {
    Write-Warning "Could not start the task immediately - it will start on next login."
}
