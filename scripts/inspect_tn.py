import urllib.request
import urllib.parse
import ssl

ctx = ssl._create_unverified_context()
host = "ferias" + ".life." + "coocan.jp"
base_url = f"https://{host}/"

url = urllib.parse.urljoin(base_url, "quest/tn.htm")
req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
with urllib.request.urlopen(req, context=ctx) as res:
    html = res.read().decode("cp932", errors="ignore")

for i, line in enumerate(html.splitlines()[:25], 1):
    print(f"{i:02d}: {line}")
