<#
 Runs the report program on a real Windows desktop against a made-up Hub:
 set-up, the promotion-hub: link, the browser, copying and the save dialog.
 It changes the hosts file and the trusted certificates, so it only runs on a
 throw-away machine of GitHub Actions.
#>
if($env:GITHUB_ACTIONS -ne 'true'){throw 'Only for a throw-away GitHub Actions machine.'}
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path;$work=Join-Path $env:RUNNER_TEMP 'hub-test';$shots=Join-Path $work 'shots'
[void](New-Item -ItemType Directory -Path $shots -Force)
$script:failures=0
function Check($name,$ok,$more=''){if($ok){Write-Host "ok   $name"}else{$script:failures++;Write-Host "FAIL $name $more";Write-Host "::error::$name $more"}}
Add-Type -AssemblyName System.Windows.Forms,System.Drawing
function Shot($name){try{$b=[Windows.Forms.Screen]::PrimaryScreen.Bounds;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;$g=[Drawing.Graphics]::FromImage($i);$g.CopyFromScreen(0,0,0,0,$i.Size);$i.Save((Join-Path $shots "$name.png"));$g.Dispose();$i.Dispose()}catch{Write-Host "no screenshot: $($_.Exception.Message)"}}
function Show-Logs {
 Write-Host '--- nhat-ky.txt';$log=Join-Path $folder 'nhat-ky.txt';if(Test-Path $log){Get-Content $log -Encoding UTF8 | ForEach-Object {Write-Host $_}}
 Write-Host '--- made-up Hub';Get-Content (Join-Path $work 'hub.log'),(Join-Path $work 'hub-error.log')
}
function Explain {
 Write-Host '--- windows and cursor';Get-Content (Join-Path $work 'watch.log') -Encoding UTF8 | Select-Object -Last 250 | ForEach-Object {Write-Host $_}
 Write-Host '--- clipboard';try{Write-Host ([Windows.Forms.Clipboard]::GetDataObject().GetFormats() -join ', ');$t=[Windows.Forms.Clipboard]::GetText();Write-Host $t.Substring(0,[Math]::Min(300,$t.Length))}catch{Write-Host $_.Exception.Message}
 Write-Host '--- saved elsewhere';Get-ChildItem (Join-Path $env:USERPROFILE 'Downloads'),([Environment]::GetFolderPath('MyDocuments')),([Environment]::GetFolderPath('Desktop')) -ErrorAction SilentlyContinue | ForEach-Object {Write-Host "$($_.FullName) $($_.Length)"}
}

# --- The made-up Hub, trusted by this machine only.
Add-Content "$env:SystemRoot\System32\drivers\etc\hosts" "`r`n127.0.0.1 hub24.apollo.vn"
$password='qa-only';$pfx=Join-Path $work 'hub.pfx'
$cert=New-SelfSignedCertificate -DnsName 'hub24.apollo.vn' -CertStoreLocation Cert:\LocalMachine\My
[void](Export-PfxCertificate -Cert $cert -FilePath $pfx -Password (ConvertTo-SecureString $password -AsPlainText -Force))
[void](Import-PfxCertificate -FilePath $pfx -CertStoreLocation Cert:\LocalMachine\Root -Password (ConvertTo-SecureString $password -AsPlainText -Force))
$node=Start-Process node -ArgumentList "`"$PSScriptRoot\fake-hub.mjs`" `"$pfx`" $password" -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $work 'hub.log') -RedirectStandardError (Join-Path $work 'hub-error.log')
# No welcome screens of a browser that was never opened.
foreach($p in @('Google\Chrome','Microsoft\Edge')){$k="HKLM:\SOFTWARE\Policies\$p";[void](New-Item $k -Force);foreach($n in 'BrowserSignin','PromotionalTabsEnabled','DefaultBrowserSettingEnabled','SyncDisabled'){Set-ItemProperty $k $n ([int]($n -eq 'SyncDisabled'))};Set-ItemProperty $k 'HideFirstRunExperience' 1}

