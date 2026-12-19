import urllib.request
import urllib.parse
import ssl
import json
import re
import os
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor

ctx = ssl._create_unverified_context()
host = "ferias" + ".life." + "coocan.jp"
base_url = f"https://{host}/"

def fetch_text(rel_path):
    url = urllib.parse.urljoin(base_url, rel_path)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx) as res:
        return res.read().decode("cp932", errors="ignore")

def fetch_js_obj(rel_path):
    print(f"取得中: {rel_path} ...")
    text = fetch_text(rel_path)
    m = re.search(r'return\s*(\{.*\})\s*;?\s*\}', text, re.DOTALL)
    if not m:
        raise RuntimeError(f"{rel_path} のパースに失敗しました")
    raw = m.group(1)
    raw = re.sub(r'([\{\,]\s*)([A-Za-z0-9_]+)\s*:', r'\1"\2":', raw)
    return json.loads(raw)

def clean(s):
    if not isinstance(s, str):
        return ""
    s = re.sub(r'<[^>]+>', '', s)
    return (
        s.replace("②", "2").replace("③", "3").replace("④", "4").replace("⑤", "5")
         .replace("&nbsp;", " ").strip()
    )

def norm_title(s):
    return re.sub(r'[\s\u3000]+', '', clean(s))

class FeriasQuestHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.quests = []
        self.current_q = None
        self.in_mei = False
        self.in_t = False
        self.in_td = False
        self.in_th = False
        self.in_i = False
        self.buf = []
        self.mei_tds = []
        self.t_slot = ""
        self.t_links = []

    def handle_starttag(self, tag, attrs):
        attr_dict = dict(attrs)
        cls = (attr_dict.get("class") or "").lower()
        if tag == "table":
            if cls == "mei":
                if self.current_q:
                    self.quests.append(self.current_q)
                self.current_q = {"tds": [], "slots": []}
                self.in_mei = True
                self.in_t = False
                self.mei_tds = []
            elif cls == "t":
                self.in_t = True
                self.in_mei = False
                self.t_slot = ""
                self.t_links = []
            else:
                self.in_mei = False
                self.in_t = False
        elif tag == "td":
            self._flush_cell()
            self.in_td = True
            self.in_th = False
            self.in_i = False
            self.buf = []
        elif tag == "th":
            self._flush_cell()
            self.in_th = True
            self.in_td = False
            self.in_i = False
            self.buf = []
        elif tag == "i":
            if self.in_mei and self.in_td:
                self.in_i = True
        elif tag == "br":
            if (self.in_td or self.in_th) and not self.in_i:
                self.buf.append("\n")
        elif tag == "a":
            href = attr_dict.get("href") or ""
            m = re.search(r'sozai\.htm\?([0-9A-Fa-f]{4})', href, re.IGNORECASE)
            if m and self.in_t:
                self.t_links.append(m.group(1).upper())

    def handle_endtag(self, tag):
        if tag == "i":
            self.in_i = False
        elif tag in ("td", "th"):
            self._flush_cell()
        elif tag == "table":
            self._flush_cell()
            if self.in_mei and self.current_q is not None:
                self.current_q["tds"] = list(self.mei_tds)
                self.in_mei = False
            elif self.in_t and self.current_q is not None:
                if self.t_slot and self.t_slot != "支給品":
                    self.current_q["slots"].append((self.t_slot, list(self.t_links)))
                self.in_t = False

    def handle_data(self, data):
        if (self.in_td or self.in_th) and not self.in_i:
            self.buf.append(data)

    def _flush_cell(self):
        if self.in_td:
            text = "".join(self.buf).strip()
            if self.in_mei:
                self.mei_tds.append(text)
            self.in_td = False
            self.in_i = False
            self.buf = []
        elif self.in_th:
            text = clean("".join(self.buf))
            if self.in_t and not self.t_slot and text:
                self.t_slot = text
            self.in_th = False
            self.in_i = False
            self.buf = []

    def close(self):
        self._flush_cell()
        if self.current_q:
            self.quests.append(self.current_q)
            self.current_q = None
        super().close()

