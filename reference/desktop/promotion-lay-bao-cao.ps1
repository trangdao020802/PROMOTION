<#
 Promotion - tự lấy báo cáo Hub (Windows PowerShell 5.1)

 Chương trình làm thay các thao tác bạn vẫn làm bằng tay:
   mở báo cáo Hub trong trình duyệt đang đăng nhập -> chờ bảng tải xong
   -> Ctrl+A, Ctrl+C -> lưu thành file .html trong Documents\Promotion-Hub.
 Trang Promotion theo dõi thư mục đó và tự nhận file.

 Chương trình KHÔNG đọc mật khẩu, không cài gì vào trình duyệt, không đổi
 cài đặt máy, không gửi dữ liệu đi đâu. Phím được gửi, và chỉ vào cửa sổ Hub:
 Ctrl+A, Ctrl+C, Tab và F6 (đưa con trỏ ra khỏi ô lọc / thanh địa chỉ).
#>
param([string]$Month='',[int]$History=-1,[string]$Reports='')

$HubOrigin='https://hub24.apollo.vn:7777'
$PageSize=10000
$Edition='bản 2'
# 'browser' là tên chương trình của Cốc Cốc.
$Browsers=@('chrome','msedge','brave','chromium','browser','opera','vivaldi','firefox')
# Cùng địa chỉ và bộ lọc với trang Promotion (reference/hub/report-core.js).
$HubReports=@(
 @{Id='transfer';Path='TransferPaymentList';Limit=10;Region='region';Label='Transfer PaymentList';Centers='';Header=@('transfertype','transferdate')},
 @{Id='export';Path='PaymentByCourse';Limit=10;Region='regionId';Label='Payment By Course';Centers='';Header=@('finalpay','totalfinalpaymentamountinvoice|totalinvoiceamount')},
 @{Id='payment';Path='PaymentList';Limit=35;Region='region';Label='PaymentList';Centers='87_66_27_59_74_78_36_95_67_44_45_99_70_23';Header=@('paymentcode','vatinvoiceno')}
)

