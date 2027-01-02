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
Check 'text box or address bar has the cursor' ((Get-CopyState ([pscustomobject]@{Source='';Html=$null;Text='01/12/2026'}) $item).State -eq 'field')
Check 'login with a return address' ((Get-CopyState (ConvertFrom-CfHtml (Cf 'https://hub24.apollo.vn:7777/account/login?returnUrl=/report/PaymentList' '<html><body>x</body></html>')) $item).State -eq 'login')
Check 'extra filter in the address' ((Get-CopyState (ConvertFrom-CfHtml (Cf ($item.Url+'&page=1') (Table 3 3))) $item).State -eq 'ready')
Check 'other region' ((Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url.Replace('region=1','region=2') (Table 3 3))) $item).State -eq 'other')
Check 'pending titles' ((Test-HubPending '') -and (Test-HubPending 'Untitled - Google Chrome') -and (Test-HubPending 'hub24.apollo.vn:7777/report/PaymentList - Google Chrome') -and -not (Test-HubPending 'Payment List - Hub24 - Google Chrome'))
Check 'nothing' ((Get-CopyState $null $item).State -eq 'none')
Check 'param order' ((Get-CopyState (ConvertFrom-CfHtml (Cf ($HubOrigin+'/report/PaymentList?ps=10000&region=1&toDate=2026-12-31&fromDate=2026-12-01&centers=87_66_27_59_74_78_36_95_67_44_45_99_70_23') (Table 3 3))) $item).State -eq 'ready')
$none='<html><body><table><tr><th>Payment code</th><th>VAT Invoice No.</th></tr><tr><td>No data available in table</td></tr></table></body></html>'
Check 'empty' ((Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url $none)) $item).State -eq 'empty')
Check 'header only = loading' ((Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url (Table 0 -1))) $item).State -eq 'loading')
# simulated run: $copies are the successive copies, $titles/$fronts the state at each look
function Run($script:copies,$script:titles=@('Hub24 - Chrome'),$script:fronts=@(''),$script:pages=@($null),$goal=$item){
 $script:closed=0;$script:urls=@()
 $script:t=[datetime]'2026-12-30T08:00:00';$script:said=@();$script:opened=0;$script:asked=0;$script:n=0;$script:k=0;$script:tabs=0;$script:f6=0;$script:f=0;$script:saves=0
 $p=@{Say={param($x)$script:said+=$x};Log={param($x)};Ask={param($x)$script:asked++;$script:t=$script:t.AddSeconds(40)};Now={$script:t};Sleep={param($s)$script:t=$script:t.AddSeconds($s)};Open={param($u)$script:opened++;$script:urls+=$u};Close={$script:closed++}
  Title={$x=$script:titles[[Math]::Min($script:k,$script:titles.Count-1)];$script:k++;return $x}
  Front={$x=$script:fronts[[Math]::Min($script:f,$script:fronts.Count-1)];$script:f++;return $x}
  Nudge={param($bar)if($bar){$script:f6++}else{$script:tabs++}}
  Page={$x=$script:pages[[Math]::Min($script:saves,$script:pages.Count-1)];$script:saves++;$script:t=$script:t.AddSeconds(4);if($null -eq $x){return [pscustomobject]@{Copy=$null;Why='trình duyệt không mở hộp lưu trang'}};return [pscustomobject]@{Copy=(ConvertFrom-SavedPage ([Text.Encoding]::UTF8.GetBytes($x)));Why=''}}
  Copy={param($wait)$c=$script:copies[[Math]::Min($script:n,$script:copies.Count-1)];$script:n++;if($null -eq $c){$script:t=$script:t.AddSeconds($wait);return $null};$script:t=$script:t.AddSeconds(2);if($c -is [string]){return ConvertFrom-CfHtml (Cf $goal.Url $c)};return $c}}
 $r=Wait-HubReport $goal $p;$script:took=($script:t-[datetime]'2026-12-30T08:00:00').TotalSeconds;return $r
}
$field=[pscustomobject]@{Source='';Html=$null;Text='01/12/2026'};$bar=[pscustomobject]@{Source='';Html=$null;Text=$item.Url}
$login=ConvertFrom-CfHtml (Cf 'https://hub24.apollo.vn:7777/account/login' '<html><body>x</body></html>')
$r=Run @((Table 300 300));Check 'a complete table is saved on the first copy' ($r.Ok -and $r.Total -eq 300 -and $script:n -eq 1 -and $script:took -lt 10)
$r=Run @($null,$null,(Table 3 3));Check 'cursor in empty filter boxes: leaves them and copies within half a minute' ($r.Ok -and $script:tabs -eq 2 -and $script:took -lt 30 -and $script:asked -eq 0)
$r=Run @($field,(Table 3 3));Check 'cursor in a filled filter box is not taken for a login page' ($r.Ok -and $script:tabs -eq 1 -and $script:asked -eq 0)
$r=Run @($bar,(Table 3 3));Check 'cursor in the address bar goes back to the page' ($r.Ok -and $script:f6 -eq 1 -and $script:tabs -eq 0)
$r=Run @((Table 3 3)) (@('Untitled - Google Chrome')*15+@('Hub24 - Chrome'));Check 'no key is pressed while Hub is still preparing the page' ($r.Ok -and $script:n -eq 1 -and $script:f -eq 1 -and $script:took -lt 45)
$r=Run @((Table 3 3)) @('Untitled - Google Chrome');Check 'a page without a title is still tried after 45 seconds' ($r.Ok -and $script:took -ge 45 -and $script:took -lt 60)
$r=Run @($null);Check 'gives up in under four minutes when the page cannot be copied, and says so' (-not $r.Ok -and $script:took -lt 240 -and $r.Why -match 'sao chép')
$r=Run @('<html><body><table><tr><th>Center</th><th>Total</th></tr><tr><td>A</td></tr></table></body></html>');Check 'says which columns were seen when the report table is missing' (-not $r.Ok -and $r.Why -match 'Center' -and $r.Why -notmatch '<')
$r=Run @($none,(Table 0 -1),(Table 3 3));Check 'an early empty table is not saved' ($r.Ok -and $r.Total -eq 3 -and -not $r.Empty)
$r=Run @((Table 2 -1),(Table 5 -1),(Table 9 -1));Check 'growing table without a total waits until it stops' ($r.Ok -and $r.Rows -eq 10 -and $script:n -ge 5)
$r=Run @($none);Check 'empty only after a minute' ($r.Ok -and $r.Empty -and $script:took -ge 60 -and $script:took -lt 90)
$r=Run @((Table 50 1500));Check 'partial refused' (-not $r.Ok -and $r.Why -match '1500')
$r=Run @($login,(Table 3 3));Check 'login asks once and reopens' ($r.Ok -and $script:asked -eq 1 -and $script:opened -eq 2)
$r=Run @((Table 3 3)) @('Hub24') @('busy','busy','');Check 'waits while the user is typing or elsewhere' ($r.Ok -and $script:n -eq 1 -and $script:f -eq 3)
$r=Run @((Table 3 3)) @($null,'Hub24');Check 'a closed window is reopened' ($r.Ok -and $script:opened -eq 2)
$r=Run @((Table 3 3)) @($null);Check 'but not for ever' (-not $r.Ok -and $script:opened -eq 3)
# Hub page whose cells cannot be selected: the copy keeps the rows but no cell (log of 02/01/2027).
function Blocked($n,$total){"<html><body><!--StartFragment--><label>Invoice date</label><table><thead><tr></tr></thead><tbody>"+('<tr></tr>'*$n)+"</tbody></table>"+$(if($total -ge 0){"<div>Showing 1 to $n of $total entries</div>"})+"<!--EndFragment--></body></html>"}
function Saved($body,$url=$item.Url){"<!DOCTYPE html>`n<!-- saved from url=(0099)$url -->`n<html><head><meta charset=`"UTF-8`"><title>Payment List</title><script>var t='QA2612-PAY-9'</script></head><body class=`"x`"><form action=`"/a`"><input type=`"hidden`" name=`"__token`" value=`"SECRET`"></form>$body<script>var s='SECRET'</script></body></html>"}
$s=Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url (Blocked 62 40))) $item;Check 'rows without any cell text are a copy block, not a page still loading' ($s.State -eq 'blocked' -and $s.Rows -eq 63 -and $s.Total -eq 40)
$s=Get-CopyState (ConvertFrom-SavedPage ([Text.Encoding]::UTF8.GetBytes((Saved (Table 3 3))))) $item;Check 'a saved page has its columns and rows' ($s.State -eq 'ready' -and $s.Total -eq 3 -and $s.Rows -eq 4 -and $s.Note -match 'Payment code')
Check 'a saved page keeps no scripts, hidden fields or attributes' ($s.Html -notmatch 'SECRET|PAY-9|<input|<script|class=|style=' -and $s.Html.Contains('Học viên 3'))
Check 'merged cells of a saved page are kept' ((Get-CopyState (ConvertFrom-SavedPage ([Text.Encoding]::UTF8.GetBytes((Saved '<table><tr><th class="a" colspan="2" data-x="1">Payment code</th></tr></table>')))) $item).Html.Contains('<th colspan="2">Payment code</th>'))
Check 'a saved page of another month is refused' ((Get-CopyState (ConvertFrom-SavedPage ([Text.Encoding]::UTF8.GetBytes((Saved (Table 3 3) $item.Url.Replace('2026-12','2026-11'))))) $item).State -eq 'other')
$r=Run @((Blocked 40 40)) @('Hub24') @('') @((Saved (Table 40 40)));Check 'a table that cannot be copied is taken from the saved page within half a minute' ($r.Ok -and $r.Total -eq 40 -and $r.Rows -eq 41 -and $script:saves -eq 1 -and $script:took -lt 30)
$r=Run @((Blocked 7 -1)) @('Hub24') @('') @((Saved (Table 7 -1)));Check 'also when Hub states no total, once the rows stop changing' ($r.Ok -and $r.Rows -eq 8 -and $script:saves -eq 1 -and $script:n -ge 3 -and $script:took -lt 40)
$r=Run @((Blocked 50 1500)) @('Hub24') @('') @((Saved (Table 50 1500)));Check 'part of a report is not saved from the page either' (-not $r.Ok -and $r.Why -match '1500')
$r=Run @((Blocked 1 -1)) @('Hub24') @('') @((Saved $none));Check 'an empty report read from the page also waits a minute' ($r.Ok -and $r.Empty -and $script:took -ge 60 -and $script:took -lt 150)
$r=Run @((Blocked 7 -1)) @('Hub24') @('') @($null);Check 'stops in three minutes when the page cannot be saved, and says why' (-not $r.Ok -and $script:saves -eq 3 -and $script:took -lt 180 -and $r.Why -match 'hộp lưu trang')
$r=Run @((Blocked 7 -1)) @('Hub24') @('') @($null,(Saved (Table 7 -1)));Check 'a failed save is tried again' ($r.Ok -and $script:saves -eq 2)
$r=Run @((Blocked 7 -1)) @('Hub24') @('') @("From: <Saved by Blink>`r`nSnapshot-Content-Location: $($item.Url)`r`n`r`nContent-Type: text/html`r`n`r`n<table>");Check 'a single-file save says which type to choose' (-not $r.Ok -and $r.Why -match 'Webpage, Complete')
$r=Run @('<html><body><div>Payment List</div></body></html>') @('Hub24') @('') @((Saved (Table 7 7)));Check 'a page that shows no table in the copy for a minute is also read by saving it' ($r.Ok -and $script:took -ge 60 -and $script:took -lt 90)
$r=Run @((Table 300 300)) @('Hub24') @('') @((Saved (Table 300 300)));Check 'a page that can be copied is not saved' ($r.Ok -and $script:saves -eq 0)
$r=Run @('<html><body><h1>Payment List</h1><div>Showing 1 to 40 of 40 entries</div></body></html>') @('Hub24') @('') @((Saved (Table 40 40)));Check 'a table missing from the copy, with its row count still there, is saved at once' ($r.Ok -and $r.Total -eq 40 -and $script:took -lt 30)
# The cursor can end up anywhere, also in the browser's own buttons: saving the page does not depend on it.
$r=Run @($null) @('Hub24') @('') @((Saved (Table 40 40)));Check 'a page that gives no copy three times is saved instead' ($r.Ok -and $r.Total -eq 40 -and $script:saves -eq 1 -and $script:tabs -eq 2 -and $script:took -lt 30)
$edge=ConvertFrom-CfHtml (Cf '' "<html>`r`n<body>`r`n<!--StartFragment--><a href=`"$($item.Url.Replace('&','&amp;'))`">Hub24</a><!--EndFragment-->`r`n</body>`r`n</html>")
$r=Run @($edge,(Table 3 3));Check 'the address bar of Edge, which copies a link, also goes back to the page' ($r.Ok -and $script:f6 -eq 1 -and $script:tabs -eq 0)
$r=Run @($null) @('Hub24') @('') @((Saved (Table 5 -1)),(Saved (Table 9 -1)),(Saved (Table 9 -1)));Check 'a saved page without a total is only taken once its rows stop changing' ($r.Ok -and $r.Rows -eq 10 -and $script:saves -eq 3)
$r=Run @($null) @('Hub24') @('') @((Saved $none));Check 'a saved page without data is looked at again a minute later' ($r.Ok -and $r.Empty -and $script:took -ge 60 -and $script:took -lt 150)
$r=Run @($null) @('Hub24') @('') @(('<html><body>'+(Table 3 3)+'</body></html>'));Check 'a saved page that does not say which page it is, is not taken without a copy' (-not $r.Ok -and $r.Why -match 'Webpage, Complete')
Check 'login page on the other Hub port' ((Get-CopyState (ConvertFrom-CfHtml (Cf 'https://hub24.apollo.vn:10000/login?returnUrl=%2Freport%2FPaymentList' '<html><body>x</body></html>')) $item).State -eq 'login')
$r=Run @((Table 3 3)) @('Login - Google Chrome','Login - Google Chrome','Hub24');Check 'a login page is recognised by its title, without pressing keys on it' ($r.Ok -and $script:asked -eq 1 -and $script:opened -eq 2 -and $script:n -eq 1)
# Contract / Deposit lists: the detail link of each code.
$lists=@(Get-ListPlan @('c2701','d2611','c2402'));$list=$lists[0];$deposit=$lists[1]
"LISTS "+(($lists|ForEach-Object{$_.Id+' '+$_.Month+' '+$_.Url+' '+$_.File}) -join "`n")
function Codes($n,$cell,$kind='CT'){$r='';for($i=1;$i -le $n;$i++){$r+='<tr class="row"><td>'+($cell -f $i,"QA2701-$kind-000$($i+1000)")+"</td><td>Học viên $i</td><td>1.000.000</td></tr>"};"<html><body><!--StartFragment--><table><thead><tr><th>Contract No</th><th>Student name</th><th>Paid</th></tr></thead><tbody>$r</tbody></table><!--EndFragment--></body></html>"}
$anchor='<a class="x" style="color:red" target="_blank" href="https://hub24.apollo.vn:7777/contract/detail/90{0}?tab=SECRET">{1}</a>'
$r=Run @((Codes 7 $anchor)) @('Hub24') @('') @($null) $list
Check 'a Contract list is saved with one clean detail link per code' ($r.Ok -and $r.Links -eq 7 -and $script:saves -eq 0 -and $r.Html.Contains('<a href="https://hub24.apollo.vn:7777/contract/detail/903">QA2701-CT-0001003</a>') -and $r.Html -notmatch 'SECRET')
$r=Run @((Codes 7 '{1}')) @('Hub24') @('') @((Saved (Codes 7 $anchor) $list.Url)) $list
Check 'codes copied without their links are read again from the saved page' ($r.Ok -and $r.Links -eq 7 -and $script:saves -eq 1 -and $r.Html.Contains('href="https://hub24.apollo.vn:7777/contract/detail/907"') -and $r.Html -notmatch 'SECRET|class=|style=|target=')
$r=Run @((Blocked 7 -1)) @('Hub24') @('') @((Saved (Codes 7 '<span onclick="window.open(''/contract/detail/90{0}'')">{1}</span>') $list.Url)) $list
Check 'a link kept in onclick is found too' ($r.Ok -and $r.Links -eq 7 -and $r.Html.Contains('<span href="https://hub24.apollo.vn:7777/contract/detail/905">QA2701-CT-0001005</span>') -and $r.Html -notmatch 'onclick')
$r=Run @((Blocked 7 -1)) @('Hub24') @('') @((Saved (Codes 7 '<a href="javascript:void(0)" ng-click="detail(90{0},''Nguyen Van A'')">{1}</a>') $list.Url)) $list
Check 'a list without links is still kept for its amounts, and counted as missing its links' ($r.Ok -and $r.Links -eq 0 -and $r.Html.Contains('QA2701-CT-0001005'))
$hint=Get-LinkHint (Codes 2 '<a href="/student/open/12?name=Nguyen Van A&x=1" ng-click="detail(90{0},''Nguyen Van A'')">{1}</a>') 'CT'
Check 'the log shows how Hub opens a record, without names or numbers' ($hint -match '^a href=/student/open/#\?name=' -and $hint -notmatch 'Nguyen|\d' -and (Get-LinkHint '<table></table>' 'CT') -match 'không có')
$s=Get-CopyState (ConvertFrom-SavedPage ([Text.Encoding]::UTF8.GetBytes((Saved (Codes 2 '<a href="/menu">{1}</a>') $list.Url)))) $list;Check 'other links of a saved page are dropped' ($s.Html -notmatch '/menu' -and $s.Note -match '0 link')
$s=Get-CopyState (ConvertFrom-SavedPage ([Text.Encoding]::UTF8.GetBytes((Saved (Codes 2 '<a href="https://evil.example/contract/detail/5">{1}</a>') $list.Url)))) $list;Check 'a detail link of another site is not taken for a Hub link' ($s.Links -eq 0 -and $s.Html -notmatch 'evil|detail')
Check 'a list page opened with other filters is accepted, another page is not' ((Test-HubAddress 'https://hub24.apollo.vn:7777/Contract/List?page=1' $list.Url $true) -and -not (Test-HubAddress 'https://hub24.apollo.vn:7777/contract/detail/5' $list.Url $true) -and -not (Test-HubAddress 'https://hub24.apollo.vn:7777/Contract/List?page=1' $list.Url))
$part=(Codes 50 $anchor).Replace('</table>','</table><div>Showing 1 to 50 of 1,500 entries</div>');$r=Run @($part) @('Hub24') @('') @($null) $list;Check 'part of a list is still useful' ($r.Ok -and $r.Links -eq 50 -and $r.Total -eq 1500)
$range={param($text)'<html><body><!--StartFragment--><form><input type="text" class="d" name="depositDate" value="'+$text+'"></form>'+(Codes 3 '<a href="https://hub24.apollo.vn:7777/Deposit/View?id=7{0}">{1}</a>' 'DEP')+'</body></html>'}
$r=Run @((& $range '01-12-2026 to 31-12-2026'),(& $range '01-11-2026 to 30-11-2026')) @('Hub24') @('') @($null) $deposit
Check 'the Deposit list is opened again with its own date box when it shows another month' ($r.Ok -and $r.Links -eq 3 -and $script:opened -eq 2 -and $script:closed -eq 1 -and $script:urls[1] -eq 'https://hub24.apollo.vn:7777/Deposit/manage?depositDate=01-11-2026%20to%2030-11-2026&ps=10000' -and $r.Html.Contains('href="https://hub24.apollo.vn:7777/Deposit/View?id=72"'))
$r=Run @((& $range '01-12-2026 to 31-12-2026')) @('Hub24') @('') @($null) $deposit;Check 'but only once' ($r.Ok -and $script:opened -eq 2)
$r=Run @((Blocked 40 40)) @('Hub24') @('') @((Saved (Table 40 40)).Replace("<!-- saved from url=(0099)$($item.Url) -->",''));Check 'a page saved without its address uses the address of the copy' ($r.Ok -and $r.Total -eq 40)
$links=(Table 3 3).Replace('<td class="x">','<td class="x"><a href="https://hub24.apollo.vn:7777/contract/detail/55">QA2612-CT-0005555</a> ');$r=Run @($links);Check 'a report keeps its contract links' ($r.Ok -and $r.Html.Contains('<a href="https://hub24.apollo.vn:7777/contract/detail/55">QA2612-CT-0005555</a>'))
# The link behind the button of the page: anyone can write one, so only these two forms do anything.
$l=ConvertFrom-PageLink 'promotion-hub:v4/bao-cao/2027-01/1/123';Check 'page link: reports' ($l.Edition -eq 4 -and $l.Month -eq '2027-01' -and $l.History -eq 1 -and $l.Reports -eq '123' -and $l.Lists.Count -eq 0)
$l=ConvertFrom-PageLink 'promotion-hub:v4/danh-sach/c2701.d2611.c2701';Check 'page link: lists' (($l.Lists -join ' ') -eq 'c2701 d2611' -and @(Get-ListPlan $l.Lists).Count -eq 2)
$bad=@('','promotion-hub:','promotion-hub:v4/bao-cao/2027-13/1/123','promotion-hub:v4/bao-cao/2027-01/1/4','promotion-hub:v4/bao-cao/2027-01/1/123 -Month x','promotion-hub:v4/bao-cao/2027-01/1/123"','promotion-hub:v4/danh-sach/x2701','promotion-hub:v4/danh-sach/c2701;calc',"promotion-hub:v4/danh-sach/c2701`n",'https://example.com/','promotion-hub:v4/danh-sach/'+((1..25|ForEach-Object{'c2701'}) -join '.'))
Check 'any other link is refused' (@($bad|Where-Object{ConvertFrom-PageLink $_}).Count -eq 0)
$command=Get-LinkCommand 'C:\Users\Hà\AppData\Local\Promotion-Hub\promotion-lay-bao-cao.ps1'
Check 'the link can only start this file: no command text, and the policy of the company still applies' ($command.EndsWith('powershell.exe" -NoProfile -ExecutionPolicy RemoteSigned -File "C:\Users\Hà\AppData\Local\Promotion-Hub\promotion-lay-bao-cao.ps1" -Link "%1"'))
$small=@(Get-HubPlan '2026-12' 0 @('transfer'))[0];Check 'limits' ($small.Limit -eq 10 -and $item.Limit -eq 35)
$dir=Join-Path ([IO.Path]::GetTempPath()) ('ph'+[guid]::NewGuid());[void](New-Item -ItemType Directory $dir);$path=Save-HubReport $item (Get-CopyState (ConvertFrom-CfHtml (Cf $item.Url (Table 3 3))) $item).Html $dir
Check 'file' ((Split-Path $path -Leaf) -eq 'Hub_PaymentList_2026-12.html' -and @(Get-ChildItem $dir).Count -eq 1);"FILE $path"
Add-Type -TypeDefinition $WindowsCode;Check 'windows code compiles' ([bool]('PromotionWindows' -as [type]))
Check 'choice 31' (((Get-ReportIds '31') -join ',') -eq 'payment,transfer')
Remove-Item -Recurse -Force $dir
"failures: $fail"
exit [int]($fail -gt 0)
