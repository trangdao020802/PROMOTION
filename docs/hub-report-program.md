# Lấy dữ liệu Hub bằng một nút

Promotion không dùng tiện ích trình duyệt. Trang web không tự đọc được trang Hub (trình duyệt tách hai trang), nên việc đó do một chương trình Windows làm: `promotion-lay-bao-cao.ps1`. Nút trên trang gọi chương trình này.

## Cài một lần cho mỗi máy

1. Trên Promotion, bấm *Tải chương trình (bản 4)*.
2. Trong thư mục Tải xuống, bấm chuột phải vào file, chọn *Run with PowerShell*. Cửa sổ báo *ĐÃ CÀI XONG* thì nhấn Enter.
3. Trên Promotion, bấm *Chọn thư mục Promotion-Hub* (trong Documents).

Từ đó chỉ cần bấm nút. Lần bấm đầu, trình duyệt hỏi mở Windows PowerShell: tích *Luôn cho phép* rồi chọn *Mở*.

Bước cài này không bỏ được: trình duyệt không cho trang web tự chạy chương trình trên máy. Khi trang báo cần bản mới hơn thì làm lại bước 1 và 2.

## Ba nút dùng chương trình

| Nút | Chương trình mở | File lưu | Promotion làm gì |
| --- | --- | --- | --- |
| Tải bộ nguồn → *Lấy … báo cáo từ Hub* | Transfer PaymentList, Payment By Course, PaymentList | `Hub_TransferPaymentList_2027-01.html`… | thêm vào bộ nguồn đang chuẩn bị |
| *Tìm link tự động* (trên bảng hoặc trong hồ sơ) | danh sách Contract / Deposit theo tháng của mã | `Hub_ContractList_2027-01.html`, `Hub_DepositList_2027-01.html` | gắn link chi tiết cho mã chưa có link |
| *Đã đóng theo Hub → Lấy số đã đóng* | danh sách Contract theo tháng | như trên | so cột đã đóng với số của Promotion |

Một file danh sách CT phục vụ cả gắn link và số đã đóng. Mỗi lượt tối đa 24 danh sách; còn lại thì bấm nút lần nữa.

**Gắn link.** ID chi tiết chỉ lấy từ link Hub ghi cùng ô, hoặc cùng dòng với đúng một mã; không tự suy ra. Link đã lưu không bị thay. Mã có hai ID, hoặc ID có hai mã, được liệt kê để kiểm tra. Nếu danh sách Hub không ghi link, trang báo rõ danh sách nào và cần gắn bằng tay.

**Số đã đóng.** Lấy từ cột có tên như *Paid amount* / *Đã đóng*. Hub chỉ có giá trị CT và số còn lại thì lấy *giá trị − còn lại* và ghi rõ như vậy. Không nhận ra cột thì không đoán, trang liệt kê tên các cột.

## Chương trình làm gì

- Mở từng trang Hub trong một cửa sổ riêng của trình duyệt đang đăng nhập, chờ bảng tải đủ số dòng, sao chép, kiểm tra địa chỉ, tháng, vùng, tên cột và số dòng, rồi ghi file `.html` chỉ gồm bảng vào `Documents\Promotion-Hub`.
- Hub không cho bôi đen chữ trong bảng thì lưu trang bằng Ctrl+S (*Webpage, Complete*) vào thư mục tạm, lấy bảng ra rồi xóa trang tạm. Danh sách CT / DEP giữ thêm địa chỉ link chi tiết, không giữ thuộc tính nào khác.
- Chỉ gửi phím vào đúng cửa sổ Hub đó, lúc người dùng ngừng gõ: Ctrl+A, Ctrl+C, Ctrl+S, Tab, F6; và tên file, Enter, Esc trong hộp lưu trang.
- Hub chuyển sang trang đăng nhập thì dừng lại hỏi. Chương trình không đọc mật khẩu, cookie hay phiên đăng nhập, và không gửi dữ liệu đi đâu.
- Bảng đã thấy dòng mà không chép được, và lưu trang hỏng 3 lần: dừng, ghi lý do. Trang còn đang tải thì lần thử sau cách lần trước xa hơn. Giới hạn 10 phút mỗi báo cáo, PaymentList 35 phút.
- Lý do dừng hiện trên màn hình và ghi vào `Documents\Promotion-Hub\nhat-ky.txt` (tên cột, số dòng; không có dữ liệu học viên).
- Mỗi lúc chỉ chạy một lượt; bấm nút lần nữa khi đang chạy thì cửa sổ mới báo và dừng.

## Cài đặt thay đổi gì trên máy

Chỉ tài khoản Windows đang dùng, không cần quyền quản trị:

- chép chương trình vào `%LOCALAPPDATA%\Promotion-Hub\`;
- đăng ký loại link `promotion-hub:` ở `HKCU\Software\Classes\promotion-hub`, với lệnh cố định: Windows PowerShell chạy đúng file trên;
- tạo thư mục `Documents\Promotion-Hub`.

Lệnh dùng `-ExecutionPolicy RemoteSigned` cho riêng lần chạy đó. Chính sách PowerShell của máy không đổi, và chính sách do công ty đặt (Group Policy, AppLocker) vẫn được ưu tiên: máy bị chặn thì cần IT cho phép.

Link chỉ nhận hai dạng, sai một ký tự là không làm gì:

```
promotion-hub:v4/bao-cao/<tháng>/<số tháng trước 0–2>/<báo cáo 1–3>
promotion-hub:v4/danh-sach/c2701.d2612
```

Vì vậy một trang web khác gọi link này thì nhiều nhất là mở báo cáo Hub và lưu vào thư mục trên máy của chính người dùng; không truyền được lệnh, địa chỉ hay tên file.

**Gỡ:** chạy lại file, gõ `XOA`. Các báo cáo đã lưu vẫn còn.

## Khi không chạy được chương trình

Trong *Tải bộ nguồn*, mở *Cách khác: tự sao chép từng báo cáo*: mở báo cáo trên Hub, Ctrl+A, Ctrl+C rồi quay lại tab Promotion. Hub không cho sao chép thì Ctrl+S, kiểu *Webpage, Complete*, lưu vào thư mục đã chọn hoặc chọn file đó trên trang. Cách này chạy trên mọi máy.

## Mã nguồn và kiểm thử

- `reference/desktop/promotion-lay-bao-cao.ps1`: UTF-8 BOM, CRLF, PowerShell 5.1, C# 5.
- `src/core/hub-program.mjs`: tạo link và nhận tên file; `REPORT_PROGRAM_EDITION` phải bằng `$Edition` (có kiểm thử).
- `src/core/hub-list-links.mjs`, `src/core/hub-contract-amounts.mjs`, `src/core/pasted-report.mjs`, `src/core/hub-report-rules.mjs`: đọc link, số đã đóng, báo cáo và quy tắc cột.
- `src/local/HubProgram.tsx`, `hub-folder.ts`, `HubLinks.tsx`, `HubReportsPanel.tsx`, `ManualHubReports.tsx`, `HubPaidAmounts.tsx`: giao diện.
- `PWSH=/đường/dẫn/pwsh npm test` chạy cả kiểm thử của chương trình; không có PWSH thì phần đó được bỏ qua.