mst_item = fetch_js_obj("sozai/item.js")
mst_mos = fetch_js_obj("sozai/mos_sozai.js")
mst_que = fetch_js_obj("sozai/que_sozai.js")
mst_sai = fetch_js_obj("sozai/sai_sozai.js")
mst_other = fetch_js_obj("sozai/other_sozai.js")
mst_buki = fetch_js_obj("sozai/buki_sozai.js")
mst_bougu = fetch_js_obj("sozai/bougu_sozai.js")

kouka = {}
bomb = {}
try:
    kouka_text = fetch_text("koneta/item_kouka.htm")
    for m in re.finditer(r'<tr><td>(.*?)</td><td>(.*?)</td></tr>', kouka_text, re.DOTALL):
        td1 = m.group(1)
        eff = clean(m.group(2))
        is_hiroiki = "※" in td1 or "広域" in eff
        # あわせて名前ベースのマップも作成
        for am in re.finditer(r'(?:sozai\.htm\?([0-9A-Fa-f]{4})[^>]*>)?(.*?)(?:</a>|<br>|$)', td1, re.DOTALL):
            hex_id = am.group(1)
            raw_name = clean(am.group(2))
            if not raw_name or raw_name == "※":
                continue
            norm_n = re.sub(r'[\(（].*?[\)）』]', '', raw_name).strip()
            final_eff = f"※広域対応 {eff}" if is_hiroiki and not eff.startswith("※") else eff
            if hex_id:
                le_id = (hex_id[2:4] + hex_id[0:2]).upper()
                kouka[le_id] = final_eff
            for item_hex, arr in mst_item.items():
                if len(arr) >= 1:
                    item_real_name = clean(arr[0])
                    if item_real_name == norm_n or item_real_name == raw_name:
                        le_item = (item_hex[2:4] + item_hex[0:2]).upper() if len(item_hex) == 4 else item_hex
                        kouka[le_item] = final_eff
    kouka["0B00"] = "※広域対応 解毒"
except Exception as e:
    print("item_kouka.htm 取得エラー:", e)

try:
    bomb_text = fetch_text("koneta/item_bomb.htm")
    for m in re.finditer(r'<tr><td><a href="\.\./sozai/sozai\.htm\?([0-9A-Fa-f]{4})[^>]*>(.*?)</a></td><td[^>]*>(.*?)</td><td[^>]*>(.*?)</td></tr>', bomb_text, re.DOTALL):
        hex_id = m.group(1).upper()
        le_id = hex_id[2:4] + hex_id[0:2]
        w1 = clean(m.group(3))
        w2 = clean(m.group(4))
        bomb[le_id] = f"威力: {w1} (G: {w2})" if w2 else f"威力: {w1}"
except Exception as e:
    print("item_bomb.htm 取得エラー:", e)


q_name_dict = mst_que.get("Name", {})
quest_files = sorted({v.split(",")[0].strip() for v in q_name_dict.values() if "," in v and v.split(",")[0].strip()})
print(f"クエスト詳細HTMLをHTMLParserで並列解析中（全 {len(quest_files)} ファイル）...")

quest_meta_map = {}
quest_slot_map = {}

