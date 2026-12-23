param([Parameter(Mandatory)][ValidateSet('Iniciar','Apagar')][string]$Accion)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

# Solo se detienen procesos con la etiqueta y la ruta exacta de este proyecto.
$services = @(
    @{ Name='Backend'; Script='backend\src\server.js'; Log='api'; Tail='' }
    @{ Name='Frontend'; Script='node_modules\vite\bin\vite.js'; Log='web'; Tail=' frontend' }
)
if ($Accion -eq 'Iniciar') {
    $node = (Get-Command node.exe).Source
    $config = & $node --input-type=module -e "import {apiPort,webPort} from './backend/src/config/env.js';console.log(JSON.stringify({apiPort,webPort,webHost:process.env.WEB_HOST??'0.0.0.0'}))"
    if ($LASTEXITCODE -ne 0) { throw 'Comprueba la configuración de En Casa.' }
    $settings = $config | ConvertFrom-Json
    if ($settings.webHost -notmatch '^[a-zA-Z0-9:.\-]+$') { throw 'WEB_HOST no es válido.' }
    $services[0].Port = $settings.apiPort
    $services[1].Port = $settings.webPort
}

function Get-FamilyProcess($service) {
    $candidates = Get-CimInstance Win32_Process -Filter "Name='node.exe'"
    foreach ($candidate in $candidates) {
        if ($candidate.CommandLine -and $candidate.CommandLine.TrimEnd() -match $service.SignaturePattern) {
            $process = Get-Process -Id $candidate.ProcessId -ErrorAction SilentlyContinue
            # Verificar otra vez la identidad con el handle del proceso abierto.
            if ($process -and $process.Handle) {
                $identity = Get-CimInstance Win32_Process -Filter "ProcessId=$($process.Id)"
                if ($identity.CommandLine -eq $candidate.CommandLine -and !$process.HasExited) {
                    return $process
                }
            }
        }
    }
}
function Test-FamilyPort($port) {
    $network = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
    return $network.GetActiveTcpListeners().Port -contains $port
}
function Stop-FamilyProcess($process) {
    if (!$process.HasExited) {
        $process.Kill()
        if (!$process.WaitForExit(5000)) { throw 'El proceso sigue activo.' }
    }
}

$started = @()
try {
    $lock = [IO.File]::Open((Join-Path $PSScriptRoot 'control.local'), 'OpenOrCreate','ReadWrite','None')
    foreach ($service in $services) {
        $scriptPath = Join-Path $PSScriptRoot $service.Script
        $service.Arguments = '--title=en-casa "' + $scriptPath + '"' + $service.Tail
        $service.SignaturePattern = ' ' + [regex]::Escape($service.Arguments)
        if ($service.Name -eq 'Frontend') {
            $service.SignaturePattern += '(?: --host [a-zA-Z0-9:.\-]+)?'
            if ($Accion -eq 'Iniciar') { $service.Arguments += ' --host ' + $settings.webHost }
        }
        $service.SignaturePattern += '$'
        $service.Process = Get-FamilyProcess $service
        if ($Accion -eq 'Apagar') {
            if ($service.Process) {
                Stop-FamilyProcess $service.Process
                Write-Host "$($service.Name) apagado."
            } else {
                Write-Host "$($service.Name) sin proceso iniciado por este acceso."
            }
        } elseif (!$service.Process -and (Test-FamilyPort $service.Port)) {
            throw "Puerto $($service.Port) ocupado. Cierra el servidor correspondiente antes de iniciar."
        }
    }
    if ($Accion -eq 'Iniciar') {
        foreach ($service in $services) {
            if (!$service.Process) {
                Write-Host "Iniciando $($service.Name)..."
                $service.Process = Start-Process -FilePath $node -ArgumentList $service.Arguments -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput "$PSScriptRoot\$($service.Log).log" -RedirectStandardError "$PSScriptRoot\$($service.Log)-error.log"
                $started += $service.Process
            }
            $limit = [DateTime]::Now.AddSeconds(25)
            while (!$service.Process.HasExited -and [DateTime]::Now -lt $limit) {
                if (Test-FamilyPort $service.Port) { break }
                Start-Sleep -Milliseconds 250
            }
            if ($service.Process.HasExited -or !(Test-FamilyPort $service.Port)) {
                throw "Fallo en $($service.Name). Comprueba MySQL80 y revisa $($service.Log)-error.log."
            }
        }
        Write-Host ("Aplicacion lista en http://localhost:" + $settings.webPort + "/")
    }
} catch {
    foreach ($process in $started) { Stop-FamilyProcess $process }
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    if ($lock) { $lock.Dispose() }
}
