# Run from the repository root with the model already loaded into Ollama.
$ErrorActionPreference = 'Stop'
$service = docker compose -f compose.yaml -f compose.bench.yaml ps -q inference
if (!$service) { throw 'Start the inference service first' }
$job = Start-Job -ArgumentList $service -ScriptBlock {
    param($id)
    while ($true) {
        docker stats --no-stream --format '{{.CPUPerc}} {{.MemUsage}}' $id
        Start-Sleep -Seconds 2
    }
}
try {
    node scripts/benchmark.ts 60
    if ($LASTEXITCODE) { throw 'Benchmark failed' }
} finally {
    Stop-Job $job
    $samples = Receive-Job $job
    Remove-Job $job
    $samples | ForEach-Object { "inference sample: $_" }
}

