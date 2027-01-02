## Sao lưu và khôi phục dữ liệu

Mọi dữ liệu Promotion nằm trong một trình duyệt. Mở **Cài đặt (bánh răng) → Sao lưu & khôi phục** để giữ một bản bên ngoài.

- **Tải bản sao lưu:** tạo một file ZIP gồm bộ nguồn, chỉnh sửa, phê duyệt, voucher, link Hub, dữ liệu đọc từ Hub, chính sách đã cập nhật, file nguồn gốc và minh chứng. Trang đọc lại toàn bộ file trước khi tải về. File có thông tin học viên và **không đặt mật khẩu**, chỉ lưu ở nơi riêng tư.
- **Khôi phục:** chọn file ZIP, xem so sánh với dữ liệu đang có, rồi xác nhận. File hỏng, file lạ hoặc file từ phiên bản mới hơn bị từ chối trước khi thay đổi bất cứ gì. Khôi phục **thay toàn bộ** dữ liệu đang có, không gộp hai máy. Nếu không lưu được trọn vẹn, dữ liệu cũ giữ nguyên.
- **Không nằm trong file:** kết quả tính đã lưu (trang tự tính lại) và thư mục báo cáo đã chọn trên máy (chọn lại sau khi đổi máy).

Định dạng file ở `src/core/backup.mjs`. Khi thêm kho dữ liệu mới vào `src/local/db.mjs`, thêm tên kho vào `BACKUP_STORES`.

## Bộ nguồn trên 10.000 dòng thanh toán

Mỗi bộ nguồn nhận tối đa **50.000** dòng thanh toán trong kỳ (trước đây 2.000). Tổng dòng thu, chuyển tiền và Export liên quan tối đa 150.000.

- **Kỳ không có dữ liệu:** hộp Tải bộ nguồn mở sẵn từ ngày 1 đến hôm nay. Nếu file không có dòng nào trong kỳ đó, trang ghi rõ file có bao nhiêu dòng, từ ngày nào đến ngày nào, kèm nút **Dùng kỳ …** để chọn đúng tháng. Trước đây trường hợp này cũng báo "Cần từ 1 đến 2000 dòng thanh toán".
- **Quá 50.000 dòng:** chọn kỳ ngắn hơn hoặc một trung tâm.
- **Tốc độ:** dòng thu, chuyển tiền và Export được tra theo mã CT; kết quả được tính và lưu theo lô 200 hồ sơ. Cách tính và số tiền không đổi.

## Đối chiếu 12 file giá và chính sách 2026

Đã so 390 cột giá (1.170 phép so) của các bản 25.05, 24.07, 01.09, 10.10, 01.11 và 29.12.26 với bộ tính: khớp hoàn toàn. Học phí tháng 10/2026 trùng từng ô với tháng 12/2026. Hai bản 01.09.26, 01.11.26 và bảng tháng 10 được thêm vào danh mục nguồn.

**Referral / Sibling New theo ngày CT** (`src/core/addon-schedule.mjs`, chỉ học viên New, cần tích duyệt):

| Ngày CT | Gói | Quyền lợi |
|---|---|---|
| 01/03–14/06 | 6 / 9 / 12 / 18 tháng, IELTS | Giảm 1.000.000 (Layer 3: 800.000) |
| 15/06–31/08 | 6 tháng trở lên | Tặng 1 tháng |
| 15/06–31/08 | 3–4 tháng, chia đôi, IELTS | Giảm 1.000.000 (Layer 3: 800.000) |
| 01–16/09 | 3 / 6 / 9 tháng, IELTS | Tặng 2 tuần; Big Bang Sep không cộng |
| 17–30/09 | ATLS | Không có bảng: CHECK, giữ nguyên khoản giảm nền. IELTS vẫn giảm tiền theo tab IELTS |
| 01–05/10 | 3 / 6 / 9 tháng; từ 12 tháng | Giảm tiền như trên; tặng 1 tháng. Chia đôi không cộng |
| Từ 06/10 và 2027 | Như Q4 | Không đổi |

- **Tái phí sớm giảm tiền** (25/05–05/10/2026): 1.000.000 lớp 4 giờ, 750.000 lớp 3 giờ. Đến 23/07 trừ sau cùng; từ 24/07 trừ trước khi tính %, nên gói 36 / 24 tháng thực giảm 770.000 / 800.000. Chia đôi chỉ 24/07–31/08, mỗi con một nửa. Không cộng với Big Bang Sep, Q4 và giá 2027.
- **IELTS:** nhãn Siblings / Referral giảm tiền không còn làm mất học bổng của khóa; `IELTS - Early Renew` giảm thêm 3% sau học bổng.
- **Gói chia đôi 24 và 18 tháng** hết hạn 31/08/2026: CT từ 01/09 vẫn hiện số tiền và báo CHECK.
- Upgrade, đặc quyền cụm, sponsor, trả góp extra và 2 tuần hè nằm trong tab Chương trình / RULE để tra cứu; chưa tự tính.
- Hai danh sách học sinh upgrade chỉ là hồ sơ đối chiếu, không đưa dữ liệu học sinh vào web.

## Học phí từ 01/01/2027

Bộ tính dùng sheet **New price from 1st Jan 2027** (file 29.12.26) cho CT có ngày từ 01/01/2027 đến 31/12/2027. CT đến hết 31/12/2026 vẫn tính theo Big Bang Q4.

