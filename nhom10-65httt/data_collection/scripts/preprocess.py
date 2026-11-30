"""
Tiền xử lý dữ liệu giá phòng quan sát - Trịnh Thị Vân (nhom10-65httt)

Đọc:  raw/price_collection.xlsx            (dữ liệu thu thập thủ công), hoặc
      raw/price_collection_simulated.xlsx  (dữ liệu mô phỏng, isSimulated = 1)
Ghi:  processed/price_records.csv     dữ liệu sạch, đủ cột cho fact_price
      processed/import_prices.csv     4 cột hotel,roomType,price,date cho chức năng import của web
      processed/hotels.csv            danh mục khách sạn (dim_hotel)
      processed/cleaning_log.md       nhật ký xử lý

Chạy (tại thư mục data_collection):
    pip install pandas openpyxl
    python scripts/preprocess.py                  # tự chọn file thật nếu có giá, không thì file mô phỏng
    python scripts/preprocess.py simulated        # bắt buộc dùng file mô phỏng
"""
from pathlib import Path
import re
import sys
import pandas as pd

BASE = Path(__file__).resolve().parent.parent
REAL = BASE / "raw" / "price_collection.xlsx"
SIM = BASE / "raw" / "price_collection_simulated.xlsx"
OUT = BASE / "processed"
OUT.mkdir(exist_ok=True)

REQUIRED = ["hotel", "roomType", "price", "stayDate"]
DUP_KEY = ["hotel", "roomType", "stayDate", "observedDate", "channel", "price"]
log = []


def step(msg, before, after):
    log.append(f"| {msg} | {before} | {after} | {before - after} |")


def to_int_money(v):
    """'7.500.000 đ' / '7,500,000' / 7500000.0 -> 7500000"""
    if pd.isna(v):
        return pd.NA
    s = re.sub(r"[^\d]", "", str(v).split(".0")[0] if isinstance(v, float) else str(v))
    return int(s) if s else pd.NA


def to_iso_date(v):
    if pd.isna(v) or str(v).strip() == "":
        return pd.NA
    d = pd.to_datetime(str(v).strip(), dayfirst=not re.match(r"^\d{4}-", str(v).strip()), errors="coerce")
    return d.strftime("%Y-%m-%d") if pd.notna(d) else pd.NA


def has_prices(path):
    return path.exists() and pd.read_excel(path, sheet_name="price_collection", dtype=str)["price"].notna().any()

RAW = SIM if (len(sys.argv) > 1 and sys.argv[1] == "simulated") or not has_prices(REAL) else REAL
df = pd.read_excel(RAW, sheet_name="price_collection", dtype=str)
if "isSimulated" not in df.columns:
    df["isSimulated"] = "0"
n0 = len(df)

# 1. Chuẩn hóa text: bỏ khoảng trắng thừa
for c in df.columns:
    df[c] = df[c].astype("string").str.strip().str.replace(r"\s+", " ", regex=True)

# 2. Bỏ dòng chưa thu thập / thiếu trường bắt buộc
df = df.dropna(subset=REQUIRED)
step("Bỏ dòng thiếu hotel/roomType/price/stayDate", n0, len(df))

# 3. Chuẩn hóa kiểu dữ liệu
df["price"] = df["price"].map(to_int_money).astype("Int64")
df["taxFee"] = df["taxFee"].map(to_int_money).fillna(0).astype("Int64")
df["stars"] = pd.to_numeric(df["stars"], errors="coerce").astype("Int64")
df["rating"] = pd.to_numeric(df["rating"].str.replace(",", "."), errors="coerce")
df.loc[df["rating"] > 5, "rating"] = df["rating"] / 2          # nếu lỡ ghi thang 10
df["guests"] = pd.to_numeric(df["guests"], errors="coerce").fillna(2).astype("Int64")
for c in ["observedDate", "stayDate"]:
    df[c] = df[c].map(to_iso_date)

n = len(df)
df = df.dropna(subset=["price", "stayDate"])
df = df[df["price"] > 0]
step("Bỏ dòng giá hoặc ngày lưu trú không hợp lệ", n, len(df))

# 4. Loại trùng lặp
n = len(df)
df = df.drop_duplicates(subset=DUP_KEY)
step("Loại bản ghi trùng", n, len(df))

# 5. Đánh dấu giá bất thường (IQR theo từng khách sạn) - giữ lại, chỉ gắn cờ
df["totalPrice"] = df["price"] + df["taxFee"]
def flag(g):
    if len(g) < 4:
        return pd.Series(False, index=g.index)
    q1, q3 = g.quantile(0.25), g.quantile(0.75)
    iqr = q3 - q1
    return (g < q1 - 1.5 * iqr) | (g > q3 + 1.5 * iqr)
df["isOutlier"] = df.groupby("hotel")["totalPrice"].transform(flag)
n_out = int(df["isOutlier"].sum())

# 6. Thuộc tính bổ sung
sd = pd.to_datetime(df["stayDate"])
df["isWeekend"] = sd.dt.dayofweek.isin([4, 5]).astype(int)  # đêm thứ Sáu, thứ Bảy
df["isSimulated"] = pd.to_numeric(df["isSimulated"], errors="coerce").fillna(0).astype(int)
df["source"] = df["channel"].where(df["isSimulated"] == 0, "Dữ liệu mô phỏng")

# 7. Xuất
cols = ["hotel", "city", "area", "stars", "rating", "roomType", "price", "taxFee", "totalPrice",
        "observedDate", "stayDate", "isWeekend", "guests", "channel", "cancellation",
        "isOutlier", "isSimulated", "source", "url", "note"]
df[cols].to_csv(OUT / "price_records.csv", index=False, encoding="utf-8-sig")
df.rename(columns={"stayDate": "date"})[["hotel", "roomType", "price", "date", "source"]] \
  .to_csv(OUT / "import_prices.csv", index=False, encoding="utf-8-sig")

hotels = (df.groupby("hotel", sort=False)
            .agg(city=("city", "first"), area=("area", "first"), stars=("stars", "first"),
                 rating=("rating", "median"), roomTypes=("roomType", lambda s: "|".join(sorted(s.unique()))),
                 minPrice=("price", "min"), medianPrice=("price", "median"), records=("price", "size"))
            .reset_index())
hotels.insert(0, "id", range(1, len(hotels) + 1))
hotels.to_csv(OUT / "hotels.csv", index=False, encoding="utf-8-sig")

with open(OUT / "cleaning_log.md", "w", encoding="utf-8") as f:
    f.write("# Nhật ký tiền xử lý dữ liệu\n\n")
    f.write(f"- Tệp nguồn: `raw/{RAW.name}`\n- Số dòng ban đầu: {n0}\n- Số dòng sạch: {len(df)}\n")
    n_sim = int(df["isSimulated"].sum())
    f.write(f"- Số dòng mô phỏng (isSimulated = 1): {n_sim} / {len(df)}\n")
    if n_sim:
        f.write("- **Lưu ý:** dữ liệu mô phỏng, không phải giá thu thập thực tế (Đề cương mục 3.3).\n")
    f.write(f"- Số khách sạn có dữ liệu: {len(hotels)}\n- Số dòng gắn cờ giá bất thường (IQR): {n_out}\n\n")
    f.write("| Bước | Trước | Sau | Loại bỏ |\n| :--- | :-: | :-: | :-: |\n")
    f.write("\n".join(log) + "\n")

print(f"Xong: {n0} dòng thô -> {len(df)} dòng sạch, {len(hotels)} khách sạn, {n_out} dòng bất thường.")
print(f"Kết quả trong: {OUT}")
