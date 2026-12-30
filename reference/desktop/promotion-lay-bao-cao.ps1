<#
 Promotion - tự lấy báo cáo Hub (Windows PowerShell 5.1)

 Chương trình làm thay các thao tác bạn vẫn làm bằng tay:
   mở báo cáo Hub trong trình duyệt đang đăng nhập -> chờ bảng tải xong
   -> Ctrl+A, Ctrl+C -> lưu thành file .html trong Documents\Promotion-Hub.
 Trang Promotion theo dõi thư mục đó và tự nhận file.

 Chương trình KHÔNG đọc mật khẩu, không cài gì vào trình duyệt, không đổi
 cài đặt máy, không gửi dữ liệu đi đâu. Phím duy nhất được gửi là Ctrl+A và Ctrl+C.
#>
param([string]$Month='',[int]$History=-1,[string]$Reports='')

$HubOrigin='https://hub24.apollo.vn:7777'
$PageSize=10000
$Browsers=@('chrome','msedge','brave','chromium')
# Cùng địa chỉ và bộ lọc với trang Promotion (reference/hub/report-core.js).
$HubReports=@(
 @{Id='transfer';Path='TransferPaymentList';Region='region';Label='Transfer PaymentList';Centers='';Header=@('transfertype','transferdate')},
 @{Id='export';Path='PaymentByCourse';Region='regionId';Label='Payment By Course';Centers='';Header=@('finalpay','totalfinalpaymentamountinvoice|totalinvoiceamount')},
 @{Id='payment';Path='PaymentList';Region='region';Label='PaymentList';Centers='87_66_27_59_74_78_36_95_67_44_45_99_70_23';Header=@('paymentcode','vatinvoiceno')}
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
   if($Ids -contains $report.Id){[pscustomobject]@{Id=$report.Id;Month=$name;Label=$report.Label+' '+$name;Url=(Get-HubUrl $report $name);File='Hub_'+$report.Path+'_'+$name+'.html';Header=$report.Header}}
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

function Get-UrlKey([string]$Text) {
 try{$uri=New-Object Uri $Text}catch{return ''}
 $query=@($uri.Query.TrimStart('?').Split('&') | Where-Object {$_} | ForEach-Object {[Uri]::UnescapeDataString($_)} | Sort-Object)
 return $uri.GetLeftPart([UriPartial]::Path).ToLowerInvariant().TrimEnd('/')+'?'+($query -join '&')
}

function Get-Number([string]$Text) { return [int]($Text -replace '[^\d]','') }

<#
 Trạng thái của một lần sao chép:
  none    chưa sao chép được gì (trang trắng / đang tải)
  login   Hub chuyển sang trang khác hoặc con trỏ đang ở ô nhập
  other   đang ở tab khác
  loading đúng trang nhưng bảng chưa có dữ liệu
  empty   bảng báo không có dữ liệu
  partial trang chỉ hiện một phần số dòng
  ready   có dữ liệu
#>
function Get-CopyState($Copy,$Item) {
 $result=[pscustomobject]@{State='none';Rows=0;Total=-1;Html=''}
 if($null -eq $Copy){return $result}
 if($null -eq $Copy.Html){$result.State='login';return $result}
 if($Copy.Source){
  if((Get-UrlKey $Copy.Source) -ne (Get-UrlKey $Item.Url)){
   $same=$Copy.Source.StartsWith($HubOrigin+'/',[StringComparison]::OrdinalIgnoreCase)
   if($same -and $Copy.Source -notmatch '/report/'){$result.State='login'}else{$result.State='other'}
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
 if(-not $found){$result.State='loading';return $result}
 $result.Rows=[regex]::Matches($html,'(?i)<tr[\s>]').Count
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
 if($last.State -eq 'ready' -and $last.Total -ge 0 -and $count -ge 2){return 'save'}
 if($last.State -eq 'ready' -and $count -ge 3 -and $seconds -ge 15){return 'save'}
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

# $P: các thao tác với máy (mở trang, xem cửa sổ, sao chép, chờ, hỏi).
function Wait-HubReport($Item,$P,[int]$LimitMinutes=35) {
 & $P.Say ('Đang mở '+$Item.Label+'...')
 & $P.Open $Item.Url
 $reads=New-Object Collections.ArrayList;$start=& $P.Now;$told=''
 while(((& $P.Now)-$start).TotalMinutes -lt $LimitMinutes){
  & $P.Sleep 5
  $hint=''
  $front=& $P.Front
  if($Browsers -notcontains $front){$hint='  Bấm vào tab Hub vừa mở để chương trình làm tiếp.'}
  elseif((& $P.Idle) -lt 2500){$hint='  Đang chờ bạn ngừng dùng chuột và bàn phím.'}
  if($hint){if($hint -ne $told){& $P.Say $hint;$told=$hint};continue}
  $read=Get-CopyState (& $P.Copy) $Item
  if($read.State -eq 'login'){
   & $P.Ask '  Hub chưa mở được báo cáo. Hãy đăng nhập Hub trong trình duyệt, rồi quay lại cửa sổ này và nhấn Enter'
   $reads.Clear();$told='';& $P.Open $Item.Url;$start=& $P.Now;continue
  }
  if($read.State -eq 'other'){$hint='  Đang ở một tab khác. Bấm vào tab Hub của báo cáo này.';if($hint -ne $told){& $P.Say $hint;$told=$hint};& $P.Sleep 5;continue}
  [void]$reads.Add([pscustomobject]@{At=(& $P.Now);State=$read.State;Rows=$read.Rows;Total=$read.Total})
  $decision=Test-HubSettled $reads
  if($decision -eq 'save'){return [pscustomobject]@{Ok=$true;Html=$read.Html;Rows=$read.Rows;Total=$read.Total;Empty=($read.State -eq 'empty');Why=''}}
  if($decision -eq 'partial'){return [pscustomobject]@{Ok=$false;Html='';Rows=$read.Rows;Total=$read.Total;Empty=$false;Why='Hub chỉ hiện một phần trong '+$read.Total+' dòng'}}
  $hint='  Đang chờ Hub tải bảng...';if($hint -ne $told){& $P.Say $hint;$told=$hint}
 }
 return [pscustomobject]@{Ok=$false;Html='';Rows=0;Total=-1;Empty=$false;Why='hết '+$LimitMinutes+' phút mà bảng chưa tải xong'}
}

$WindowsCode=@'
using System;using System.Diagnostics;using System.Runtime.InteropServices;using System.Threading;
public static class PromotionWindows {
 [StructLayout(LayoutKind.Sequential)] struct LastInput { public uint Size; public uint Time; }
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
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
 public static string FrontProcess() {
  uint id; GetWindowThreadProcessId(GetForegroundWindow(), out id);
  try { return Process.GetProcessById((int)id).ProcessName.ToLowerInvariant(); } catch { return ""; }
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

function New-WindowsPlatform {
 Add-Type -AssemblyName System.Windows.Forms
 Add-Type -TypeDefinition $WindowsCode
 return @{
  Say={param($text) Write-Host $text}
  Ask={param($text) [Console]::Beep();[void](Read-Host $text)}
  Now={Get-Date}
  Sleep={param($seconds) Start-Sleep -Seconds $seconds}
  Open={param($url) Start-Process $url}
  Front={[PromotionWindows]::FrontProcess()}
  Idle={[PromotionWindows]::IdleMilliseconds()}
  Copy={
   $before=[PromotionWindows]::GetClipboardSequenceNumber()
   [Windows.Forms.SendKeys]::SendWait('^a');Start-Sleep -Milliseconds 400
   [Windows.Forms.SendKeys]::SendWait('^c')
   # Bảng dài cần vài giây để trình duyệt sao chép xong.
   for($i=0;$i -lt 60;$i++){
    Start-Sleep -Milliseconds 500
    if([PromotionWindows]::GetClipboardSequenceNumber() -ne $before){
     Start-Sleep -Milliseconds 300
     $copy=ConvertFrom-CfHtml ([PromotionWindows]::ClipboardHtml())
     if($null -eq $copy){return [pscustomobject]@{Source='';Html=$null}}
     return $copy
    }
    if($i -ge 6 -and $Browsers -notcontains [PromotionWindows]::FrontProcess()){break}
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
 Write-Host '=== Promotion: tự lấy báo cáo Hub ==='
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
 try{$platform=New-WindowsPlatform}
 catch{Write-Host '';Write-Host 'Máy này không cho chương trình chạy (thường do chính sách của công ty). Hãy hỏi IT, hoặc dùng cách sao chép trên trang Promotion.';return}
 Write-Host '';Write-Host ('File được lưu ở: '+$folder)
 Write-Host 'Đừng dùng chuột và bàn phím cho tới khi có chữ XONG. Muốn dừng: đóng cửa sổ này.';Write-Host ''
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
 if($missing.Count){Write-Host ('Còn thiếu: '+($missing -join ', ')+'. Chạy lại chương trình để lấy tiếp.')}
}

# Không tự chạy khi được nạp để kiểm thử (dấu chấm).
if($MyInvocation.InvocationName -ne '.'){
 try{Start-HubReports}catch{Write-Host '';Write-Host ('Lỗi: '+$_.Exception.Message)}
 [void](Read-Host 'Nhấn Enter để đóng')
}
