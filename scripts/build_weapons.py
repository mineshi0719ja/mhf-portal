import urllib.request
import urllib.parse
import ssl
import json
import re
import os

ctx = ssl._create_unverified_context()
host = "ferias.life.coocan.jp"
base_url = f"https://{host}/"

def fetch_text(rel_path):
    url = urllib.parse.urljoin(base_url, rel_path)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx) as res:
        return res.read().decode("cp932", errors="ignore")

def clean(s):
    if not isinstance(s, str): return ""
    s = re.sub(r"<[^>]+>", "", s)
    return s.replace("&nbsp;", " ").strip()



def parse_sharpness_ul(ul_html):
    cmap = {"r": 0, "o": 1, "y": 2, "g": 3, "b": 4, "p": 5, "c": 6, "s": 7}
    g = [0]*8
    for m in re.finditer(r"class=[\"\']?([a-z]+)[\"\']?\s+s([0-9]+)", ul_html):
        idx = cmap.get(m.group(1), -1)
        if 0 <= idx < 8:
            g[idx] = int(m.group(2))
    return g

def parse_mats(html_str):
    mats = []
    for m in re.finditer(r"href=\"([^\"]*sozai\.htm\?([0-9A-Fa-f]{4}))\"[^>]*>(.*?)</a>(?:&nbsp;)?(?:x(\d+)?)?", html_str, re.DOTALL):
        mats.append({
            "id": m.group(2).upper(),
            "name": clean(m.group(3)),
            "quantity": int(m.group(4)) if m.group(4) else 1
        })
    if not mats and "x" in html_str:
        for m in re.finditer(r"class=k[^>]*>(.*?)</a>(?:&nbsp;)?(?:x(\d+)?)?", html_str, re.DOTALL):
            mats.append({
                "id": "",
                "name": clean(m.group(1)),
                "quantity": int(m.group(2)) if m.group(2) else 1
            })
    return mats
WEAPON_CONFIGS = [
    # 片手剣
    {"path": "buki/katate.htm", "type": "片手剣", "table_id": "ken"},
    {"path": "buki/katate_g.htm", "type": "片手剣", "table_id": "ken"},
    # 双剣
    {"path": "buki/souken.htm", "type": "双剣", "table_id": "souso"},
    {"path": "buki/souken_g.htm", "type": "双剣", "table_id": "souso"},
    # 大剣
    {"path": "buki/taiken.htm", "type": "大剣", "table_id": "daken"},
    {"path": "buki/taiken_g.htm", "type": "大剣", "table_id": "daken"},
    # 太刀
    {"path": "buki/tachi.htm", "type": "太刀", "table_id": "tachi"},
    {"path": "buki/tachi_g.htm", "type": "太刀", "table_id": "tachi"},
    # ハンマー
    {"path": "buki/hammer.htm", "type": "ハンマー", "table_id": "hammer"},
    {"path": "buki/hammer_g.htm", "type": "ハンマー", "table_id": "hammer"},
    # 狩猟笛
    {"path": "buki/horn.htm", "type": "狩猟笛", "table_id": "fue"},
    {"path": "buki/horn_g.htm", "type": "狩猟笛", "table_id": "fue"},
    # ランス
    {"path": "buki/lance.htm", "type": "ランス", "table_id": "lance"},
    {"path": "buki/lance_g.htm", "type": "ランス", "table_id": "lance"},
    # ガンランス
    {"path": "buki/gunlance.htm", "type": "ガンランス", "table_id": "glance"},
    {"path": "buki/gunlance_g.htm", "type": "ガンランス", "table_id": "glance"},
    # スラッシュアックスF
    {"path": "buki/slaxe.htm", "type": "スラッシュアックスF", "table_id": "slash"},
    {"path": "buki/slaxe_g.htm", "type": "スラッシュアックスF", "table_id": "slash"},
    # 穿龍棍
    {"path": "buki/tonfa.htm", "type": "穿龍棍", "table_id": "senryu"},
    {"path": "buki/tonfa_g.htm", "type": "穿龍棍", "table_id": "senryu"},
    # マグネットスパイク
    {"path": "buki/magspike.htm", "type": "マグネットスパイク", "table_id": "magspike"},
    {"path": "buki/magspike_g.htm", "type": "マグネットスパイク", "table_id": "magspike"},
    # ライトボウガン
    {"path": "buki/right.htm", "type": "ライトボウガン", "table_id": "lbg"},
    {"path": "buki/right_g.htm", "type": "ライトボウガン", "table_id": "lbg"},
    # ヘビィボウガン
    {"path": "buki/heavy.htm", "type": "ヘビィボウガン", "table_id": "hbg"},
    {"path": "buki/heavy_g.htm", "type": "ヘビィボウガン", "table_id": "hbg"},
    # 弓
    {"path": "buki/yumi.htm", "type": "弓", "table_id": "yumi"},
    {"path": "buki/yumi_g.htm", "type": "弓", "table_id": "yumi"},
]

