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

print("小部屋サーバーから片手剣ページを取得中...")
html_text = fetch_text("buki/katate.htm")

weapons = []
table_match = re.search(r'<table[^>]*id=ken[^>]*>(.*?)</table>', html_text, re.DOTALL)
if table_match:
    tbody = table_match.group(1)
    trs = re.findall(r'<tr[^>]*>(.*?)</tr>', tbody, re.DOTALL)
    for tr in trs:
        tds = re.findall(r'<td([^>]*)>(.*?)</td>', tr, re.DOTALL)
        if len(tds) < 10:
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
        m_at = re.search(r"(\d+)\s*([-\d]+)%", t2_content)
        if m_at:
            attack = int(m_at.group(1))
            affinity = int(m_at.group(2))
        else:
            m_at2 = re.search(r"(\d+)", t2_content)
            if m_at2:
                attack = int(m_at2.group(1))
        
        for l in [clean(x) for x in t2_content.split("<br>") if clean(x)]:
            m_def = re.search(r"防御\s*([-\+\d]+)", l)
            if m_def:
                defense = int(m_def.group(1))
            m_elem = re.search(r"([火水雷氷龍要天光麻痺睡眠毒爆破闇黒紅魔奏炎風]+)\s*(\d+)", l)
            if m_elem:
                element = f"{m_elem.group(1)} {m_elem.group(2)}"

        t3_content = tds[3][1]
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

        slots = int(re.sub(r"\D", "", tds[4][1]) or 0)
        rank = tds[5][1].replace("\n", "").replace(" ", "").replace("<br>", "")
        price = int(re.sub(r"\D", "", tds[6][1]) or 0)
        craft_mats = parse_mats(tds[7][1])
        upgrade_mats = parse_mats(tds[8][1])
        description = clean(tds[9][1])

        if name:
            weapons.append({
                "id": wid,
                "name": name,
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
                "specialSkill": special_skill
            })

print(f"抽出された片手剣の総件数: {len(weapons)}")
os.makedirs("src/data", exist_ok=True)
output_path = "src/data/weapons_test.json"
with open(output_path, "w", encoding="utf-8") as f:
    json.dump(weapons, f, ensure_ascii=False, indent=2)

print(f"{output_path} にJSONを出力しました。")
print("\n--- サンプル 1: ハンターナイフ ---")
hunter = next((w for w in weapons if w["name"] == "ハンターナイフ"), None)
if hunter:
    print(json.dumps(hunter, ensure_ascii=False, indent=2))
elif weapons:
    print(json.dumps(weapons[0], ensure_ascii=False, indent=2))

print("\n--- サンプル 2: 辿異武器（例: 棘冠剣ローゼンソーン） ---")
tatsu = next((w for w in weapons if "ローゼンソーン" in w["name"]), None)
if tatsu:
    print(json.dumps(tatsu, ensure_ascii=False, indent=2))
elif len(weapons) > 1000:
    print(json.dumps(weapons[1500], ensure_ascii=False, indent=2))