# --- Set-up, from a file marked as downloaded from the internet.
$program=Join-Path $work 'promotion-lay-bao-cao.ps1';Copy-Item (Join-Path $root 'reference\desktop\promotion-lay-bao-cao.ps1') $program
Set-Content -LiteralPath $program -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3"
$shell="$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$text=(''|& $shell -NoProfile -ExecutionPolicy Bypass -File $program) -join "`n"
$installed=Join-Path $env:LOCALAPPDATA 'Promotion-Hub\promotion-lay-bao-cao.ps1';$folder=Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Promotion-Hub'
Check 'the set-up finishes after Enter' ($text -match 'XONG') $text
Check 'the program is copied, without the downloaded mark' ((Test-Path $installed) -and -not (Get-Item $installed -Stream * | Where-Object Stream -eq 'Zone.Identifier'))
Check 'the folder exists before the first report' (Test-Path $folder)
$command=(Get-ItemProperty 'HKCU:\Software\Classes\promotion-hub\shell\open\command').'(default)'
Check 'the link starts the installed program only' ($command -eq "`"$shell`" -NoProfile -ExecutionPolicy RemoteSigned -File `"$installed`" -Link `"%1`"") $command

# --- The link, as the browser hands it to Windows.
$watch=Start-Process $shell -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\watch.ps1`" -Out `"$(Join-Path $work 'watch.log')`"" -PassThru -WindowStyle Hidden
function Wait-File($name,$seconds){
 $file=Join-Path $folder $name;$until=(Get-Date).AddSeconds($seconds);$n=0
 while((Get-Date) -lt $until){if(Test-Path $file){return [IO.File]::ReadAllText($file)};if($n++ % 10 -eq 0){Shot ($name+'-'+$n)};Start-Sleep 1}
 return ''
}
Start-Process 'promotion-hub:v4/bao-cao/2027-01/0/12'
$page=Wait-File 'Hub_TransferPaymentList_2027-01.html' 150
Check 'a report whose cells cannot be copied is taken through the save dialog' (([regex]::Matches($page,'Transfer fee')).Count -eq 40 -and $page -match 'Transfer date') "length $($page.Length)"
if(-not $page){Explain;Show-Logs;exit 1}   # The next ones wait for this one, so they would only repeat it.
Check 'nothing but the table is kept' ($page -and $page -notmatch '<script|<input|user-select')
$page=Wait-File 'Hub_PaymentByCourse_2027-01.html' 120
if(-not $page){$page=Wait-File 'Hub_ExportByCourse_2027-01.html' 1}
Check 'a report that can be copied is saved' (([regex]::Matches($page,'QA2701-CT-')).Count -eq 12) "length $($page.Length)"
Start-Sleep 8
Start-Process 'promotion-hub:v4/danh-sach/c2701'
$page=Wait-File 'Hub_ContractList_2027-01.html' 150
Check 'the contract list keeps the detail link of every code' (([regex]::Matches($page,'/contract/detail/90\d\d')).Count -eq 25) "length $($page.Length)"
Start-Sleep 8
Check 'no temporary page is left behind' (-not (Get-ChildItem ([IO.Path]::GetTempPath()) -Directory -Filter 'promotion-*'))
$before=(Get-ChildItem $folder -Filter '*.html').Count
Start-Process 'promotion-hub:v4/bao-cao/2027-01/0/1%22%20-Month%202026-12';Start-Sleep 6;Shot 'bad-link'
Check 'a link of any other form does nothing' ((Get-ChildItem $folder -Filter '*.html').Count -eq $before -and -not (Get-Process chrome,msedge -ErrorAction SilentlyContinue | Where-Object MainWindowTitle -match '2026-12'))
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object CommandLine -match 'promotion-hub:' | ForEach-Object {Stop-Process -Id $_.ProcessId -Force}

# --- The same in Chrome, as on a computer where Chrome is the default browser.
Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
$chrome=(Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe').'(default)'
Start-Process $chrome '--no-first-run about:blank';Start-Sleep 8
$run=Join-Path $work 'chrome.ps1'
Set-Content -LiteralPath $run -Encoding UTF8 -Value ". '$installed'`r`nfunction Get-BrowserPath { '$chrome' }`r`nexit (@(Start-HubReports @(Get-HubPlan '2026-12' 0 @('transfer','export')))[-1])"
$job=Start-Process $shell -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$run`"" -PassThru
$page=Wait-File 'Hub_TransferPaymentList_2026-12.html' 120
Check 'Chrome: a report whose cells cannot be copied is taken through the save dialog' (([regex]::Matches($page,'Transfer fee')).Count -eq 40) "length $($page.Length)"
$page=Wait-File 'Hub_PaymentByCourse_2026-12.html' 90
Check 'Chrome: a report that can be copied is saved' (([regex]::Matches($page,'QA2701-CT-')).Count -eq 12) "length $($page.Length)"
if($script:failures){Explain}
Check 'nothing was saved anywhere else' (-not (Get-ChildItem (Join-Path $env:USERPROFILE 'Downloads') -ErrorAction SilentlyContinue | Where-Object Extension -match 'htm'))
if(-not $job.HasExited){Start-Sleep 5;Stop-Process -Id $job.Id -Force -ErrorAction SilentlyContinue}
$before=(Get-ChildItem $folder -Filter '*.html').Count

# --- Removal.
$text=('XOA',''|& $shell -NoProfile -ExecutionPolicy Bypass -File $program) -join "`n"
Check 'XOA removes the program and the link, and keeps the reports' (-not (Test-Path 'HKCU:\Software\Classes\promotion-hub') -and -not (Test-Path $installed) -and (Get-ChildItem $folder -Filter '*.html').Count -eq $before) $text

Show-Logs
Stop-Process -Id $node.Id,$watch.Id -Force
Write-Host "failures: $script:failures";exit [int]($script:failures -gt 0)
