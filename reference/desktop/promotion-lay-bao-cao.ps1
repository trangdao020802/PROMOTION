<#
 Promotion - tự lấy báo cáo Hub (Windows PowerShell 5.1)

 CHẠY MỘT LẦN trên mỗi máy: bấm chuột phải, chọn Run with PowerShell. Từ đó chỉ
 cần bấm nút trên trang Promotion, không phải mở file này nữa.

 Chương trình làm thay các thao tác bạn vẫn làm bằng tay:
   mở báo cáo Hub trong trình duyệt đang đăng nhập -> chờ bảng tải xong
   -> Ctrl+A, Ctrl+C -> lưu thành file .html trong Documents\Promotion-Hub.
 Khi Hub không cho chép chữ trong bảng: Ctrl+S, lưu trang vào thư mục tạm, lấy
 bảng ra rồi xóa trang tạm.
 Trang Promotion theo dõi thư mục đó và tự nhận file.

 Lần chạy đầu đặt hai thứ, chỉ cho tài khoản Windows đang dùng, không cần quyền
 quản trị:
   - bản sao của file này trong %LOCALAPPDATA%\Promotion-Hub
   - khóa HKEY_CURRENT_USER\Software\Classes\promotion-hub, để link
     "promotion-hub:" trên trang Promotion mở đúng chương trình này.
 Link chỉ chọn được tháng và loại báo cáo; nội dung khác bị từ chối. Chính sách
 PowerShell của tổ chức (nếu có) vẫn được áp dụng. Gỡ: chạy lại file, gõ XOA.

 Chương trình KHÔNG đọc mật khẩu, không cài gì vào trình duyệt, không gửi dữ
 liệu đi đâu. Phím được gửi, và chỉ vào cửa sổ Hub:
 Ctrl+A, Ctrl+C, Ctrl+S, Tab và F6 (đưa con trỏ ra khỏi ô lọc / thanh địa chỉ);
 trong hộp lưu trang: dán tên file tạm (Ctrl+A, Ctrl+V), Enter, hoặc Esc để đóng.
#>
param([string]$Link='',[string]$Month='',[int]$History=-1,[string]$Reports='')

$HubOrigin='https://hub24.apollo.vn:7777'
$PageSize=10000
# Cùng số với REPORT_PROGRAM_EDITION trong src/core/hub-program.mjs.
$Edition=4
$LinkKey='HKCU:\Software\Classes\promotion-hub'
# 'browser' là tên chương trình của Cốc Cốc.
$Browsers=@('chrome','msedge','brave','chromium','browser','opera','vivaldi','firefox')
# Cùng địa chỉ và bộ lọc với trang Promotion (src/core/hub-report-rules.mjs).
$HubReports=@(
 @{Id='transfer';Path='TransferPaymentList';Limit=10;Region='region';Label='Transfer PaymentList';Centers='';Header=@('transfertype','transferdate')},
 @{Id='export';Path='PaymentByCourse';Limit=10;Region='regionId';Label='Payment By Course';Centers='';Header=@('finalpay','totalfinalpaymentamountinvoice|totalinvoiceamount')},
 @{Id='payment';Path='PaymentList';Limit=35;Region='region';Label='PaymentList';Centers='87_66_27_59_74_78_36_95_67_44_45_99_70_23';Header=@('paymentcode','vatinvoiceno')}
)
# Danh sách CT / DEP theo tháng, để lấy link chi tiết của từng mã.
$HubLists=@{
 c=@{Id='contract';Path='/contract/list';Code='CT';Label='Danh sách CT';File='ContractList'}
 d=@{Id='deposit';Path='/Deposit/manage';Code='DEP';Label='Danh sách DEP';File='DepositList'}
}

