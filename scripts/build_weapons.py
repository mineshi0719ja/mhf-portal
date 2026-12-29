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
    cmap = {"r": 0, "o": 1, "y": 2, "g": 3, "b": 4, "w": 5, "p": 6, "c": 7, "s": 7, "sky": 7, "cyan": 7, "lblue": 7}
    g = [0]*8
    # 1. class内の色とs[0-9]
    for m in re.finditer(r"class=[\"\']([^\"\']*)[\"\']", ul_html, re.IGNORECASE):
        cls_str = m.group(1)
        # クラス文字列には "p s32" のように色文字(r,o,y,g,b,w,p,s) と数値(s32)が含まれる
        # スペース区切りの各トークンまたは独立した文字をチェックする
        parts = cls_str.split()
        color_found = None
        val_found = 0
        for p in parts:
            m_col = re.match(r"^(r|o|y|g|b|w|p|c|s|sky|cyan|lblue)$", p, re.IGNORECASE)
            if m_col:
                color_found = m_col.group(1).lower()
            m_sz = re.match(r"^s([0-9]+)$", p, re.IGNORECASE)
            if m_sz:
                val_found = int(m_sz.group(1))
        
        # フォールバック正規表現
        if not color_found:
            m_color = re.search(r"\b(r|o|y|g|b|w|p|c|s|sky|cyan|lblue)\b", cls_str, re.IGNORECASE)
            if m_color:
                color_found = m_color.group(1).lower()
        if not val_found:
            m_val = re.search(r"\bs([0-9]+)\b", cls_str, re.IGNORECASE)
            if m_val:
                val_found = int(m_val.group(1))

        if color_found and val_found > 0:
            idx = cmap.get(color_found, -1)
            if 0 <= idx < 8:
                g[idx] = val_found

    if sum(g) == 0:
        for m in re.finditer(r"(r|o|y|g|b|w|p|c|s|sky|cyan|lblue).*?s([0-9]+)", ul_html, re.IGNORECASE):
            c_key = m.group(1).lower()
            idx = cmap.get(c_key, -1)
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
    {"path": "buki/katate_s.htm", "type": "片手剣", "table_id": "ken"},
    # 双剣
    {"path": "buki/souken.htm", "type": "双剣", "table_id": "souso"},
    {"path": "buki/souken_g.htm", "type": "双剣", "table_id": "souso"},
    {"path": "buki/souken_s.htm", "type": "双剣", "table_id": "souso"},
    # 大剣
    {"path": "buki/taiken.htm", "type": "大剣", "table_id": "daken"},
    {"path": "buki/taiken_g.htm", "type": "大剣", "table_id": "daken"},
    {"path": "buki/taiken_s.htm", "type": "大剣", "table_id": "daken"},
    # 太刀
    {"path": "buki/tachi.htm", "type": "太刀", "table_id": "tachi"},
    {"path": "buki/tachi_g.htm", "type": "太刀", "table_id": "tachi"},
    {"path": "buki/tachi_s.htm", "type": "太刀", "table_id": "tachi"},
    # ハンマー
    {"path": "buki/hammer.htm", "type": "ハンマー", "table_id": "hammer"},
    {"path": "buki/hammer_g.htm", "type": "ハンマー", "table_id": "hammer"},
    {"path": "buki/hammer_s.htm", "type": "ハンマー", "table_id": "hammer"},
    # 狩猟笛
    {"path": "buki/horn.htm", "type": "狩猟笛", "table_id": "ken"},
    {"path": "buki/horn_g.htm", "type": "狩猟笛", "table_id": "ken"},
    {"path": "buki/horn_s.htm", "type": "狩猟笛", "table_id": "ken"},
    # ランス
    {"path": "buki/lance.htm", "type": "ランス", "table_id": "lance"},
    {"path": "buki/lance_g.htm", "type": "ランス", "table_id": "lance"},
    {"path": "buki/lance_s.htm", "type": "ランス", "table_id": "lance"},
    # ガンランス
    {"path": "buki/gunlance.htm", "type": "ガンランス", "table_id": "glance"},
    {"path": "buki/gunlance_g.htm", "type": "ガンランス", "table_id": "glance"},
    {"path": "buki/gunlance_s.htm", "type": "ガンランス", "table_id": "glance"},
    # スラッシュアックスF
    {"path": "buki/slaxe.htm", "type": "スラッシュアックスF", "table_id": "slash"},
    {"path": "buki/slaxe_g.htm", "type": "スラッシュアックスF", "table_id": "slash"},
    {"path": "buki/slaxe_s.htm", "type": "スラッシュアックスF", "table_id": "slash"},
    # 穿龍棍
    {"path": "buki/tonfa.htm", "type": "穿龍棍", "table_id": "senryu"},
    {"path": "buki/tonfa_g.htm", "type": "穿龍棍", "table_id": "senryu"},
    {"path": "buki/tonfa_s.htm", "type": "穿龍棍", "table_id": "senryu"},
    # マグネットスパイク
    {"path": "buki/magspike.htm", "type": "マグネットスパイク", "table_id": "magspike"},
    {"path": "buki/magspike_g.htm", "type": "マグネットスパイク", "table_id": "magspike"},
    {"path": "buki/magspike_s.htm", "type": "マグネットスパイク", "table_id": "magspike"},
    # ライトボウガン
    {"path": "buki/right.htm", "type": "ライトボウガン", "table_id": "lbg"},
    {"path": "buki/right_g.htm", "type": "ライトボウガン", "table_id": "lbg"},
    {"path": "buki/right_s.htm", "type": "ライトボウガン", "table_id": "lbg"},
    # ヘビィボウガン
    {"path": "buki/heavy.htm", "type": "ヘビィボウガン", "table_id": "hbg"},
    {"path": "buki/heavy_g.htm", "type": "ヘビィボウガン", "table_id": "hbg"},
    {"path": "buki/heavy_s.htm", "type": "ヘビィボウガン", "table_id": "hbg"},
    # 弓
    {"path": "buki/yumi.htm", "type": "弓", "table_id": "yumi"},
    {"path": "buki/yumi_g.htm", "type": "弓", "table_id": "yumi"},
    {"path": "buki/yumi_s.htm", "type": "弓", "table_id": "yumi"},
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
    last_category = "通常武器"
    last_rank = "HR"
    last_base_name = ""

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
        
        m_a = re.search(r"<a[^>]*>(.*?)</a>", content0)
        raw_name = clean(m_a.group(1)) if m_a else clean(content0.split("<div>")[0])
        # 武器名から先頭・末尾の矢印 (→, ←) および各種武器種サフィックスを除去してクリーンにする
        cleaned_raw_name = re.sub(r'^[→←]+|[→←]+$', '', raw_name).strip()
        name = re.sub(r'\s*(?:準G級|G級技巧|G級進化|辿異進化|辿異|祈歌|遷悠|始種|烈種|覇種|天嵐|剛種|進化|G級|SP|HC)武器$|\s*親方印$', '', cleaned_raw_name).strip()
        paths = []
        for am in re.finditer(r"href=\"([^\"]+)\"[^>]*>(.*?)</a>", content0):
            p_text = clean(am.group(2))
            p_text_cleaned = re.sub(r'\s*(?:準G級|G級技巧|G級進化|辿異進化|辿異|祈歌|遷悠|始種|烈種|覇種|天嵐|剛種|進化|G級|SP|HC)武器$|\s*親方印$', '', p_text).strip()
            paths.append({"href": am.group(1), "text": p_text_cleaned})

        rarity_raw = clean(tds[1][1])
        m_rarity = re.search(r"(\d+)", rarity_raw)
        rarity = int(m_rarity.group(1)) if m_rarity else 1
        if rarity >= 100:
            rarity -= 100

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
        m_at = re.search(r"(\d+)\s*([-\d]+)%", t2_content)
        if m_at:
            attack = int(m_at.group(1))
            affinity = int(m_at.group(2))
        else:
            m_at2 = re.search(r"(\d+)", t2_content)
            if m_at2:
                attack = int(m_at2.group(1))
        
        elements = []
        for m_elem in re.finditer(r"([火水雷氷龍要天光麻痺睡眠毒爆破闇黒紅魔奏炎風雷極天翔熾凍黒焔灼零皇鳴響]+)\s*(\d+)", t2_content):
            elem_str = f"{m_elem.group(1)} {m_elem.group(2)}"
            if elem_str not in elements:
                elements.append(elem_str)
        element = ", ".join(elements) if elements else ""

        lines = [clean(x) for x in t2_content.split("<br>") if clean(x)]
        for l in lines:
            m_def = re.search(r"防御\s*([-\+\d]+)", l)
            if m_def:
                defense = int(m_def.group(1))
            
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
        shell_type = ""
        m_shell = re.search(r'(通常型|放射型|拡散型)[^<]*砲撃LV\d+', tr)
        if m_shell:
            shell_type = m_shell.group(0)
        else:
            for l in lines:
                m_sh2 = re.search(r'(normal|通常型|放射型|拡散型)[^<]*砲撃LV\d+', l)
                if m_sh2:
                    shell_type = m_sh2.group(0)
                    break
            if not shell_type:
                for l in lines:
                    if "砲撃" in l:
                        shell_type = l
                        break

        t3_content = tds[3][1] if len(tds) > 3 else ""
        notes = []
        if w_type == "狩猟笛":
            color_map = {'fw': '白', 'fs': '紫', 'fr': '赤', 'fb': '青', 'fg': '緑', 'fy': '黄', 'fc': '水', 'fp': '紫', 'fa': '水', 'fsk': '空'}
            spans = re.findall(r'<span[^>]*class=([a-z]+)[^>]*>(.*?)</span>', t3_content)
            notes = [color_map.get(s[0], s[0]) for s in spans]
            notes = ['紫' if n == '桃' else n for n in notes]
            if not notes:
                # Fallback if spans are in melodyInfo or elsewhere
                pass
        if melody_info:
            melody_info = melody_info.replace("桃", "紫")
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

        # ビン種の抽出 (スラッシュアックスF等)
        if not bottle_info:
            m_bottle = re.search(r'<small>(.*?ビン)</small>', t3_content)
            if m_bottle:
                bottle_info = clean(m_bottle.group(1))
            else:
                for l in lines:
                    if "ビン" in l:
                        bottle_info = l
                        break
        
        special_skill = ""
        m_spec = re.search(r"<q>([^<]+)</q>", t3_content)
        if m_spec:
            special_skill = m_spec.group(1)
        else:
            m_spec2 = re.search(r"(?:≪辿異[^＞]*≫|≪始種[^＞]*≫)", t3_content + " " + tds[0][1])
            if m_spec2:
                special_skill = m_spec2.group(0)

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

        zenith_skill = special_skill if ("辿異" in special_skill or "≪辿異" in special_skill) else ""

        # カテゴリ (category) と 辿異スキル (zenithSkill) の判定
        full_row_text = tr + " " + description + " " + rank + " " + special_skill
        base_name = re.sub(r'Lv\d+', '', name).strip()
        
        # descriptionに "≪G級技巧≫" が含まれる武器（および同系統の Lv1〜Lv50）を必ず "category": "G級技巧武器" として確定させ、"G級武器" に上書きされないようにする
        if "≪G級技巧≫" in description or "G級技巧" in full_row_text or "Ｇ級技巧" in full_row_text:
            category = "G級技巧武器"
        else:
            is_evolution_system = any(kw in name or kw in full_row_text for kw in ['大蛇ノ', '巨蟹', '獅子王', '闇崩護', '宝冷', '宝焔', '骸ノ怨', '真大蛇', '極大蛇', '真巨蟹', '極巨蟹', '真獅子王', '極獅子王', '真闇崩護', '極闇崩護', '真宝冷', '極宝冷', '真宝焔', '極宝焔', '真骸ノ怨', '極骸ノ怨', '【燦然】', '【絢爛】', '【煌然】', '【玲瓏】']) or "進化武器" in full_row_text or "G級進化" in full_row_text or "Ｇ級進化" in full_row_text or "辿異進化" in full_row_text

            category = "通常武器"
            if "辿異進化" in full_row_text or (is_evolution_system and zenith_skill):
                category = "辿異進化武器"
            elif "≪辿異" in full_row_text or ("辿異" in full_row_text and rank.startswith("GR") and rank != "GR" and any(str(n) in rank for n in ["200", "300", "400", "500", "600", "800"])):
                category = "辿異武器"
            elif "遷悠" in full_row_text:
                category = "遷悠武器"
            elif "始種" in full_row_text:
                category = "始種武器"
            elif "烈種" in full_row_text:
                category = "烈種武器"
            elif "覇種" in full_row_text:
                category = "覇種武器"
            elif "天嵐" in full_row_text:
                category = "天嵐武器"
            elif "剛種" in full_row_text:
                category = "剛種武器"
            elif "祈歌" in full_row_text:
                category = "祈歌武器"
            elif is_evolution_system:
                if rank.startswith("HR") or rank.startswith("SR"):
                    category = "進化武器"
                else:
                    category = "G級進化武器"
            elif "G級" in full_row_text or "Ｇ級" in full_row_text or rarity >= 10 or rank.startswith("GR") or rank == "GR":
                category = "G級武器"
            else:
                # 同一系統/ベース名が続いている場合やLv派生の場合、親のカテゴリを継承
                if last_base_name and (base_name == last_base_name or base_name.startswith(last_base_name) or last_base_name.startswith(base_name)):
                    category = last_category

        # rankによる厳密なガード: rank が HR または SR で始まる場合（GRではない場合）、G級武器やG級技巧武器にしない
        if rank.startswith("HR") or rank.startswith("SR"):
            if category in ["G級武器", "G級技巧武器", "辿異武器", "辿異進化武器", "遷悠武器", "G級進化武器"]:
                category = "通常武器"

        # G級武器ファイル (_g.htm) 由来で特殊カテゴリに該当しないものはG級武器とし、rankがHR等の場合はGRに補正する
        if "_g.htm" in rel_path:
            special_categories = [
                "辿異武器", "辿異進化武器", "G級進化武器", "進化武器", 
                "G級技巧武器", "祈歌武器", "遷悠武器", "始種武器", 
                "烈種武器", "覇種武器", "天嵐武器", "剛種武器"
            ]
            if category not in special_categories:
                category = "G級武器"
                if not rank or rank.startswith("HR") or rank.startswith("SR") or rank in ["下位", "上位"]:
                    rank = "GR"

        # 特殊カテゴリに該当せず、rankがGRで始まるレコードはすべてG級武器とする
        special_categories = [
            "辿異武器", "辿異進化武器", "G級進化武器", "進化武器", 
            "G級技巧武器", "祈歌武器", "遷悠武器", "始種武器", 
            "烈種武器", "覇種武器", "天嵐武器", "剛種武器"
        ]
        if category not in special_categories and rank.startswith("GR"):
            category = "G級武器"

        # ランク (rank) の継承・補正
        if not rank or rank == "HR" or rank == "下位" or rank == "上位":
            if category in ["G級武器", "辿異武器", "辿異進化武器", "遷悠武器", "G級進化武器", "G級技巧武器"] or rarity >= 10 or last_rank.startswith("GR"):
                if category == "遷悠武器":
                    rank = "GR100"
                elif last_rank and last_rank.startswith("GR"):
                    rank = last_rank
                else:
                    rank = "GR"
        
        # 状態の更新
        if base_name:
            if last_base_name and (base_name == last_base_name or base_name.startswith(last_base_name) or last_base_name.startswith(base_name)):
                if category == "通常武器" and last_category != "通常武器":
                    category = last_category
                if (not rank or rank == "HR") and (last_rank.startswith("GR") or category in ["G級武器", "G級技巧武器"]):
                    rank = last_rank if last_rank.startswith("GR") else "GR"
            else:
                last_base_name = base_name
            
            last_category = category
            if rank and rank != "HR":
                last_rank = rank

        if name:
            name = re.sub(r'\s*(?:準G級|G級技巧|G級進化|辿異進化|辿異|祈歌|遷悠|始種|烈種|覇種|天嵐|剛種|進化|G級|SP|HC)武器$|\s*親方印$', '', name).strip()
        for p in paths:
            if "text" in p:
                p["text"] = re.sub(r'\s*(?:準G級|G級技巧|G級進化|辿異進化|辿異|祈歌|遷悠|始種|烈種|覇種|天嵐|剛種|進化|G級|SP|HC)武器$|\s*親方印$', '', p["text"]).strip()

        if name:
            weapon_obj = {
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
                "category": category,
                "zenithSkill": zenith_skill,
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
            }
            if w_type == "狩猟笛":
                weapon_obj["notes"] = notes
            all_weapons.append(weapon_obj)
            count_type += 1

    print(f"  -> {w_type}: {count_type} 件抽出")