- Giá tháng giữ như 2026. Gói 36 / 24 tháng giảm 23% / 20%. Gói 18 / 12 tháng giảm 10.000.000 / 4.000.000 VND với lớp 4 giờ, 7.500.000 / 3.000.000 VND với lớp Mẫu giáo 3 giờ. Trả góp tối đa 12 / 12 / 9 / 6 tháng.
- Gói 9 / 6 / 3 tháng tính theo giá tháng, không có ưu đãi, trả thẳng.
- Trả thẳng gói 12–36 tháng tặng 1 tháng. Học viên hiện tại đã đóng tối thiểu 30 triệu được tặng 4 / 3 / 2 tháng cho gói 36 / 24 / 18 tháng, sau khi xác minh như Q4.
- Giá áp dụng cho Course Fee `ATLS - New Price 2026 - Layer N` và `ATLS - New Price 2027 - Layer N`. Có 96 dòng trong Bảng giá chung / RULE, chọn kỳ *Học phí từ 01/01/2027*.
- Nhãn Discount apply ghi 2027, hoặc không ghi năm trên CT năm 2027 (ví dụ `Promotion Discount`, `Ưu đãi`, `Học bổng`, `Tặng tháng (TRẢ THẲNG)`), được tính theo bảng 2027. Nhãn chương trình 2026 (Q4, October, Sep, Big Bang) trên CT năm 2027 báo *CHECK - NGOÀI THỜI KỲ DISCOUNT*. Nhãn 2027 trên CT năm 2026 cũng bị báo như vậy.
- **Gói 36 tháng chia đôi** (hai con ruột đóng full 36 tháng cùng ngày): mỗi con giảm 23% trên đơn giá gói 36 tháng × 18 tháng, trả góp tối đa 12 tháng. Trả thẳng mỗi con tặng 2 tuần; học viên hiện tại trên 30 triệu tặng 2 tháng, con New không có; học viên New được giới thiệu hoặc Sibling New tặng thêm 2 tuần sau khi duyệt mục *Referral / Sibling* (B25; Q4/2026 áp dụng giống vậy). Mức 23% là mức của khối *Có trả góp* trong bảng, đã được xác nhận; đoạn B25 của sheet ghi 30% là chữ chép từ sheet Q4. Gói chia đôi khác (18 / 24 tháng) không có trong sheet 2027, nên báo *CHECK - GÓI CHIA ĐÔI 2027*.
- **Referral/Sibling cho gói thường năm 2027:** giữ mức Q4/2026 (đã xác nhận 29/12/2026, sheet 2027 không ghi mức). Học viên New được giới thiệu hoặc Sibling New được tặng 1 tháng cho gói từ 12 tháng, hoặc giảm 1.000.000 VND (Layer 3: 800.000 VND) cho gói 3/6/9 tháng, sau khi duyệt mục *Referral / Sibling*.
- **Nhãn Referral trên CT 06/10–31/12/2026 không ghi kỳ** dùng chương trình Referral / Sibling Q4 2026 (dòng 93–101): gói từ 12 tháng tặng 1 tháng, gói 3/6/9 tháng giảm tiền theo Layer, gói 36 chia đôi tặng 2 tuần. Số tháng/tuần ghi trong nhãn khác mức này thì báo CHECK.

**AHP, IELTS, VTDH, gói trải nghiệm và gói lẻ từ 01/01/2027** (cùng file 29.12.26):

| Gói | Giá cho CT năm 2027 | Căn cứ |
|---|---|---|
| AHP | Toàn bộ giá và ưu đãi Layer 2 của bảng 2027, gồm gói 36 tháng chia đôi | Sheet 2027 ô I48; `Thông tin khác` B93 |
| IELTS (6 / 9 / 12 / 15 / 18 tháng) | Giữ học phí và học bổng 2026; cộng Early Renew 3% và Referral/Sibling 1.000.000 (Layer 3: 800.000) như cũ | `IELTS Price & Promotion` B2–B3 ghi *trở đi*, không có ngày kết thúc |
| VTDH 2026 (CT 2 tháng và CT cuối 10 tháng) | Giữ giá tháng và học bổng đúng hạn 10.000.000 / 7.500.000 | Sheet 2027 G108 dẫn về tab `Vững tin đồng hành 2026` |
| Trải nghiệm 1 tháng, học viên New | Giữ 3.600.000 (4 giờ/tuần) và 2.600.000 (3 giờ/tuần), không trả góp | `Thông tin khác` dòng 11 và 29; giữ cho năm 2027 theo xác nhận 02/01/2027 |
| Gói lẻ 1–2 tháng | Giá tháng của gói 3/6/9 tháng × số tháng, không trả góp, không cộng ưu đãi | `Thông tin khác` B79; giữ cho năm 2027 theo xác nhận 02/01/2027 |

- Nhãn `IELTS - Học bổng ghi danh` / `IELTS - Học bổng tái phí` trên CT năm 2027 dùng học bổng IELTS. Tiền giảm được tính ngay, nhưng CT báo *XÁC MINH - IELTS* cho đến khi bạn duyệt điều kiện ghi danh trong ngày hoặc tái phí trước 30 ngày hết phí (`IELTS Price & Promotion` J9, J21). Nhãn ưu đãi gói dài 2027 của ATLS đặt trên CT IELTS hoặc VTDH báo *CHECK - ƯU ĐÃI GÓI DÀI 2027* và không tính tiền giảm.
- Gói lẻ có Discount apply báo *CHECK - ƯU ĐÃI GÓI LẺ CẦN RULE RIÊNG* và không tính tiền giảm, như năm 2026. Giá trải nghiệm không dùng cho học viên Renew.
- Vẫn CHECK vì file không có giá cho 2027: Premium (hai bảng khác nhau), các gói giá 2024, chia đôi 18 / 24 tháng, gói lẻ khác 1–2 tháng (4, 5, 7, 8 tháng…).

## Học phí tháng 12/2026

Đã đưa file **Học phí tháng 12_2026.xlsx** vào bộ chính sách, giống tháng 11:

- 6 sheet (3 Layer × học viên mới / hiện tại) được lưu thành căn cứ `reference/policy-snapshots/tuition-2026-12.json`. File được ghi vào danh mục nguồn kèm mã SHA-256, và mục *Học phí tháng 12/2026* (01/12–31/12/2026) có trong danh sách chính sách.
- 42 khóa giá Q4 trong Bảng giá chung / RULE có thêm căn cứ tháng 12 (ô giá tháng của sheet học viên mới và hiện tại).
- Đối chiếu đủ 84 trường hợp (3 Layer × lớp 3 / 4 giờ × gói 36 / 24 / 18 / 12 / 9 / 6 / 3 tháng × học viên mới / hiện tại). Giá tháng, học bổng, số phải đóng, kỳ trả góp, tặng tháng trả thẳng và tặng tháng cho học viên hiện tại đều khớp bảng giá đang dùng, nên số tính của CT không đổi.
- **2026 Price & Promotion - update 29.12.26.xlsx** được ghi vào danh mục nguồn. Các sheet 2026 khớp bản 10.10.26 tại 48 lộ trình giá.
- Nhãn `Sep/Oct 2026 - Tặng Tháng (TRẢ THẲNG)` cũng hợp lệ cho CT đóng 01/12–31/12/2026 (đã xác nhận 30/12/2026), ngoài kỳ gốc 01/09–31/10. Số tháng/tuần tặng vẫn theo rule trả thẳng Q4 của gói; trả góp vẫn báo CHECK. CT tháng 11 và nhãn giảm tiền Sep/Oct không được mở thêm.

## Dùng Promotion khi tổ chức chặn tiện ích trình duyệt

Cầu nối không bắt buộc. Trong **Tải bộ nguồn → Lấy dữ liệu từ Hub** có phần *Trình duyệt chặn tiện ích? Lấy báo cáo không cần cầu nối* (tự mở khi chưa có cầu nối).

**Tự động trên máy Windows**

