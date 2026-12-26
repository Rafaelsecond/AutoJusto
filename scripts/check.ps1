<#
.SYNOPSIS
    Executa verificações de qualidade (lint, formatação e testes) do projeto.

.DESCRIPTION
    Roda automaticamente as verificações disponíveis no backend (ruff e pytest)
    e no frontend (lint, testes e build via npm), retornando código de saída
    diferente de zero caso alguma etapa falhe.

.EXAMPLE
    .\scripts\check.ps1
#>

[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$BackendDir = Join-Path $RepoRoot "backend"
$FrontendDir = Join-Path $RepoRoot "frontend"
$VenvDir = Join-Path $BackendDir ".venv"
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"
$VenvRuff = Join-Path $VenvDir "Scripts\ruff.exe"
$VenvPytest = Join-Path $VenvDir "Scripts\pytest.exe"

$Failures = [System.Collections.Generic.List[string]]::new()

function Invoke-CheckStep {
    param(
        [Parameter(Mandatory)] [string]$Name,
        [Parameter(Mandatory)] [scriptblock]$Action
    )

    Write-Host "`n==> $Name" -ForegroundColor Cyan
    & $Action
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[FALHA] $Name (exit code $LASTEXITCODE)" -ForegroundColor Red
        $Failures.Add($Name)
    } else {
        Write-Host "[OK] $Name" -ForegroundColor Green
    }
}

# ==============================================================================
# 1. Verificações do Backend (Python)
# ==============================================================================
$PythonFiles = @(Get-ChildItem -Path $BackendDir -Filter "*.py" -Recurse -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -notmatch "[\\/]\.venv[\\/]" -and $_.FullName -notmatch "[\\/]__pycache__[\\/]" })

if ($PythonFiles.Count -gt 0) {
    if (-not (Test-Path $VenvPython)) {
        Write-Host "[FALHA] Ambiente virtual backend/.venv não encontrado. Execute .\scripts\setup.ps1 primeiro." -ForegroundColor Red
        $Failures.Add("Backend venv")
    } else {
        Push-Location $BackendDir
        try {
            if (Test-Path $VenvRuff) {
                Invoke-CheckStep -Name "Backend: ruff check (lint)" -Action { & $VenvRuff check . }
                Invoke-CheckStep -Name "Backend: ruff format --check (formatação)" -Action { & $VenvRuff format --check . }
            } else {
                Write-Host "[AVISO] ruff não instalado no .venv." -ForegroundColor Yellow
            }

            $TestsDir = Join-Path $BackendDir "tests"
            $TestFiles = @(Get-ChildItem -Path $TestsDir -Filter "test_*.py" -Recurse -ErrorAction SilentlyContinue)
            if ((Test-Path $VenvPytest) -and ($TestFiles.Count -gt 0)) {
                Invoke-CheckStep -Name "Backend: pytest (testes)" -Action { & $VenvPytest }
            } else {
                Write-Host "[INFO] Nenhum arquivo de teste em backend/tests/ ainda." -ForegroundColor DarkGray
            }
        } finally {
            Pop-Location
        }
    }
} else {
    Write-Host "[INFO] Nenhum código Python em backend/ ainda; pulando verificações do backend." -ForegroundColor DarkGray
}

# ==============================================================================
# 2. Verificações do Frontend (Node / TypeScript)
# ==============================================================================
$PackageJsonPath = Join-Path $FrontendDir "package.json"
if (Test-Path $PackageJsonPath) {
    $Pkg = Get-Content -Path $PackageJsonPath -Raw | ConvertFrom-Json
    $Scripts = if ($Pkg.PSObject.Properties.Name -contains "scripts") { $Pkg.scripts } else { $null }

    Push-Location $FrontendDir
    try {
        if ($null -ne $Scripts -and ($Scripts.PSObject.Properties.Name -contains "lint")) {
            Invoke-CheckStep -Name "Frontend: npm run lint" -Action { & npm run lint }
        }
        if ($null -ne $Scripts -and ($Scripts.PSObject.Properties.Name -contains "test")) {
            Invoke-CheckStep -Name "Frontend: npm test -- --run" -Action { & npm test -- --run }
        }
        if ($null -ne $Scripts -and ($Scripts.PSObject.Properties.Name -contains "build")) {
            Invoke-CheckStep -Name "Frontend: npm run build" -Action { & npm run build }
        }
    } finally {
        Pop-Location
    }
} else {
    Write-Host "[INFO] frontend/package.json ainda não existe; pulando verificações do frontend." -ForegroundColor DarkGray
}

# ==============================================================================
# Resumo Final
# ==============================================================================
if ($Failures.Count -gt 0) {
    Write-Host "`nVerificação finalizada com falhas em: $($Failures -join ', ')" -ForegroundColor Red
    exit 1
}

Write-Host "`nTodas as verificações disponíveis passaram!" -ForegroundColor Green
exit 0
