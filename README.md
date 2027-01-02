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

## Học phí tháng 12/2026

Đã đưa file **Học phí tháng 12_2026.xlsx** vào bộ chính sách, giống tháng 11:

- 6 sheet (3 Layer × học viên mới / hiện tại) được lưu thành căn cứ `reference/policy-snapshots/tuition-2026-12.json`. File được ghi vào danh mục nguồn kèm mã SHA-256, và mục *Học phí tháng 12/2026* (01/12–31/12/2026) có trong danh sách chính sách.
- 42 khóa giá Q4 trong Bảng giá chung / RULE có thêm căn cứ tháng 12 (ô giá tháng của sheet học viên mới và hiện tại).
- Đối chiếu đủ 84 trường hợp (3 Layer × lớp 3 / 4 giờ × gói 36 / 24 / 18 / 12 / 9 / 6 / 3 tháng × học viên mới / hiện tại). Giá tháng, học bổng, số phải đóng, kỳ trả góp, tặng tháng trả thẳng và tặng tháng cho học viên hiện tại đều khớp bảng giá đang dùng, nên số tính của CT không đổi.
- **2026 Price & Promotion - update 29.12.26.xlsx** được ghi vào danh mục nguồn. Các sheet 2026 khớp bản 10.10.26 tại 48 lộ trình giá.
- Nhãn `Sep/Oct 2026 - Tặng Tháng (TRẢ THẲNG)` cũng hợp lệ cho CT đóng 01/12–31/12/2026 (đã xác nhận 30/12/2026), ngoài kỳ gốc 01/09–31/10. Số tháng/tuần tặng vẫn theo rule trả thẳng Q4 của gói; trả góp vẫn báo CHECK. CT tháng 11 và nhãn giảm tiền Sep/Oct không được mở thêm.

## Lấy dữ liệu Hub bằng một nút (không còn tiện ích trình duyệt)

Từ 01/2027 Promotion không dùng tiện ích / cầu nối nữa. Nút trên trang gọi một chương trình Windows đã cài một lần (`promotion-lay-bao-cao.ps1`, bản 4); chương trình mở Hub bằng Chrome / Edge đang đăng nhập và lưu file vào `Documents\Promotion-Hub`, trang tự nhận.

- **Báo cáo:** *Tải bộ nguồn → Lấy … báo cáo từ Hub*.
- **Gắn link CT / DEP:** *Tìm link tự động* lấy danh sách Contract / Deposit theo tháng rồi gắn link chi tiết ghi cùng dòng với mã. Link đã có được giữ.
- **Số đã đóng:** *Đã đóng theo Hub* đọc cột đã đóng trong cùng file danh sách Contract.
- **Không còn:** tự lấy Input và Giftcode No từ trang CT, tra Voucher trên Hub, đọc hóa đơn và Learner Payments từ trang CT. Dữ liệu các phần này đã lưu trước đây vẫn được dùng để tính; thông tin mới nhập tay trong hồ sơ.

Cách cài, những gì thay đổi trên máy, giới hạn của link và cách gỡ: [docs/hub-report-program.md](docs/hub-report-program.md).

## Hóa đơn gốc của CT chuyển tiền

Ví dụ Hub `contract/detail/742063`: CT tổng `AKH2612-CT-0057379` nhận 7.200.000 (Other) từ `AKH2611-CT-0052239` của cùng học viên, hóa đơn gốc nằm ở tháng 11.

- **Trạng thái Paid:** Hub có lúc chỉ ghi trạng thái *Paid* (hoặc `IsComplete` dạng 1 / "true") thay cho cờ `IsComplete=true`. Promotion giờ nhận cả hai, ở trang chi tiết CT, Learner Payments và dòng Other / Transfer / Moving chuyển vào. Nhờ vậy CT gốc được lần ra và hóa đơn của nó được đọc. Hub ghi rõ chưa thanh toán (`IsComplete=false`, *Unpaid*) thì vẫn không cộng.
- **Lý do cụ thể:** dòng *Chờ hóa đơn gốc* trong bảng *Phân bổ vào hợp đồng* ghi đúng lý do của CT gốc: Hub chưa ghi Paid, số tiền Paid bằng 0, chưa có ngày hoàn tất, chưa đọc được số hóa đơn / E-Invoice, hoặc hóa đơn khác Hub. Nếu chưa đọc CT gốc trên Hub, dòng đó ghi rõ là chưa có dữ liệu. Dòng trả góp chưa đến hạn (0 đ, Unpaid) không còn bị báo thiếu hóa đơn.
- **Nút *Mở CT / DEP gốc*:** mở mục *Liên kết CT / DEP trên Hub* với đúng CT gốc để gắn link và mở trang đó trên Hub. Hóa đơn gốc chưa có trong dữ liệu đã lưu thì bổ sung PaymentList của tháng thu tiền.