1. Tải `promotion-lay-bao-cao.ps1` (bản 2), đăng nhập Hub sẵn trong Chrome / Edge.
2. Chuột phải → *Run with PowerShell*, nhập tháng. Chương trình mở từng báo cáo, chờ bảng tải xong, sao chép và lưu `Hub_<báo cáo>_<tháng>.html` vào `Documents\Promotion-Hub`.
3. Trong Promotion, chọn thư mục đó một lần. Web tự nhận file mới; mở lại trang thì chỉ tự nhận file lưu sau đó, file trong 2 giờ gần nhất có nút riêng.

Mã nguồn: `reference/desktop/promotion-lay-bao-cao.ps1` (UTF-8 BOM, CRLF cho PowerShell 5.1), `src/local/report-folder.mjs`. Mỗi báo cáo mở trong một cửa sổ riêng. Khi tiêu đề cửa sổ chưa có tên trang (Hub còn đang chuẩn bị) thì chương trình không gửi phím nào. Khi trang sẵn sàng, chương trình đưa cửa sổ đó lên lúc người dùng ngừng gõ và chỉ gửi Ctrl+A, Ctrl+C, Tab, F6 vào đúng cửa sổ đó; nội dung không đúng báo cáo, tháng, vùng đang chờ thì bỏ. Hub chuyển sang trang đăng nhập thì dừng lại hỏi. Đủ số dòng Hub ghi thì lưu ngay; trang không ghi tổng thì số dòng phải đứng yên ít nhất 10 giây; bảng trống phải trống liên tục 60 giây.

Bản 1 chờ hết 35 phút khi con trỏ nằm trong ô lọc trống của trang: Ctrl+A, Ctrl+C không chép được gì và bị hiểu là "Hub đang tải". Bản 2 bấm Tab để ra khỏi ô lọc (không đổi giá trị lọc), bỏ cuộc sau khoảng 3 phút nếu trang đã mở mà không chép được, giới hạn 10 phút cho Transfer / Payment By Course và 35 phút cho PaymentList. Lý do dừng hiện trên màn hình và ghi vào `Documents\Promotion-Hub\nhat-ky.txt` (tên cột, số dòng; không có dữ liệu học viên). Chương trình không đổi chính sách PowerShell: nếu tổ chức chặn script thì cần IT cho phép. Phần gọi Windows (cửa sổ, phím, bộ nhớ tạm) chưa chạy thử trên máy Windows; phần logic thử bằng `PWSH=/đường/dẫn/pwsh npm test`.

**Sao chép từng báo cáo**

1. Chọn tháng và báo cáo, bấm *Mở … trên Hub*. Link đã đặt sẵn tháng, miền North, center và 10.000 dòng một trang.
2. Trên trang Hub bấm Ctrl+A, Ctrl+C rồi quay lại tab Promotion. Web tự nhận bảng vừa sao chép, thêm vào bộ nguồn và đưa ra báo cáo tiếp theo. Lần đầu trình duyệt hỏi quyền Clipboard. Nếu quyền này bị chặn: dán vào ô, hoặc chọn file `.html` đã lưu.
3. Lưu bộ nguồn như bình thường, kể cả thêm báo cáo lẻ vào bộ nguồn đang mở.

Web chỉ đọc nội dung sao chép sau khi người dùng mở báo cáo từ khung này; nội dung không phải bảng thì bỏ qua, bảng đã xem không đọc lại. Trang web không thể tự bấm hay đọc trong tab Hub (trình duyệt tách hai trang); việc đó cần code chạy trong trang Hub, tức là cầu nối.

`src/core/pasted-report.mjs` dùng chung quy tắc cột, tháng và số dòng với cầu nối (`reference/hub/report-core.js`). Bảng thiếu tiêu đề, lẫn nhiều tháng, có dòng gộp ô hoặc ít dòng hơn tổng Hub ghi trên trang đều bị từ chối. Trang không ghi tổng thì web nhắc so số dòng. Sheet *Nguồn* ghi rõ báo cáo do người dùng sao chép và miền chưa được kiểm tra.

Vẫn cần cầu nối: tự gắn link hàng loạt, tự lấy Input / Giftcode No từ trang CT, đọc hóa đơn từ trang CT trên Hub và *Đã đóng theo Hub*. Không có cầu nối thì gắn link và nhập Voucher bằng tay trong chi tiết hồ sơ.

Chính sách Chrome chặn toàn bộ tiện ích (`ExtensionInstallBlocklist = *`) luôn chặn tiện ích cài kiểu *Load unpacked*, kể cả khi ID có trong danh sách cho phép; IT cần bản đóng gói có chữ ký. Xem <https://chromeenterprise.google/policies/extension-install-blocklist/>.

## Đọc hóa đơn gốc của CT chuyển tiền · cầu nối 1.6.32

Ví dụ Hub `contract/detail/742063`: CT tổng `AKH2612-CT-0057379` nhận 7.200.000 (Other) từ `AKH2611-CT-0052239` của cùng học viên, hóa đơn gốc nằm ở tháng 11.

- **Trạng thái Paid:** Hub có lúc chỉ ghi trạng thái *Paid* (hoặc `IsComplete` dạng 1 / "true") thay cho cờ `IsComplete=true`. Promotion giờ nhận cả hai, ở trang chi tiết CT, Learner Payments và dòng Other / Transfer / Moving chuyển vào. Nhờ vậy CT gốc được lần ra và hóa đơn của nó được đọc. Hub ghi rõ chưa thanh toán (`IsComplete=false`, *Unpaid*) thì vẫn không cộng.
- **Lý do cụ thể:** dòng *Chờ hóa đơn gốc* trong bảng *Phân bổ vào hợp đồng* ghi đúng lý do của CT gốc: Hub chưa ghi Paid, số tiền Paid bằng 0, chưa có ngày hoàn tất, chưa đọc được số hóa đơn / E-Invoice, hoặc hóa đơn khác Hub. Nếu chưa đọc CT gốc trên Hub, dòng đó ghi rõ là chưa có dữ liệu. Dòng trả góp chưa đến hạn (0 đ, Unpaid) không còn bị báo thiếu hóa đơn.
- **Nút *Đọc hóa đơn gốc …*:** mở mục *Liên kết CT / DEP trên Hub* với đúng CT gốc. Ở đó gắn link (nếu chưa có), rồi Promotion tự đọc Payment Info và hóa đơn của CT đó và tính lại.

Cập nhật cầu nối 1.6.32, tải lại Promotion và tab Hub.

## Transfer khác số tiền hóa đơn gốc · cầu nối 1.6.31

Ví dụ Hub `contract/detail/742165`: `LTT2603-CT-0012689` của học viên khác chuyển 36.346.667 sang `LTT2612-CT-0058012` (Transfer fee), rồi chuyển tiếp vào CT tổng `LTT2612-CT-0057438` (Other).