function Get-HubUrl($Report,[string]$MonthText) {
 $first=[datetime]::ParseExact($MonthText+'-01','yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture)
 $url=$HubOrigin+'/report/'+$Report.Path+'?fromDate='+$MonthText+'-01&toDate='+$MonthText+'-'+[datetime]::DaysInMonth($first.Year,$first.Month)+'&'+$Report.Region+'=1'
 if($Report.Centers){$url+='&centers='+$Report.Centers}
 return $url+'&ps='+$PageSize
}

function Get-HubPlan([string]$MonthText,[int]$Earlier,[string[]]$Ids) {
 $first=[datetime]::ParseExact($MonthText+'-01','yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture)
 for($i=0;$i -le $Earlier;$i++){
  $name=$first.AddMonths(-$i).ToString('yyyy-MM',[Globalization.CultureInfo]::InvariantCulture)
  foreach($report in $HubReports){
   if($Ids -contains $report.Id){[pscustomobject]@{Id=$report.Id;Month=$name;Label=$report.Label+' '+$name;Url=(Get-HubUrl $report $name);File='Hub_'+$report.Path+'_'+$name+'.html';Header=$report.Header;Limit=$report.Limit}}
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

# Cùng báo cáo, cùng tháng và cùng bộ lọc; Hub được phép thêm tham số khác vào địa chỉ.
function Test-HubAddress([string]$Text,[string]$Wanted) {
 try{$uri=New-Object Uri $Text;$goal=New-Object Uri $Wanted}catch{return $false}
 if($uri.GetLeftPart([UriPartial]::Path).TrimEnd('/') -ne $goal.GetLeftPart([UriPartial]::Path)){return $false}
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
  empty   bảng báo không có dữ liệu
  partial trang chỉ hiện một phần số dòng
  ready   có dữ liệu
#>
function Get-CopyState($Copy,$Item) {
 $result=[pscustomobject]@{State='none';Rows=0;Total=-1;Html='';Note=''}
 if($null -eq $Copy){return $result}
 if($null -eq $Copy.Html){$result.State='field';return $result}
 if($Copy.Source){
  if(-not (Test-HubAddress $Copy.Source $Item.Url)){
   $same=$Copy.Source.StartsWith($HubOrigin+'/',[StringComparison]::OrdinalIgnoreCase)
   if($same -and $Copy.Source.Split('?')[0] -notmatch '/report/'){$result.State='login'}else{$result.State='other'}
   return $result
  }
 }
 # Trình duyệt chèn định dạng vào từng ô khi sao chép; bỏ đi cho file gọn.
 $html=[regex]::Replace($Copy.Html,'\s(?:style|class|id|onclick)="[^"]*"','')
 $plain=[Net.WebUtility]::HtmlDecode([regex]::Replace($html,'<[^>]+>',' '))
 $labels=[regex]::Replace($plain,'[^A-Za-z0-9]','').ToLowerInvariant()
 $result.Html=$html
 $found=$html -match '(?i)<table'
 foreach($label in $Item.Header){if(-not $found){break};$found=$false;foreach($name in $label.Split('|')){if($labels.Contains($name)){$found=$true}}}
 $result.Rows=[regex]::Matches($html,'(?i)<tr[\s>]').Count
 # Chỉ ghi tên cột, không ghi dữ liệu học viên.
 $names=@([regex]::Matches($html,'(?is)<th[^>]*>(.*?)</th>') | Select-Object -First 14 | ForEach-Object {$name=[regex]::Replace([Net.WebUtility]::HtmlDecode([regex]::Replace($_.Groups[1].Value,'<[^>]+>',' ')),'\s+',' ').Trim();$name.Substring(0,[Math]::Min(28,$name.Length))} | Where-Object {$_})
 $result.Note=[string]$plain.Trim().Length+' ký tự, '+[regex]::Matches($html,'(?i)<table[\s>]').Count+' bảng, '+$result.Rows+' dòng; cột: '+$(if($names.Count){$names -join ' | '}else{'không thấy'})
 if(-not $found){$result.State='loading';return $result}
 if($plain -match '(?i)Showing\s+([\d.,]+)\s+to\s+([\d.,]+)\s+of\s+([\d.,]+)\s+(?:entries|records|rows)'){
  $shown=Get-Number $Matches[2];$result.Total=Get-Number $Matches[3]
  if($shown -lt $result.Total){$result.State='partial';return $result}
 }
 if($plain -match '[A-Z]{1,8}\d{0,6}-(?:PAY|CT|DEP)-\d+'){$result.State='ready';return $result}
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

# $P: các thao tác với máy (mở trang, xem tên cửa sổ, đưa cửa sổ lên, sao chép, chờ, hỏi).
function Wait-HubReport($Item,$P) {
 $clock=@{Start=(& $P.Now);Told='';ToldAt=[datetime]::MinValue}
 $tell={param($text) $now=& $P.Now
  if($text -ne $clock.Told -or ($now-$clock.ToldAt).TotalSeconds -ge 60){$age=$now-$clock.Start;& $P.Say ('  ['+[int][Math]::Floor($age.TotalMinutes)+':'+$age.Seconds.ToString('00')+'] '+$text);$clock.Told=$text;$clock.ToldAt=$now}}
 $stop={param($why) & $P.Log ($Item.Label+' | dừng: '+$why);[pscustomobject]@{Ok=$false;Html='';Rows=0;Total=-1;Empty=$false;Why=$why}}
 & $P.Say ('Đang mở '+$Item.Label+'...')
 & $P.Open $Item.Url
 $reads=New-Object Collections.ArrayList;$opens=1;$misses=0;$tried=[datetime]::MinValue
 $why='Hub chưa trả trang báo cáo'
 # Con trỏ ở ô lọc thì mỗi lần Tab ra được một ô; trang lớn cần chờ sao chép lâu hơn.
 $waits=@(4,4,4,6,6,10,20,40)
 while(((& $P.Now)-$clock.Start).TotalMinutes -lt $Item.Limit){
  & $P.Sleep 2
  $title=& $P.Title
  if($null -eq $title){
   if($opens -ge 3){return (& $stop 'cửa sổ Hub đã bị đóng')}
   & $tell 'Cửa sổ Hub đã đóng, đang mở lại.';$opens++;$reads.Clear();& $P.Open $Item.Url;continue
  }
  $pending=Test-HubPending $title;$now=& $P.Now
  if($pending -and (($now-$clock.Start).TotalSeconds -lt 45 -or ($now-$tried).TotalSeconds -lt 30)){& $tell 'Hub đang chuẩn bị báo cáo. Bạn cứ làm việc khác.';continue}
  $hint=& $P.Front
  if($hint){& $tell $hint;continue}
  $tried=& $P.Now
  $copy=& $P.Copy $waits[[Math]::Min($misses,$waits.Count-1)]
  $read=Get-CopyState $copy $Item
  & $P.Log ($Item.Label+' | '+[int]((& $P.Now)-$clock.Start).TotalSeconds+' giây | '+$read.State+' | dòng '+$read.Rows+' | tổng '+$read.Total+' | '+$read.Note)
  if($read.State -eq 'none' -or $read.State -eq 'field'){
   if($pending){continue}
   $misses++;$why='trang Hub đã mở nhưng không sao chép được bảng'
   if($misses -ge $waits.Count){return (& $stop $why)}
   & $tell 'Con trỏ đang ở ô lọc, đang chuyển ra để chép bảng.'
   & $P.Nudge ($read.State -eq 'field' -and [string]$copy.Text -match '^\s*(https?://|hub24\.)');continue
  }
  if($read.State -eq 'login'){
   & $P.Ask '  Hub chưa mở được báo cáo. Hãy đăng nhập Hub trong trình duyệt, rồi quay lại cửa sổ này và nhấn Enter'
   $reads.Clear();$misses=0;& $P.Open $Item.Url;$clock.Start=& $P.Now;continue
  }
  if($read.State -eq 'other'){$why='cửa sổ Hub đang mở trang hoặc bộ lọc khác';& $tell 'Cửa sổ này đang mở trang khác. Bấm lại vào tab báo cáo vừa mở.';& $P.Sleep 3;continue}
  $misses=0
  [void]$reads.Add([pscustomobject]@{At=(& $P.Now);State=$read.State;Rows=$read.Rows;Total=$read.Total})
  $decision=Test-HubSettled $reads
  if($decision -eq 'save'){return [pscustomobject]@{Ok=$true;Html=$read.Html;Rows=$read.Rows;Total=$read.Total;Empty=($read.State -eq 'empty');Why=''}}
  if($decision -eq 'partial'){return (& $stop ('Hub chỉ hiện một phần trong '+$read.Total+' dòng'))}
  if($read.State -eq 'loading'){$why='trang đã mở nhưng chưa thấy bảng báo cáo ('+$read.Note+')';& $tell 'Trang đã mở, đang chờ bảng có dữ liệu.'}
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
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
 [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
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
 $script:Hub=[IntPtr]::Zero;$script:BusyFrom=$null;$script:LogPath=$LogPath
 return @{
  Say={param($text) Write-Host $text}
  Log={param($text) try{[IO.File]::AppendAllText($script:LogPath,(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')+' | '+$text+"`r`n",[Text.Encoding]::UTF8)}catch{}}
  Ask={param($text) [Console]::Beep();[void](Read-Host $text)}
  Now={Get-Date}
  Sleep={param($seconds) Start-Sleep -Seconds $seconds}
  Open={param($url)
   $before=@([PromotionWindows]::BrowserWindows($Browsers));$script:Hub=[IntPtr]::Zero
   $browser=Get-BrowserPath
   if($browser){Start-Process -FilePath $browser -ArgumentList ('--new-window "'+$url+'"')}else{Start-Process $url}
   for($i=0;$i -lt 30 -and $script:Hub -eq [IntPtr]::Zero;$i++){
    Start-Sleep -Milliseconds 500
    foreach($window in [PromotionWindows]::BrowserWindows($Browsers)){if($before -notcontains $window){$script:Hub=$window;break}}
    if(-not $browser -and $i -ge 4){break}
   }
  }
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

function Start-HubReports {
 try{[Console]::OutputEncoding=[Text.Encoding]::UTF8}catch{}
 Write-Host ('=== Promotion: tự lấy báo cáo Hub ('+$Edition+') ===')
 Write-Host 'Đăng nhập Hub trong Chrome / Edge trước khi tiếp tục.'
 Write-Host ''
 $monthPattern='^20\d{2}-(0[1-9]|1[0-2])$'
 if($Month -notmatch $monthPattern){$Month=Read-Choice 'Tháng cần lấy (năm-tháng, ví dụ 2026-12)' (Get-Date -Format 'yyyy-MM') $monthPattern}
 if($History -lt 0 -or $History -gt 2){$History=[int](Read-Choice 'Lấy thêm mấy tháng trước (0, 1 hoặc 2)' '0' '^[0-2]$')}
 if($Reports -notmatch '^[123]{1,3}$'){$Reports=Read-Choice 'Báo cáo: 1 Transfer, 2 Payment By Course, 3 PaymentList' '123' '^[123]{1,3}$'}
 $ids=@($Reports.ToCharArray() | ForEach-Object {@('transfer','export','payment')[[int][string]$_-1]} | Select-Object -Unique)
 $plan=@(Get-HubPlan $Month $History $ids)
 $folder=Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Promotion-Hub'
 [void](New-Item -ItemType Directory -Path $folder -Force)
 $log=Join-Path $folder 'nhat-ky.txt'
 try{$platform=New-WindowsPlatform $log}
 catch{Write-Host '';Write-Host 'Máy này không cho chương trình chạy (thường do chính sách của công ty). Hãy hỏi IT, hoặc dùng cách sao chép trên trang Promotion.';return}
 Write-Host '';Write-Host ('File được lưu ở: '+$folder)
 Write-Host 'Mỗi báo cáo mở trong một cửa sổ riêng, đừng đóng cửa sổ đó. Lúc Hub đang tải bạn vẫn làm việc khác được;'
 Write-Host 'khi trang sẵn sàng, chương trình cần vài giây không ai gõ phím để chép bảng. Muốn dừng: đóng cửa sổ này.';Write-Host ''
 & $platform.Log ('Bắt đầu '+$Edition+' | PowerShell '+$PSVersionTable.PSVersion+' | '+$Month)
 $missing=@()
 foreach($item in $plan){
  $result=Wait-HubReport $item $platform
  if($result.Ok){
   [void](Save-HubReport $item $result.Html $folder)
   if($result.Empty){$note='không có dữ liệu'}elseif($result.Total -ge 0){$note=[string]$result.Total+' dòng'}else{$note='Hub không ghi tổng số dòng, hãy so lại trên Promotion'}
   Write-Host ('  Đã lưu '+$item.File+' ('+$note+').')
  }else{$missing+=$item.Label;Write-Host ('  Chưa lấy được '+$item.Label+': '+$result.Why+'.')}
 }
 [Console]::Beep();Write-Host '';Write-Host 'XONG. Quay lại trang Promotion để xem báo cáo đã nhận.'
 if($missing.Count){Write-Host ('Còn thiếu: '+($missing -join ', ')+'. Chạy lại chương trình để lấy tiếp.');Write-Host ('Nếu vẫn lỗi, gửi các dòng trên hoặc file '+$log+' (không có dữ liệu học viên).')}
}

# Không tự chạy khi được nạp để kiểm thử (dấu chấm).
if($MyInvocation.InvocationName -ne '.'){
 try{Start-HubReports}catch{Write-Host '';Write-Host ('Lỗi: '+$_.Exception.Message)}
 [void](Read-Host 'Nhấn Enter để đóng')
}
