import json
import os
import re

def parse_more_info(raw_info):
    if not raw_info:
        return []
    lines = [l.strip() for l in raw_info.replace('\r\n', '\n').split('\n') if l.strip()]
    translated = []
    for line in lines:
        t = line
        m = re.match(r'^Road\s+Shop\s*\(Fl(\d+)[・\s]+Fat(\d+)\)$', t, re.IGNORECASE)
        if m:
            fl = m.group(1)
            fat = m.group(2)
            t = f'狩煉道ショップ（{fl}F到達・祖龍{fat}体討伐） ({line})'
        elif t.startswith('Road Shop'):
            t = t.replace('Road Shop', '狩煉道ショップ')
        elif t.startswith('FP Exchange'):
            t = t.replace('FP Exchange', 'FP交換')
        elif t.startswith('NP Shop'):
            t = t.replace('NP Shop', 'NP交換')
        elif t.startswith('Discord Gacha'):
            t = t.replace('Discord Gacha', 'Discordガチャ')
        elif t.startswith('Zenith Gacha'):
            t = t.replace('Zenith Gacha', 'ゼニスガチャ')
        elif t.startswith('Gacha'):
            t = t.replace('Gacha', 'ガチャ')
        translated.append(t)
    return translated

def load_gviz_json(file_path):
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