- **Khoản đi qua Transfer:** số tiền chuyển được phép khác số tiền trên hóa đơn gốc. Promotion cộng theo số Transfer, kể cả khi hóa đơn gốc thuộc học viên khác, miễn là CT/DEP gốc có hóa đơn đã thanh toán:
  - Hóa đơn gốc lớn hơn số chuyển: cộng phần đã chuyển, như trước.
  - Hóa đơn gốc nhỏ hơn số chuyển: cộng đủ số chuyển. Chỉ áp dụng khi CT/DEP gốc chỉ chứa hóa đơn đã thanh toán của chính nó (không nhận tiền chuyển vào, không có khoản thu chưa có hóa đơn). Một hóa đơn không bao giờ nuôi hai lần chuyển; CT trung gian chỉ chuyển tiếp đúng số đã nhận.
  - Tiền in trên hóa đơn PDF khác khoản Paid trên Hub: vẫn dùng làm hóa đơn gốc và ghi chú cả hai số.
  - Bảng *Phân bổ vào hợp đồng* ghi *Khác hóa đơn gốc … · chấp nhận theo Transfer* ở dòng chuyển đó.
- **Khoản thu thẳng vào CT tổng** (Payment / Deposit có số hóa đơn): vẫn phải khớp số tiền hóa đơn như cũ.
- Phương thức **Bank transfer / Chuyển khoản** là cách học viên đã trả tiền, không còn bị hiểu là chuyển nội bộ, nên hóa đơn của khoản đó được đọc và cộng. Chỉ loại Transfer, Transfer fee, Moving, Other, Deposit to contract mới là chuyển nội bộ.

Cập nhật cầu nối 1.6.31, tải lại Promotion và tab Hub, rồi bấm *Đọc lại hóa đơn* ở CT gốc.

## Số tiền đã đóng theo Hub · cầu nối 1.6.30

Ô mới **Đã đóng theo Hub · Contract list** nằm ngay dưới *Tự lấy Input theo Contract*. Bấm **Đọc số đã đóng từ Hub** để đọc số tiền đã đóng của các hồ sơ đang lọc từ trang danh sách CT của Hub (`/contract/list`).

- Cầu nối mở trang danh sách CT trong khung ẩn của tab Hub đang đăng nhập, mỗi lượt một tháng theo mã CT (`HN2610-CT-…` → tháng 10/2026), tối đa 2.000 CT mỗi lượt. Chỉ đọc, không sửa dữ liệu Hub và không mở tab mới.
- Số tiền lấy từ dữ liệu danh sách mà trang Hub tải về. Cầu nối nhận ra cột đã đóng theo tên, ví dụ `PaidAmount`. Nếu Hub chỉ có giá trị CT và số còn lại thì lấy *giá trị − còn lại*. Nếu dữ liệu không có cột phù hợp thì đọc bảng đang hiển thị, theo tiêu đề như *Paid* hoặc *Đã đóng*. Tên cột Hub đã dùng luôn hiện kèm kết quả.
- Không nhận ra cột đã đóng thì Promotion không đoán. Thay vào đó, web liệt kê tên các trường số và cột bảng của Hub để chỉnh đúng cột.
- Kết quả gồm: tổng theo từng học viên, tổng *Đã đóng theo Hub*, tổng *Tổng thu / phân bổ CT* của Promotion và chênh lệch giữa hai bên. CT không thấy trên danh sách Hub được đếm riêng, không cộng vào tổng. Hồ sơ DEP không thuộc danh sách CT. **Tải CSV theo CT** xuất từng CT kèm giá trị CT, số còn lại và tên cột Hub.
- Kết quả được lưu trên trình duyệt theo bộ dữ liệu. Bấm *Đọc lại từ Hub* để cập nhật.

Cập nhật cầu nối 1.6.30, tải lại Promotion và tab Hub.

## Điền tạm Voucher theo tên Giftcode · cầu nối 1.6.29

Hub đôi khi tìm thấy mã khi gõ tay vào ô Voucher name, nhưng cầu nối lại báo *Không tìm thấy*. Nguyên nhân: lệnh tìm của Hub chậm, trong lúc tải bảng hiện *No data*, và bộ đọc cũ coi đó là kết quả sau khoảng 4 giây.

Từ 1.6.29:
- Khung đọc ẩn đếm các request Hub đang gửi. Bộ đọc chỉ kết luận *không tìm thấy* sau khi Hub đã trả kết quả tìm, và tìm lại thêm một lần trước khi báo. Thông báo lỗi kèm các cột bảng và số dòng Hub đã hiện, để dễ đối chiếu.
- Khi Hub không xác nhận được mã, Promotion điền tạm theo tên Giftcode nếu tên có đúng một ký hiệu phần trăm. Ví dụ `20%DACQUYENCUM9DAB7DA1F4E` cho Loại giảm = Phần trăm, Tỷ lệ giảm = 20 %, và `CEO30%EC…` cho 30 %. Ngày hiệu lực tạm là ngày đầu đến ngày cuối của tháng thực hiện CT, lấy theo mã CT (`HN2612-CT-…` → 01/12/2026 – 31/12/2026). Nếu không có CT thì lấy tháng hiện tại.
- Giá trị điền tạm luôn ở trạng thái Chờ duyệt, có ghi chú *[Suy từ tên mã]* và chỉ điền vào ô còn trống. Lần tra Hub sau thành công sẽ thay giá trị tạm bằng giá trị của Hub mà không bị coi là xung đột. Sửa tay Loại giảm, tỷ lệ hoặc ngày thì giá trị đó được giữ như nhập tay.
- Tác vụ lấy Input / Giftcode No cũng lưu giá trị tạm khi Hub không xác nhận mã. CT đó vẫn được đánh dấu để tra lại lần sau. Thời gian chờ mỗi Voucher trong tác vụ tăng từ 15 lên 40 giây, để Hub chậm vẫn kịp trả kết quả.

Cập nhật cầu nối 1.6.29, tải lại Promotion và tab Hub.

## Không còn lượt Hub treo chặn lấy Giftcode No · cầu nối 1.6.28

Cầu nối chỉ chạy một lượt Hub mỗi lúc. Trước đây, lượt cũ không còn trang nào chờ (Promotion đã tải lại hoặc đóng, tab Hub đã tải lại, khung đọc bị Hub chuyển về trang chủ) vẫn giữ chỗ tới 5 phút. Yêu cầu mới bị từ chối ngay với lỗi *Đang có một lượt Hub*, và tác vụ Tự lấy Input / Giftcode No hiểu nhầm là lỗi cầu nối nên dừng hẳn.

