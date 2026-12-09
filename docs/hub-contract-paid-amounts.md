# Số tiền đã đóng theo Hub · Contract list

Ô **Đã đóng theo Hub · Contract list** (dưới *Tự lấy Input theo Contract*) đọc số tiền đã đóng của các hồ sơ đang lọc từ trang danh sách CT của Hub, `https://hub24.apollo.vn:7777/contract/list`. Cần cầu nối 1.6.30 trở lên.

## Cách đọc

1. Web gom các CT tổng đang lọc theo tháng trong mã CT (`YYMM-CT-…`), tối đa 2.000 CT mỗi lượt. Hồ sơ DEP không thuộc danh sách CT nên được bỏ qua.
2. Mỗi lượt, cầu nối mở `/contract/list?startDate=…&endDate=…&ps=10000` trong khung ẩn của tab Hub đã đăng nhập. Cầu nối không mở tab mới và không bấm nút nào trên Hub.
3. Khi trang Hub tải dữ liệu danh sách (`GetAllContracts`), cầu nối chọn cột tiền theo tên:
   - đã đóng: `PaidAmount`, `TotalPaidAmount`, `TotalPaid`, `AmountPaid`, … hoặc đúng một trường có chữ *Paid*;
   - giá trị CT: `FinalAmount`, `ContractAmount`, `TotalAmount`, …;
   - còn lại: `RemainAmount`, `DebtAmount`, ….

   Nếu thiếu cột đã đóng nhưng có giá trị CT và số còn lại, số đã đóng là *giá trị − còn lại* và được ghi là suy ra. Nếu dữ liệu không có cột phù hợp, cầu nối đọc bảng đang hiển thị theo tiêu đề (*Paid*, *Đã đóng*, *Đã thu*, *Còn lại*, …).
4. Chỉ các CT được yêu cầu rời khỏi tab Hub. Mỗi số tiền đi kèm tên cột Hub đã dùng, và được kiểm tra lại ở từng lớp: khung ẩn, tab Hub, nền tiện ích, trang Promotion.

## Kết quả

- Tổng theo học viên, tổng *Đã đóng theo Hub*, tổng *Tổng thu / phân bổ CT* của Promotion và chênh lệch Hub − Promotion.
- CT không thấy trên danh sách Hub được đếm riêng, không cộng vào tổng.
- Không nhận ra cột đã đóng thì web không đoán: web hiện tên các trường số và cột bảng mà Hub trả về (chỉ tên, không có giá trị) để chỉnh đúng cột.
- *Tải CSV theo CT*: Student ID, học viên, CT, đã đóng, giá trị CT, còn lại theo Hub, tổng thu / phân bổ CT của Promotion, chênh lệch, tên cột Hub, tháng danh sách.
- Kết quả được lưu trên trình duyệt theo bộ dữ liệu; *Đọc lại từ Hub* cập nhật các CT đang lọc.