## Transfer khác số tiền hóa đơn gốc

Ví dụ Hub `contract/detail/742165`: `LTT2603-CT-0012689` của học viên khác chuyển 36.346.667 sang `LTT2612-CT-0058012` (Transfer fee), rồi chuyển tiếp vào CT tổng `LTT2612-CT-0057438` (Other).

- **Khoản đi qua Transfer:** số tiền chuyển được phép khác số tiền trên hóa đơn gốc. Promotion cộng theo số Transfer, kể cả khi hóa đơn gốc thuộc học viên khác, miễn là CT/DEP gốc có hóa đơn đã thanh toán:
  - Hóa đơn gốc lớn hơn số chuyển: cộng phần đã chuyển, như trước.
  - Hóa đơn gốc nhỏ hơn số chuyển: cộng đủ số chuyển. Chỉ áp dụng khi CT/DEP gốc chỉ chứa hóa đơn đã thanh toán của chính nó (không nhận tiền chuyển vào, không có khoản thu chưa có hóa đơn). Một hóa đơn không bao giờ nuôi hai lần chuyển; CT trung gian chỉ chuyển tiếp đúng số đã nhận.
  - Tiền in trên hóa đơn PDF khác khoản Paid trên Hub: vẫn dùng làm hóa đơn gốc và ghi chú cả hai số.
  - Bảng *Phân bổ vào hợp đồng* ghi *Khác hóa đơn gốc … · chấp nhận theo Transfer* ở dòng chuyển đó.
- **Khoản thu thẳng vào CT tổng** (Payment / Deposit có số hóa đơn): vẫn phải khớp số tiền hóa đơn như cũ.
- Phương thức **Bank transfer / Chuyển khoản** là cách học viên đã trả tiền, không còn bị hiểu là chuyển nội bộ, nên hóa đơn của khoản đó được đọc và cộng. Chỉ loại Transfer, Transfer fee, Moving, Other, Deposit to contract mới là chuyển nội bộ.

## Điền tạm Voucher theo tên Giftcode

Promotion điền tạm theo tên Giftcode nếu tên có đúng một ký hiệu phần trăm. Ví dụ `20%DACQUYENCUM9DAB7DA1F4E` cho Loại giảm = Phần trăm, Tỷ lệ giảm = 20 %, và `CEO30%EC…` cho 30 %. Ngày hiệu lực tạm là ngày đầu đến ngày cuối của tháng thực hiện CT, lấy theo mã CT (`HN2612-CT-…` → 01/12/2026 – 31/12/2026). Không có CT thì lấy tháng hiện tại.

Giá trị điền tạm luôn ở trạng thái Chờ duyệt, có ghi chú *[Suy từ tên mã]* và chỉ điền vào ô còn trống. Sửa tay Loại giảm, tỷ lệ hoặc ngày thì giá trị đó được giữ. Đối chiếu với trang Voucher trên Hub trước khi duyệt.

## Truy nguồn DEP qua CT Upgrade · v41

Upgrade được xem là chặng chuyển đã xác nhận, không đòi thêm Moving-in/out. Nếu thiếu ngày nhưng CT nhận thuộc bộ nguồn của kỳ và có hóa đơn Paid gốc, bộ tính phân bổ số dư tại kỳ đối chiếu. Ngày nâng cấp vẫn để chưa biết; không dùng ngày chốt kỳ làm ngày full hoặc duyệt điều kiện khuyến mãi. Chứng từ đã lưu đủ để tính lại, không bắt kết nối Hub chỉ để đọc lại Moving-out.

Learner Payments truy ngược cả Upgrade và Deposit-to-contract; giữ hóa đơn DEP khi đọc tiếp CT cũ, bổ sung số VAT vào chứng từ đã lưu đúng mã/ID. Chuyển cọc là phân bổ ra khỏi DEP, không phải lần thu thứ hai. Link `/Deposit/detail` và `/deposit/detail` được khớp theo cùng ID đã xác minh. Chi tiết nguồn hiển thị riêng số hóa đơn Paid gốc và lý do chờ kiểm tra.