def parse_quest_htm(fname):
    local_meta = {}
    local_slots = {}
    try:
        html = fetch_text(f"quest/{fname}.htm")
    except Exception:
        return local_meta, local_slots

    parser = FeriasQuestHTMLParser()
    parser.feed(html)
    parser.close()

    for q in parser.quests:
        tds = q.get("tds", [])
        if len(tds) < 3:
            continue

        lv = clean(tds[0])
        c1_lines = [clean(x) for x in tds[1].splitlines() if clean(x)]

        cat = ""
        raw_title = ""
        if len(c1_lines) >= 2 and c1_lines[0].startswith("≪") and c1_lines[0].endswith("≫"):
            cat = c1_lines[0][1:-1].strip()
            raw_title = c1_lines[1]
        elif len(c1_lines) >= 1 and ("≪" in c1_lines[0] and "≫" in c1_lines[0]):
            m_cat = re.match(r'^≪([^≫]+)≫(.*)$', c1_lines[0])
            if m_cat:
                cat = m_cat.group(1).strip()
                raw_title = m_cat.group(2).strip() or (c1_lines[1] if len(c1_lines) >= 2 else "")
        elif c1_lines:
            raw_title = c1_lines[0]

        q_title_htm = norm_title(raw_title)

        loc_parts = [clean(p) for p in tds[2].splitlines() if clean(p)]
        if len(loc_parts) >= 3:
            field_str = f"{loc_parts[0]}({loc_parts[1]}/{loc_parts[2]})"
        elif len(loc_parts) == 2:
            field_str = f"{loc_parts[0]}({loc_parts[1]})"
        else:
            field_str = loc_parts[0] if loc_parts else ""

        if not q_title_htm:
            continue

        meta_obj = {"lv": lv, "category": cat, "field": field_str}
        local_meta[(fname, q_title_htm)] = meta_obj
        if ("*", q_title_htm) not in local_meta:
            local_meta[("*", q_title_htm)] = meta_obj

        for slot_title, iids in q.get("slots", []):
            for iid in iids:
                local_slots[(fname, q_title_htm, iid)] = slot_title
                if ("*", q_title_htm, iid) not in local_slots:
                    local_slots[("*", q_title_htm, iid)] = slot_title

    return local_meta, local_slots

with ThreadPoolExecutor(max_workers=12) as executor:
    for m_res, s_res in executor.map(parse_quest_htm, quest_files):
        quest_meta_map.update(m_res)
        quest_slot_map.update(s_res)

print(f"クエストメタデータ抽出完了: {len(quest_meta_map)} 件 / 報酬枠マッピング: {len(quest_slot_map)} 件")

QUEST_REWARD_SLOT_FALLBACK = {
    "01": "基本報酬",
    "02": "サブA報酬",
    "03": "サブB報酬",
    "04": "アナザー報酬",
    "05": "基本報酬",
    "06": "特殊報酬",
    "07": "追加報酬",
    "08": "確定報酬",
    "0D": "マスト報酬",
    "11": "基本報酬",
    "12": "サブA報酬",
    "13": "サブB報酬",
    "14": "アナザー報酬",
    "15": "部位破壊報酬",
    "16": "マスト報酬",
    "38": "迎撃戦報酬",
    "39": "迎撃戦追加",
}

