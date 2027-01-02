<#
 Writes down which window is in front and what has the cursor, whenever that
 changes. Only for the Windows test: it explains a failure without a picture.
#>
param([string]$Out)
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
Add-Type @"
using System;using System.Text;using System.Runtime.InteropServices;
public static class Watch {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr w, out uint id);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr w, StringBuilder t, int n);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr w, StringBuilder t, int n);
 [DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();
}
"@
function Cut($text){$text=([string]$text) -replace '\s+',' ';if($text.Length -gt 90){$text.Substring(0,90)+'~'}else{$text}}
$last=''
while($true){
 $w=[Watch]::GetForegroundWindow();$id=[uint32]0;[void][Watch]::GetWindowThreadProcessId($w,[ref]$id)
 $title=New-Object Text.StringBuilder 300;[void][Watch]::GetWindowText($w,$title,300);$class=New-Object Text.StringBuilder 100;[void][Watch]::GetClassName($w,$class,100)
 $focus='';try{$e=[Windows.Automation.AutomationElement]::FocusedElement.Current;$focus=$e.ControlType.ProgrammaticName.Replace('ControlType.','')+' "'+(Cut $e.Name)+'" '+$e.ClassName+' #'+$e.AutomationId}catch{$focus='?'}
 $line=(Get-Process -Id $id -ErrorAction SilentlyContinue).ProcessName+' ['+$class+'] "'+(Cut $title)+'" | cursor: '+$focus+' | clipboard '+[Watch]::GetClipboardSequenceNumber()
 if($line -ne $last){$last=$line;[IO.File]::AppendAllText($Out,(Get-Date -Format 'HH:mm:ss.f')+' '+$line+"`r`n")}
 Start-Sleep -Milliseconds 150
}