print(f"\n全14武器種の総抽出件数: {len(all_weapons)} 件")

# すべてのカテゴリ判定・継承処理が終わった一番最後（json.dumpの直前）でG級技巧武器を最終確定
g_kikou_bases = set()
for w in all_weapons:
    desc = w.get("description", "")
    if "≪G級技巧≫" in desc or "≪Ｇ級技巧≫" in desc or "G級技巧" in desc or "Ｇ級技巧" in desc:
        base_name = re.sub(r'Lv\d+', '', w['name']).strip()
        g_kikou_bases.add((w['weaponType'], base_name))

for w in all_weapons:
    desc = w.get("description", "")
    base_name = re.sub(r'Lv\d+', '', w['name']).strip()
    if "≪G級技巧≫" in desc or "≪Ｇ級技巧≫" in desc or "G級技巧" in desc or "Ｇ級技巧" in desc or (w['weaponType'], base_name) in g_kikou_bases:
        w["category"] = "G級技巧武器"

os.makedirs("src/data", exist_ok=True)
output_path = "src/data/weapons.json"

# 狩猟笛データ内の "桃" を "紫" に置換
for w in all_weapons:
    if w.get("weaponType") == "狩猟笛":
        if w.get("melodyInfo"):
            w["melodyInfo"] = w["melodyInfo"].replace("桃", "紫")
        if w.get("notes"):
            w["notes"] = ['紫' if n == '桃' else n for n in w["notes"]]
        if w.get("description"):
            w["description"] = w["description"].replace("桃", "紫")

with open(output_path, "w", encoding="utf-8") as f:
    json.dump(all_weapons, f, ensure_ascii=False, indent=2)

test_path = "src/data/weapons_test.json"
if os.path.exists(test_path):
    os.remove(test_path)
    print(f"テスト用ファイル {test_path} を削除しました。")

print(f"{output_path} に全武器データを出力しました。")
