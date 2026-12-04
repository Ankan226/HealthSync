$url = "http://localhost:5000"
$start = Get-Date
curl.exe -s -X POST "$url/chaos/crash" | Out-Null
$down = $null
while ($true) {
  $c = curl.exe -s -o NUL -w "%{http_code}" --max-time 1 "$url/health"
  $now = Get-Date
  if ($c -ne "200" -and -not $down) { $down = $now; "Outage detected at " + $down.ToString("HH:mm:ss.fff") }
  if ($c -eq "200" -and $down) { break }
  Start-Sleep -Milliseconds 200
}
"Recovered at " + $now.ToString("HH:mm:ss.fff")
"Automatic TTR: {0:N2} seconds" -f ($now - $down).TotalSeconds
"Total from crash command: {0:N2} seconds" -f ($now - $start).TotalSeconds