[Luồng tiền](docs/hub-upgrade-funding.md).

## Cộng tiền Upgrade từ chứng từ đã lưu · v40

Sổ tiền tận dụng ngày từ chính sách đã lưu sau khi khớp mã CT, ID và link. Hóa đơn Paid gốc được phân bổ vào CT tổng một lần, kể cả đã có PaymentList lịch sử; khoản đã chuyển nơi khác không được dùng lại. Chi tiết hồ sơ hiển thị số tiền thực sự được phân bổ và lý do còn CHECK. Bấm **Tính lại chứng từ đã lưu** để cập nhật. [Căn cứ và cách tính](docs/hub-upgrade-funding.md).

## Kiểm tra chính sách cập nhật và giờ tặng · v39

Chặn dòng giá có khóa Package khác số tháng/tuần, gồm cả bản cũ đã lưu; không dùng gói 18 tháng dưới khóa 36. Discount trùng mức nền/trộn kỳ chờ sửa nhãn, số tháng tặng sai chờ tính giờ. Gói 36 chia đôi Q4 tặng đúng 2 tuần trả thẳng theo B25/G111; Bảng giá, RULE, CALC và mẫu XLSX dùng chung đơn vị. Trường `straightWeeks` và ô Tuần tặng trả thẳng cho phép cập nhật chính sách mới ngay trên web. [Cách cập nhật](docs/policy-updates.md) · [Giờ tặng](docs/extra-hours.md).

## Sửa giá gốc khi thêm Discount · v38

Package quyết định số tháng mua; nhãn `36/36 siblings` không còn tự đổi gói `36 months` thành 18 tháng. Bộ chọn dùng chung cho Bảng giá, RULE và CALC, kiểm riêng gói chia đôi, các mốc 01/10, 06/10, 31/12 và mâu thuẫn Layer/giờ/gói trong Discount. Chi tiết hồ sơ hiện phép nhân giá gốc và kỳ áp dụng. Xem [căn cứ và ví dụ tính](docs/price-package-policy.md).

## Nguồn tiền Upgrade

Từ Upgrade from contract / Upgraded to contract đã lưu, truy CT nguồn rồi phân bổ số dư có hóa đơn Paid vào CT tổng kể cả không có Moving-in/out. Không cộng trùng PaymentList/Transfer; liên kết vòng, nhiều CT nhận hoặc thiếu ngày/chứng từ giữ CHECK.

# Promotion Studio · Contract audit

This site implements the user's eight-step workflow: import Export ByCourse, PaymentList and Transfer; recalculate at parent-contract grain; edit H:L; maintain a voucher registry; record verification and evidence; approve only installment-period exceptions; keep verified Hub detail URLs; reopen periods and export the current filter.

## Source and data boundaries

The supplied dashboard/CSS are adapted under `src/supplied/`. The original cash reconciliation, contract grouping, course-source resolution, voucher validation and verification modules are retained under `src/core/`. `IndependentCalculator` uses source-backed price and policy schedules from the supplied roadmap and reference price workbook. Unknown, conflicting, unsupported or insufficiently evidenced rules remain CHECK with missing calculated values; collected cash never supplies a calculated tuition price.

Runtime source files, datasets, edits, vouchers, evidence and Hub links are stored in IndexedDB on the visitor's browser. The `localFetch` adapter services the dashboard's operations locally; private report and evidence bytes are not sent to an application server. Browser/device clearing removes local work. This is not cross-device account synchronization.

Only UI assets, policy/price reference tables and the Windows report program are published. The previous static transaction snapshots and raw Excel downloads have been removed from the hosted output. Source history is retained in Git.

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

## Hub pages

The site has no browser extension. A Windows program, started from the page through a per-user `promotion-hub:` link, opens Hub pages in the signed-in browser and saves their tables to a folder the user picked; the page reads that folder. See [the program, its setup and its limits](docs/hub-report-program.md). No Hub credentials are collected. Links are restricted to the expected HTTPS host/port and detail routes; contract IDs are only taken from a saved Hub page, never synthesized. Course info, invoices, policies and Vouchers read from Hub by the former extension stay in the browser and keep being used in calculations.