Từ 1.6.28:
- Trước khi báo bận, cầu nối hỏi trang Promotion còn chờ lượt đó không và tab Hub có còn đúng bộ đọc không. Lượt bỏ dở được giải phóng ngay.
- Hai lượt còn sống, ví dụ ô Voucher trong chi tiết hồ sơ tự tra mã trong khi tác vụ lấy Input đang chạy, thì xếp hàng tối đa 45 giây. Web hiện *Hub đang đọc …; lượt này chờ lượt đó xong*.
- Khung đọc bị chuyển về trang chủ Hub dừng ngay kèm hướng dẫn kiểm tra phiên đăng nhập.
- Trong tác vụ lấy Input, Hub bận, hết giờ hoặc lỗi Voucher chỉ bỏ qua Giftcode/CT đó rồi đọc tiếp CT sau. Thiếu cầu nối, chưa đăng nhập Hub, thiếu tab Hub hoặc lỗi lưu vẫn dừng như trước.

Cập nhật cầu nối 1.6.28, tải lại Promotion và tab Hub.

## Tra Giftcode nhanh · cầu nối 1.6.27

Trang `/giftcode/manage` của Hub chỉ có ô **Voucher name** và nút Create, không có nút Search. Bản cũ chờ nút Search tới hết 90 giây nên tự điền Voucher rất lâu rồi báo lỗi. Cầu nối 1.6.27 nhập mã Giftcode No đầy đủ vào ô tìm và gửi Enter (bấm Search hoặc nút kính lúp nếu có), chờ danh sách đầu tiên hiển thị xong và không nhầm danh sách cũ chưa lọc là kết quả. Mã không có trên Hub báo *Không tìm thấy* sau vài giây; cấu trúc trang lạ hoặc List gift code thiếu mã dừng sớm thay vì chờ hết thời gian. Cập nhật cầu nối 1.6.27, tải lại Promotion và tab Hub. [Chi tiết](docs/hub-voucher-import.md).

## Truy nguồn DEP qua CT Upgrade · v41 / cầu nối 1.6.23

Upgrade được xem là chặng chuyển đã xác nhận, không đòi thêm Moving-in/out. Nếu thiếu ngày nhưng CT nhận thuộc bộ nguồn của kỳ và có hóa đơn Paid gốc, bộ tính phân bổ số dư tại kỳ đối chiếu. Ngày nâng cấp vẫn để chưa biết; không dùng ngày chốt kỳ làm ngày full hoặc duyệt điều kiện khuyến mãi. Chứng từ đã lưu đủ để tính lại, không bắt kết nối Hub chỉ để đọc lại Moving-out.

Learner Payments truy ngược cả Upgrade và Deposit-to-contract; giữ hóa đơn DEP khi đọc tiếp CT cũ, bổ sung số VAT vào chứng từ đã lưu đúng mã/ID. Chuyển cọc là phân bổ ra khỏi DEP, không phải lần thu thứ hai. Link `/Deposit/detail` và `/deposit/detail` được khớp theo cùng ID đã xác minh. Chi tiết nguồn hiển thị riêng số hóa đơn Paid gốc và lý do chờ kiểm tra.

Thông báo thiếu cầu nối phân biệt trình duyệt đang dùng với tiện ích trên máy tính. Chưa bật kết nối plugin cho khách truy cập: phiên phát triển chưa có công cụ kiểm tra plugin được Sites cho phép và chưa tìm được connector Hub Apollo Việt Nam. Không dùng Apollo.io thay thế hoặc dùng tài khoản chủ web cho khách. [Luồng tiền](docs/hub-upgrade-funding.md) · [Kết nối trình duyệt và tài khoản](docs/visitor-hub-connections.md).

## Cộng tiền Upgrade từ chứng từ đã lưu · v40

Khi GetContractDetail thiếu ngày, cầu nối 1.6.22 đọc riêng ngày tạo CT nhận từ dịch vụ GetContractInfoForUpdate đang có của Hub, kể cả khi tắt lấy chính sách giá. Sổ tiền cũng tận dụng ngày từ chính sách đã lưu sau khi khớp mã CT, ID và link. Hóa đơn Paid gốc được phân bổ vào CT tổng một lần, kể cả đã có PaymentList lịch sử; khoản đã chuyển nơi khác không được dùng lại. Chi tiết hồ sơ hiển thị số tiền thực sự được phân bổ và lý do còn CHECK. Cập nhật cầu nối, tải lại Hub/Promotion và đọc lại CT tổng nếu thiếu ngày; dữ liệu đã đủ thì bấm **Tính lại chứng từ đã lưu**. [Căn cứ và cách tính](docs/hub-upgrade-funding.md).

## Kiểm tra chính sách cập nhật và giờ tặng · v39

Chặn dòng giá có khóa Package khác số tháng/tuần, gồm cả bản cũ đã lưu; không dùng gói 18 tháng dưới khóa 36. Discount trùng mức nền/trộn kỳ chờ sửa nhãn, số tháng tặng sai chờ tính giờ. Gói 36 chia đôi Q4 tặng đúng 2 tuần trả thẳng theo B25/G111; Bảng giá, RULE, CALC và mẫu XLSX dùng chung đơn vị. Trường `straightWeeks` và ô Tuần tặng trả thẳng cho phép cập nhật chính sách mới ngay trên web. [Cách cập nhật](docs/policy-updates.md) · [Giờ tặng](docs/extra-hours.md).

## Sửa giá gốc khi thêm Discount · v38

Package quyết định số tháng mua; nhãn `36/36 siblings` không còn tự đổi gói `36 months` thành 18 tháng. Bộ chọn dùng chung cho Bảng giá, RULE và CALC, kiểm riêng gói chia đôi, các mốc 01/10, 06/10, 31/12 và mâu thuẫn Layer/giờ/gói trong Discount. Chi tiết hồ sơ hiện phép nhân giá gốc và kỳ áp dụng. Xem [căn cứ và ví dụ tính](docs/price-package-policy.md).

## Nguồn tiền Upgrade · cầu nối 1.6.21

Đọc Upgrade from contract / Upgraded to contract từ API và nhãn có link trên Hub, truy CT nguồn trong nền rồi phân bổ số dư có hóa đơn Paid vào CT tổng kể cả không có Moving-in/out. Không cộng trùng PaymentList/Transfer; liên kết vòng, nhiều CT nhận hoặc thiếu ngày/chứng từ giữ CHECK.

## Sửa kết nối Giftcode · dùng chung cầu nối 1.6.21

Voucher dùng cùng phiên bản và link tải với Input, gắn link và báo cáo. Bỏ yêu cầu 1.6.14 ghi cứng; phân biệt lỗi chưa kết nối với Hub đang bận hoặc thiếu tab Hub, giữ dữ liệu đang nhập. Nếu đã cài 1.6.21 chỉ cần tải lại Promotion, không cài thêm tiện ích cũ. [Chi tiết](docs/hub-voucher-import.md).

