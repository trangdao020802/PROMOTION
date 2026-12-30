// A ChatGPT app connection and a browser extension are separate capabilities.
// Never present a missing browser bridge as an authenticated Hub connection.
export const HUB_BROWSER_GUIDANCE='Cầu nối không bắt buộc. Nếu công ty chặn tiện ích, vào Tải bộ nguồn → Lấy báo cáo không cần cầu nối: chương trình trên máy Windows tự mở, chờ tải và lưu báo cáo, web tự nhận; hoặc tự sao chép từng báo cáo. PaymentList đã có khóa học, Package, Discount apply và Giftcode No để tính. Link CT/DEP và thông tin Voucher nhập tay trong chi tiết hồ sơ; hóa đơn đọc riêng từ trang CT trên Hub cần cầu nối. Dữ liệu đã lưu được giữ.';
export const HUB_BRIDGE_MISSING='Chưa kết nối cầu nối Hub trong trình duyệt này. '+HUB_BROWSER_GUIDANCE;
