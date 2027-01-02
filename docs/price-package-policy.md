# Giá gốc, Package và thời kỳ ưu đãi

Course fee KOC, Hour/week và Package xác định khóa giá. Discount apply chỉ chọn chương trình, mức giảm và điều kiện theo thời kỳ; không thay khóa học, số tháng mua hoặc tự chuyển sang VTDH/chia đôi. Chữ hoa, dấu tiếng Việt và khoảng trắng được chuẩn hóa trước khi so khóa.

## Gói thường và gói chia đôi

| Package đã xác định | Số tháng của hồ sơ | Khóa giá |
| --- | ---: | --- |
| 36 months | 36 | 36 |
| 18 months siblings | 18 | 36 SPLIT |
| 36 SPLIT / 36 tháng (chia đôi) | 18 | 36 SPLIT |
| 36 months siblings | 36 | 72 SPLIT; chưa có lịch giá được duyệt |

Ví dụ kiểm thử dùng ATLS 2026 Layer 1, 4 giờ/tuần, Package 36 months và nhãn `2026 October - Promotion Discount - 36/36 siblings - From 06/10`: giá tháng 4.300.000 × 36 = 154.800.000; giảm 30% = 46.440.000; sau giảm, trước voucher = 108.360.000 VND. Không dùng số tiền 77.400.000 trên Report để đổi thành 18 tháng.

Nếu Package thực sự là 18 months siblings thì giá gốc 77.400.000, giảm 23.220.000 và còn 54.180.000 VND. Quan hệ, CT đối ứng và cùng ngày full vẫn được xác minh riêng.

Khi cập nhật giá trên web, khóa Package cũng phải khớp số tháng/tuần nhập vào. Dòng ghi khóa `36` nhưng giá tháng × 18 tháng bị từ chối; bản cũ đã lưu sai cũng bị chặn khi tính lại. Tương tự với khóa chia đôi, Weeks, phiên bản Summer và Premium.

## Căn cứ nguồn

