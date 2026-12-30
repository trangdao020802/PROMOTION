# Logic checks of reference/desktop/promotion-lay-bao-cao.ps1 (run by report-folder.test.mjs).
. $args[0]
$ErrorActionPreference='Stop'
$fail=0;function Check($name,$ok){if($ok){"ok   $name"}else{"FAIL $name";$script:fail++}}
$plan=@(Get-HubPlan '2026-12' 1 @('transfer','export','payment'));Check 'plan 6' ($plan.Count -eq 6)
"URLS "+(($plan|ForEach-Object{$_.Id+' '+$_.Month+' '+$_.Url}) -join "`n")
Check 'jan->dec' ((Get-HubPlan '2027-01' 1 @('payment'))[1].Month -eq '2026-12')
$pay=(Get-HubPlan '2026-12' 0 @('payment'));$item=@($pay)[0]
function Cf($url,$body){$h="Version:0.9`r`nStartHTML:{0:D10}`r`nEndHTML:{1:D10}`r`nStartFragment:0`r`nEndFragment:0`r`nSourceURL:$url`r`n";$l=[Text.Encoding]::UTF8.GetByteCount(($h -f 0,0));$b=[Text.Encoding]::UTF8.GetByteCount($body);,([Text.Encoding]::UTF8.GetBytes(($h -f $l,($l+$b))+$body+"`0"))}
function Table($n,$total){$r='';for($i=1;$i -le $n;$i++){$r+="<tr style=`"color: rgb(1, 2, 3);`"><td class=`"x`">QA2612-PAY-00000$i</td><td>Học viên $i</td></tr>"};"<html><body><!--StartFragment--><table><tr><th>Payment code</th><th>VAT Invoice No.</th></tr>$r</table>"+$(if($total -ge 0){"<div>Showing 1 to $n of $total entries</div>"})+"<!--EndFragment--></body></html>"}
$copy=ConvertFrom-CfHtml (Cf $item.Url (Table 3 3));Check 'cf source' ($copy.Source -eq $item.Url);Check 'cf utf8' ($copy.Html.Contains('Học viên 3'))
$s=Get-CopyState $copy $item;Check 'ready' ($s.State -eq 'ready' -and $s.Total -eq 3 -and $s.Rows -eq 4);Check 'styles dropped' (-not $s.Html.Contains('rgb'))
Check 'partial' ((Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url (Table 50 1500))) $item).State -eq 'partial')
Check 'other report' ((Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url.Replace('2026-12','2026-11') (Table 3 3))) $item).State -eq 'other')
Check 'other site' ((Get-CopyState (ConvertFrom-CfHtml (Cf 'https://mail.example.com/' (Table 3 3))) $item).State -eq 'other')
Check 'login page' ((Get-CopyState (ConvertFrom-CfHtml (Cf 'https://hub24.apollo.vn:7777/account/login' '<html><body>x</body></html>')) $item).State -eq 'login')
Check 'input box' ((Get-CopyState ([pscustomobject]@{Source='';Html=$null}) $item).State -eq 'login')
Check 'nothing' ((Get-CopyState $null $item).State -eq 'none')
Check 'param order' ((Get-CopyState (ConvertFrom-CfHtml (Cf ($HubOrigin+'/report/PaymentList?ps=10000&region=1&toDate=2026-12-31&fromDate=2026-12-01&centers=87_66_27_59_74_78_36_95_67_44_45_99_70_23') (Table 3 3))) $item).State -eq 'ready')
$none='<html><body><table><tr><th>Payment code</th><th>VAT Invoice No.</th></tr><tr><td>No data available in table</td></tr></table></body></html>'
Check 'empty' ((Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url $none)) $item).State -eq 'empty')
Check 'header only = loading' ((Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url (Table 0 -1))) $item).State -eq 'loading')
# simulated run
function Run($script:copies,$fronts,$idles){
 $script:t=[datetime]'2026-12-30T08:00:00';$script:said=@();$script:opened=0;$script:asked=0;$script:n=0;$script:sent=0;$script:k=0;$script:fr=$fronts;$script:id=$idles
 $p=@{Say={param($x)$script:said+=$x};Ask={param($x)$script:asked++;$script:t=$script:t.AddSeconds(40)};Now={$script:t};Sleep={param($s)$script:t=$script:t.AddSeconds($s);$script:k++};Open={param($u)$script:opened++}
  Front={if($script:fr -and $script:k -le $script:fr.Count){$script:fr[$script:k-1]}else{'chrome'}};Idle={if($script:id -and $script:k -le $script:id.Count){$script:id[$script:k-1]}else{9000}}
  Copy={$script:sent++;$c=$script:copies[[Math]::Min($script:n,$script:copies.Count-1)];$script:n++;if($null -eq $c){return $null};if($c -is [string]){return ConvertFrom-CfHtml (Cf $item.Url $c)};return $c}}
 Wait-HubReport $item $p
}
$r=Run @($null,$none,(Table 0 -1),(Table 3 3),(Table 3 3)) @() @();Check 'blank -> no data -> rows: saves the rows, not the early empty table' ($r.Ok -and $r.Total -eq 3 -and -not $r.Empty)
$r=Run @((Table 2 -1),(Table 5 -1),(Table 9 -1),(Table 9 -1),(Table 9 -1),(Table 9 -1)) @() @();Check 'growing table without a total waits until it stops' ($r.Ok -and $r.Rows -eq 10 -and $script:sent -eq 6)
$r=Run @($none) @() @();Check 'empty only after a minute' ($r.Ok -and $r.Empty -and $script:sent -ge 13)
$r=Run @((Table 50 1500)) @() @();Check 'partial refused' (-not $r.Ok -and $r.Why -match '1500')
$r=Run @([pscustomobject]@{Source='';Html=$null},(Table 3 3)) @() @();Check 'login asks once and reopens' ($r.Ok -and $script:asked -eq 1 -and $script:opened -eq 2)
$r=Run @((Table 3 3)) @('excel','excel','chrome') @(9000,9000,300);Check 'no key sent to another window or while the user types' ($r.Ok -and $script:sent -eq 2 -and $script:k -eq 5)
$r=Run @($null) @() @();Check 'gives up after 35 minutes' (-not $r.Ok -and $r.Why -match '35')
$dir=Join-Path ([IO.Path]::GetTempPath()) ('ph'+[guid]::NewGuid());[void](New-Item -ItemType Directory $dir);$path=Save-HubReport $item (Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url (Table 3 3))) $item).Html $dir
Check 'file' ((Split-Path $path -Leaf) -eq 'Hub_PaymentList_2026-12.html' -and @(Get-ChildItem $dir).Count -eq 1);"FILE $path"
Add-Type -TypeDefinition $WindowsCode;Check 'windows code compiles' ([bool]('PromotionWindows' -as [type]))
Check 'choice 31' ((@('31'.ToCharArray() | ForEach-Object {@('transfer','export','payment')[[int][string]$_-1]} | Select-Object -Unique) -join ',') -eq 'payment,transfer')
Remove-Item -Recurse -Force $dir
"failures: $fail"
