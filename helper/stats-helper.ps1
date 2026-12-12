# Notcher - game strip stats helper
# Runs only while the game strip is visible. Prints one JSON line about every 1.5 s:
# GPU utilisation (any vendor), network speed (all adapters) and CPU temperature when Windows exposes it.

$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$tempAvailable = $true

while ($true) {
  $msg = @{ type = 'gstats' }

  try {
    # one 1-second sample for GPU load and network throughput
    $samples = (Get-Counter -Counter @('\GPU Engine(*engtype_3D)\Utilization Percentage', '\Network Interface(*)\Bytes Received/sec', '\Network Interface(*)\Bytes Sent/sec') -ErrorAction SilentlyContinue).CounterSamples
    $gpu = 0.0; $down = 0.0; $up = 0.0; $hasGpu = $false
    foreach ($x in $samples) {
      $p = $x.Path.ToLower()
      if ($p -like '*gpu engine*') { $gpu += $x.CookedValue; $hasGpu = $true }
      elseif ($p -like '*bytes received/sec') { $down += $x.CookedValue }
      elseif ($p -like '*bytes sent/sec') { $up += $x.CookedValue }
    }
    $msg.gpu = if ($hasGpu) { [math]::Round([math]::Min(100, $gpu), 0) } else { $null }
    $msg.down = [math]::Round($down, 0)
    $msg.up = [math]::Round($up, 0)
  } catch { $msg.gpu = $null }

  if ($tempAvailable) {
    try {
      $z = Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction Stop | Select-Object -First 1
      $msg.cpuTemp = [math]::Round(($z.CurrentTemperature / 10) - 273.15, 0)
    } catch { $tempAvailable = $false }   # needs admin on most PCs; stop trying
  }

  [Console]::Out.WriteLine(($msg | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 400
}
