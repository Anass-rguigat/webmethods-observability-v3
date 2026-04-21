# Trafic de démo vers les simulateurs (équivalent de traffic-generator.sh sous Windows).
$ErrorActionPreference = "Stop"
$BaseUrl = "http://localhost:8081"
$Count = 0
Write-Host "=== WM Traffic Generator (PowerShell) ==="
while ($true) {
  $Count++
  $cid = "WM-$([guid]::NewGuid().ToString())"
  $body = '{"service":"pub.demo:process","caller":"traffic-generator"}'
  Invoke-RestMethod -Uri "$BaseUrl/is/invoke" -Method Post `
    -ContentType "application/json" `
    -Headers @{ "X-WM-Correlation-Id" = $cid } `
    -Body $body | Out-Null
  Write-Host ("[{0}] Request #{1} sent (correlationId: {2})" -f (Get-Date -Format "HH:mm:ss"), $Count, $cid)
  if (($Count % 10) -eq 0) {
    Invoke-RestMethod -Uri "http://localhost:8082/um/consume" -Method Post `
      -ContentType "application/json" `
      -Body '{"queue":"ORDERS_QUEUE"}' | Out-Null
    Write-Host ("[{0}] UM consume triggered" -f (Get-Date -Format "HH:mm:ss"))
  }
  Start-Sleep -Seconds 2
}
