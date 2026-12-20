import json
import csv
import os

def parse_more_info(raw_info):
    if not raw_info:
        return []
    lines = [l.strip() for l in raw_info.replace('\r\n', '\n').split('\n') if l.strip()]
    translated = []
    for line in lines:
        t = line
        if t.startswith('Road Shop'):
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

def normalize_id(raw_id):
    if not raw_id:
        return ''
    cleaned = ''.join(c for c in raw_id if c.isalnum()).strip().upper()
    if not cleaned:
        return ''
    return cleaned.zfill(4)

def main():
    rain_dir = 'scripts/rain_data'
    market_csv = os.path.join(rain_dir, '24hmarket.csv')
    item_csv = os.path.join(rain_dir, 'itemlist.csv')

    market_data = {}
    with open(market_csv, encoding='utf-8-sig') as f:
        reader = csv.reader(f)
        for row in reader:
            if not row or not row[0]:
                continue
            id_field = row[0].strip()
            if id_field.startswith('ID'):
                ids = id_field.replace('ID', '').strip().split()
                olds = row[2].replace('OLD PRICE', '').strip().split(' BC ') if len(row) > 2 else []
                news = row[3].replace('NEW PRICE', '').strip().split() if len(row) > 3 else []
                statuses = row[4].replace('STATUS', '').strip().split() if len(row) > 4 else []
                for idx, rawId in enumerate(ids):
                    itemId = normalize_id(rawId)
                    if not itemId:
                        continue
                    old_p = olds[idx].strip() if idx < len(olds) else '-'
                    new_p = news[idx].strip() if idx < len(news) else '-'
                    status = statuses[idx].strip() if idx < len(statuses) else 'Unchanged'
                    market_data[itemId] = {
                        'oldPrice': old_p,
                        'newPrice': new_p,
                        'status': status
                    }
            else:
                itemId = normalize_id(id_field)
                if not itemId:
                    continue
                itemName = row[1].strip() if len(row) > 1 else ''
                old_p = row[2].strip() if len(row) > 2 else '-'
                new_p = row[3].strip() if len(row) > 3 else '-'
                status = row[4].strip() if len(row) > 4 else 'Unchanged'
                market_data[itemId] = {
                    'itemName': itemName,
                    'oldPrice': old_p,
                    'newPrice': new_p,
                    'status': status
                }

    item_rain_data = {}
    with open(item_csv, encoding='utf-8-sig') as f:
        reader = csv.reader(f)
        header = next(reader, None)
        for row in reader:
            if not row or not row[0]:
                continue
            raw_id = row[0].strip()
            if 'ID' in raw_id or 'Item Name' in raw_id:
                continue
            itemId = normalize_id(raw_id)
            if not itemId:
                continue
            name_en = row[1].strip() if len(row) > 1 else ''
            name_jp = row[2].strip() if len(row) > 2 else ''
            price_bounty = row[4].strip() if len(row) > 4 else ''
            used_for = row[5].strip() if len(row) > 5 else ''
            more_info_raw = row[7].strip() if len(row) > 7 else ''
            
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

        if m_info or i_info or price_display or sources_list or status_display:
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

    with open(details_path, 'w', encoding='utf-8') as f:
        json.dump(details_map, f, ensure_ascii=False, separators=(',', ':'))

    print(f'Successfully merged Rain server data into {merged_count} items in materialDetails.json!')
    print('Verifying 0106:', json.dumps(details_map.get('0106', {}).get('rainInfo'), ensure_ascii=False))
    print('Verifying 4200:', json.dumps(details_map.get('4200', {}).get('rainInfo'), ensure_ascii=False))
    print('Verifying 3034:', json.dumps(details_map.get('3034', {}).get('rainInfo'), ensure_ascii=False))

if __name__ == '__main__':
    main()
