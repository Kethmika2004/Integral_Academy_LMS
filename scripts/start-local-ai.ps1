# Integral Academy — One-Command Local AI Setup & Startup (Windows PowerShell)
# Enforces loopback-only Ollama (127.0.0.1:11434), 1 loaded model at a time (RTX 4050 6 GB VRAM safe),
# stage-aware timeouts, and strict $0.00 cloud AI spending cap.

$ErrorActionPreference = "Stop"

$ollamaBin = "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe"
if (-not (Test-Path $ollamaBin)) {
  $cmd = Get-Command ollama -ErrorAction SilentlyContinue
  if ($cmd) {
    $ollamaBin = $cmd.Source
  } else {
    Write-Host "Ollama not found. Install from https://ollama.com/download/windows" -ForegroundColor Yellow
    exit 1
  }
}

$env:OLLAMA_HOST = "127.0.0.1:11434"
$env:OLLAMA_MAX_LOADED_MODELS = "1"
$env:OLLAMA_NUM_PARALLEL = "1"
$env:OLLAMA_KEEP_ALIVE = "10m"
$env:AI_MODE = "local"
$env:AI_PROVIDER = "ollama"
$env:AI_TEXT_MODEL = "qwen3:4b-instruct-2507-q4_K_M"
$env:AI_VISION_MODEL = "gemma3:4b"
$env:AI_NUM_CTX = "4096"
$env:AI_CONNECT_TIMEOUT_MS = "10000"
$env:AI_MODEL_INIT_TIMEOUT_MS = "120000"
$env:AI_FIRST_TOKEN_TIMEOUT_MS = "120000"
$env:AI_STREAM_INACTIVITY_TIMEOUT_MS = "60000"
$env:AI_TOTAL_TIMEOUT_MS = "300000"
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

Write-Host "`nRecommended RTX 4050 (6 GB VRAM) models:" -ForegroundColor Yellow
Write-Host "  Primary math & bilingual tutor: ollama pull qwen3:4b"
Write-Host "  Optional vision OCR model:      ollama pull gemma3:4b"
