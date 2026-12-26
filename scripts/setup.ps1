<#
.SYNOPSIS
    Prepara o ambiente local de desenvolvimento do Avaliador Inteligente de Veículos Usados.

.DESCRIPTION
    Script idempotente para Windows (PowerShell):
    - Copia .env.example para .env (e frontend/.env.example para frontend/.env) se ainda não existirem.
    - Cria o diretório data/ para o banco SQLite local.
    - Cria o ambiente virtual Python (backend/.venv) e instala dependências do backend.
    - Instala dependências do frontend (npm install) quando frontend/package.json existir.

.PARAMETER WithAI
    Inclui a dependência opcional do Google Gemini (extra [ai]) na instalação do backend.

.EXAMPLE
    .\scripts\setup.ps1
    .\scripts\setup.ps1 -WithAI
#>

[CmdletBinding()]
param(
    [switch]$WithAI
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$BackendDir = Join-Path $RepoRoot "backend"
$FrontendDir = Join-Path $RepoRoot "frontend"
$DataDir = Join-Path $RepoRoot "data"
$VenvDir = Join-Path $BackendDir ".venv"
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"

Write-Host "==> Configurando ambiente em: $RepoRoot" -ForegroundColor Cyan

# 1. Arquivos .env (nunca sobrescreve configurações existentes)
$RootEnvExample = Join-Path $RepoRoot ".env.example"
$RootEnv = Join-Path $RepoRoot ".env"
if ((Test-Path $RootEnvExample) -and -not (Test-Path $RootEnv)) {
    Copy-Item -Path $RootEnvExample -Destination $RootEnv
    Write-Host "[OK] Criado .env a partir de .env.example." -ForegroundColor Green
} else {
    Write-Host "[INFO] .env já existe (mantido sem alterações)." -ForegroundColor DarkGray
}

$FrontendEnvExample = Join-Path $FrontendDir ".env.example"
$FrontendEnv = Join-Path $FrontendDir ".env"
if ((Test-Path $FrontendEnvExample) -and -not (Test-Path $FrontendEnv)) {
    Copy-Item -Path $FrontendEnvExample -Destination $FrontendEnv
    Write-Host "[OK] Criado frontend/.env a partir de frontend/.env.example." -ForegroundColor Green
}

# 2. Diretório de dados local (SQLite)
if (-not (Test-Path $DataDir)) {
    New-Item -ItemType Directory -Path $DataDir | Out-Null
    Write-Host "[OK] Diretório data/ criado." -ForegroundColor Green
}

# 3. Backend Python (.venv + dependências)
$PyProject = Join-Path $BackendDir "pyproject.toml"
if (Test-Path $PyProject) {
    if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
        throw "Python não encontrado no PATH. Instale Python 3.11+ antes de continuar."
    }

    if (-not (Test-Path $VenvPython)) {
        Write-Host "==> Criando ambiente virtual Python em backend/.venv..." -ForegroundColor Cyan
        & python -m venv $VenvDir
        if ($LASTEXITCODE -ne 0) { throw "Falha ao criar ambiente virtual Python." }
    } else {
        Write-Host "[INFO] Ambiente virtual backend/.venv já existe." -ForegroundColor DarkGray
    }

    Write-Host "==> Atualizando pip e instalando dependências do backend..." -ForegroundColor Cyan
    & $VenvPython -m pip install --upgrade pip
    if ($LASTEXITCODE -ne 0) { throw "Falha ao atualizar pip." }

    $Extras = if ($WithAI) { ".[dev,ai]" } else { ".[dev]" }
    Push-Location $BackendDir
    try {
        & $VenvPython -m pip install -e $Extras
        if ($LASTEXITCODE -ne 0) { throw "Falha ao instalar dependências do backend ($Extras)." }
    } finally {
        Pop-Location
    }
    Write-Host "[OK] Dependências do backend instaladas ($Extras)." -ForegroundColor Green
} else {
    Write-Host "[AVISO] backend/pyproject.toml não encontrado; pulando setup do backend." -ForegroundColor Yellow
}

# 4. Frontend Node (quando package.json estiver presente)
$PackageJson = Join-Path $FrontendDir "package.json"
if (Test-Path $PackageJson) {
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        throw "npm não encontrado no PATH. Instale Node.js 20+ antes de continuar."
    }

    Write-Host "==> Instalando dependências do frontend..." -ForegroundColor Cyan
    Push-Location $FrontendDir
    try {
        & npm install
        if ($LASTEXITCODE -ne 0) { throw "Falha ao executar npm install no frontend." }
    } finally {
        Pop-Location
    }
    Write-Host "[OK] Dependências do frontend instaladas." -ForegroundColor Green
} else {
    Write-Host "[INFO] frontend/package.json ainda não existe; setup do frontend será habilitado na Fase 2." -ForegroundColor DarkGray
}

Write-Host "`nSetup concluído com sucesso!" -ForegroundColor Green
