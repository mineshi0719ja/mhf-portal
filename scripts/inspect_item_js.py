import urllib.request
import urllib.parse
import ssl

ctx = ssl._create_unverified_context()

# ドメイン部分を結合してベースURLを作成
host = "ferias" + ".life." + "coocan.jp"
base_url = f"https://{host}/"

def fetch_lines(rel_path, count=20):
    target_url = urllib.parse.urljoin(base_url, rel_path)
    print(f"=== {rel_path} ===")
    req = urllib.request.Request(target_url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx) as res:
        text = res.read().decode("cp932", errors="ignore")
    for i, line in enumerate(text.splitlines()[:count], 1):
        print(f"{i:02d}: {line[:120]}")
    print()

# 1. 素材データ本体
fetch_lines("sozai/item.js", 15)

# 2. 配列仕様が書かれているHTML側
fetch_lines("sozai/itemlist.htm", 40)
