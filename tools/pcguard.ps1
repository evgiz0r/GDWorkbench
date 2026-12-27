# prints "ms since the last keyboard or mouse input,cursor x,cursor y" once a second and keeps the screen awake (tools/playtest.js reads it)
Add-Type @'
using System;using System.Runtime.InteropServices;
public class G{[StructLayout(LayoutKind.Sequential)]public struct L{public uint s;public uint t;}[DllImport("user32.dll")]public static extern bool GetLastInputInfo(ref L l);[DllImport("user32.dll")]public static extern bool GetCursorPos(out P p);public struct P{public int x;public int y;}[DllImport("kernel32.dll")]public static extern uint SetThreadExecutionState(uint f);
public static uint Ms(){L l=new L();l.s=8;GetLastInputInfo(ref l);return unchecked((uint)Environment.TickCount-l.t);}}
'@
[void][G]::SetThreadExecutionState([uint32]"0x80000003")
while($true){$p=New-Object G+P;[void][G]::GetCursorPos([ref]$p);[Console]::Out.WriteLine("$([G]::Ms()),$($p.x),$($p.y)");Start-Sleep -Milliseconds 1000}