SAISYU_NAMES = [
    "汎用", "密林", "砂漠", "沼地", "雪山", "火山", "森丘", "塔", "樹海", "迎撃拠点",
    "砦", "城", "決戦場", "闘技演習", "峡谷", "絶島", "高地", "潮島", "極海", "花畑",
    "白湖", "彩の滝", "竹林奥部"
]
SHOP_NAMES = [
    "総合（基本）", "総合（書籍）", "総合（弾ビン）", "総合（道具）", "総合（大闘技会）",
    "総合（雑貨）", "総合（ギルド貢献P交換）", "食材屋", "調合屋", "射的", "猟団ショップ",
    "マイトレ雑貨屋", "ネットカフェショップ", "狩人祭", "気球内", "特殊アイテム屋", "猟団受付", "大討伐気球内", "天廊内", "歌姫(交換）", "歌姫(限定交換）", "総合(きんぴか)", "狩煉道内", "狩煉道(交換)", "ハリセンネコ", "猟団迎撃戦", "メゼフェス"
]
CYOUGOU_TYPES = {
    "0": "", "1": "", "2": "マカ漬けの壺・", "3": "ニャカ漬けの壷：",
    "4": "マイガーデン：", "5": "", "6": "マイトレ冒険屋："
}
CYOUGOU_NAMES = {
    "0": "調合：", "1": "マイトレ調合：LV", "2": "CP調合：", "3": "貢献P調合：",
    "4": "特別調合：", "5": "秘伝珠交換：", "6": "魂綬勲交換：", "7": "秘伝カフ素材交換："
}
JIJI_MEI = {
    "0": "密林/樹海爺: ", "1": "森丘爺: ", "2": "沼地爺: ", "3": "砂漠爺: ",
    "4": "雪山爺: ", "5": "峡谷爺: ", "6": "高地爺: ", "7": "潮島爺: ",
    "8": "極海爺: ", "9": "竹林奥部爺: ", "A": "爺: "
}
JIJI_KOUKAN = {
    "0": "と交換(トッテオキ高確率)", "1": "と交換(オタカラ高確率)",
    "2": "と交換(両方高確率)", "3": "と交換(両方低確率)", "4": "と交換"
}
GALLERY_NAME = {"0": "ギャラリー大会: ", "1": "ギャラリー大会G: "}
GALLERY_PONT = {
    "0": "1999P以下", "1": "2000P以上", "2": "10000P以上",
    "3": "20000P以上", "4": "40000P以上", "5": "60000P以上"
}
GARDEN_NAME = {
    "0": "水撒き", "1": "掃除", "2": "肉焼き", "3": "採掘",
    "4": "虫の世話", "5": "掘り出し物", "6": "落し物ネコ"
}
BOUKEN_RANK = {
    "0": "最大★", "1": "最大★", "2": "最大★", "3": "HR31最大",
    "4": "HR1〜10最大", "5": "HR11〜20最大", "6": "HR21〜30最大", "7": "HR31〜最大", "8": "HR"
}
BOUKEN_DAN = {"0": "(上段)", "1": "(下段)"}
MAKA_TUBO = {
    "0": "5分未満(白)", "1": "5分以上(紫)", "2": "10分以上(青)",
    "3": "15分以上(緑)", "4": "20分以上(黄)", "5": "30分以上(赤)"
}
NYAKA_TUBO = {
    "0": "0:白まで", "1": "1:紫まで", "2": "2:青まで",
    "3": "3:緑まで", "4": "4:黄まで", "5": "5〜:赤まで"
}

BUKI_NAME = {
    "0": "大剣", "1": "ヘビィボウガン", "2": "ハンマー", "3": "ランス", "4": "片手剣",
    "5": "ライトボウガン", "6": "双剣", "7": "太刀", "8": "狩猟笛", "9": "ガンランス",
    "A": "弓", "B": "穿龍棍", "C": "スラッシュアックスF", "D": "マグネットスパイク"
}
CRAFT_TYPE = {"0": "生産", "1": "強化", "2": "G生産", "3": "G強化", "4": "G確定"}
BOUGU_NAME = {
    "h": "頭", "b": "胴", "a": "腕", "w": "腰", "l": "脚",
    "d": "装飾品", "p": "装飾品", "c": "カフ", "s": "天廊石",
    "f": "天封印", "k": "装飾品", "n": "装飾品", "t": "装飾品"
}

def resolve_item_name(hex_code):
    key = hex_code.upper()
    if key in mst_item:
        return clean(mst_item[key][0])
    key_l = hex_code.lower()
    if key_l in mst_item:
        return clean(mst_item[key_l][0])
    return hex_code

def format_qty_k(text):
    return re.sub(r'(\d+)K(?=\b|\s|$|[^A-Za-z0-9])', r'\1個', text)

def replace_item_refs(text):
    def repl(m):
        iid = m.group(0)[1:]
        return f"[{resolve_item_name(iid)}]"
    text = re.sub(r'\\[0-9A-Fa-f]{4}', repl, text)
    def repl_pipe(m):
        iid = m.group(1)
        rest = m.group(2)
        item_name = resolve_item_name(iid)
        if item_name != iid:
            return f"[{item_name}]{' ' + rest if rest else ''}"
        return m.group(0)
    text = re.sub(r'\|([0-9A-Fa-f]{4})([^\s,]*)', repl_pipe, text)
    return format_qty_k(text)