The price catalogue now shows typed monthly/gross/discount/net amounts, conditional gift months, terms, effective dates, coverage and source references from the calculator's own schedule. Policy checks cover multiple base discounts, label/course contradictions, Special30/CEO eligibility, contradictory split facts and reductions above gross. Voucher policy and percent basis are explicit fields. See `docs/consistent-prices-and-policies.md` for the 18-source review, 48-price verification, boundaries and 101 tests.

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

The reconciliation toolbar uses a search icon that opens a focused search field. Every multi-select filter includes Select all, a partial-selection state, and bulk selection of visible search matches while preserving selections outside those matches.

Course details show Extra hours immediately below Total fee. The same approved award-month accumulator drives Extra hours and Total course hour, with one final Audit rounding. See [gift-hour calculation](docs/extra-hours.md).

The price catalogue, RULE and Contract calculator now call the same policy selector, including unavailable results and conditional benefits. Summer editions keep separate keys (`S26|12M` / `S26-2|12M`); the duration stays visible even when the financial policy is missing. Reference/Report amounts remain in evidence rather than becoming an approved price. A versioned policy update supplies both views for the same edition, dates, center and student type. Verification compares every catalogue row with the calculator and runs the regression suite. See [policy updates](docs/policy-updates.md).

## Contract memory and XLSX

Receiving CT/student course sources, manual inputs and whole-row calculation snapshots survive refresh. A saved amount is reused only for matching source, policy, voucher, approval and calculation inputs. Captured reports, filtered audit results, legacy source downloads and the policy template now download as real XLSX with separate columns and General numeric cells. See [memory, refresh and spreadsheet validation](docs/contract-memory-xlsx.md).

## Transfers, clear approvals and voucher profiles

Detail approvals use unique sibling keys, show one item per condition with separate evidence requirements and identify the current CT/student. An empty receiving course can inherit coherent same-student course inputs from proved transferred source CTs. Source references remain visible; receipts, balances and approvals are not duplicated. Voucher identity comes from the active student, with separate code/student records so another case cannot overwrite it or transfer its approval. 284 tests pass. See [behavior, provenance and verification limits](docs/transfer-course-and-voucher-profile.md).
# Cập nhật truy vết hóa đơn và duyệt tuần tặng

Chứng từ thu gốc được truy qua nhiều CT/DEP trung gian. Chứng từ Paid bổ sung vào cùng sổ tiền với PaymentList, giữ đường chuyển và không cộng lặp. Người trả tại nguồn có thể khác học viên nhận; dữ liệu khóa học được giữ riêng. Xem [hướng dẫn chứng từ bổ sung](docs/upstream-invoice-evidence.md).

Duyệt học bổng tái phí tặng tuần cập nhật Extra hours và tổng giờ ngay, giữ khoản giảm nền và phạm vi duyệt của đúng CT/học viên. Bộ kiểm thử có 319 ca; giao diện đã kiểm tra duyệt, tải lại và lưu nguồn DEP thủ công.

## Báo cáo Hub: lấy lẻ và bổ sung vào bộ nguồn

- **Tháng lịch sử:** mỗi tháng trước được lấy đúng các loại báo cáo đã chọn, gồm cả Payment By Course.
- **Báo cáo lẻ:** chọn một hoặc nhiều báo cáo rồi chọn nơi nhận ở mục "Thêm báo cáo vào". Khi chọn chưa đủ 3 loại, mặc định là bộ nguồn đang mở; đủ 3 loại thì mặc định tạo bộ nguồn mới.
- **Lỗi hoặc dừng giữa chừng:** các báo cáo đã nhận được giữ lại; bấm lại nút lấy báo cáo cho phần còn thiếu.
- **Cập nhật bộ nguồn:** giữ nguyên mã bộ nguồn, kỳ tra soát, chỉnh sửa, link và chứng từ Hub. Cần giữ cả thu / chuyển trước kỳ đã lưu. "Lưu thành bộ nguồn mới" không đổi bộ nguồn gốc.
- **Trùng báo cáo:** báo cáo Hub cùng loại, cùng tháng được thay bằng bản mới. Một CT có trong Payment By Course của nhiều tháng dùng dòng của tháng gần ngày chốt nhất. Các mâu thuẫn khác vẫn chặn lưu.
- Bộ nguồn đã lưu chỉ giữ các dòng liên quan. Nếu Transfer mới dẫn tới một CT nguồn chưa từng liên quan, cần lấy lại PaymentList của tháng đã thu tiền.
