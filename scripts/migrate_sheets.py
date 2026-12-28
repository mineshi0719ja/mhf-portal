import os
import json
import re
import urllib.request
import urllib.error
import subprocess

ITEM_LIST_SHEET_ID = "1cHajePaz2ar3o4AkdVRfW-3rs95PwsBxeaRsDtOOwzk"
ITEM_LIST_GID = "1075335078"

MARKET_SHEET_ID = "1TuS41j-ynt4DlytPkOMWF3Ywi2_FXFjOjpPoOqA6Ytk"
MARKET_GID = "0"

RAIN_DIR = "scripts/rain_data"

def fetch_gviz_json(sheet_id, gid):
    url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/gviz/tq?tqx=out:json&gid={gid}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
    )
    with urllib.request.urlopen(req) as resp:
        return resp.read().decode("utf-8")

def load_local_json(file_path):
    if not os.path.exists(file_path):
        return None
    with open(file_path, "r", encoding="utf-8") as f:
        return f.read()

def parse_gviz_json(txt):
    cleaned = re.sub(r'^/\*O_o\*/\s*', '', txt)
    cleaned = re.sub(r'^google\.visualization\.Query\.setResponse\s*\(', '', cleaned)
    if cleaned.endswith(');'):
        cleaned = cleaned[:-2]
    elif cleaned.endswith(')'):
        cleaned = cleaned[:-1]
    return json.loads(cleaned)

def cell_val(cell):
    if not cell:
        return ''
    f = cell.get('f')
    v = cell.get('v')
    if f is not None and str(f).strip():
        return str(f).strip()
    if v is not None:
        return str(v).strip()
    return ''

def normalize_id(raw_id):
    if not raw_id:
        return ''
    if '.' in raw_id:
        try:
            raw_id = str(int(float(raw_id)))
        except ValueError:
            pass
    cleaned = ''.join(c for c in raw_id if c.isalnum()).strip().upper()
    if not cleaned:
        return ''
    return cleaned.zfill(4)

def extract_market_records(gviz_data):
    records = {}
    for row in gviz_data.get('table', {}).get('rows', []):
        c = row.get('c', [])
        if not c or not c[0]:
            continue
        raw_id = cell_val(c[0])
        itemId = normalize_id(raw_id)
        if not itemId:
            continue
        itemName = cell_val(c[1]) if len(c) > 1 else ''
        oldPrice = cell_val(c[2]) if len(c) > 2 else '-'
        newPrice = cell_val(c[3]) if len(c) > 3 else '-'
        status = cell_val(c[4]) if len(c) > 4 else 'Unchanged'
        records[itemId] = {
            'itemId': itemId,
            'itemName': itemName,
            'oldPrice': oldPrice if oldPrice else '-',
            'newPrice': newPrice if newPrice else '-',
            'status': status if status else 'Unchanged'
        }
    return records

def compare_market(old_records, new_records):
    added, removed, price_changed, unchanged = [], [], [], []
    all_ids = set(old_records.keys()).union(set(new_records.keys()))
    for itemId in sorted(all_ids):
        o = old_records.get(itemId)
        n = new_records.get(itemId)
        if not o and n:
            added.append((itemId, n))
        elif o and not n:
            removed.append((itemId, o))
        else:
            if o['oldPrice'] != n['oldPrice'] or o['newPrice'] != n['newPrice'] or o['status'] != n['status']:
                price_changed.append((itemId, o, n))
            else:
                unchanged.append((itemId, o))
    return added, removed, price_changed, unchanged

def main():
    import argparse
    parser = argparse.ArgumentParser(description="Migrate Google Sheets data via gviz JSON API")
    parser.add_argument("--dry-run", action="store_true", help="Perform dry run and show diff summary without writing files")
    args = parser.parse_args()

    os.makedirs(RAIN_DIR, exist_ok=True)
    market_path = os.path.join(RAIN_DIR, "24hmarket.json")
    itemlist_path = os.path.join(RAIN_DIR, "itemlist.json")

    print("Fetching 24 Hrs Market updated from Google Sheets...")
    market_raw_new = fetch_gviz_json(MARKET_SHEET_ID, MARKET_GID)
    market_json_new = parse_gviz_json(market_raw_new)

    print("Fetching Item List from Google Sheets...")
    itemlist_raw_new = fetch_gviz_json(ITEM_LIST_SHEET_ID, ITEM_LIST_GID)
    itemlist_json_new = parse_gviz_json(itemlist_raw_new)

    market_raw_old = load_local_json(market_path)
    old_market_records = {}
    if market_raw_old:
        try:
            old_market_json = parse_gviz_json(market_raw_old)
            old_market_records = extract_market_records(old_market_json)
        except Exception as e:
            print(f"Warning: Could not parse existing local 24hmarket.json: {e}")

    new_market_records = extract_market_records(market_json_new)
    added, removed, price_changed, unchanged = compare_market(old_market_records, new_market_records)

    print("\n================ 24 Hrs Market Diff Summary ================")
    print(f"Total items in new fetch: {len(new_market_records)}")
    print(f"Total items in old local: {len(old_market_records)}")
    print(f" - Added: {len(added)}")
    print(f" - Removed: {len(removed)}")
    print(f" - Price/Status Changed: {len(price_changed)}")
    print(f" - Unchanged: {len(unchanged)}")

    if added:
        print("\n[Added Items sample]:")
        for itemId, item in added[:10]:
            print(f"  ID: {itemId} | Name: {item['itemName']} | Status: {item['status']} | Price: {item['newPrice']}")

    if removed:
        print("\n[Removed Items sample]:")
        for itemId, item in removed[:10]:
            print(f"  ID: {itemId} | Name: {item['itemName']}")

    if price_changed:
        print("\n[Price / Status Changed sample]:")
        for itemId, o, n in price_changed[:10]:
            print(f"  ID: {itemId} | Name: {n['itemName']} | Old: {o['oldPrice']} -> New: {n['newPrice']} | Status: {o['status']} -> {n['status']}")

    old_itemlist_rows = []
    itemlist_raw_old = load_local_json(itemlist_path)
    if itemlist_raw_old:
        try:
            old_itemlist_json = parse_gviz_json(itemlist_raw_old)
            old_itemlist_rows = old_itemlist_json.get('table', {}).get('rows', [])
        except Exception:
            pass
    new_itemlist_rows = itemlist_json_new.get('table', {}).get('rows', [])
    print("\n================ Item List Summary ================")
    print(f"Old Item List rows: {len(old_itemlist_rows)}")
    print(f"New Item List rows: {len(new_itemlist_rows)}")
    print(f"Difference in row count: {len(new_itemlist_rows) - len(old_itemlist_rows)}")

    if args.dry_run:
        print("\n[Dry Run mode]: No files were updated.")
    else:
        print("\nWriting updated JSON files to scripts/rain_data/ ...")
        with open(market_path, "w", encoding="utf-8") as f:
            f.write(market_raw_new)
        with open(itemlist_path, "w", encoding="utf-8") as f:
            f.write(itemlist_raw_new)
        print("Successfully updated 24hmarket.json and itemlist.json!")

        print("Running merge_rain_data.py to integrate into portal build files...")
        subprocess.run(["python", "scripts/merge_rain_data.py"], check=True)

if __name__ == "__main__":
    main()