- `2026 Price & Promotion - update 10.10.26.xlsx`, sheet `Big bang promotion 6.10 - 31.12`: B23 là thời kỳ 06/10–31/12/2026; B25/G111 quy định chia đôi là đơn giá gói 36 × 18 tháng/con. Bảng chuẩn Layer 1, 4 giờ có C32=36, C33=4.300.000, C34=154.800.000, C36=30%, C37=108.360.000.
- `Học phí tháng 10_2026.xlsx`, sheet `10.1 Layer 1 - HV New`: L8=36, L9=4.300.000, L10=30%, L11=`L9*L8*L10`=46.440.000, L12=`L9*L8-L11`=108.360.000. Đây là đối chiếu độc lập cho ví dụ trên.
- `Học phí tháng 12_2026.xlsx`, 6 sheet `10.1`–`10.6` (3 Layer × học viên mới / hiện tại): giá tháng, học bổng 30% / 27% / 15% / 10%, trả góp 12 / 12 / 9 / 6 tháng, tặng 1 tháng khi trả thẳng và tặng 4 / 3 / 2 tháng cho học viên hiện tại đã đóng trên 30 triệu. Khớp đủ 84 trường hợp với 42 khóa giá Q4; giá áp dụng 01/12–31/12/2026, căn cứ lưu tại `reference/policy-snapshots/tuition-2026-12.json`.
- `2026 Price & Promotion - update 29.12.26.xlsx`: các sheet 2026 khớp bản 10.10.26 tại 48 lộ trình giá. Sheet `New price from 1st Jan 2027` cho CT từ 01/01/2027: giá tháng như 2026; gói 36 / 24 tháng giảm 23% / 20% (C36, D36); gói 18 / 12 tháng giảm 10.000.000 / 4.000.000 VND (lớp 4 giờ, E36, F36) hoặc 7.500.000 / 3.000.000 VND (Mẫu giáo 3 giờ, E53, F53); trả góp 12 / 12 / 9 / 6 tháng; gói 9 / 6 / 3 tháng không ưu đãi, trả thẳng. Trả thẳng tặng 1 tháng (hàng 39 / 56), học viên hiện tại trên 30 triệu tặng 4 / 3 / 2 tháng (hàng 42 / 59). Gói 36 tháng chia đôi: mỗi con giảm 23% (C36 / C53, đã xác nhận ngày 29/12/2026) trên đơn giá gói 36 tháng × 18 tháng, trả góp 12 tháng, trả thẳng tặng 2 tuần, học viên hiện tại tặng 2 tháng; đoạn B25 ghi 30% là chữ của sheet Q4 nên không dùng. Căn cứ lưu tại `reference/policy-snapshots/price-2027.json`.
- Cùng file 29.12.26, CT từ 01/01/2027: AHP dùng Layer 2 của bảng 2027 (I48; `Thông tin khác` B93, không có ngày kết thúc); bộ tính đọc thẳng dòng Layer 2, không chép thêm dòng giá AHP. IELTS giữ bảng 2026 (`IELTS Price & Promotion` B2–B3 ghi *trở đi*; dòng 10–17, 22–25; Early Renew và Referral/Sibling dòng 28–31). VTDH giữ bảng `Vững tin đồng hành 2026` (sheet 2027 G108). Ba nhóm này kết thúc 31/12/2027 trong bộ tính, cùng ngày với bảng 2027; nguồn không ghi ngày kết thúc.
- Gói trải nghiệm 1 tháng của New (`Thông tin khác` dòng 11, 29) và gói lẻ 1–2 tháng (B78–B80) chỉ ghi kỳ 01/10–31/10/2026 (B2). Giữ giá 2026 cho CT 01/01–31/12/2027 theo xác nhận ngày 02/01/2027. Giá tháng gói 3/6/9 tháng của bảng 2027 bằng năm 2026, và sáu giá gói 2 tháng khớp giá đang cài trên Hub. Gói lẻ khác vẫn CHECK.
- `2026 Price & Promotion - update 01.09.26.xlsx`, sheet `2026 ATLS Price`, dòng 78 và 97: chia đôi gói 24 và 18 tháng chỉ áp dụng đến 31/08/2026. Bảng tra cứu tổng hợp vẫn liệt kê sau ngày đó; bộ tính ưu tiên văn bản gốc, giữ số tiền và báo CHECK.
- `2026 Price & Promotion - update 01.11.26.xlsx`: các sheet giá khớp bản 10.10.26; phần hỏi đáp Q4 thêm quy định upgrade, mốc 30 triệu và 2 tuần của con trả thẳng.
- `Lo_trinh_san_pham_CTKM_ATLS_2026.xlsx`, sheet `BẢNG GIÁ`: khóa `1|4|36` dùng 36 tháng; khóa `1|4|36 SPLIT` dùng 18 tháng. Cột E/F/G lưu số tháng, giá tháng chưa giảm và giá gốc. H/I/J là nền; K/L/N là Big Bang Sep; P/Q/S là 01–05/10; U/V/Z là Q4.

Chính sách gốc có thời hạn và phạm vi cụ thể được ưu tiên. Lộ trình và dữ liệu giá chuẩn hóa phải khớp nguồn. Audit và số tiền quan sát trên PaymentList/Report không tạo quy tắc giá mới.

## Chọn đúng kỳ

| Kỳ | Bắt đầu | Kết thúc | Nguồn mức giảm |
| --- | --- | --- | --- |
| Giá nền 2026 | 01/03 New, 17/03 Current | 30/09/2026 | Sheet `2026 ATLS Price đến 3092026` |
| Big Bang Sep được chọn rõ | 01/09/2026 | 30/09/2026 | Giảm VND cố định theo gói; không thay bằng tỷ lệ Q4 |
| Nền tháng 10 | 01/10/2026 | 05/10/2026 | Sheet `Thông tin khác (Trả góp,AHP,Đặc` |
| Big Bang Q4 | 06/10/2026 | 31/12/2026 | Sheet `Big bang promotion 6.10 - 31.12` |
| Học phí 2027 | 01/01/2027 | 31/12/2027 | Sheet `New price from 1st Jan 2027`; IELTS, VTDH, trải nghiệm và gói lẻ 1–2 tháng theo tab riêng |