def parse_shops(raw_str):
    res = []
    if not raw_str:
        return res
    for entry in raw_str.split(","):
        entry = clean(entry)
        if not entry:
            continue
        if len(entry) >= 2 and entry[:2].isdigit():
            idx = int(entry[:2], 10)
            s_name = SHOP_NAMES[idx] if 0 <= idx < len(SHOP_NAMES) else entry[:2]
            rest = entry[2:].strip()
            space = " " if rest and not rest.startswith("(") else ""
            detail = normalize_rank_text(f"{s_name}{space}{rest}で販売")
            res.append(detail)
        else:
            res.append(clean(normalize_rank_text(replace_item_refs(entry))))
    return [x for x in res if x]
def normalize_rank_text(text):
    if not isinstance(text, str):
        return text
    # Replace patterns like HR1〜HR10, HR１, SR1, etc. in text strings (such as condition or shops)
    def replace_hr(m):
        prefix = m.group(1).upper() # HR or SR or GR or GSR
        num_str = m.group(2).translate(str.maketrans('１２３４５６７８９０', '1234567890'))
        if not num_str.isdigit():
            return m.group(0)
        n = int(num_str)
        if prefix == "GR" or prefix == "GSR":
            return m.group(0)
        if prefix == "HR":
            if 1 <= n <= 10:
                return "HR1"
            elif 11 <= n <= 30:
                return "HR2"
            elif 31 <= n <= 50:
                return "HR3"
            elif 51 <= n <= 99:
                return "HR4"
            elif 100 <= n <= 299:
                return "HR5"
            elif 300 <= n <= 499:
                return "HR6"
            elif 500 <= n <= 998:
                return "HR7"
            elif n >= 999:
                return "GR1"
        elif prefix == "SR":
            if 1 <= n <= 299:
                return "HR5"
            elif 300 <= n <= 499:
                return "HR6"
            elif 500 <= n <= 998:
                return "HR7"
            elif n >= 999:
                return "GR1"
        return m.group(0)

    # Match patterns like HR1, HR１, HR1〜HR10, SR1 etc.
    text = re.sub(r'\b(HR|SR|GR|GSR)([1-9０１２３４５６７８９0０]+)', replace_hr, text, flags=re.IGNORECASE)
    # Also handle ranges like HR1〜10 or HR1〜HR10
    text = re.sub(r'HR([1-9０１２３４５６７８９0０]+)\s*[〜～〜]\s*(?:HR)?([1-9０１２３４５６７８９0０]+)', lambda m: replace_hr(re.search(r'(HR)(.*)', 'HR' + m.group(1))), text, flags=re.IGNORECASE)
    return text



def parse_saisyu(raw_str, rank_label):
    res = []
    if not raw_str:
        return res
    seasons = ["温暖期", "寒冷期", "繁殖期"]
    parts = raw_str.split("^")
    for s_idx, part in enumerate(parts):
        if not part:
            continue
        season = seasons[s_idx] if s_idx < 3 else ""
        for entry in part.split(","):
            w = entry.split("|")
            if len(w) < 4:
                continue
            loc_idx = int(w[0]) if w[0].isdigit() else 0
            loc = SAISYU_NAMES[loc_idx] if loc_idx < len(SAISYU_NAMES) else ""
            area = w[1]
            for code, time_label in [("h", "昼"), ("y", "夜")]:
                if code in w[3]:
                    m = re.search(rf'{code}(\d+)', w[3])
                    rate = f"{m.group(1)}%" if m else ""
                    act = w[3].replace("s", "採取").replace("m", "虫網").replace("t", "釣り")
                    act = re.sub(r'[hy]\d+', '', act).strip()
                    res.append({
                        "rank": rank_label,
                        "location": f"{loc} エリア{area} ({season}・{time_label})",
                        "method": act or "採取",
                        "rate": rate
                    })
    return res

def parse_mos(raw_str, rank_label):
    res = []
    if not raw_str:
        return res
    mos_names = mst_mos.get("Name", {})
    for entry in raw_str.split(","):
        w = entry.split("|")
        if len(w) < 2:
            continue
        m_name = clean(mos_names.get(w[0], w[0]))
        detail = clean(w[1])
        res.append({"rank": rank_label, "target": m_name, "detail": detail})
    return res