## Cập nhật 1.6.20 · Dừng đúng CT gốc, đọc PDF E-Invoice trực tiếp

Ẩn khối nhập thêm nguồn ở CT có khoản thu gốc và không có Moving-in; tách Moving-out khỏi Payment. Đọc link `/Downloads/EInvoice/<FKey>.pdf` trong nền từ cả API và DOM, không bắt buộc CenterId; đọc lại bản lưu thiếu, giữ dữ liệu đã có. Cập nhật cầu nối 1.6.20 rồi tải lại Promotion và tab Hub. [Chi tiết](docs/invoice-evidence.md).

## Cập nhật 1.6.19 · Số hóa đơn và Learner Payments

Đọc lịch sử Payments theo Lead/Kid của CT, truy CT/DEP nguồn khác học sinh và đọc số hóa đơn, ngày phát hành, tổng tiền từ E-Invoice PDF trong nền. Giữ riêng UUID, không cộng lại transfer; dữ liệu đã lưu được giữ khi đọc thiếu. Cập nhật cầu nối 1.6.19, tải lại Promotion và tab Hub. Xem [hướng dẫn chứng từ](docs/invoice-evidence.md).

# Promotion Studio · Contract audit

This site implements the user's eight-step workflow: import Export ByCourse, PaymentList and Transfer; recalculate at parent-contract grain; edit H:L; maintain a voucher registry; record verification and evidence; approve only installment-period exceptions; keep verified Hub detail URLs; reopen periods and export the current filter.

## Source and data boundaries

The supplied dashboard/CSS are adapted under `src/supplied/`. The original cash reconciliation, contract grouping, course-source resolution, voucher validation and verification modules are retained under `src/core/`. `IndependentCalculator` uses source-backed price and policy schedules from the supplied roadmap and reference price workbook. Unknown, conflicting, unsupported or insufficiently evidenced rules remain CHECK with missing calculated values; collected cash never supplies a calculated tuition price.

Runtime source files, datasets, edits, vouchers, evidence and Hub links are stored in IndexedDB on the visitor's browser. The `localFetch` adapter services the dashboard's operations locally; private report and evidence bytes are not sent to an application server. Browser/device clearing removes local work. This is not cross-device account synchronization.

Only UI assets, policy/price reference tables and the origin-scoped Hub extension ZIP are published. The previous static transaction snapshots and raw Excel downloads have been removed from the hosted output. Source history is retained in Git.

## Audit semantics

- PaymentList is cash evidence. Paid status and VAT are required for verified funding.
- Transfer moves existing funding. Unproved receipts/transfers are excluded from the displayed CT balance; source warnings remain available in the trace.
- Export is an independent comparison snapshot; it is never counted as a receipt.
- The CT amount check compares the displayed `Q` (CALC due) and `W` (funded receipts/allocations). Matching finite amounts return `OK`, even when Export or source-trace warnings differ. Missing amounts stay pending; real Q/W shortages/surpluses still block. Voucher, policy, course, installment and manual-review checks remain independent.
- A parent CT has one course row. Child receipts leave H/I/J empty; unlinked deposits cannot acquire a course by guesswork.
- Prices and discounts come from dated policy schedules. The roadmap's exact hours conversion is `(months + confirmed gift months) × weekly hours × 25/6`.
- Voucher codes encountered during import/edit create PENDING records. Approval requires the student, center, dates, value and approval basis. The September/October Audit reference cases use gross Before for percentage vouchers (CHECK_INSTALLMENT!O) and a 1,000 VND comparison threshold. Outside this reference window, the previous source-based discount basis and 1 VND comparison remain; Audit absence is not a policy ban. Scope and approval checks remain independent; hours are rounded and compared within 1 hour.
- Price rules and vouchers use separate reference models and tables. Voucher updates rebuild the displayed registry instead of preserving stale mixed policy rows. Times City voucher center `HN24.TCY` explicitly maps to PaymentList/Export `HN24.TC`; unrelated center codes, students and dates remain blocked.
- Sibling, loyalty, course-source and same-day enrollment evidence are independent gates. Missing is not zero.
- Approved affects only `CHECK - VƯỢT KỲ`. It does not bypass no-installment policies, unknown terms, price/amount differences, vouchers, eligibility or evidence checks.
- The `Duyệt điều kiện` view gives every applicable manual check its own column, including CEO/RCM, same-day enrollment, sibling and loyalty. A checked item reads `Đã duyệt`; it applies only to that condition. Reviews bind CT/student, course inputs, giftcode, promotion, EPP, full-payment date, target and net amount. Changed case inputs invalidate the old review. The former large verification form is removed; existing verification data is retained.
- Payment info uses the four-column green allocation card with a separate expandable vertical timeline for each original invoice. It displays each original invoice once, preserving its PaymentList date, payment code, method and installment term. `Luồng` expands its source DEP, intermediate CTs and receiving CT with dates and references. The allocation header sums only distinct incoming movements at the viewed CT; intermediate transfers are never extra cash. Partial mixed invoice pools remain unassigned per invoice when the source cannot prove a split.
- Edits are keyed by parent CT and student identity, so a different student cannot inherit them across periods. IndexedDB version checks avoid overwriting changes from another tab.

## Hub bridge

Bridge 1.6.3 adds Giftcode lookup and voucher autofill through the user's signed-in Hub tab. It searches the complete code in `/giftcode/manage`, follows an observed detail link and confirms that full code in List gift code before filling the form. Student identity is prefilled from the current CT and checked against any explicit Hub assignment. Source URL/time/status are persisted; a missing or changed approval remains pending. See `docs/hub-voucher-import.md`. Live authenticated Hub access was unavailable in the verification browser; automated tests use synthetic DOM, routing and payload fixtures.

The Contract input panel reads H:L in bulk for filtered receiving contracts, resolves missing links through the existing month-index workflow, saves CT/student-scoped evidence and recalculates. Existing inputs/manual edits and invoice facts are preserved; conflicting sources remain CHECK. See `docs/contract-input-autofill.md`. Bridge 1.6.5 is required for the full five-field payload and literal voucher-suffix reading.

Discount type comes from the displayed suffix beside Discount amount (`%` or VND/VNĐ/đ/₫); an unknown or conflicting unit stops autofill. Center code in the exact Giftcode row or the detail's center table takes precedence over broad Region values. All observed pages of a center table are read before returning the scope; incomplete lists stop autofill. Bridge 1.6.5 is required for these corrections.

