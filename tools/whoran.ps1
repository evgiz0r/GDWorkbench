# powershell -File tools/whoran.ps1 <out>   (PC only) once a second while GeometryDash runs (waits up to 15 min for it): the time and the 7 programs that used most CPU (ms) in that second, to explain slow frames in a play
param($out)
$t0=Get-Date; while(-not (Get-Process GeometryDash -ErrorAction SilentlyContinue)){ if(((Get-Date)-$t0).TotalMinutes -gt 15){exit}; Start-Sleep 2 }
(Get-Process -Id $PID).PriorityClass='BelowNormal'; $prev=@{}; "" | Out-File $out -Encoding utf8
while(Get-Process GeometryDash -ErrorAction SilentlyContinue){ $now=Get-Date; $r=@(); $cur=@{}
 foreach($p in [Diagnostics.Process]::GetProcesses()){ try{$c=$p.TotalProcessorTime.TotalMilliseconds}catch{continue}; $cur[$p.Id]=$c; if($prev.ContainsKey($p.Id)){ $d=$c-$prev[$p.Id]; if($d -gt 15){$r+=[pscustomobject]@{n="$($p.ProcessName):$($p.Id)";d=$d}} } }
 $prev=$cur; $now.ToString("HH:mm:ss.fff")+" "+(($r|Sort-Object d -Descending|Select-Object -First 7|%{"$($_.n)=$([int]$_.d)"}) -join " ") | Out-File $out -Append -Encoding utf8
 Start-Sleep -Milliseconds 900 }