def parse_quest(raw_str, rank_label, item_hex_id):
    res = []
    if not raw_str:
        return res
    item_upper = item_hex_id.upper()
    for entry in raw_str.split(","):
        entry = entry.strip()
        if len(entry) < 6:
            continue
        qid = entry[:4].upper()
        slot_code = entry[4:6].upper()
        hosyu_raw = entry[6:]

        is_fixed = ("%" not in hosyu_raw and hosyu_raw.strip().isdigit())

        raw_q = q_name_dict.get(qid) or q_name_dict.get(qid.lower()) or ""
        q_cond = ""
        fname = ""
        if raw_q:
            q_parts = raw_q.split(",")
            fname = q_parts[0].strip()
            q_cond = clean(q_parts[3]) if len(q_parts) >= 5 else ""
            q_title = clean(q_parts[4]) if len(q_parts) >= 5 else clean(q_parts[-1])
        else:
            q_title = f"クエスト({qid})"

        key_title = norm_title(q_title)
        meta = quest_meta_map.get((fname, key_title)) or quest_meta_map.get(("*", key_title)) or {}
        q_cat = meta.get("category", "")
        field_info = meta.get("field", "")

        slot_name = (
            quest_slot_map.get((fname, key_title, item_upper))
            or quest_slot_map.get(("*", key_title, item_upper))
            or QUEST_REWARD_SLOT_FALLBACK.get(slot_code, "基本報酬")
        )

        if "%" in hosyu_raw:
            parts = hosyu_raw.split("%")
            cnt_part = clean(parts[0])
            pct_part = clean(parts[1])
            if cnt_part and pct_part:
                rate_str = f"{cnt_part}個 ({pct_part}%)"
            elif pct_part:
                rate_str = f"{pct_part}%"
            else:
                rate_str = f"{cnt_part}個"
        else:
            cnt_only = clean(hosyu_raw)
            rate_str = f"{cnt_only}個" if cnt_only.isdigit() else cnt_only

        res.append({
            "rank": rank_label,
            "quest": q_title,
            "category": q_cat,
            "condition": normalize_rank_text(q_cond),
            "field": field_info,
            "slot": slot_name,
            "fixed": is_fixed,
            "rate": rate_str
        })

    def extract_rate_val(item):
        if item["fixed"]:
            return 999.0
        r_str = item["rate"]
        m = re.search(r'(\d+(?:\.\d+)?)%', r_str)
        if m:
            return float(m.group(1))
        m2 = re.search(r'^(\d+)', r_str)
        if m2:
            return float(m2.group(1)) / 1000.0
        return -1.0

    res.sort(key=extract_rate_val, reverse=True)
    return res

def parse_cyougou(raw_str):
    res = []
    if not raw_str:
        return res
    for item in raw_str.split(","):
        if not item:
            continue
        t = item[0]
        prefix = CYOUGOU_TYPES.get(t, "")
        txt = ""
        if t == "0" and len(item) >= 2:
            # item[1] is c_type index
            c_type = item[1]
            body = item[2:]
            # If body has plus, format with spaces around plus/equals as per typical notes or keep clean
            # Wait, let's see how SozaiForm.js formats it or how we want it:
            # "調合：太陽草 ＋ アオキノコ ＝1個 (95%)"
            # In raw data like "00|0007+|0063=1K90%", item[1] is "0", item[2:] is "|0007+|0063=1K90%"
            # Wait, item[0] is '0', item[1] is '0'. So item[2:] is "|0007+|0063=1K90%"
            name_prefix = CYOUGOU_NAMES.get(c_type, "")
            # Let's replace + with " ＋ " and = with " ＝ " if needed, or let replace_item_refs handle items.
            body_formatted = body.replace("+", " ＋ ").replace("=", " ＝ ")
            txt = name_prefix + body_formatted
        elif t == "1" and len(item) >= 3:
            body = item[2:-1]
            if body.startswith("|") and len(body) >= 5:
                iid = body[1:5]
                qty = body[5:]
                body = f"[{resolve_item_name(iid)}]{' ' + qty if qty else ''}"
            txt = JIJI_MEI.get(item[1], "") + body + JIJI_KOUKAN.get(item[-1], "")
        elif t == "2" and len(item) >= 10:
            txt = item[1:9] + MAKA_TUBO.get(item[9], "")
        elif t == "3" and len(item) >= 8:
            txt = item[1:6] + NYAKA_TUBO.get(item[6], "") + item[7:]
        elif t == "4" and len(item) >= 5:
            txt = GARDEN_NAME.get(item[1], "") + BOUKEN_RANK.get(item[2], "") + item[4:]
        elif t == "5" and len(item) >= 4:
            txt = GALLERY_NAME.get(item[1], "") + GALLERY_PONT.get(item[2], "") + item[3:]
        elif t == "6" and len(item) >= 5:
            txt = f"冒険屋(Lv{item[1:3]})" + BOUKEN_DAN.get(item[3], "") + item[4:]
        else:
            txt = item[1:]
        
        formatted = replace_item_refs(prefix + txt)
        formatted = re.sub(r'K(\d+)\%', r'個 (\1%)', formatted)
        formatted = re.sub(r'K', '個', formatted)
        res.append(clean(formatted))
    return [x for x in res if x]