def main():
    rain_dir = 'scripts/rain_data'
    market_json_path = os.path.join(rain_dir, '24hmarket.json')
    item_json_path = os.path.join(rain_dir, 'itemlist.json')

    market_data = {}
    market_gviz = load_gviz_json(market_json_path)
    for row in market_gviz.get('table', {}).get('rows', []):
        c = row.get('c', [])
        if not c or not c[0]:
            continue
        itemId = normalize_id(cell_val(c[0]))
        if not itemId:
            continue
        itemName = cell_val(c[1]) if len(c) > 1 else ''
        old_p = cell_val(c[2]) if len(c) > 2 else '-'
        new_p = cell_val(c[3]) if len(c) > 3 else '-'
        status = cell_val(c[4]) if len(c) > 4 else 'Unchanged'
        market_data[itemId] = {
            'itemName': itemName,
            'oldPrice': old_p if old_p else '-',
            'newPrice': new_p if new_p else '-',
            'status': status if status else 'Unchanged'
        }

    item_rain_data = {}
    item_gviz = load_gviz_json(item_json_path)
    
    cols = item_gviz.get('table', {}).get('cols', [])
    if cols and len(cols) > 0:
        col0_lbl = cols[0].get('label', '')
        ids = re.findall(r'\b[0-9A-Fa-f]{4}\b', col0_lbl)
        if ids and '6400' in ids:
            item_rain_data['6400'] = {
                'nameEn': '',
                'nameJp': 'カラ骨【小】',
                'priceBounty': '',
                'usedFor': '',
                'moreInfoRaw': 'Road Shop(Fl9・Fat1)',
                'moreInfo': parse_more_info('Road Shop(Fl9・Fat1)')
            }

    for row in item_gviz.get('table', {}).get('rows', []):
        c = row.get('c', [])
        if not c or not c[0]:
            continue
        itemId = normalize_id(cell_val(c[0]))
        if not itemId:
            continue
        name_en = cell_val(c[1]) if len(c) > 1 else ''
        name_jp = cell_val(c[2]) if len(c) > 2 else ''
        price_bounty = cell_val(c[4]) if len(c) > 4 else ''
        used_for = cell_val(c[5]) if len(c) > 5 else ''
        more_info_raw = cell_val(c[7]) if len(c) > 7 else ''

        if price_bounty == '-' or not price_bounty:
            price_bounty = ''

        item_rain_data[itemId] = {
            'nameEn': name_en,
            'nameJp': name_jp,
            'priceBounty': price_bounty,
            'usedFor': used_for,
            'moreInfoRaw': more_info_raw,
            'moreInfo': parse_more_info(more_info_raw)
        }

    details_path = 'src/data/materialDetails.json'
    with open(details_path, encoding='utf-8') as f:
        details_map = json.load(f)

    merged_count = 0
    all_rain_ids = set(market_data.keys()).union(set(item_rain_data.keys()))

    for itemId in all_rain_ids:
        m_info = market_data.get(itemId)
        i_info = item_rain_data.get(itemId)

        price_display = ''
        status_display = ''
        sources_list = []

        if m_info:
            status = m_info.get('status', 'Unchanged')
            new_p = m_info.get('newPrice', '-')
            old_p = m_info.get('oldPrice', '-')
            
            if status == 'Removed':
                status_display = '24h Market（販売終了 / Removed）'
                price_display = old_p if old_p != '-' else '-'
            else:
                if new_p and new_p != '-':
                    price_display = new_p
                elif old_p and old_p != '-':
                    price_display = old_p
                
                if status == 'Price Adjust':
                    status_display = f'24h Market（価格調整 / Price Adjust・旧価格: {old_p}）'
                elif status == 'Added':
                    status_display = f'24h Market（新規追加 / Added・旧価格: {old_p}）' if old_p and old_p != '-' else '24h Market（新規追加 / Added）'
                elif status == 'Added/Price Adjust':
                    status_display = f'24h Market（新規追加・価格調整 / Added+Price Adjust・旧価格: {old_p}）'
                elif status == 'Added/Unchanged':
                    status_display = f'24h Market（新規追加・変更なし / Added+Unchanged・価格: {price_display}）' if price_display else '24h Market（新規追加）'
                elif status == 'Unchanged' or not status:
                    status_display = f'24h Market（変更なし / Unchanged・価格: {price_display}）' if price_display else '24h Market'
                else:
                    status_display = f'24h Market ({status})'

        if i_info:
            pb = i_info.get('priceBounty', '')
            if pb and pb != '-':
                if pb == '24h Market':
                    if not price_display:
                        price_display = '24h Market'
                else:
                    if not price_display or price_display == '24h Market':
                        price_display = pb

            for mi in i_info.get('moreInfo', []):
                if mi and mi not in sources_list:
                    sources_list.append(mi)

        if m_info and not price_display:
            new_p = m_info.get('newPrice', '-')
            old_p = m_info.get('oldPrice', '-')
            if new_p and new_p != '-':
                price_display = new_p
            elif old_p and old_p != '-':
                price_display = old_p

        has_i_info_valid = i_info and (i_info.get('priceBounty') or i_info.get('usedFor') or i_info.get('moreInfo'))
        if m_info or has_i_info_valid or price_display or sources_list or status_display:
            rain_info_obj = {
                'price': price_display,
                'status': status_display,
                'sources': sources_list,
                'bounty': i_info.get('priceBounty', '') if i_info else (m_info.get('newPrice', '') if m_info else ''),
                'usedFor': i_info.get('usedFor', '') if i_info else ''
            }
            rain_info_obj = {k: v for k, v in rain_info_obj.items() if v}

            if rain_info_obj:
                if itemId not in details_map:
                    details_map[itemId] = {
                        'saisyu': [],
                        'monsters': [],
                        'quests': [],
                        'shops': [],
                        'others': [],
                        'weapons': [],
                        'armors': []
                    }
                details_map[itemId]['rainInfo'] = rain_info_obj
                merged_count += 1

    temp_path = details_path + '.tmp'
    with open(temp_path, 'w', encoding='utf-8') as f:
        json.dump(details_map, f, ensure_ascii=False)
        f.flush()
        os.fsync(f.fileno())
    os.replace(temp_path, details_path)

    print(f'Successfully merged Rain server data into {merged_count} items in materialDetails.json!')
    print('Verifying 6400:', json.dumps(details_map.get('6400', {}).get('rainInfo'), ensure_ascii=False))
    print('Verifying ED00:', json.dumps(details_map.get('ED00', {}).get('rainInfo'), ensure_ascii=False))
    print('Verifying 4200:', json.dumps(details_map.get('4200', {}).get('rainInfo'), ensure_ascii=False))
    print('Verifying 0106:', json.dumps(details_map.get('0106', {}).get('rainInfo'), ensure_ascii=False))

if __name__ == '__main__':
    main()
