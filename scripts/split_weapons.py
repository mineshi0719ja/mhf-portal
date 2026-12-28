import json
import os

weapon_type_keys = {
    '片手剣': 'katate',
    '双剣': 'souken',
    '大剣': 'taiken',
    '太刀': 'tachi',
    'ハンマー': 'hammer',
    '狩猟笛': 'horn',
    'ランス': 'lance',
    'ガンランス': 'gunlance',
    'スラッシュアックスF': 'slaxe',
    '穿龍棍': 'tonfa',
    'マグネットスパイク': 'magspike',
    'ライトボウガン': 'right',
    'ヘビィボウガン': 'heavy',
    '弓': 'yumi',
}

input_path = "src/data/weapons.json"
if not os.path.exists(input_path):
    print(f"Error: {input_path} が存在しません。先に build_weapons.py を実行してください。")
    exit(1)

with open(input_path, "r", encoding="utf-8") as f:
    all_weapons = json.load(f)

print(f"総武器データ数: {len(all_weapons)} 件")

output_dir = "public/data/weapons"
os.makedirs(output_dir, exist_ok=True)

meta = {}
grouped = {k: [] for k in weapon_type_keys.keys()}

for w in all_weapons:
    w_type = w.get("weaponType")
    if w_type in grouped:
        grouped[w_type].append(w)
    else:
        print(f"警告: 未知の武器種 '{w_type}' (武器名: {w.get('name')})")

for w_type, key in weapon_type_keys.items():
    weapons_list = grouped[w_type]
    file_path = os.path.join(output_dir, f"{key}.json")
    with open(file_path, "w", encoding="utf-8") as wf:
        json.dump(weapons_list, wf, ensure_ascii=False, separators=(',', ':'))
    meta[w_type] = {
        "key": key,
        "filename": f"{key}.json",
        "count": len(weapons_list)
    }
    print(f"[{w_type}] -> {file_path} ({len(weapons_list)} 件)")

meta_path = os.path.join(output_dir, "meta.json")
with open(meta_path, "w", encoding="utf-8") as mf:
    json.dump(meta, mf, ensure_ascii=False, indent=2)

print(f"メタデータを出力しました: {meta_path}")
print("分割処理が完了しました。")
