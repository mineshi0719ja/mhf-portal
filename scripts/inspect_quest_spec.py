import urllib.request
import urllib.parse
import ssl

ctx = ssl._create_unverified_context()
host = "ferias" + ".life." + "coocan.jp"
base_url = f"https://{host}/"

def fetch_text(rel_path):
    url = urllib.parse.urljoin(base_url, rel_path)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx) as res:
        return res.read().decode("cp932", errors="ignore")

# quest/tn.htm の先頭40行を確認（クエスト種別・報酬枠の変換テーブルを取得）
htm = fetch_text("quest/tn.htm")
for i, line in enumerate(htm.splitlines()[:45], 1):
    print(f"{i:02d}: {line[:120]}")
