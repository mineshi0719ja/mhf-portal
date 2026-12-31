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
    s = re.sub(r'</?[a-zA-Z][^>]*>?|<[^>]*$', '', s)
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
    if not table_match and t_id in ["lbg", "hbg"]:
        table_match = re.search(r'<table[^>]*id=gun[^>]*>(.*?)</table>', html_text, re.DOTALL)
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
        
        # 武器名セル (content0) の行構成およびリンクに基づく汎用パース処理
        content0_cleaned_br = re.sub(r'<br\s*/?>', '\n', content0)
        # さらに、全角スペースなどで結合されている ← / → / ├ を含む部分も改行に置換する
        content0_cleaned_br = re.sub(r'[\u3000\s]+(?=[^\s]*(?:←|→|├))', '\n', content0_cleaned_br)
        lines_raw = content0_cleaned_br.split('\n')
        
        cell_lines = []
        for lr in lines_raw:
            cleaned_lr = clean(re.sub(r'</?[a-zA-Z][^>]*>?', '', lr))
            if cleaned_lr:
                cell_lines.append(cleaned_lr)
        
        raw_name = ""
        paths = []
        
        all_links = []
        for am in re.finditer(r"href=[\"']?([^\"'\s>]+)[\"']?[^>]*>(.*?)</a>", content0):
            p_text = clean(am.group(2))
            p_text_cleaned = re.sub(r'\s*(?:準G級|G級技巧|G級進化|辿異進化|辿異|祈歌|遷悠|始種|烈種|覇種|天嵐|剛種|進化|G級|SP|HC)武器$|\s*親方印$', '', p_text).strip()
            all_links.append({"href": am.group(1), "text": p_text, "cleaned_text": p_text_cleaned})

        # 1. 派生リンクの判定
        for am in all_links:
            text = am["text"]
            if text.startswith('→') or text.endswith('←') or '→' in text or '←' in text or '├' in text:
                if {"href": am["href"], "text": am["cleaned_text"]} not in paths:
                    paths.append({"href": am["href"], "text": am["cleaned_text"]})

        # 2. 主武器名の取得とレベル結合
        base_name = ""
        lv_str = ""

        for line in cell_lines:
            # Lv表記が末尾にある場合（例: "真大蛇ノ剣【玲瓏】←Lv1"）
            m_lv = re.search(r'(Lv\d+)$', line)
            if m_lv and ('←' in line or '→' in line or '├' in line):
                # Lv表記を切り出して保持
                lv_str = m_lv.group(1)
                line_without_lv = line[:m_lv.start()].strip()
                if line_without_lv:
                    paths.append({"href": "", "text": line_without_lv})
                continue

            if '←' in line or '→' in line or '├' in line:
                if not any(p["text"] == line for p in paths):
                    paths.append({"href": "", "text": line})
                continue
            
            if re.match(r'^Lv\d+$', line):
                lv_str = line
                continue
            
            if not base_name:
                base_name = line
            else:
                if not any(p["text"] == line for p in paths):
                    paths.append({"href": "", "text": line})

        if not base_name:
            for am in all_links:
                text = am["text"]
                if not ('←' in text or '→' in text or '├' in text):
                    base_name = am["cleaned_text"]
                    break

        if not base_name:
            base_name = clean(re.sub(r'</?[a-zA-Z][^>]*>?', '', content0))

        # レベル表記（Lv1, Lv2〜Lv100など）の結合
        if lv_str:
            raw_name = f"{base_name}{lv_str}"
        else:
            raw_name = base_name

        # 追加のリンクでpathsに入っていないものを追加
        for am in all_links:
            if am["cleaned_text"] != base_name and am["cleaned_text"] != raw_name:
                if not any(p["href"] == am["href"] and p["text"] == am["cleaned_text"] for p in paths):
                    paths.append({"href": am["href"], "text": am["cleaned_text"]})

        # 武器名（name）のクリーンアップ（Lv表記は削除せず保持する）
        cleaned_raw_name = re.sub(r'^[→←]+|[→←]+$', '', raw_name).strip()
        name = re.sub(r'\s*(?:準G級|G級技巧|G級進化|辿異進化|辿異|祈歌|遷悠|始種|烈種|覇種|天嵐|剛種|進化|G級|SP|HC)武器$|\s*親方印$', '', cleaned_raw_name).strip()

        rarity_raw = clean(tds[1][1])
        m_rarity = re.search(r"(\d+)", rarity_raw)
        rarity = int(m_rarity.group(1)) if m_rarity else 1
        if rarity >= 100:
            rarity -= 100

        t2_content = tds[2][1]
        reload, recoil, bullet_speed = "", "", ""
        ammo = {}
        rapid_fire = []

        if w_type in ["ライトボウガン", "ヘビィボウガン"]:
            t3_parts = [re.sub(r'<[^>]+>', '', x).strip() for x in tds[3][1].split('<br>')]
            if len(t3_parts) >= 1: reload = t3_parts[0]
            if len(t3_parts) >= 2: recoil = t3_parts[1]
            if len(t3_parts) >= 3: bullet_speed = t3_parts[2]

            t4_content = tds[4][1] if len(tds) > 4 else ""
            t4_content = re.sub(r'<q>.*?</q>', '', t4_content, flags=re.DOTALL)
            chunks = re.split(r'(?:<br\s*/?>|</li>\s*<li>|<li>|</li>)', t4_content)
            for ch in chunks:
                clean_ch = re.sub(r'<[^>]+>', '', ch).strip()
                if not clean_ch: continue
                m = re.search(r'([^：:]+)[：:]\s*(.+)', clean_ch)
                if m:
                    k = m.group(1).strip()
                    v = m.group(2).strip()
                    v = re.sub(r'速射.*$', '', v).strip()
                    ammo[k] = v

            # 龍酸弾などが説明文や対応弾にテキストとしてある場合のフォールバック（例：「強酸弾、龍酸弾に対応。」など）
            desc_text = clean(tds[min(desc_idx, len(tds)-1)][1]) if len(tds) > 0 else ""
            if w_type == "ライトボウガン":
                for sp in ("強酸弾", "龍酸弾"):
                    if sp in desc_text or sp in full_row_text:
                        ammo[sp] = "対応"
            elif w_type == "ヘビィボウガン":
                for sp in ("爆撃弾", "火爆撃弾", "水爆撃弾", "雷爆撃弾", "氷爆撃弾", "龍爆撃弾"):
                    if re.search(rf'(?<![火水雷氷龍]){sp}', desc_text) or re.search(rf'(?<![火水雷氷龍]){sp}', full_row_text):
                        ammo[sp] = "対応"

            for m_r in re.finditer(r'<i>(速射|超速射)[：:]\s*([^<]+)</i>', t4_content):
                mode, val = m_r.groups()
                for item in val.split('/'):
                    item = item.strip()
                    if item:
                        rapid_fire.append({"type": mode, "ammo": item})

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
        # 砲撃タイプの取得（通常・放射・拡散）
        s_type_match = re.search(r'(通常|放射|拡散)(?:型)?砲撃', tr)
        if not s_type_match:
            for l in lines:
                s_type_match = re.search(r'(normal|通常|放射|拡散)(?:型)?砲撃', l, re.IGNORECASE)
                if s_type_match:
                    break
        
        base_s_type = ""
        if s_type_match:
            raw_st = s_type_match.group(1)
            if raw_st.lower() == 'normal':
                base_s_type = '通常'
            else:
                base_s_type = raw_st

        # LV1〜LV9の厳密な抽出 (LV00, LV1E, LV20などは無視)
        m_shell = re.search(r'(?:通常|放射|拡散)(?:型)?砲撃[LlＬ][VvＶ]([1-9１-９])(?![0-9０-９A-Fa-f])', tr)
        if m_shell:
            lv_digit_raw = m_shell.group(1)
            trans_table = str.maketrans('１２３４５６７８９', '123456789')
            lv_digit = lv_digit_raw.translate(trans_table)
            if base_s_type:
                shell_type = f"{base_s_type}型砲撃LV{lv_digit}"
        else:
            for l in lines:
                m_sh2 = re.search(r'(?:normal|通常|放射|拡散)(?:型)?砲撃[LlＬ][VvＶ]([1-9１-９])(?![0-9０-９A-Fa-f])', l, re.IGNORECASE)
                if m_sh2:
                    lv_digit_raw = m_sh2.group(1)
                    trans_table = str.maketrans('１２３４５６７８９', '123456789')
                    lv_digit = lv_digit_raw.translate(trans_table)
                    if base_s_type:
                        shell_type = f"{base_s_type}型砲撃LV{lv_digit}"
                    break
            if not shell_type and base_s_type:
                # 砲撃記述はあるがLV1〜LV9が正確に含まれていない場合（後処理で進化ガンランス等としてフォールバック）
                shell_type = f"{base_s_type}型砲撃"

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
        m_spec = re.search(r"<q>([^<]+)</q>", tr)
        if m_spec:
            special_skill = m_spec.group(1)
        else:
            m_spec2 = re.search(r"(?:≪辿異[^＞]*≫|≪始種[^＞]*≫|辿異：[^\s<]+)", tr)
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
        elif len(tds) >= 11 and w_type in ["ライトボウガン", "ヘビィボウガン"]:
            slots_idx = 5
            rank_idx = 6
            price_idx = 7
            craft_idx = 8
            up_idx = 9
            desc_idx = 10

        slots = int(re.sub(r"\D", "", tds[min(slots_idx, len(tds)-1)][1]) or 0)
        rank = tds[min(rank_idx, len(tds)-1)][1].replace("\n", "").replace(" ", "").replace("<br>", "")
        price = int(re.sub(r"\D", "", tds[min(price_idx, len(tds)-1)][1]) or 0)
        craft_mats = parse_mats(tds[min(craft_idx, len(tds)-1)][1])
        upgrade_mats = parse_mats(tds[min(up_idx, len(tds)-1)][1])
        description = clean(tds[min(desc_idx, len(tds)-1)][1])
        heat_beam = "排熱噴射機構" if (w_type == "ヘビィボウガン" and "排熱噴射機構" in description) else ""
        heat_beam = "排熱噴射機構" if (w_type == "ヘビィボウガン" and "排熱噴射機構" in description) else ""

        zenith_skill = special_skill if ("辿異" in special_skill or "≪辿異" in special_skill) else ""

        # カテゴリ (category) と 辿異スキル (zenithSkill) の判定
        full_row_text = tr + " " + description + " " + rank + " " + special_skill
        base_name = re.sub(r'Lv\d+', '', name).strip()
        
        # descriptionに "≪G級技巧≫" が含まれる武器（および同系統の Lv1〜Lv50）を必ず "category": "G級技巧武器" として確定させ、"G級武器" に上書きされないようにする
        if "≪G級技巧≫" in description or "G級技巧" in full_row_text or "Ｇ級技巧" in full_row_text:
            category = "G級技巧武器"
        else:
            is_evolution_system = any(kw in name or kw in full_row_text for kw in ['大蛇ノ', '巨蟹', '獅子王', '闇崩護', '宝冷', '宝焔', '骸ノ怨', '真大蛇', '極大蛇', '真巨蟹', '極巨蟹', '真獅子王', '極獅子王', '真闇崩護', '極闇崩護', '真宝冷', '極宝冷', '真宝焔', '極宝焔', '真骸ノ怨', '極骸ノ怨', '【燦然】', '【絢爛】', '【煌然】', '【玲瓏】']) or "進化武器" in full_row_text or "G級進化" in full_row_text or "Ｇ級進化" in full_row_text or "辿異進化" in full_row_text or "_s.htm" in rel_path

            category = "通常武器"
            if is_evolution_system:
                if is_evolution_system and zenith_skill:
                    category = "辿異進化武器"
                elif is_evolution_system:
                    if rank.startswith("HR") or rank.startswith("SR"):
                        category = "進化武器"
                    else:
                        category = "G級進化武器"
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
            elif "G級" in full_row_text or "Ｇ級" in full_row_text or rarity >= 10 or rank.startswith("GR") or rank == "GR":
                category = "G級武器"
            else:
                # 同一系統/ベース名が続いている場合やLv派生の場合、親のカテゴリを継承
                if last_base_name and (base_name == last_base_name or base_name.startswith(last_base_name) or last_base_name.startswith(base_name)):
                    category = last_category

        # rankによる厳密なガード: rank が HR または SR で始まる場合（GRではない場合）、G級武器やG級技巧武器にしない
        if rank.startswith("HR") or rank.startswith("SR"):
            if category in ["G級武器", "G級技巧武器", "辿異武器", "辿異進化武器", "G級進化武器"]:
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
                "reload": reload,
                "recoil": recoil,
                "bulletSpeed": bullet_speed,
            "heatBeam": heat_beam,
            "heatBeam": heat_beam,
                "ammo": ammo,
                "rapidFire": rapid_fire,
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