`dist/downloads/promotion-hub-bridge.zip` is generated from the supplied helper source, scoped to this Site and Apollo HUB. Installation and Hub login remain explicit user actions. No Hub credentials are collected. Manual links are restricted to the expected HTTPS host/port and detail routes; no numeric contract IDs are synthesized. Real Hub integration is not exercised by automated QA.

## Build and verification

Run `npm ci`, `npm run build`, and `npm test`. The static output is `dist/` and the existing Site identity remains in `.openai/hosting.json`.

Tests cover source parsing, duplicate receipts and transfer multiplicity, historical-deposit funding, independent tuition, voucher scope, missing-versus-zero behavior, approval isolation and publication boundaries. Browser QA uses synthetic reports on the preview origin, not personal or production transactions.


## Updating approved price/policy files

Transaction source upload does not modify pricing. The reference workbooks have different, multi-sheet layouts, formulas, eligibility windows and stacking conditions; an arbitrary replacement workbook is not treated as executable policy.

1. Supply the approved original XLSX plus its effective start/end dates, centers/audience and the policy sections it replaces. Preserve source sheet/row references and prior versions for earlier transaction dates.
2. Normalize approved prices, roadmap values and source metadata into `reference/rules-source.json`. `scripts/policy-data.mjs` reads that canonical file at build time. Avoid importing student lists or transaction observations as approved prices.
   Update `reference/policy-register.json` and regenerate `reference/price-evidence.json` with `scripts/verify-policy-sources.py`. Reference views and calculations share `src/core/price-catalog.mjs`; source conflicts cannot fall through to another price.
3. Extend the dated selection in `src/local/calculation.mjs` (`priceFor`) and any changed eligibility/stacking in `src/core/promotions.mjs` and `src/core/verification.mjs`. A numerical change does not prove that the old promotion formula or conditions still apply.
4. Add representative and effective-date-boundary cases, build/test and compare known old/new contracts before committing and deploying. Keep old-date behavior and CHECK for unsupported/missing conditions.

The in-app explanation is under Quy tắc & voucher → Bảng giá chung / RULE → Cập nhật file chính sách giá mới. There is currently no arbitrary-policy-file importer.


## Audit v7 reference cases and final contract identity

Audit v7 covers September/October PaymentList cases only; it is not an exhaustive policy catalogue. Existing source-backed rule schedules remain available, and missing Audit coverage falls back to other normalized source rules. The normalized public policy tables are in `reference/rules-source.json` under `auditPolicy`, with the original workbook filename and SHA-256. No student-specific Audit results, original invoices or voucher registry are included. See `docs/audit-v7-rules.md` for formula references and verification scope.

Parent CT identity follows the verified Transfer graph as of the cutoff. A same-student CT with fully supported transfers, no remaining balance and one unambiguous active destination is folded into the receiving CT, including multi-hop chains. The retired CT remains in source history and Payment info; it is not a second editable course or an additional cash amount. Partial, unproved, cross-student, divergent or cyclic movements stay separate for review. Final-CT edits keep their own identity; retired CT edits/approvals are not inherited.

September Big Bang cash offers select the roadmap fixed-VND column K by Layer/hours/package before date-based Audit supplements. October invoices retain that amount while period/eligibility checks remain active. The reported split course uses G31=58,050,000 and K31=18,000,000, payable 40,050,000 before vouchers. See `docs/big-bang-september-discount.md`.

Regular/odd monthly packages now use the pre-discount monthly amount from the regular 3-month schedule, confirmed by the supplied reference-price workbook. Audit RULE 51–56 are normalized to those amounts, with prior trial-net values retained in correction metadata. Discounts and vouchers are calculated separately; known package schedules remain distinct. See `docs/monthly-gross-price.md`.

Discount apply retains the complete PaymentList value and parses semicolon-separated offers independently. Fixed Siblings cash labels, the primary package discount and gift-month labels are distinct; duplicates/trailing separators do not multiply benefits. Course info shows the full offers. Q4 package/type/layer/proof checks remain independent, including fixed-cash eligibility. See `docs/discount-apply-combinations.md`.

The price catalogue now shows typed monthly/gross/discount/net amounts, conditional gift months, terms, effective dates, coverage and source references from the calculator's own schedule. Policy checks cover multiple base discounts, label/course contradictions, Special30/CEO eligibility, contradictory split facts and reductions above gross. Voucher policy and percent basis are explicit fields. See `docs/consistent-prices-and-policies.md` for the 18-source review, 48-price verification, boundaries and 101 tests.

Bridge 1.6.3 fixes read-only Course info: Price name is the price identity; monetary Course fee is excluded. Labeled Contract No./code can verify a generic heading; nested label/value columns and unrelated DOM activity are handled. Failure messages retain bounded reason/field diagnostics. The test HTML is synthetic; authenticated Hub records have not been verified in this environment.


Bridge 1.6.5 reuses an existing Hub tab for course, monthly index and single-link reads, without creating, navigating, activating or closing browser tabs. It learns the actual GetContractDetail route from observed traffic and performs same-origin GETs for verified detail IDs. A hidden inert iframe provides page/network/DOM fallback and is removed after reading. If no ready Hub tab exists or Hub blocks the frame, the task stops with an actionable error; there is no new-tab fallback. Numeric lookup IDs never supply names. Resume checkpoints remain intact. Voucher/report requests retain their separate explicit flows.

Input progress is stored after every successfully saved CT, scoped by dataset + CT + Student ID + required fields. Retry/reopen skips completed targets, including a refresh-all batch; partial inputs remain pending and preserve earlier source fields. Tạo lượt đọc mới deliberately resets progress without deleting inputs. See docs/silent-input-resume.md. Authenticated Hub API responses were unavailable in the verification environment; tests use synthetic JSON/DOM and Chrome API fixtures.

The reconciliation toolbar uses a search icon that opens a focused search field. Every multi-select filter includes Select all, a partial-selection state, and bulk selection of visible search matches while preserving selections outside those matches.

Course details show Extra hours immediately below Total fee. The same approved award-month accumulator drives Extra hours and Total course hour, with one final Audit rounding. See [gift-hour calculation](docs/extra-hours.md).

Bridge 1.6.7 reads the program names inside Hub Discount benefit wrappers, for example `10.00% (2026 October - Promotion Discount - 12 months)` becomes `2026 October - Promotion Discount - 12 months` in detail Discount apply. Nested name parentheses such as `(TRẢ THẲNG)` are preserved. DOM, API and saved Hub course sources use the same parser; multiple offers are retained once with semicolons. A monetary Discount total is not a program name. Manual edits retain priority. Reload the updated unpacked extension and both Promotion and Hub tabs to use the new reader.