materials_list = []
details_map = {}

buki_names = mst_buki.get("Name", {})
buki_sozai = mst_buki.get("Sozai", {})
bougu_names = mst_bougu.get("Name", {})
bougu_sozai = mst_bougu.get("Sozai", {})

for hex_id, arr in mst_item.items():
    if len(arr) < 7 or arr[1] == "-":
        continue
    name = clean(arr[0])
    if not name:
        continue

    raw_rea = str(arr[1])
    is_box_ng = "X" in raw_rea
    rarity_num = int(re.sub(r'\D', '', raw_rea) or 1)
    price = int(arr[2]) if str(arr[2]).isdigit() else 0
    max_stack = int(arr[3]) if str(arr[3]).isdigit() else 1
    hr_val = int(arr[4]) if str(arr[4]).isdigit() else 0
    sort_key = str(arr[5])
    desc = clean(arr[6])

    if hr_val >= 5000:
        hr_req = "-"
    elif hr_val >= 3000:
        hr_req = f"GSR{hr_val - 3000}"
    elif hr_val >= 2000:
        hr_req = f"GR{hr_val - 2000}"
    elif hr_val >= 1000:
        sr_num = hr_val - 1000
        if sr_num <= 299:
            hr_req = "HR5"
        elif sr_num <= 499:
            hr_req = "HR6"
        elif sr_num <= 998:
            hr_req = "HR7"
        elif sr_num == 999:
            hr_req = "GR1"
        else:
            hr_req = "HR7"
    else:
        if hr_val == 0:
            hr_req = "制限なし"
        elif hr_val <= 10: # covers HR1〜HR10 and full-width HR１
            hr_req = "HR1"
        elif hr_val <= 30:
            hr_req = "HR2"
        elif hr_val <= 50:
            hr_req = "HR3"
        elif hr_val <= 99:
            hr_req = "HR4"
        elif hr_val <= 299:
            hr_req = "HR5"
        elif hr_val <= 499:
            hr_req = "HR6"
        elif hr_val <= 998:
            hr_req = "HR7"
        elif hr_val >= 999:
            hr_req = "GR1"
        else:
            hr_req = f"HR{hr_val}"

    saisyu = (
        parse_saisyu(mst_sai.get("Kai", {}).get(hex_id, ""), "下位") +
        parse_saisyu(mst_sai.get("Zyoui", {}).get(hex_id, ""), "上位") +
        parse_saisyu(mst_sai.get("Sugo", {}).get(hex_id, ""), "凄腕") +
        parse_saisyu(mst_sai.get("G", {}).get(hex_id, ""), "G級")
    )
    monsters = (
        parse_mos(mst_mos.get("Kai", {}).get(hex_id, ""), "下位") +
        parse_mos(mst_mos.get("Zyoui", {}).get(hex_id, ""), "上位") +
        parse_mos(mst_mos.get("Sugo", {}).get(hex_id, ""), "凄腕") +
        parse_mos(mst_mos.get("G", {}).get(hex_id, ""), "G級")
    )
    quests = (
        parse_quest(mst_que.get("Kai", {}).get(hex_id, ""), "下位", hex_id) +
        parse_quest(mst_que.get("Zyoui", {}).get(hex_id, ""), "上位", hex_id) +
        parse_quest(mst_que.get("Sugo", {}).get(hex_id, ""), "凄腕", hex_id) +
        parse_quest(mst_que.get("G", {}).get(hex_id, ""), "G級", hex_id)
    )
    shops = parse_shops(mst_other.get("Shop", {}).get(hex_id, ""))
    lot_quests = parse_quest(mst_que.get("Lot", {}).get(hex_id, ""), "くじ", hex_id)
    others = parse_cyougou(mst_other.get("Cyougo", {}).get(hex_id, "")) + [f":くじ: {q['quest']} くじで {q['rate']}" for q in lot_quests]

    weapons = []
    b_raw = buki_sozai.get(hex_id, "")
    if b_raw:
        for code in b_raw.split(","):
            if len(code) < 7:
                continue
            b_type = BUKI_NAME.get(code[0], "武器")
            eq_id = code[1:5]
            cra = code[5]
            if cra == "4" and len(code) >= 9:
                lv_str = f"Lv{int(code[6:8])}"
                count = int(code[8:]) if code[8:].isdigit() else 1
                cra_label = f"G確定({lv_str})"
            else:
                count = int(code[6:]) if code[6:].isdigit() else 1
                cra_label = CRAFT_TYPE.get(cra, "生産")
            w_name = clean(buki_names.get(code[0] + eq_id, eq_id))
            weapons.append({"type": b_type, "name": w_name, "craft": cra_label, "count": count})

    armors = []
    a_raw = bougu_sozai.get(hex_id, "")
    if a_raw:
        for code in a_raw.split(","):
            if len(code) < 7:
                continue
            part = BOUGU_NAME.get(code[0], "防具")
            eq_id = code[1:5]
            lv = code[5]
            count = int(code[6:]) if code[6:].isdigit() else 1
            a_name = clean(bougu_names.get(code[0] + eq_id, eq_id))
            armors.append({"part": part, "name": a_name, "lv": lv, "count": count})

    le_id = (hex_id[2:4] + hex_id[0:2]).upper() if len(hex_id) == 4 else hex_id
    item_kouka = kouka.get(le_id, "")
    item_bomb = bomb.get(le_id, "")
    if le_id == "0B00" and not item_kouka:
        item_kouka = "※広域対応 解毒"

    materials_list.append({
        "id": le_id,
        "name": name,
        "rarity": rarity_num,
        "boxNg": is_box_ng,
        "hrReq": hr_req,
        "kouka": item_kouka,
        "bomb": item_bomb,
        "price": price,
        "maxStack": max_stack,
        "sortKey": sort_key,
        "description": desc,
        "hasSource": bool(saisyu or monsters or quests or shops or others),
        "useCount": len(weapons) + len(armors),
    })

    details_map[le_id] = {
        "saisyu": saisyu,
        "monsters": monsters,
        "quests": quests,
        "shops": shops,
        "others": others,
        "kouka": item_kouka,
        "bomb": item_bomb,
        "weapons": weapons,
        "armors": armors,
    }

materials_list.sort(key=lambda x: x["sortKey"])

os.makedirs("src/data", exist_ok=True)
with open("src/data/materials.json", "w", encoding="utf-8") as f:
    json.dump(materials_list, f, ensure_ascii=False, separators=(",", ":"))

with open("src/data/materialDetails.json", "w", encoding="utf-8") as f:
    json.dump(details_map, f, ensure_ascii=False, separators=(",", ":"))

print("04AE shops:", details_map.get("04AE", {}).get("shops"))
print("193F others:", details_map.get("193F", {}).get("others"))
print(f"完了！一覧: {len(materials_list)} 件 / 詳細マップ: {len(details_map)} 件を出力しました。")
