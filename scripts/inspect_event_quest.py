import urllib.request
import urllib.parse
import ssl
import json
import re

ctx = ssl._create_unverified_context()
host = "ferias" + ".life." + "coocan.jp"
base_url = f"https://{host}/"

def fetch_text(rel_path):
    url = urllib.parse.urljoin(base_url, rel_path)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx) as res:
        return res.read().decode("cp932", errors="ignore")

q_js = fetch_text("sozai/que_sozai.js")
m = re.search(r'return\s*(\{.*\})\s*;?\s*\}', q_js, re.DOTALL)
raw = re.sub(r'([\{\,]\s*)([A-Za-z0-9_]+)\s*:', r'\1"\2":', m.group(1))
q_name_dict = json.loads(raw).get("Name", {})

for target in ["祭の熱気【ヴォーラ】", "決意をつらぬく者"]:
    for qid, val in q_name_dict.items():
        if target in val:
            fname = val.split(",")[0].strip()
            print(f"=== {target} -> qid={qid}, val={val} ===")
            html = fetch_text(f"quest/{fname}.htm")
            for i, line in enumerate(html.splitlines()[:25], 1):
                print(f"{i:02d}: {line[:130]}")
            break
