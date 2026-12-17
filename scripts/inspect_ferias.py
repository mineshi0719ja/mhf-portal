import urllib.request
import urllib.parse
import ssl
import re

ctx = ssl._create_unverified_context()
base_url = "https://ferias.life.coocan.jp/"

def fetch(path):
    url = urllib.parse.urljoin(base_url, path)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=ctx) as res:
        return res.read().decode("cp932", errors="ignore")

# 1. left.htm（メニュー）から全リンクとテキストを取得
left_html = fetch("left.htm")
menu_links = re.findall(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', left_html, re.IGNORECASE | re.DOTALL)

print("=== メニューリンク一覧 ===")
sozai_paths = []
for href, label in menu_links:
    clean_label = re.sub(r'<[^>]+>', '', label).strip()
    print(f"{clean_label}: {href}")
    if any(k in clean_label for k in ["素材", "アイテム", "調合"]) or "sozai" in href.lower() or "item" in href.lower():
        sozai_paths.append(href)

# 2. 素材関連ページの中のリンク・JSファイルを調査
print("\n=== 素材関連ページ内のファイル ===")
for path in sorted(set(sozai_paths)):
    print(f"--- {path} ---")
    sub_html = fetch(path)
    sub_files = re.findall(r'(?:src|href)=["\']([^"\']+\.(?:htm|html|js))["\']', sub_html, re.IGNORECASE)
    for f in sorted(set(sub_files)):
        print("  ", urllib.parse.urljoin(path, f))
