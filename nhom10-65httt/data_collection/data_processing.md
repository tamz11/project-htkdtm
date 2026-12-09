# Quy trình thu thập và tiền xử lý dữ liệu

Theo Đề cương mục 5.1 (bước 2–4) và luồng nạp dữ liệu hiện có trong `src/backend`.

## 1. Luồng tổng thể

```
Nguồn mở TP.HCM (xlsx)  ──► hcmc-lodging-register.json ──► clean_hcmc_register.py ──► hcmc_hotels_clean.csv
                                                     └──► import-hcmc-hotels.js ──► Supabase.hotels
Giá quan sát thủ công   ──► price_collection.xlsx ──► xlsx_to_ingest_json.py ──► prices.json
                                                     └──► ingest-prices.js ──► Supabase.room_price_snapshots
```

## 2. Danh mục cơ sở lưu trú TP.HCM

| Bước | Quy tắc | Kết quả |
| :--- | :--- | :--- |
| Chuẩn hóa | Unicode NFC, bỏ khoảng trắng đầu/cuối và khoảng trắng kép | 12 tên được sửa |
| Kiểm tra thiếu | Tên cơ sở, đơn vị chủ quản | 0 thiếu tên; 1 thiếu đơn vị chủ quản |
| Loại trùng | Tên không phân biệt hoa thường, giữ dòng đầu | 308 → 293 cơ sở; 15 dòng gộp |
| Gần trùng | Bỏ tiền tố "Khách sạn"/"Hotel", dấu câu rồi so sánh | 6 nhóm gắn cờ, chờ kiểm tra thủ công |
| Không suy diễn | Không tự thêm địa chỉ, hạng sao, giá, KPI | |

Chi tiết: `processed/hcmc_cleaning_log.md`.

## 3. Giá phòng quan sát

| Bước | Quy tắc |
| :--- | :--- |
| Ghi nhận | Mỗi dòng: khách sạn, loại phòng, giá 1 đêm, thuế/phí, ngày xem, ngày lưu trú, 2 người lớn, kênh, điều kiện hủy, link |
| Bắt buộc | hotel, roomType, price > 0; thiếu thì bỏ qua |
| Chuẩn hóa tiền | Bỏ dấu chấm/ký tự, đổi về số nguyên VND; cộng thuế/phí để so sánh cùng điều kiện |
| Chuẩn hóa ngày | YYYY-MM-DD (chấp nhận dd/mm/yyyy) |
| Khớp khách sạn | Tên phải khớp `hotels.name`; `ingest-prices.js` từ chối dòng không khớp |
| Nạp | `npm run ingest -- <prices.json>` trong `src/backend` (cần khóa service_role của nhóm trưởng) |

## 4. Dữ liệu ước tính

`estimated_hotel_data.sql`, `estimated_price_history.sql`, `estimated_performance_data.sql` do nhóm tạo để biểu đồ có dữ liệu. Các giá trị này được gắn nhãn (`estimated_fields`, `source_name`) và không được trình bày như dữ liệu thực tế (Đề cương mục 3.3).

## 5. Hạn chế và đề xuất

- 6 nhóm tên gần trùng trong bảng `hotels` nên được kiểm tra và hợp nhất trước khi phân tích.
- Chưa có giá quan sát thực tế; cần ghi nhận thủ công một tập nhỏ khách sạn để thay thế dần giá ước tính.
- Nguồn mở TP.HCM cập nhật 1 năm/lần; cần lưu snapshot theo thời điểm khi cập nhật.
