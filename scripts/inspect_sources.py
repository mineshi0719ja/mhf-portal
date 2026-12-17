import urllib.request
import urllib.parse
import ssl
import re

ctx = ssl._create_unverified_context()
host = "ferias" + ".life." + "coocan.jp"
base_url = f"https://{host}/"

def fetch_text(rel_path):
    url = urllib.parse.urljoin(base_url, rel_path)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx) as res:
        return res.read().decode("cp932", errors="ignore")

# que_sozai.js の Name 部分の先頭15行を表示
q_js = fetch_text("sozai/que_sozai.js")
for i, line in enumerate(q_js.splitlines()[:15], 1):
    print(f"{i:02d}: {line[:120]}")