function Get-HubUrl($Report,[string]$MonthText) {
 $first=[datetime]::ParseExact($MonthText+'-01','yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture)
 $url=$HubOrigin+'/report/'+$Report.Path+'?fromDate='+$MonthText+'-01&toDate='+$MonthText+'-'+[datetime]::DaysInMonth($first.Year,$first.Month)+'&'+$Report.Region+'=1'
 if($Report.Centers){$url+='&centers='+$Report.Centers}
 return $url+'&ps='+$PageSize
}

function Get-ListPlan([string[]]$Keys) {
 foreach($key in $Keys){
  $list=$HubLists[$key.Substring(0,1)];$name='20'+$key.Substring(1,2)+'-'+$key.Substring(3,2)
  $days=[datetime]::DaysInMonth([int]$name.Substring(0,4),[int]$name.Substring(5,2))
  [pscustomobject]@{Id=$list.Id;Month=$name;Label=$list.Label+' '+$name;Url=($HubOrigin+$list.Path+'?startDate='+$name+'-01&endDate='+$name+'-'+$days+'&ps='+$PageSize);File='Hub_'+$list.File+'_'+$name+'.html';Header=@();Code=$list.Code;Limit=10}
 }
}

# Link từ nút trên trang Promotion. Ai cũng có thể viết một link như vậy, nên chỉ
# nhận đúng hai dạng dưới đây: tháng và loại báo cáo, hoặc các tháng của danh sách.
#   promotion-hub:v4/bao-cao/2027-01/1/123      promotion-hub:v4/danh-sach/c2701.d2611
function ConvertFrom-PageLink([string]$Text) {
 if($Text.Length -gt 300 -or $Text -cnotmatch '\Apromotion-hub:v([0-9]{1,3})/(?:bao-cao/(20[0-9]{2}-(?:0[1-9]|1[0-2]))/([0-2])/([123]{1,3})|danh-sach/([cd][0-9]{2}(?:0[1-9]|1[0-2])(?:\.[cd][0-9]{2}(?:0[1-9]|1[0-2])){0,23}))/?\z'){return $null}
 $lists=@();if($Matches[5]){$lists=@($Matches[5].Split('.') | Select-Object -Unique)}
 return [pscustomobject]@{Edition=[int]$Matches[1];Month=[string]$Matches[2];History=[int]$Matches[3];Reports=[string]$Matches[4];Lists=$lists}
}

function Get-HubPlan([string]$MonthText,[int]$Earlier,[string[]]$Ids) {
 $first=[datetime]::ParseExact($MonthText+'-01','yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture)
 for($i=0;$i -le $Earlier;$i++){
  $name=$first.AddMonths(-$i).ToString('yyyy-MM',[Globalization.CultureInfo]::InvariantCulture)
  foreach($report in $HubReports){
   if($Ids -contains $report.Id){[pscustomobject]@{Id=$report.Id;Month=$name;Label=$report.Label+' '+$name;Url=(Get-HubUrl $report $name);File='Hub_'+$report.Path+'_'+$name+'.html';Header=$report.Header;Code='';Limit=$report.Limit}}
  }
 }
}

# Nội dung sao chép dạng HTML của Windows có ghi địa chỉ trang nguồn (SourceURL).
function ConvertFrom-CfHtml([byte[]]$Bytes) {
 if($null -eq $Bytes -or $Bytes.Length -lt 40){return $null}
 $head=[Text.Encoding]::UTF8.GetString($Bytes,0,[Math]::Min(3000,$Bytes.Length))
 $start=0;$end=$Bytes.Length;$source=''
 if($head -match 'StartHTML:0*(\d+)'){$start=[int]$Matches[1]}
 if($head -match 'EndHTML:0*(\d+)'){$end=[Math]::Min([int]$Matches[1],$Bytes.Length)}
 if($head -match 'SourceURL:([^\r\n]+)'){$source=$Matches[1].Trim()}
 if($start -le 0 -or $end -le $start){return $null}
 return [pscustomobject]@{Source=$source;Html=[Text.Encoding]::UTF8.GetString($Bytes,$start,$end-$start)}
}

# Trang lưu bằng Ctrl+S (kiểu Webpage, Complete) có ghi địa chỉ trang nguồn ở dòng đầu.
function ConvertFrom-SavedPage([byte[]]$Bytes) {
 if($null -eq $Bytes -or -not $Bytes.Length){return $null}
 $html=[Text.Encoding]::UTF8.GetString($Bytes);$source=''
 if($html -match '<!-- saved from url=\(\d+\)(\S+) -->'){$source=$Matches[1]}
 return [pscustomobject]@{Source=$source;Html=$html;Saved=$true;Single=($html -match '^\s*From: [\s\S]{0,2000}?Snapshot-Content-Location:')}
}

# Link chi tiết CT / DEP nằm trong href hoặc onclick: viết lại thành href chuẩn, bỏ mọi thứ khác của thẻ đó.
$DetailLink='href="https://hub24\.apollo\.vn:7777/(?:contract/detail|deposit/detail|deposit/view)(?:/|\?(?:id|depositId)=)\d{1,15}"'
function Get-LinkedPage([string]$Html) {
 return [regex]::Replace($Html,'(?i)<([a-z][\w:-]*)\b[^<>]*?["''(=;](?:https?://hub24\.apollo\.vn(?::7777)?)?/(contract/detail|deposit/detail|deposit/view)(/|\?(?:id|depositId)=)(\d{1,15})(?!\d)[^<>]*>','<$1 href="'+$HubOrigin+'/$2$3$4">')
}

# Danh sách không có link chi tiết: ghi cách Hub mở hồ sơ để sửa chương trình. Số thành #, bỏ mọi chữ nằm trong nháy và sau dấu =.
function Get-LinkHint([string]$Html,[string]$Code) {
 $row=[regex]::Match($Html,'(?is)<tr\b(?:(?!</tr>).)*?[A-Z0-9]-'+$Code+'-\d{4}(?:(?!</tr>).)*</tr>').Value
 $seen=@([regex]::Matches($row,'(?i)<([a-z]+)\b[^<>]*?\s(href|onclick|ng-click)\s*=\s*"([^"]*)"') | ForEach-Object {
  $value=[regex]::Replace([Net.WebUtility]::HtmlDecode($_.Groups[3].Value),'''[^'']*''|"[^"]*"','..');$value=[regex]::Replace($value,'=[^&]*','=..')
  $value=[regex]::Replace([regex]::Replace($value,'\d+','#'),'[^A-Za-z/_.()?=&#:-]','');$_.Groups[1].Value+' '+$_.Groups[2].Value+'='+$value.Substring(0,[Math]::Min(70,$value.Length))
 } | Select-Object -Unique -First 5)
 if($seen.Count){return ($seen -join ' | ')}
 return 'dòng không có href / onclick'
}

# Trang Deposit lọc ngày bằng một ô "01-12-2026 to 31-12-2026": đọc tên ô đó để mở đúng tháng.
function Get-RangeUrl($Item,[string]$Html) {
 foreach($tag in [regex]::Matches($Html,'(?i)<input\b[^<>]*>')){
  if($tag.Value -notmatch '\svalue="\s*(\d{2})([-/])(\d{2})\2(20\d{2})( to | - )(\d{2})\2(\d{2})\2(20\d{2})\s*"'){continue}
  $mark=$Matches[2];$join=$Matches[5];$from=$Matches[4]+'-'+$Matches[3]+'-'+$Matches[1];$to=$Matches[8]+'-'+$Matches[7]+'-'+$Matches[6]
  $last=[datetime]::DaysInMonth([int]$Item.Month.Substring(0,4),[int]$Item.Month.Substring(5,2))
  if($from -eq $Item.Month+'-01' -and $to -eq $Item.Month+'-'+$last){return ''}
  if($tag.Value -notmatch '\sname="([A-Za-z][\w.\[\]-]{0,79})"' -or $Matches[1] -match '(?i)token|session|pass|auth|secret'){continue}
  $name=$Matches[1];$day={param($number) $number+$mark+$Item.Month.Substring(5,2)+$mark+$Item.Month.Substring(0,4)}
  return $HubOrigin+([Uri]$Item.Url).AbsolutePath+'?'+[Uri]::EscapeDataString($name)+'='+[Uri]::EscapeDataString((& $day '01')+$join+(& $day ([string]$last)))+'&ps='+$PageSize
 }
 return ''
}

# Trang đã lưu còn mã, ô ẩn và thuộc tính (có thể có mã phiên đăng nhập): chỉ giữ chữ, bảng, ô gộp và link chi tiết.
function Get-PlainPage([string]$Html) {
 $html=[regex]::Replace($Html,'(?is)<!--.*?-->|<(script|style|head|noscript|template|svg|iframe)\b[^>]*>.*?</\1\s*>|<(?:input|link|meta|img)\b[^>]*>','')
 return [regex]::Replace($html,'(?i)\s(?!(?:col|row)span\s*=|'+$DetailLink+')[a-z_:@][\w:.@-]*(?:\s*=\s*(?:"[^"]*"|''[^'']*''|[^\s"''<>]+))?(?=[^<>]*>)','')
}

# Cùng báo cáo, cùng tháng và cùng bộ lọc; Hub được phép thêm tham số khác vào địa chỉ.
# Danh sách CT / DEP ($AnyFilter): mỗi dòng tự mang mã và link của nó, nên chỉ cần đúng trang.
function Test-HubAddress([string]$Text,[string]$Wanted,[bool]$AnyFilter=$false) {
 try{$uri=New-Object Uri $Text;$goal=New-Object Uri $Wanted}catch{return $false}
 if($uri.GetLeftPart([UriPartial]::Path).TrimEnd('/') -ne $goal.GetLeftPart([UriPartial]::Path)){return $false}
 if($AnyFilter){return $true}
 $given=@{};foreach($part in $uri.Query.TrimStart('?').Split('&')){$pair=$part.Split('=');if($pair.Count -eq 2){$given[$pair[0]]=[Uri]::UnescapeDataString($pair[1])}}
 foreach($part in $goal.Query.TrimStart('?').Split('&')){
  $pair=$part.Split('=')
  if($given.ContainsKey($pair[0])){if($pair[0] -ne 'ps' -and $given[$pair[0]] -ne $pair[1]){return $false}}
  elseif($pair[0] -like '*Date'){return $false}
 }
 return $true
}

# Cửa sổ chưa có tên trang: Hub còn đang chuẩn bị báo cáo, chưa có gì để sao chép.
function Test-HubPending([string]$Title) {
 return (-not $Title) -or $Title -match '^(untitled|không có tiêu đề|new tab|thẻ mới|tab mới|about:blank|https?:|hub24\.apollo\.vn|loading|đang tải)'
}

function Get-Number([string]$Text) { return [int]($Text -replace '[^\d]','') }

<#
 Trạng thái của một lần sao chép:
  none    không sao chép được gì (con trỏ ở ô lọc trống, hoặc trang trắng)
  field   chỉ chép được chữ trong ô lọc / thanh địa chỉ
  login   Hub chuyển sang trang khác (đăng nhập, trang chủ)
  other   đang ở tab khác hoặc báo cáo khác
  loading đúng trang nhưng chưa thấy bảng có dữ liệu
  blocked có các dòng của bảng nhưng ô nào cũng mất chữ: Hub không cho bôi đen bảng
          (với danh sách CT / DEP: bản chép có mã mà không có link chi tiết)
  empty   bảng báo không có dữ liệu
  partial trang chỉ hiện một phần số dòng
  ready   có dữ liệu
#>
function Get-CopyState($Copy,$Item) {
 $result=[pscustomobject]@{State='none';Rows=0;Total=-1;Html='';Note='';Links=0;Range='';Bar=$false}
 if($null -eq $Copy){return $result}
 if($null -eq $Copy.Html){$result.State='field';$result.Bar=[string]$Copy.Text -match '^\s*(https?://|hub24\.)';return $result}
 # Thanh địa chỉ của Edge chép ra đúng một link, không phải nội dung trang.
 if(-not $Copy.Saved -and [regex]::Matches($Copy.Html,'(?i)<(?!html\b|head\b|body\b|meta\b)[a-z][^>]*>').Count -eq 1 -and $Copy.Html -match '(?i)<a\b[^>]*\bhref="https?://'){$result.State='field';$result.Bar=$true;return $result}
 if($Copy.Source){
  if(-not (Test-HubAddress $Copy.Source $Item.Url ([bool]$Item.Code))){
   # Trang đăng nhập Hub nằm ở cổng khác (10000) của cùng máy chủ.
   $same=$false;try{$same=([Uri]$Copy.Source).Host -eq ([Uri]$HubOrigin).Host}catch{}
   if($same -and $Copy.Source.Split('?')[0] -notmatch '/report/|/contract/|/deposit/'){$result.State='login'}else{$result.State='other'}
   return $result
  }
 }
 # Trình duyệt chèn định dạng vào từng ô khi sao chép; bỏ đi cho file gọn.
 $html=Get-LinkedPage $Copy.Html
 if($Copy.Saved){$html=Get-PlainPage $html}else{$html=[regex]::Replace($html,'\s(?:style|class|id|onclick)="[^"]*"','')}
 $plain=[Net.WebUtility]::HtmlDecode([regex]::Replace($html,'<[^>]+>',' '))
 $labels=[regex]::Replace($plain,'[^A-Za-z0-9]','').ToLowerInvariant()
 $result.Html=$html
 $found=$html -match '(?i)<table'
 foreach($label in $Item.Header){if(-not $found){break};$found=$false;foreach($name in $label.Split('|')){if($labels.Contains($name)){$found=$true}}}
 $result.Rows=[regex]::Matches($html,'(?i)<tr[\s>]').Count
 # Chỉ ghi tên cột, không ghi dữ liệu học viên.
 $names=@([regex]::Matches($html,'(?is)<th[^>]*>(.*?)</th>') | Select-Object -First 14 | ForEach-Object {$name=[regex]::Replace([Net.WebUtility]::HtmlDecode([regex]::Replace($_.Groups[1].Value,'<[^>]+>',' ')),'\s+',' ').Trim();$name.Substring(0,[Math]::Min(28,$name.Length))} | Where-Object {$_})
 $result.Note=[string]$plain.Trim().Length+' ký tự, '+[regex]::Matches($html,'(?i)<table[\s>]').Count+' bảng, '+$result.Rows+' dòng; cột: '+$(if($names.Count){$names -join ' | '}else{'không thấy'})
 if($Item.Code){
  $result.Links=[regex]::Matches($html,$DetailLink,'IgnoreCase').Count;$result.Note+='; '+$result.Links+' link chi tiết'
  if($Item.Id -eq 'deposit'){$result.Range=Get-RangeUrl $Item $Copy.Html}
  if($Copy.Saved -and -not $result.Links){$result.Note+=' ('+(Get-LinkHint $Copy.Html $Item.Code)+')'}
 }
 # Ô bị cấm bôi đen thì trình duyệt bỏ khỏi bản chép, chỉ để lại dòng trống.
 $blank=(-not $Copy.Saved) -and [regex]::IsMatch($html,'(?i)<tr[^>]*>(?:\s|&nbsp;|<(?!/tr)[^>]*>)*</tr>')
 # Cả bảng bị cấm: bản chép không có bảng nào, chỉ còn câu đếm số dòng ở dưới bảng.
 if(-not $Copy.Saved -and $html -notmatch '(?i)<table' -and $plain -match '(?i)Showing\s+[\d.,]+\s+to\s+[\d.,]*[1-9]'){$blank=$true}
 if(-not $found -and -not $blank){$result.State='loading';return $result}
 $code='[A-Z]{1,8}\d{0,6}-(?:PAY|CT|DEP)-\d+';if($Item.Code){$code='[A-Z0-9]-'+$Item.Code+'-\d{4}'}
 # Có mã mà chưa có link: lấy lại bằng cách lưu trang.
 $bare=$Item.Code -and -not $Copy.Saved -and -not $result.Links -and $plain -match $code
 if($plain -match '(?i)Showing\s+([\d.,]+)\s+to\s+([\d.,]+)\s+of\s+([\d.,]+)\s+(?:entries|records|rows)'){
  $shown=Get-Number $Matches[2];$result.Total=Get-Number $Matches[3]
  if($shown -lt $result.Total -and -not $bare){$result.State='partial';return $result}
 }
 if($found -and -not $bare -and $plain -match $code){$result.State='ready';return $result}
 if($blank -or $bare){$result.State='blocked';return $result}
 if($plain -match '(?i)no\s+(?:matching\s+)?(?:data|records?|results?)|không\s+(?:có|tìm thấy)\s+(?:dữ liệu|kết quả)'){$result.State='empty'}else{$result.State='loading'}
 return $result
}

# Bảng được coi là tải xong khi số dòng đứng yên; trang không ghi tổng thì chờ lâu hơn.
function Test-HubSettled($Reads) {
 $reads=@($Reads);if(-not $reads.Count){return 'wait'}
 $last=$reads[-1];$first=$last;$count=0
 for($i=$reads.Count-1;$i -ge 0;$i--){if($reads[$i].State -ne $last.State -or $reads[$i].Rows -ne $last.Rows){break};$first=$reads[$i];$count++}
 $seconds=($last.At-$first.At).TotalSeconds
 # Đủ số dòng Hub ghi: lưu ngay, không cần đọc lại.
 if($last.State -eq 'ready' -and $last.Total -gt 0 -and ($last.Rows -gt $last.Total -or $count -ge 2)){return 'save'}
 if($last.State -eq 'ready' -and $count -ge 3 -and $seconds -ge 10){return 'save'}
 if($last.State -eq 'empty' -and $seconds -ge 60){return 'save'}
 if($last.State -eq 'partial' -and $seconds -ge 30){return 'partial'}
 # Không chép được chữ trong bảng: lấy bằng cách lưu trang.
 if($last.State -eq 'blocked' -and (($last.Total -gt 0 -and $count -ge 2) -or ($count -ge 3 -and $seconds -ge 10))){return 'page'}
 if($last.State -eq 'loading' -and $seconds -ge 60){return 'page'}
 return 'wait'
}

function Save-HubReport($Item,[string]$Html,[string]$Folder) {
 $open=$Html.IndexOf('<body',[StringComparison]::OrdinalIgnoreCase);$from=0
 if($open -ge 0){$from=$Html.IndexOf('>',$open)+1}
 $to=$Html.LastIndexOf('</body>',[StringComparison]::OrdinalIgnoreCase);if($to -lt $from){$to=$Html.Length}
 $text='<!doctype html><html><head><meta charset="utf-8"><title>'+[Net.WebUtility]::HtmlEncode('Hub '+$Item.Label)+'</title></head><body>'+$Html.Substring($from,$to-$from)+'</body></html>'
 $path=Join-Path $Folder $Item.File;$part=$path+'.part'
 # Ghi xong mới đổi tên, để Promotion không đọc phải file đang ghi dở.
 [IO.File]::WriteAllText($part,$text,(New-Object Text.UTF8Encoding $false))
 Move-Item -LiteralPath $part -Destination $path -Force
 return $path
}

# $P: các thao tác với máy (mở trang, xem tên cửa sổ, đưa cửa sổ lên, sao chép, lưu trang, chờ, hỏi).
function Wait-HubReport($Item,$P) {
 $clock=@{Start=(& $P.Now);Told='';ToldAt=[datetime]::MinValue}
 $tell={param($text) $now=& $P.Now
  if($text -ne $clock.Told -or ($now-$clock.ToldAt).TotalSeconds -ge 60){$age=$now-$clock.Start;& $P.Say ('  ['+[int][Math]::Floor($age.TotalMinutes)+':'+$age.Seconds.ToString('00')+'] '+$text);$clock.Told=$text;$clock.ToldAt=$now}}
 $stop={param($why) & $P.Log ($Item.Label+' | dừng: '+$why);[pscustomobject]@{Ok=$false;Html='';Rows=0;Total=-1;Empty=$false;Why=$why}}
 & $P.Say ('Đang mở '+$Item.Label+'...')
 & $P.Open $Item.Url
 $reads=New-Object Collections.ArrayList;$opens=1;$misses=0;$tried=[datetime]::MinValue
 $why='Hub chưa trả trang báo cáo';$logins=0;$saves=0;$failed=0;$seen=$false;$savedAt=[datetime]::MinValue;$emptyAt=$null;$pageRows=-1
 $url=$Item.Url;$noText=$(if($Item.Code){'bản chép không có link chi tiết'}else{'Hub không cho chép chữ trong bảng'})
 $signIn={& $P.Ask '  Hub chưa mở được báo cáo. Hãy đăng nhập Hub trong trình duyệt, rồi quay lại cửa sổ này và nhấn Enter'
  $reads.Clear();& $P.Open $url;$clock.Start=& $P.Now}
 # Con trỏ ở ô lọc thì mỗi lần Tab ra được một ô; trang lớn cần chờ sao chép lâu hơn.
 $waits=@(4,4,4,6,6,10,20,40)
 while(((& $P.Now)-$clock.Start).TotalMinutes -lt $Item.Limit){
  & $P.Sleep 2
  $title=& $P.Title
  if($null -eq $title){
   if($opens -ge 3){return (& $stop 'cửa sổ Hub đã bị đóng')}
   & $tell 'Cửa sổ Hub đã đóng, đang mở lại.';$opens++;$reads.Clear();& $P.Open $url;continue
  }
  # Trang đăng nhập có thể chỉ lướt qua: thấy hai lần liền mới hỏi.
  if($title -match '^\s*(login|log in|sign in|đăng nhập)\b'){$logins++;if($logins -ge 2){. $signIn;$misses=0;$logins=0};continue}
  $logins=0
  $pending=Test-HubPending $title;$now=& $P.Now
  if($pending -and (($now-$clock.Start).TotalSeconds -lt 45 -or ($now-$tried).TotalSeconds -lt 30)){& $tell 'Hub đang chuẩn bị báo cáo. Bạn cứ làm việc khác.';continue}
  $hint=& $P.Front
  if($hint){& $tell $hint;continue}
  $tried=& $P.Now
  $copy=& $P.Copy $(if($seen){4}else{$waits[[Math]::Min($misses,$waits.Count-1)]})
  $read=Get-CopyState $copy $Item;$now=& $P.Now
  & $P.Log ($Item.Label+' | '+[int]($now-$clock.Start).TotalSeconds+' giây | '+$read.State+' | dòng '+$read.Rows+' | tổng '+$read.Total+' | '+$read.Note)
  if($read.State -eq 'none' -or $read.State -eq 'field'){
   if($pending){continue}
   $misses++;if(-not $seen){$why='trang Hub đã mở nhưng không sao chép được bảng'}
   if($misses -ge $waits.Count -and -not $seen){return (& $stop $why)}
   if($misses -lt 3){& $tell 'Con trỏ đang ở ô lọc, đang chuyển ra để chép bảng.';& $P.Nudge $read.Bar;continue}
   # Ba lần chưa chép được: lưu trang, cách này không phụ thuộc con trỏ đang ở đâu.
   $noText='trang Hub đã mở nhưng không sao chép được bảng';$lost=$true
  }else{$misses=0;$lost=$false}
  if($read.State -eq 'login'){. $signIn;$misses=0;continue}
  if($read.State -eq 'other'){$why='cửa sổ Hub đang mở trang hoặc bộ lọc khác';& $tell 'Cửa sổ này đang mở trang khác. Bấm lại vào tab báo cáo vừa mở.';& $P.Sleep 3;continue}
  # Trang Deposit đang lọc tháng khác: mở lại đúng tháng, một lần.
  if($read.Range -and $url -eq $Item.Url){$url=$read.Range;& $P.Close;$reads.Clear();& $P.Open $url;continue}
  if($lost){$decision='page'}else{
   [void]$reads.Add([pscustomobject]@{At=$now;State=$read.State;Rows=$read.Rows;Total=$read.Total})
   $decision=Test-HubSettled $reads
  }
  # Một phần danh sách CT / DEP vẫn dùng được: mỗi dòng có link riêng.
  if($decision -eq 'save' -or ($decision -eq 'partial' -and $Item.Code)){return [pscustomobject]@{Ok=$true;Html=$read.Html;Rows=$read.Rows;Total=$read.Total;Empty=($read.State -eq 'empty');Why='';Links=$read.Links}}
  if($decision -eq 'partial'){return (& $stop ('Hub chỉ hiện một phần trong '+$read.Total+' dòng'))}
  # Lần đầu lưu ngay, các lần sau thưa dần. Trang có thể còn đang tải thì chỉ thử lưu thưa hơn.
  $held=$lost -or $read.State -eq 'blocked';$gap=$(if($held){30}else{120})*$saves
  if($decision -eq 'page' -and ($now-$savedAt).TotalSeconds -ge $gap){
   & $tell 'Đang lưu trang để lấy bảng, vì bản chép chưa đủ. Đừng bấm gì trong vài giây.'
   $file=& $P.Page;$saves++;$savedAt=& $P.Now
   if($null -eq $file.Copy){
    & $P.Log ($Item.Label+' | lưu trang: '+$file.Why)
    if($held){$failed++;$why=$noText+', và không lưu được trang ('+$file.Why+')';if($failed -ge 3){return (& $stop $why)}}
    continue
   }
   if($file.Copy.Single -or ($lost -and -not $file.Copy.Source)){return (& $stop 'trình duyệt đang lưu trang kiểu Single File hoặc HTML Only. Trên trang Hub nhấn Ctrl+S, chọn kiểu Webpage, Complete, lưu một lần rồi chạy lại')}
   # File lưu kiểu HTML Only không ghi địa chỉ: dùng địa chỉ vừa kiểm tra của bản chép cùng cửa sổ.
   if(-not $file.Copy.Source){$file.Copy.Source=$copy.Source}
   $page=Get-CopyState $file.Copy $Item
   & $P.Log ($Item.Label+' | lưu trang: '+$page.State+' | dòng '+$page.Rows+' | tổng '+$page.Total+' | '+$page.Note)
   if($page.State -eq 'login'){. $signIn;$misses=0;continue}
   if($page.Range -and $url -eq $Item.Url){$url=$page.Range;& $P.Close;$reads.Clear();& $P.Open $url;continue}
   if($page.State -eq 'partial' -and -not $Item.Code){return (& $stop ('Hub chỉ hiện một phần trong '+$page.Total+' dòng'))}
   if($page.State -eq 'empty' -and $null -eq $emptyAt){$emptyAt=$(if($reads.Count){$reads[0].At}else{$now})}
   # Hub không ghi tổng số dòng: lưu lại lần nữa, số dòng phải đứng yên.
   if($lost -and $page.State -eq 'ready' -and $page.Total -lt 0 -and $page.Rows -ne $pageRows){$pageRows=$page.Rows;$seen=$true;$why='bảng trên Hub vẫn đang thêm dòng';continue}
   if($page.State -eq 'ready' -or $page.State -eq 'partial' -or ($page.State -eq 'empty' -and ($now-$emptyAt).TotalSeconds -ge 60)){return [pscustomobject]@{Ok=$true;Html=$page.Html;Rows=$page.Rows;Total=$page.Total;Empty=($page.State -eq 'empty');Why='';Links=$page.Links}}
   $why='đã lưu trang nhưng chưa thấy bảng báo cáo ('+$page.Note+')';$seen=$true;continue
  }
  if($lost){& $P.Nudge $read.Bar;continue}
  if($held){if(-not $saves){$why=$noText};& $tell 'Bảng đã hiện, đang chờ số dòng đứng yên.';continue}
  if($read.State -eq 'loading'){if(-not $seen){$why='trang đã mở nhưng chưa thấy bảng báo cáo ('+$read.Note+')'};& $tell 'Trang đã mở, đang chờ bảng có dữ liệu.'}
  elseif($read.State -eq 'empty'){& $tell 'Hub báo không có dữ liệu, chờ thêm một phút cho chắc.';& $P.Sleep 5}
  else{& $tell ('Đã thấy '+$read.Rows+' dòng, đang kiểm tra đã đủ chưa.');& $P.Sleep 1}
 }
 return (& $stop ('hết '+$Item.Limit+' phút: '+$why))
}

$WindowsCode=@'
using System;using System.Collections.Generic;using System.Diagnostics;using System.Runtime.InteropServices;using System.Text;using System.Threading;
public static class PromotionWindows {
 [StructLayout(LayoutKind.Sequential)] struct LastInput { public uint Size; public uint Time; }
 delegate bool Visitor(IntPtr window, IntPtr data);
 [DllImport("user32.dll")] static extern bool EnumWindows(Visitor visit, IntPtr data);
 [DllImport("user32.dll")] static extern bool IsWindow(IntPtr window);
 [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint message, IntPtr wide, IntPtr data);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
 [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
 [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, Visitor visit, IntPtr data);
 [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr window);
 [DllImport("user32.dll", CharSet=CharSet.Unicode, EntryPoint="SendMessageTimeoutW")] static extern IntPtr ReadText(IntPtr window, uint message, IntPtr wide, StringBuilder text, uint flags, uint wait, out IntPtr result);
 [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
 [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput info);
 [DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern uint RegisterClipboardFormat(string name);
 [DllImport("user32.dll", SetLastError=true)] static extern bool OpenClipboard(IntPtr owner);
 [DllImport("user32.dll")] static extern bool CloseClipboard();
 [DllImport("user32.dll")] static extern IntPtr GetClipboardData(uint format);
 [DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr memory);
 [DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr memory);
 [DllImport("kernel32.dll")] static extern UIntPtr GlobalSize(IntPtr memory);
 public static string ProcessOf(IntPtr window) {
  uint id; GetWindowThreadProcessId(window, out id);
  try { return Process.GetProcessById((int)id).ProcessName.ToLowerInvariant(); } catch { return ""; }
 }
 public static IntPtr[] BrowserWindows(string[] names) {
  List<IntPtr> found = new List<IntPtr>();
  EnumWindows(delegate(IntPtr window, IntPtr data) {
   if (IsWindowVisible(window) && Title(window) != "" && Array.IndexOf(names, ProcessOf(window)) >= 0) found.Add(window);
   return true;
  }, IntPtr.Zero);
  return found.ToArray();
 }
 // null: the window is closed.
 public static string Title(IntPtr window) {
  if (!IsWindow(window)) return null;
  StringBuilder text = new StringBuilder(300); GetWindowText(window, text, text.Capacity); return text.ToString();
 }
 // The same as the X button of the window.
 public static void Close(IntPtr window) { if (IsWindow(window)) PostMessage(window, 0x0010, IntPtr.Zero, IntPtr.Zero); }
 static string ClassOf(IntPtr window) { StringBuilder text = new StringBuilder(100); GetClassName(window, text, text.Capacity); return text.ToString(); }
 // A file dialog of the browser: "#32770" is the window class of every Windows dialog.
 public static bool IsDialog(IntPtr window) { return IsWindow(window) && IsWindowVisible(window) && ClassOf(window) == "#32770"; }
 // What the file name box holds (the text box inside a combo box); null when the dialog has no such box.
 // Only read: text put in from another program shows up, but the browser still saves under its own name.
 public static string FileName(IntPtr dialog) {
  IntPtr box = IntPtr.Zero, result;
  EnumChildWindows(dialog, delegate(IntPtr window, IntPtr data) {
   if (ClassOf(window) == "Edit" && IsWindowVisible(window) && ClassOf(GetParent(window)) == "ComboBox") { box = window; return false; }
   return true;
  }, IntPtr.Zero);
  if (box == IntPtr.Zero) return null;
  StringBuilder text = new StringBuilder(600); ReadText(box, 0x000D, new IntPtr(text.Capacity), text, 2, 3000, out result);
  return text.ToString();
 }
 public static bool BringForward(IntPtr window) {
  if (IsIconic(window)) ShowWindow(window, 9);
  SetForegroundWindow(window); Thread.Sleep(400); return GetForegroundWindow() == window;
 }
 public static bool AnyKeyDown() {
  for (int key = 1; key < 255; key++) if ((GetAsyncKeyState(key) & 0x8000) != 0) return true;
  return false;
 }
 public static int IdleMilliseconds() {
  LastInput info = new LastInput(); info.Size = (uint)Marshal.SizeOf(typeof(LastInput)); GetLastInputInfo(ref info);
  return unchecked((int)((uint)Environment.TickCount - info.Time));
 }
 public static byte[] ClipboardHtml() {
  uint format = RegisterClipboardFormat("HTML Format");
  for (int i = 0; i < 20; i++) {
   if (OpenClipboard(IntPtr.Zero)) {
    try {
     IntPtr data = GetClipboardData(format); if (data == IntPtr.Zero) return null;
     IntPtr from = GlobalLock(data); if (from == IntPtr.Zero) return null;
     try { byte[] bytes = new byte[(int)GlobalSize(data).ToUInt64()]; Marshal.Copy(from, bytes, 0, bytes.Length); return bytes; }
     finally { GlobalUnlock(data); }
    } finally { CloseClipboard(); }
   }
   Thread.Sleep(100);
  }
  return null;
 }
}
'@

# Trình duyệt mặc định của máy, để mở báo cáo trong một cửa sổ riêng.
function Get-BrowserPath {
 try{
  $id=(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice' -ErrorAction Stop).ProgId
  $command=(Get-ItemProperty ('Registry::HKEY_CLASSES_ROOT\'+$id+'\shell\open\command') -ErrorAction Stop).'(default)'
  if($command -match '^"([^"]+\.exe)"' -and @('chrome','msedge','brave','chromium') -contains [IO.Path]::GetFileNameWithoutExtension($Matches[1]).ToLowerInvariant() -and (Test-Path -LiteralPath $Matches[1])){return $Matches[1]}
 }catch{}
 return ''
}

function New-WindowsPlatform([string]$LogPath) {
 Add-Type -AssemblyName System.Windows.Forms
 Add-Type -TypeDefinition $WindowsCode
 $script:Hub=[IntPtr]::Zero;$script:Own=$false;$script:BusyFrom=$null;$script:LogPath=$LogPath
 return @{
  Say={param($text) Write-Host $text}
  Log={param($text) try{[IO.File]::AppendAllText($script:LogPath,(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')+' | '+$text+"`r`n",[Text.Encoding]::UTF8)}catch{}}
  Ask={param($text) [Console]::Beep();[void](Read-Host $text)}
  Now={Get-Date}
  Sleep={param($seconds) Start-Sleep -Seconds $seconds}
  Open={param($url)
   $before=@([PromotionWindows]::BrowserWindows($Browsers));$script:Hub=[IntPtr]::Zero;$script:Own=$false
   $browser=Get-BrowserPath
   if($browser){Start-Process -FilePath $browser -ArgumentList ('--new-window "'+$url+'"')}else{Start-Process $url}
   for($i=0;$i -lt 30 -and $script:Hub -eq [IntPtr]::Zero;$i++){
    Start-Sleep -Milliseconds 500
    foreach($window in [PromotionWindows]::BrowserWindows($Browsers)){if($before -notcontains $window){$script:Hub=$window;$script:Own=[bool]$browser;break}}
    if(-not $browser -and $i -ge 4){break}
   }
  }
  # Chỉ đóng cửa sổ do chương trình mở riêng, không đóng cửa sổ có sẵn của người dùng.
  Close={if($script:Own -and $script:Hub -ne [IntPtr]::Zero){[PromotionWindows]::Close($script:Hub);$script:Hub=[IntPtr]::Zero;Start-Sleep -Milliseconds 500}}
  Title={
   # Báo cáo mở thành tab trong cửa sổ có sẵn: lấy cửa sổ trình duyệt đang ở trước.
   if($script:Hub -eq [IntPtr]::Zero){$front=[PromotionWindows]::GetForegroundWindow();if($Browsers -contains [PromotionWindows]::ProcessOf($front)){$script:Hub=$front}else{return ''}}
   return [PromotionWindows]::Title($script:Hub)
  }
  # Trả về '' khi cửa sổ Hub ở trước và không ai đang gõ; nếu không thì trả về lời nhắc.
  Front={
   if($script:Hub -eq [IntPtr]::Zero){return 'Bấm vào cửa sổ Hub vừa mở để chương trình làm tiếp.'}
   $idle=[PromotionWindows]::IdleMilliseconds()
   if([PromotionWindows]::GetForegroundWindow() -ne $script:Hub){
    $script:BusyFrom=$null
    if($idle -lt 2500){return 'Trang đã sẵn sàng. Dừng tay khoảng 3 giây để chương trình chép bảng.'}
    if(-not [PromotionWindows]::BringForward($script:Hub)){return 'Trang đã sẵn sàng. Bấm vào cửa sổ Hub vừa mở để chép bảng.'}
    return ''
   }
   if($idle -ge 800){$script:BusyFrom=$null;return ''}
   # Chuột rung nhẹ cũng bị tính là đang dùng máy: sau 6 giây chỉ cần không có phím nào đang nhấn.
   if($null -eq $script:BusyFrom){$script:BusyFrom=Get-Date}
   if(((Get-Date)-$script:BusyFrom).TotalSeconds -ge 6 -and -not [PromotionWindows]::AnyKeyDown()){$script:BusyFrom=$null;return ''}
   return 'Trang đã sẵn sàng. Tạm ngừng gõ phím vài giây để chương trình chép bảng.'
  }
  Nudge={param($bar) if([PromotionWindows]::GetForegroundWindow() -eq $script:Hub){if($bar){[Windows.Forms.SendKeys]::SendWait('{F6}')}else{[Windows.Forms.SendKeys]::SendWait('{TAB}')}}}
  # Như bấm Ctrl+S rồi Save, vào một thư mục tạm riêng; đọc xong thì xóa.
  Page={
   $fail={param($why) [pscustomobject]@{Copy=$null;Why=$why}}
   $folder=Join-Path ([IO.Path]::GetTempPath()) ('promotion-'+[guid]::NewGuid().ToString('N'));$path=Join-Path $folder 'hub.html';$dialog=[IntPtr]::Zero
   try{
    [void](New-Item -ItemType Directory -Path $folder -Force)
    if([PromotionWindows]::GetForegroundWindow() -ne $script:Hub){return (& $fail 'cửa sổ Hub không còn ở trước')}
    [Windows.Forms.SendKeys]::SendWait('^s')
    for($i=0;$i -lt 60 -and $dialog -eq [IntPtr]::Zero;$i++){
     Start-Sleep -Milliseconds 250;$front=[PromotionWindows]::GetForegroundWindow()
     if($front -ne $script:Hub -and [PromotionWindows]::IsDialog($front) -and $Browsers -contains [PromotionWindows]::ProcessOf($front)){$dialog=$front}
    }
    if($dialog -eq [IntPtr]::Zero){return (& $fail 'trình duyệt không mở hộp lưu trang')}
    Start-Sleep -Milliseconds 800
    # Dán tên file bằng bàn phím: điền thẳng vào ô thì trình duyệt vẫn lưu theo tên của nó, vào Downloads.
    [Windows.Forms.Clipboard]::SetText($path);$name=''
    for($i=0;$i -lt 3 -and $name -ne $path;$i++){
     if([PromotionWindows]::GetForegroundWindow() -ne $dialog){return (& $fail 'hộp lưu trang không còn ở trước')}
     [Windows.Forms.SendKeys]::SendWait('^a');[Windows.Forms.SendKeys]::SendWait('^v');Start-Sleep -Milliseconds 500
     $name=[PromotionWindows]::FileName($dialog)
    }
    if($name -ne $path){return (& $fail 'không điền được tên file vào hộp lưu trang')}
    if([PromotionWindows]::GetForegroundWindow() -ne $dialog){return (& $fail 'hộp lưu trang không còn ở trước')}
    [Windows.Forms.SendKeys]::SendWait('{ENTER}')
    $size=-1
    for($i=0;$i -lt 240;$i++){
     Start-Sleep -Milliseconds 500
     if($i -ge 20 -and [PromotionWindows]::IsDialog($dialog)){return (& $fail 'hộp lưu trang không nhận tên file')}
     $saved=Get-ChildItem -LiteralPath $folder -File | Where-Object {@('.html','.htm','.mhtml','.mht') -contains $_.Extension -and $_.Length} | Select-Object -First 1
     if(-not $saved){continue}
     if($saved.Length -eq $size){try{return [pscustomobject]@{Copy=(ConvertFrom-SavedPage ([IO.File]::ReadAllBytes($saved.FullName)));Why=''}}catch{}}
     $size=$saved.Length
    }
    return (& $fail 'trình duyệt không lưu xong trang sau 2 phút')
   }catch{return (& $fail $_.Exception.Message)}
   finally{
    if($dialog -ne [IntPtr]::Zero -and [PromotionWindows]::IsDialog($dialog) -and [PromotionWindows]::GetForegroundWindow() -eq $dialog){[Windows.Forms.SendKeys]::SendWait('{ESC}')}
    Remove-Item -LiteralPath $folder -Recurse -Force -ErrorAction SilentlyContinue
   }
  }
  Copy={param($wait)
   $before=[PromotionWindows]::GetClipboardSequenceNumber()
   if([PromotionWindows]::GetForegroundWindow() -ne $script:Hub){return $null}
   [Windows.Forms.SendKeys]::SendWait('^a');Start-Sleep -Milliseconds 300
   if([PromotionWindows]::GetForegroundWindow() -ne $script:Hub){return $null}
   [Windows.Forms.SendKeys]::SendWait('^c')
   for($i=0;$i -lt $wait*4;$i++){
    Start-Sleep -Milliseconds 250
    if([PromotionWindows]::GetClipboardSequenceNumber() -ne $before){
     Start-Sleep -Milliseconds 300
     $copy=ConvertFrom-CfHtml ([PromotionWindows]::ClipboardHtml())
     if($null -eq $copy){$text='';try{$text=[Windows.Forms.Clipboard]::GetText()}catch{};return [pscustomobject]@{Source='';Html=$null;Text=$text}}
     return $copy
    }
   }
   return $null
  }
 }
}

function Read-Choice([string]$Question,[string]$Default,[string]$Pattern) {
 while($true){
  $answer=(Read-Host ($Question+' [Enter = '+$Default+']')).Trim();if(-not $answer){$answer=$Default}
  if($answer -match $Pattern){return $answer}
  Write-Host '  Chưa đúng, nhập lại giúp.'
 }
}

function Get-LinkCommand([string]$Program) {
 return '"'+[IO.Path]::Combine([Environment]::GetFolderPath('System'),'WindowsPowerShell\v1.0\powershell.exe')+'" -NoProfile -ExecutionPolicy RemoteSigned -File "'+$Program+'" -Link "%1"'
}

function Get-ReportFolder { return Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Promotion-Hub' }

function Get-ProgramPath { return [IO.Path]::Combine([Environment]::GetFolderPath('LocalApplicationData'),'Promotion-Hub','promotion-lay-bao-cao.ps1') }

# Cho nút trên trang Promotion mở được chương trình này. Chỉ ghi vào tài khoản Windows đang dùng.
function Install-PageButton([string]$From) {
 $program=Get-ProgramPath
 [void](New-Item -ItemType Directory -Path (Split-Path $program) -Force)
 if($From -ne $program){[IO.File]::WriteAllBytes($program,[IO.File]::ReadAllBytes($From))}
 $command=$LinkKey+'\shell\open\command'
 [void](New-Item -Path $command -Force)
 Set-ItemProperty -LiteralPath $LinkKey -Name '(default)' -Value 'URL:Promotion Hub'
 Set-ItemProperty -LiteralPath $LinkKey -Name 'URL Protocol' -Value ''
 Set-ItemProperty -LiteralPath $command -Name '(default)' -Value (Get-LinkCommand $program)
 # Có sẵn thư mục để người dùng chọn trên trang Promotion trước lần chạy đầu.
 [void](New-Item -ItemType Directory -Path (Get-ReportFolder) -Force)
}

function Remove-PageButton {
 if(Test-Path -LiteralPath $LinkKey){Remove-Item -LiteralPath $LinkKey -Recurse -Force}
 $folder=Split-Path (Get-ProgramPath);if(Test-Path -LiteralPath $folder){Remove-Item -LiteralPath $folder -Recurse -Force}
}

# Trả về số báo cáo còn thiếu.
function Start-HubReports($Plan) {
 $folder=Get-ReportFolder
 [void](New-Item -ItemType Directory -Path $folder -Force)
 $log=Join-Path $folder 'nhat-ky.txt'
 try{$platform=New-WindowsPlatform $log}
 catch{Write-Host '';Write-Host 'Máy này không cho chương trình chạy (thường do chính sách của công ty). Hãy hỏi IT, hoặc dùng cách sao chép trên trang Promotion.';return 1}
 Write-Host '';Write-Host ('File được lưu ở: '+$folder)
 Write-Host 'Mỗi báo cáo mở trong một cửa sổ riêng, đừng đóng cửa sổ đó. Lúc Hub đang tải bạn vẫn làm việc khác được;'
 Write-Host 'khi trang sẵn sàng, chương trình cần vài giây không ai gõ phím để chép bảng. Muốn dừng: đóng cửa sổ này.';Write-Host ''
 & $platform.Log ('Bắt đầu bản '+$Edition+' | PowerShell '+$PSVersionTable.PSVersion+' | '+(@($Plan | ForEach-Object {$_.Id+' '+$_.Month}) -join ', '))
 $missing=@()
 foreach($item in $Plan){
  $result=Wait-HubReport $item $platform
  if($result.Ok){
   [void](Save-HubReport $item $result.Html $folder)
   if($result.Empty){$note='không có dữ liệu'}elseif($item.Code){$note=$(if($result.Links){[string]$result.Links+' link'}else{'Hub không ghi link chi tiết trong danh sách này'})}elseif($result.Total -ge 0){$note=[string]$result.Total+' dòng'}else{$note='Hub không ghi tổng số dòng, hãy so lại trên Promotion'}
   Write-Host ('  Đã lưu '+$item.File+' ('+$note+').')
   if($item.Code){& $platform.Close;if(-not $result.Empty -and -not $result.Links){$missing+=$item.Label+' (link)'}}
  }else{$missing+=$item.Label;Write-Host ('  Chưa lấy được '+$item.Label+': '+$result.Why+'.')}
 }
 [Console]::Beep();Write-Host '';Write-Host 'XONG. Quay lại trang Promotion để xem dữ liệu đã nhận.'
 if($missing.Count){Write-Host ('Còn thiếu: '+($missing -join ', ')+'. Bấm lại nút trên trang Promotion để lấy tiếp.');Write-Host ('Nếu vẫn lỗi, gửi các dòng trên hoặc file '+$log+' (không có dữ liệu học viên).')}
 return $missing.Count
}

# Hai cửa sổ cùng gửi phím vào trình duyệt sẽ làm hỏng nhau: mỗi lúc chỉ một lượt.
function Start-Alone($Plan) {
 $lock=New-Object Threading.Mutex($false,'Local\PromotionHubReports')
 $free=$true;try{$free=$lock.WaitOne(0)}catch [Threading.AbandonedMutexException]{}
 if(-not $free){Write-Host 'Chương trình đang chạy ở một cửa sổ khác. Đợi cửa sổ đó xong rồi bấm lại nút.';$lock.Dispose();return 1}
 try{return (Start-HubReports $Plan)}finally{$lock.ReleaseMutex();$lock.Dispose()}
}

function Get-ReportIds([string]$Digits) { return @($Digits.ToCharArray() | ForEach-Object {@('transfer','export','payment')[[int][string]$_-1]} | Select-Object -Unique) }

# Trả về $true khi cần giữ cửa sổ lại cho người dùng đọc.
function Start-Promotion {
 try{[Console]::OutputEncoding=[Text.Encoding]::UTF8}catch{}
 Write-Host ('=== Promotion: tự lấy báo cáo Hub (bản '+$Edition+') ===')
 if($Link){
  $asked=ConvertFrom-PageLink $Link
  if($null -eq $asked){Write-Host 'Link không đúng dạng của trang Promotion, nên không làm gì. Hãy bấm nút ngay trên trang Promotion.';return $true}
  if($asked.Edition -gt $Edition){Write-Host ('Trang Promotion cần chương trình bản '+$asked.Edition+'. Tải lại chương trình trên trang đó, bấm chuột phải, chọn Run with PowerShell một lần.');return $true}
  if($asked.Lists.Count){$plan=@(Get-ListPlan $asked.Lists)}else{$plan=@(Get-HubPlan $asked.Month $asked.History (Get-ReportIds $asked.Reports))}
  Write-Host ('Trang Promotion yêu cầu lấy '+$plan.Count+' trang Hub: '+(@($plan | ForEach-Object {$_.Label}) -join ', ')+'.')
  if(@(Start-Alone $plan)[-1]){return $true}
  Write-Host 'Cửa sổ này tự đóng sau 5 giây.';Start-Sleep -Seconds 5;return $false
 }
 $monthPattern='^20\d{2}-(0[1-9]|1[0-2])$'
 if($Month -notmatch $monthPattern){
  try{
   Install-PageButton $PSCommandPath
   Write-Host '';Write-Host 'ĐÃ CÀI XONG cho tài khoản Windows này. Từ giờ không cần mở file này nữa:'
   Write-Host '  quay lại trang Promotion và bấm nút lấy báo cáo. Trình duyệt hỏi mở Windows PowerShell thì chọn Mở (Open).'
  }catch{Write-Host '';Write-Host ('Chưa cài được nút cho trang Promotion ('+$_.Exception.Message+').');Write-Host 'Vẫn lấy được báo cáo ngay tại đây: gõ tháng ở dưới.'}
  Write-Host ''
  while($true){
   $answer=([string](Read-Host 'Nhấn Enter để đóng. Hoặc gõ tháng (ví dụ 2026-12) để lấy báo cáo ngay, gõ XOA để gỡ')).Trim()
   if(-not $answer){return $false}
   if($answer -eq 'XOA'){Remove-PageButton;Write-Host 'Đã gỡ. Các báo cáo trong Documents\Promotion-Hub vẫn còn.';return $true}
   if($answer -match $monthPattern){$Month=$answer;break}
   Write-Host '  Chưa đúng, nhập lại giúp.'
  }
 }
 Write-Host 'Đăng nhập Hub trong Chrome / Edge trước khi tiếp tục.'
 if($History -lt 0 -or $History -gt 2){$History=[int](Read-Choice 'Lấy thêm mấy tháng trước (0, 1 hoặc 2)' '0' '^[0-2]$')}
 if($Reports -notmatch '^[123]{1,3}$'){$Reports=Read-Choice 'Báo cáo: 1 Transfer, 2 Payment By Course, 3 PaymentList' '123' '^[123]{1,3}$'}
 [void](Start-Alone @(Get-HubPlan $Month $History (Get-ReportIds $Reports)))
 return $true
}

# Không tự chạy khi được nạp để kiểm thử (dấu chấm).
if($MyInvocation.InvocationName -ne '.'){
 $hold=$true
 try{$hold=@(Start-Promotion)[-1]}catch{Write-Host '';Write-Host ('Lỗi: '+$_.Exception.Message)}
 if($hold){[void](Read-Host 'Nhấn Enter để đóng')}
}
