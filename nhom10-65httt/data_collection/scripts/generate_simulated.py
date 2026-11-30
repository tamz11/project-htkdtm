"""
Sinh DỮ LIỆU MÔ PHỎNG giá phòng - Trịnh Thị Vân (nhom10-65httt)

LƯU Ý: Đây KHÔNG phải giá thu thập thực tế. Mọi dòng đều gắn isSimulated = 1,
channel = "Mô phỏng", note = "Dữ liệu mô phỏng". Dùng để kiểm thử quy trình
tiền xử lý và dashboard khi chưa có dữ liệu thật (Đề cương mục 3.3).

Đọc:  danh mục khách sạn trong ../src/frontend/src/data.js
Ghi:  raw/price_collection_simulated.xlsx

Chạy (tại thư mục data_collection):
    python scripts/generate_simulated.py
"""
from pathlib import Path
from datetime import date
import random
import re
import openpyxl
from openpyxl.styles import Font, PatternFill

BASE = Path(__file__).resolve().parent.parent
DATA_JS = BASE.parent / "src" / "frontend" / "src" / "data.js"
OUT = BASE / "raw" / "price_collection_simulated.xlsx"

SEED = 2026                     # cố định để chạy lại ra cùng kết quả
OBSERVED = date(2026, 11, 30)   # ngày tạo dữ liệu mô phỏng
STAY_DATES = [("2026-12-12", 1), ("2026-12-15", 0)]   # (ngày lưu trú, là cuối tuần)
WEEKEND_FACTOR = 1.12           # giả định: cuối tuần đắt hơn 12%
ROOM_MULT = {                   # giả định hệ số theo loại phòng (so với giá cơ sở)
    "Superior": 0.80, "Classic": 0.85, "Signature": 0.95, "Deluxe": 1.00, "Park": 1.00,
    "Premium": 1.15, "Grand Deluxe": 1.20, "Executive": 1.30, "Ocean View": 1.25,
    "River View": 1.20, "Emerald Bay": 1.10, "Suite": 1.80, "Pool Villa": 1.60,
    "Villa": 1.50, "Hill Top Villa": 1.40, "Water Villa": 1.90,
}
CANCEL = ["Miễn phí hủy trước 3 ngày", "Miễn phí hủy trước 24h", "Không hoàn tiền"]

HEADERS = ["hotel", "city", "area", "stars", "rating", "roomType", "price", "taxFee",
           "observedDate", "stayDate", "guests", "channel", "cancellation", "url", "note",
           "isSimulated"]

pattern = re.compile(
    r"name: '([^']+)', city: '([^']+)', stars: (\d), area: '([^']+)', rating: ([\d.]+),"
    r".*?roomTypes: \[([^\]]+)\], base: (\d+)")
hotels = pattern.findall(DATA_JS.read_text(encoding="utf-8"))
if not hotels:
    raise SystemExit(f"Không đọc được danh mục khách sạn trong {DATA_JS}")

rng = random.Random(SEED)
wb = openpyxl.Workbook()
ws = wb.active
ws.title = "price_collection"
ws.append(HEADERS)

for name, city, stars, area, rating, rooms, base in hotels:
    room_types = re.findall(r"'([^']+)'", rooms)[:3]
    for stay, weekend in STAY_DATES:
        for rt in room_types:
            price = int(base) * ROOM_MULT.get(rt, 1.0) * (WEEKEND_FACTOR if weekend else 1.0)
            price *= rng.uniform(0.93, 1.07)                      # nhiễu ngẫu nhiên ±7%
            price = round(price / 10000) * 10000
            tax_fee = 0 if rng.random() < 0.6 else round(price * 0.155 / 1000) * 1000
            ws.append([name, city, area, int(stars), float(rating), rt, price, tax_fee,
                       OBSERVED.isoformat(), stay, 2, "Mô phỏng", rng.choice(CANCEL), "",
                       "Dữ liệu mô phỏng - cuối tuần" if weekend else "Dữ liệu mô phỏng - ngày thường",
                       1])

for c in ws[1]:
    c.font = Font(bold=True, color="FFFFFF")
    c.fill = PatternFill("solid", fgColor="7F6000")
ws.freeze_panes = "B2"
for col, w in zip("ABCDEFGHIJKLMNOP", [36, 16, 14, 6, 7, 14, 12, 10, 13, 12, 7, 11, 28, 8, 30, 11]):
    ws.column_dimensions[col].width = w

info = wb.create_sheet("gia_dinh_mo_phong")
for line in [
    "DỮ LIỆU MÔ PHỎNG - KHÔNG PHẢI GIÁ THỰC TẾ", "",
    "Danh mục khách sạn, hạng sao, điểm đánh giá và giá cơ sở lấy từ src/frontend/src/data.js.",
    "Giá = giá cơ sở × hệ số loại phòng × hệ số cuối tuần (1,12) × nhiễu ngẫu nhiên ±7%, làm tròn 10.000 VND.",
    "Thuế/phí: 60% bản ghi đã gồm (0), còn lại cộng thêm 15,5% giá.",
    "Điều kiện hủy chọn ngẫu nhiên. Seed = 2026 nên chạy lại cho cùng kết quả.",
    "Không được trình bày các số liệu này như giá thu thập thực tế (Đề cương mục 3.3, 15).",
]:
    info.append([line])
info["A1"].font = Font(bold=True, size=13, color="C00000")
info.column_dimensions["A"].width = 110

OUT.parent.mkdir(exist_ok=True)
wb.save(OUT)
print(f"Đã sinh {ws.max_row - 1} dòng mô phỏng cho {len(hotels)} khách sạn -> {OUT}")
