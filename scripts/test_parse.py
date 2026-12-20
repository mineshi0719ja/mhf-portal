import json
import re

def load_gviz(file_path):
    with open(file_path, encoding='utf-8') as f:
        txt = f.read()
    txt = re.sub(r'^/\*O_o\*/\s*', '', txt)
    txt = re.sub(r'^google\.visualization\.Query\.setResponse\s*\(', '', txt)
    if txt.endswith(');'):
        txt = txt[:-2]
    elif txt.endswith(')'):
        txt = txt[:-1]
    return json.loads(txt)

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

def test():
    item_data = load_gviz('scripts/rain_data/itemlist.json')
    market_data = load_gviz('scripts/rain_data/24hmarket.json')
    
    print('Item rows:', len(item_data['table']['rows']))
    print('Market rows:', len(market_data['table']['rows']))
    
    targets = {'6400', '4200', '0106'}
    
    for r in item_data['table']['rows']:
        c = r.get('c', [])
        if not c:
            continue
        raw_id = cell_val(c[0])
        itemId = normalize_id(raw_id)
        if itemId in targets:
            print(f'Itemlist match {itemId}: nameJp={cell_val(c[2])}, priceBounty={cell_val(c[4])}, usedFor={cell_val(c[5])}, moreInfo={cell_val(c[7])}')

    for r in market_data['table']['rows']:
        c = r.get('c', [])
        if not c:
            continue
        raw_id = cell_val(c[0])
        itemId = normalize_id(raw_id)
        if itemId in targets:
            print(f'Market match {itemId}: item={cell_val(c[1])}, oldPrice={cell_val(c[2])}, newPrice={cell_val(c[3])}, status={cell_val(c[4])}')

if __name__ == '__main__':
    test()
