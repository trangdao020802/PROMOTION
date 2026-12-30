// A ChatGPT app connection and a browser extension are separate capabilities.
// Never present a missing browser bridge as an authenticated Hub connection.
export const HUB_BROWSER_GUIDANCE='Cầu nối không bắt buộc. Nếu công ty chặn tiện ích, vào Tải bộ nguồn → Lấy báo cáo bằng tay: mở PaymentList, Payment By Course và Transfer trên Hub, sao chép (Ctrl+A, Ctrl+C) rồi quay lại, web tự nhận. PaymentList đã có khóa học, Package, Discount apply và Giftcode No để tính. Link CT/DEP và thông tin Voucher nhập tay trong chi tiết hồ sơ; hóa đơn đọc riêng từ trang CT trên Hub cần cầu nối. Dữ liệu đã lưu được giữ.';
export const HUB_BRIDGE_MISSING='Chưa kết nối cầu nối Hub trong trình duyệt này. '+HUB_BROWSER_GUIDANCE;