all_weapons = []
for cfg in WEAPON_CONFIGS:
    rel_path = cfg["path"]
    w_type = cfg["type"]
    t_id = cfg["table_id"]
    print(f"{w_type} ({rel_path}) のデータを取得中...")
    try:
        html_text = fetch_text(rel_path)
    except Exception as e:
        print(f"  取得エラー {rel_path}: {e}")
        continue

    table_match = re.search(rf'<table[^>]*id={t_id}[^>]*>(.*?)</table>', html_text, re.DOTALL)
    if not table_match:
        table_match = re.search(r'<table[^>]*id=[a-z0-9]+[^>]*>(.*?)</table>', html_text, re.DOTALL)
    
    if not table_match:
        print(f"  警告: テーブルが見つかりませんでした ({w_type})")
        continue

    tbody = table_match.group(1)
    trs = re.findall(r'<tr[^>]*>(.*?)</tr>', tbody, re.DOTALL)
    
    count_type = 0
    for tr in trs:
        tds = re.findall(r'<td([^>]*)>(.*?)</td>', tr, re.DOTALL)
        if len(tds) < 8:
            continue
        
        attr0, content0 = tds[0]
        m_id = re.search(r"id=([l0-9A-Fa-f]+)", attr0)
        wid = m_id.group(1) if m_id else ""
        if not wid:
            m_id2 = re.search(r"id=([l0-9A-Fa-f]+)", content0)
            if m_id2: wid = m_id2.group(1)
        
        name = clean(content0.split("<div>")[0])
        paths = []
        for am in re.finditer(r"href=\"([^\"]+)\"[^>]*>(.*?)</a>", content0):
            paths.append({"href": am.group(1), "text": clean(am.group(2))})

        rarity = int(re.sub(r"\D", "", tds[1][1]) or 1)

        t2_content = tds[2][1]
        attack, affinity, defense = 0, 0, 0
        element = ""
        ammo_info = ""
        reload_info = ""
        recoil_info = ""
        rapid_info = ""
        bottle_info = ""
        shot_type = ""
        melody_info = ""
        shell_type = ""

        m_at = re.search(r"(\d+)\s*([-\d]+)%", t2_content)
        if m_at:
            attack = int(m_at.group(1))
            affinity = int(m_at.group(2))
        else:
            m_at2 = re.search(r"(\d+)", t2_content)
            if m_at2:
                attack = int(m_at2.group(1))
        
        lines = [clean(x) for x in t2_content.split("<br>") if clean(x)]
        for l in lines:
            m_def = re.search(r"防御\s*([-\+\d]+)", l)
            if m_def:
                defense = int(m_def.group(1))
            m_elem = re.search(r"([火水雷氷龍要天光麻痺睡眠毒爆破闇黒紅魔奏炎風]+)\s*(\d+)", l)
            if m_elem and not element:
                element = f"{m_elem.group(1)} {m_elem.group(2)}"
            
            if "装填" in l or "通常" in l or "貫通" in l or "散弾" in l:
                if not ammo_info: ammo_info = l
            if "反動" in l:
                recoil_info = l
            if "リロード" in l:
                reload_info = l
            if "速射" in l:
                rapid_info = l
            if "ビン" in l:
                bottle_info = l
            if "連射" in l or "拡散" in l or "貫通" in l or "重射" in l:
                if not shot_type: shot_type = l
            if "音色" in l or "旋律" in l:
                melody_info = l
            if "砲撃" in l:
                shell_type = l

        t3_content = tds[3][1] if len(tds) > 3 else ""
        sharpness, sharpness_plus1 = [0]*8, [0]*8
        uls = re.findall(r"<ul[^>]*>.*?</ul>", t3_content, re.DOTALL)
        if len(uls) >= 1:
            sharpness = parse_sharpness_ul(uls[0])
        if len(uls) >= 2:
            sharpness_plus1 = parse_sharpness_ul(uls[1])
        
        reach = ""
        m_reach = re.search(r"リーチ[：:]\s*([^\s<]+)", t3_content)
        if m_reach:
            reach = m_reach.group(1)
        
        special_skill = ""
        m_spec = re.search(r"<q>([^<]+)</q>", t3_content)
        if m_spec:
            special_skill = m_spec.group(1)

        slots_idx = 4
        rank_idx = 5
        price_idx = 6
        craft_idx = 7
        up_idx = 8
        desc_idx = 9

        if len(tds) <= 9:
            slots_idx = len(tds) - 6
            rank_idx = len(tds) - 5
            price_idx = len(tds) - 4
            craft_idx = len(tds) - 3
            up_idx = len(tds) - 2
            desc_idx = len(tds) - 1

        slots = int(re.sub(r"\D", "", tds[min(slots_idx, len(tds)-1)][1]) or 0)
        rank = tds[min(rank_idx, len(tds)-1)][1].replace("\n", "").replace(" ", "").replace("<br>", "")
        price = int(re.sub(r"\D", "", tds[min(price_idx, len(tds)-1)][1]) or 0)
        craft_mats = parse_mats(tds[min(craft_idx, len(tds)-1)][1])
        upgrade_mats = parse_mats(tds[min(up_idx, len(tds)-1)][1])
        description = clean(tds[min(desc_idx, len(tds)-1)][1])

        if name:
            all_weapons.append({
                "id": wid,
                "name": name,
                "weaponType": w_type,
                "paths": paths,
                "rarity": rarity,
                "attack": attack,
                "affinity": affinity,
                "element": element,
                "defense": defense,
                "sharpness": sharpness,
                "sharpnessPlus1": sharpness_plus1,
                "slots": slots,
                "rank": rank,
                "price": price,
                "craftMaterials": craft_mats,
                "upgradeMaterials": upgrade_mats,
                "description": description,
                "reach": reach,
                "specialSkill": special_skill,
                "ammoInfo": ammo_info,
                "recoilInfo": recoil_info,
                "reloadInfo": reload_info,
                "rapidInfo": rapid_info,
                "bottleInfo": bottle_info,
                "shotType": shot_type,
                "melodyInfo": melody_info,
                "shellType": shell_type,
            })
            count_type += 1

    print(f"  -> {w_type}: {count_type} 件抽出")





print(f"\n全14武器種の総抽出件数: {len(all_weapons)} 件")
os.makedirs("src/data", exist_ok=True)
output_path = "src/data/weapons.json"
with open(output_path, "w", encoding="utf-8") as f:
    json.dump(all_weapons, f, ensure_ascii=False, indent=2)

test_path = "src/data/weapons_test.json"
if os.path.exists(test_path):
    os.remove(test_path)
    print(f"テスト用ファイル {test_path} を削除しました。")

print(f"{output_path} に全武器データを出力しました。")