Nhãn Q4 / From 06/10 chọn đúng cột Q4 kể cả khi hồ sơ có ngày ngoài kỳ; khi đó số tiền mang cảnh báo CHECK ngoài thời kỳ, không đổi ngầm thành mức của kỳ khác và không được duyệt thành hợp lệ bằng ô xác nhận. Nhãn September cũng giữ cột giảm VND của September khi cần kiểm tra ngoại lệ ngoài kỳ.

Nếu Layer, giờ, số tháng hoặc loại gói ghi trong Discount trái với Course fee / Hour/week / Package, giữ giá gốc theo gói mua nhưng để Discount, phải đóng và giờ liên quan ở trạng thái Chưa tính; hiện lý do CHECK. Tích duyệt điều kiện không sửa được mâu thuẫn đầu vào này.

Nhiều mức giảm nền hoặc trộn kỳ September/Q4 cũng không được chọn mức đầu tiên để tính. Discount và phải đóng chờ sửa nhãn; từng dòng căn cứ không lặp cùng một số giảm như đã áp dụng. Với số tháng tặng trái quy tắc, giữ khoản giảm tiền đã xác định nhưng để giờ tặng/tổng giờ Chưa tính.

B25/G111 quy định trả thẳng gói 36 chia đôi Q4 tặng 2 tuần/học viên. Từ v39, Bảng giá, RULE và bộ tính dùng đúng 2 tuần × Hour/week; không quy thành 0,5 tháng như giá trị xấp xỉ trong Audit/lộ trình. Tháng loyalty của Current được xét riêng theo B25/G114.

## Bảng giá và bộ tính

`priceFor()` là bộ chọn dùng chung cho Contract, Bảng giá chung và RULE. `packageIdentity()` được dùng chung cho khóa gói trong các đường tính, gồm Audit. Chi tiết hồ sơ hiện phép nhân giá gốc và kỳ áp dụng ngay dưới Discount apply.

Đợt rà soát này kiểm tra 864 giá trị của 48 tổ hợp Layer/giờ/gói qua các kỳ nền, tháng 10, Q4 với bảng gốc và 1.200 giá trị của file lộ trình, không có sai khác. 352 kiểm thử tự động đạt, gồm đối chiếu toàn bộ 192 dòng lộ trình theo bốn kỳ và mọi dòng danh mục với cùng bộ chọn. Đã kiểm tra giao diện thật bằng ba hồ sơ giả: gói 36 tháng, gói chia đôi và mã ưu đãi sai gói; sửa, lưu và tải lại trang giữ đúng kết quả. Chưa xác minh trực tiếp CT có đăng nhập trên Hub trong phiên này.

Các gói đặc thù vẫn yêu cầu nguồn đúng loại và kỳ; không nội suy từ tiền đã thu.

Khi có chính sách mới, nhập vào **Cập nhật chính sách** với khóa khóa học, giờ, Package, ngày hiệu lực, mức giảm và căn cứ duyệt. Nguồn nhập được dùng chung cho bảng giá và bộ tính; các quy tắc trùng khóa/thời kỳ hoặc thiếu công thức tiếp tục CHECK.


## Kiểm chứng v39

362 kiểm thử tự động đạt. Kiểm tra trên giao diện bằng dữ liệu giả xác nhận: duyệt gói chia đôi trả thẳng 3 giờ/tuần cho 6 giờ tặng và tổng 231 giờ; nhiều mức giảm nền chờ tính tiền; nhập dòng khóa 36 với 18 tháng báo lỗi và khóa nút Áp dụng. Phiên bản hợp lệ được xem trước với đúng 36 tháng, 2 tuần tặng và được lưu/mở lại. Kiểm tra này không dùng hoặc xác nhận hồ sơ riêng trong tài khoản Hub thật.
