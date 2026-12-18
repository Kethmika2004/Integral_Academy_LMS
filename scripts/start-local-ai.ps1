# Integral Academy — One-Command Local AI Setup & Startup (Windows PowerShell)
# Enforces loopback-only Ollama (127.0.0.1:11434), 1 loaded model at a time (6 GB VRAM safe), and $0.00 spending cap.

$ErrorActionPreference = "Stop"

$ollamaBin = "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe"
if (-not (Test-Path $ollamaBin)) {
  Write-Host "Ollama not found at $ollamaBin. Install from https://ollama.com/download/windows" -ForegroundColor Yellow
  exit 1
}

$env:OLLAMA_HOST = "127.0.0.1:11434"
$env:OLLAMA_MAX_LOADED_MODELS = "1"
$env:OLLAMA_NUM_PARALLEL = "1"
$env:OLLAMA_KEEP_ALIVE = "5m"
$env:AI_MODE = "local"
$env:AI_PROVIDER = "ollama"
$env:AI_CLOUD_ENABLED = "false"
$env:AI_SPENDING_CAP_USD = "0"

Write-Host "Checking local Ollama daemon on 127.0.0.1:11434..." -ForegroundColor Cyan
try {
  Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 | Out-Null
  Write-Host "Ollama daemon is already running." -ForegroundColor Green
} catch {
  Write-Host "Starting Ollama daemon (loopback only)..." -ForegroundColor Cyan
  Start-Process -FilePath $ollamaBin -ArgumentList "serve" -WindowStyle Hidden
  Start-Sleep -Seconds 3
}

Write-Host "Checking Python SymPy + pypdf verification worker..." -ForegroundColor Cyan
'{"op":"health"}' | python services/math-engine/math_service.py

Write-Host "Installed local Ollama models:" -ForegroundColor Cyan
& $ollamaBin list

Write-Host "`nTo pull the recommended RTX 4050 models (if not yet downloaded):" -ForegroundColor Yellow
Write-Host "  & `"$ollamaBin`" pull qwen3:4b"
Write-Host "  & `"$ollamaBin`" pull gemma3:4b"
