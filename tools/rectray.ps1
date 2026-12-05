# tools/rectray.ps1 -Flag <file> -Text <tooltip>
# A red dot in the tray while tools/record.js records (balloon on start and stop); gone when the flag file is deleted.
# No window: only the tray icon and Windows' own balloon.
param([Parameter(Mandatory = $true)][string]$Flag, [string]$Text = "GD recording")
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$bmp = New-Object System.Drawing.Bitmap 16, 16
$g = [System.Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode = "AntiAlias"
$g.FillEllipse([System.Drawing.Brushes]::Red, 2, 2, 12, 12); $g.Dispose()
$ni = New-Object System.Windows.Forms.NotifyIcon
$ni.Icon = [System.Drawing.Icon]::FromHandle($bmp.GetHicon()); $ni.Text = $Text.Substring(0, [Math]::Min(63, $Text.Length)); $ni.Visible = $true
$ni.ShowBalloonTip(3000, "Recording", "$Text - play, it records by itself", "Info")
while (Test-Path $Flag) { Start-Sleep -Milliseconds 500; [System.Windows.Forms.Application]::DoEvents() }
$ni.ShowBalloonTip(3000, "Recording saved", "Claude cuts the clean run when GD closes", "Info")
Start-Sleep -Seconds 3
$ni.Visible = $false; $ni.Dispose()