# 進化武器のLv間における説明文・特殊弾継承処理
# 進化武器（名前末尾に Lv\d+ が付く武器、または is_evolution_system）について、
# 末尾の Lv\d+ を除いたベース武器名ごとにグルーピングし、いずれかのレコードに description や ammo["強酸弾"]・ammo["龍酸弾"] がある場合、同グループ内の Lv2〜Lv100 にも引き継ぐ
evolution_groups = {}
for w in all_weapons:
    w_name = w.get('name', '')
    if re.search(r'Lv\s*\d+', w_name, re.IGNORECASE) or w.get('is_evolution_system') or w.get('category') in ['進化武器', 'G級進化武器', '辿異進化武器']:
        base_name = re.sub(r'\s*Lv\s*\d+', '', w_name, flags=re.IGNORECASE).strip()
        key = (w.get('weaponType'), base_name)
        if key not in evolution_groups:
            evolution_groups[key] = []
        evolution_groups[key].append(w)

# 進化ガンランス等の砲撃レベル補完・フォールバック処理
for key, group in evolution_groups.items():
    w_type, base_name = key
    if w_type == "ガンランス":
        # 1. 同ベース武器名内の別レベル行から砲撃タイプとレベルを補完
        known_shell_type = ""
        for w in group:
            st = w.get("shellType", "")
            if st and re.search(r'LV[1-9]', st):
                known_shell_type = st
                break
        if not known_shell_type:
            # shellTypeは無いが砲撃タイプ（通常/放射/拡散）だけでも判明しているものがあれば取得
            for w in group:
                st = w.get("shellType", "")
                m_st = re.search(r'(通常|放射|拡散)', st)
                if m_st:
                    known_shell_type = f"{m_st.group(1)}型砲撃LV1" # 暫定
                    break

        # 砲撃タイプ（通常/放射/拡散）の決定
        s_type_base = ""
        for w in group:
            st = w.get("shellType", "")
            m_st = re.search(r'(通常|放射|拡散)', st)
            if m_st:
                s_type_base = m_st.group(1)
                break
        
        # ランク区分判定
        is_g_evolution = any("G級" in w.get("category", "") or "G級" in w.get("name", "") or "G級" in w.get("rank", "") for w in group)
        is_tenei_evolution = any("辿異" in w.get("category", "") or "辿異" in w.get("name", "") or "辿異" in w.get("rank", "") for w in group)

        for w in group:
            st = w.get("shellType", "")
            if st and not re.search(r'LV[1-9]$', st):
                w["shellType"] = ""

        # 再度有効な同グループ内のLVを探す
        for w in group:
            w_name = w.get("name", "")
            m_lv = re.search(r'Lv\s*(\d+)', w_name, re.IGNORECASE)
            lv_num = int(m_lv.group(1)) if m_lv else 1

            st = w.get("shellType", "")
            has_valid_lv = bool(st and re.search(r'LV[1-9]', st))

            if not has_valid_lv and s_type_base:
                fallback_lv = None
                if True:
                    if is_tenei_evolution:
                        if lv_num <= 25:
                            fallback_lv = "7"
                        elif lv_num <= 52:
                            fallback_lv = "8"
                        else:
                            fallback_lv = "9"
                    else:
                        # G級進化武器・SR派生後進化武器・無印進化武器
                        if lv_num <= 5:
                            fallback_lv = "1"
                        elif lv_num <= 16:
                            fallback_lv = "2"
                        elif lv_num <= 35:
                            fallback_lv = "3"
                        elif lv_num <= 65:
                            fallback_lv = "4"
                        elif lv_num <= 85:
                            fallback_lv = "5"
                        else:
                            fallback_lv = "6"

                w["shellType"] = f"{s_type_base}型砲撃LV{fallback_lv}"