The price catalogue, RULE and Contract calculator now call the same policy selector, including unavailable results and conditional benefits. Summer editions keep separate keys (`S26|12M` / `S26-2|12M`); the duration stays visible even when the financial policy is missing. Reference/Report amounts remain in evidence rather than becoming an approved price. A versioned policy update supplies both views for the same edition, dates, center and student type. Verification compares every catalogue row with the calculator and runs the regression suite. See [policy updates](docs/policy-updates.md).


Bridge 1.6.8 unifies background report, Contract/Deposit link, Course info and Voucher reads through an existing Hub tab. Loading a source batch or completing bulk links starts Contract completion automatically, including scoped voucher enrichment, independent payable/differences and resumable checkpoints. Weekly course names make Package a week count; prices and hours stay in Weeks without fractional months. Case/diacritic/spacing variants share explicit course keys; missing product names default to ATLS. See [completion flow and verification](docs/unified-hub-completion.md).


Bridge 1.6.9 reads master-contract Discount/Giftcode names from both contract and course data, including serialized CourseInfos/Discounts. Partial H/I/J cannot finish a read before offers render; earlier checkpoints are refreshed once. Missing offer inputs do not become zero while a Hub read is incomplete. Detail → Duyệt & xác nhận shows the same scoped condition approvals, installment approval, and validated Voucher approval used by the table. QA confirms toggle/revoke, recalculation and persistence after reload; the 12-month 3-hour example computes 3,870,000 discount, 34,830,000 payable and 163 hours. 231 tests pass; authenticated private Hub is represented by synthetic GET/DOM fixtures.

Bridge 1.6.10 supports only the two verified publication aliases for this Site and keeps replies on the requesting origin. Explicit empty GiftCode + GiftCodeId confirms no voucher; an omitted code or a positive ID/discount amount remains pending. This avoids waiting for a Giftcode row that does not exist for a voucher-free contract. 233 tests pass.


Bridge 1.6.11 prefers the existing Hub Angular contractService GET client and its current role/authentication context, without controller-model writes or $apply. Its fallback reuses only the observed GET route plus validated userRoleId and AJAX header. GroupDiscountName + DiscountName forms the full program name. Automatic completion reads missing CTs by default; course reads have a 14-second budget and bulk vouchers a 15-second absolute deadline. 241 tests pass. The supplied HAR is kept outside the repository and never sent to an external reviewer. See [fast Hub input](docs/fast-hub-input.md).

## Hub policy API · bridge 1.6.12

The existing-tab reader now retrieves the receiving Contract's price and eligible promotion definitions through Hub's own authenticated read services. CALC uses lookup unit prices, stacking, priority, installment variants and voucher limits; saved Contract totals remain comparison values. Inputs and rule snapshots stay local to the user's browser, with resumable bounded reads and manual overrides preserved. See [the API flow, validation and limits](docs/hub-policy-api.md).

## Contract lists · bridge 1.6.13

New read immediately restarts every filtered receiving Contract, including Discount apply and Giftcode No. Detail/payment read services run in parallel through the existing authenticated Hub client, including same-origin application frames. Scoped list evidence is retained for review; timeouts continue to the next CT. The documented local prices and promotion rules calculate immediately without requiring a Hub catalogue response. See [contract lists and checkpoints](docs/hub-policy-api.md).

Validation: 267 automated tests passed, including immediate restart, missing-discount retries, authenticated clients in existing frames, payment lookup deadlines, and independent calculation from the published local policies. Private Hub login remains outside the task browser session.

## Contract memory and XLSX

Receiving CT/student course sources, manual inputs and whole-row calculation snapshots survive refresh. A saved amount is reused only for matching source, policy, voucher, approval and calculation inputs. The input panel restores its last CT/student and progress message after an interrupted refresh. Captured reports, filtered audit results, legacy source downloads and the policy template now download as real XLSX with separate columns and General numeric cells. See [memory, refresh and spreadsheet validation](docs/contract-memory-xlsx.md).

## Transfers, clear approvals and voucher profiles · bridge 1.6.14

Detail approvals use unique sibling keys, show one item per condition with separate evidence requirements and identify the current CT/student. An empty receiving course can inherit coherent same-student course inputs from proved transferred source CTs, including background Hub reads. Source references remain visible; receipts, balances and approvals are not duplicated. Voucher identity comes from the active student, with separate code/student records so another case cannot overwrite it or transfer its approval. 284 tests pass. See [behavior, provenance and verification limits](docs/transfer-course-and-voucher-profile.md).
# Cập nhật truy vết hóa đơn và duyệt tuần tặng

Cầu nối 1.6.18 đọc chứng từ thu gốc qua nhiều CT/DEP trung gian. Chứng từ Paid bổ sung vào cùng sổ tiền với PaymentList, giữ đường chuyển và không cộng lặp. Người trả tại nguồn có thể khác học viên nhận; dữ liệu khóa học được giữ riêng. Xem [hướng dẫn chứng từ bổ sung](docs/upstream-invoice-evidence.md).

Duyệt học bổng tái phí tặng tuần cập nhật Extra hours và tổng giờ ngay, giữ khoản giảm nền và phạm vi duyệt của đúng CT/học viên. Bộ kiểm thử có 319 ca; giao diện đã kiểm tra duyệt, tải lại và lưu nguồn DEP thủ công.

## Báo cáo Hub: lấy lẻ và bổ sung vào bộ nguồn

- **Tháng lịch sử:** mỗi tháng trước được lấy đúng các loại báo cáo đã chọn, gồm cả Payment By Course.
- **Báo cáo lẻ:** chọn một hoặc nhiều báo cáo rồi chọn nơi nhận ở mục "Thêm báo cáo vào". Khi chọn chưa đủ 3 loại, mặc định là bộ nguồn đang mở; đủ 3 loại thì mặc định tạo bộ nguồn mới.
- **Lỗi hoặc dừng giữa chừng:** các báo cáo đã lấy xong được giữ lại để thêm ngay, hoặc bấm "Lấy tiếp" phần còn thiếu.
- **Cập nhật bộ nguồn:** giữ nguyên mã bộ nguồn, kỳ tra soát, chỉnh sửa, link và chứng từ Hub. Cần giữ cả thu / chuyển trước kỳ đã lưu. "Lưu thành bộ nguồn mới" không đổi bộ nguồn gốc.
- **Trùng báo cáo:** báo cáo Hub cùng loại, cùng tháng được thay bằng bản mới. Một CT có trong Payment By Course của nhiều tháng dùng dòng của tháng gần ngày chốt nhất. Các mâu thuẫn khác vẫn chặn lưu.
- Bộ nguồn đã lưu chỉ giữ các dòng liên quan. Nếu Transfer mới dẫn tới một CT nguồn chưa từng liên quan, cần lấy lại PaymentList của tháng đã thu tiền.
