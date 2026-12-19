import urllib.request
import ssl
import json
import re
import os

ctx = ssl._create_unverified_context()

def fetch_js_obj(rel_path):
    url = f"https://ferias.life.coocan.jp/{rel_path}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx) as res:
        text = res.read().decode("cp932", errors="ignore")
    m = re.search(r'return\s*(\{.*\})\s*;?\s*\}', text, re.DOTALL)
    if not m:
        raise RuntimeError(f"{rel_path} のパースに失敗しました")
    raw = m.group(1)
    raw = re.sub(r'([\{\,]\s*)([A-Za-z0-9_]+)\s*:', r'\1"\2":', raw)
    return json.loads(raw)

print("sai_sozai.js 取得開始...")
sai_obj = fetch_js_obj("sozai/sai_sozai.js")
print("sai_sozai.js 取得完了:", list(sai_obj.keys()))

saisyu_names = [
    "汎用", "密林", "砂漠", "沼地", "雪山", "火山", "森丘", "塔", "樹海", "迎撃拠点",
    "砦", "城", "決戦場", "闘技演習", "峡谷", "絶島", "高地", "潮島", "極海", "花畑",
    "白湖", "彩の滝", "竹林奥部"
]

saisyu_ids = [
    "", "mitu", "saba", "numa", "yuki", "kaza", "mori", "tou", "zyu", "def",
    "toride", "siro", "kessen", "tougi", "kyou", "sima", "kou", "shio", "kyoku", "hana",
    "bya", "sai"
]

field_maps = {}

os.makedirs("public/maps", exist_ok=True)
os.makedirs("src/data", exist_ok=True)

for rank_key in sai_obj:
    rank_data = sai_obj[rank_key]
    for item_id in rank_data:
        val_str = rank_data[item_id]
        if not val_str:
            continue
        seasons = ["温暖期", "繁殖期", "寒冷期"]
        parts = val_str.split("^")
        for s_idx, part in enumerate(parts):
            if not part:
                continue
            season = seasons[s_idx] if s_idx < 3 else ""
            for entry in part.split(","):
                w = entry.split("|")
                if len(w) < 4:
                    continue
                loc_idx = int(w[0]) if w[0].isdigit() else 0
                loc_name = saisyu_names[loc_idx] if loc_idx < len(saisyu_names) else ""
                file_id = saisyu_ids[loc_idx] if loc_idx < len(saisyu_ids) else ""
                area = w[1]
                
                if file_id and area:
                    # 個別エリアマップ画像: {file_id}-{area}.png (例: saba-9.png, mitu-bc.png)
                    local_img_file = f"public/maps/{file_id}-{area}.png"
                    if not os.path.exists(local_img_file) or os.path.getsize(local_img_file) < 1000:
                        for ext in ['.png', '.jpg', '.gif']:
                            img_url = f"https://ferias.life.coocan.jp/img/saisyu/{file_id}-{area}{ext}"
                            try:
                                req = urllib.request.Request(img_url, headers={"User-Agent": "Mozilla/5.0"})
                                with urllib.request.urlopen(req, context=ctx) as res:
                                    img_data = res.read()
                                    if len(img_data) > 100:
                                        with open(local_img_file, "wb") as f_out:
                                            f_out.write(img_data)
                                        break
                            except Exception:
                                pass

                for code, time_label in [("h", "昼"), ("y", "夜")]:
                    if code in w[3]:
                        for seas in ["温暖期", "繁殖期", "寒冷期"]:
                            k = f"{loc_name} エリア{area} ({seas}・{time_label})"
                            img_path = f"/maps/{file_id}-{area}.png" if (file_id and area) else ""
                            field_maps[k] = {
                                "field": loc_name,
                                "area": area,
                                "season": seas,
                                "time": time_label,
                                "image": img_path,
                                "fileId": file_id
                            }

with open("src/data/fieldMaps.json", "w", encoding="utf-8") as f:
    json.dump(field_maps, f, ensure_ascii=False, indent=2)

print(f"fieldMaps.json 生成完了: {len(field_maps)} 件のエントリ")