for key, group in evolution_groups.items():
    ref_desc = ""
    ref_special_ammos = {}
    ref_heat_beam = ""
    ref_heat_beam = ""
    for w in group:
        desc = w.get("description", "")
        if desc and desc != "説明文はありません。":
            ref_desc = desc
        ammo = w.get("ammo", {})
        if ammo:
            for sp in ("強酸弾", "龍酸弾", "爆撃弾", "火爆撃弾", "水爆撃弾", "雷爆撃弾", "氷爆撃弾", "龍爆撃弾"):
                val = ammo.get(sp)
                if val and val != "-":
                    ref_special_ammos[sp] = val
        if w.get("heatBeam"):
            ref_heat_beam = w["heatBeam"]
        if w.get("heatBeam"):
            ref_heat_beam = w["heatBeam"]

    for w in group:
        if ref_desc and (not w.get("description") or w.get("description") == "説明文はありません。"):
            w["description"] = ref_desc
        ammo = w.get("ammo")
        if ammo is None:
            ammo = {}
            w["ammo"] = ammo
        for sp, val in ref_special_ammos.items():
            if not ammo.get(sp) or ammo.get(sp) == "-":
                ammo[sp] = val
        if ref_heat_beam and not w.get("heatBeam"):
            w["heatBeam"] = ref_heat_beam
        if ref_heat_beam and not w.get("heatBeam"):
            w["heatBeam"] = ref_heat_beam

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
