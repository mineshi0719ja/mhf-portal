import os
import sys
import json
import urllib.request
import ssl

WEAPON_FILES = {
    'sns': 'File:Sword_and_Shield_Icon_White.png',
    'ds': 'File:Dual_Blades_Icon_White.png',
    'gs': 'File:Great_Sword_Icon_White.png',
    'ls': 'File:Long_Sword_Icon_White.png',
    'hammer': 'File:Hammer_Icon_White.png',
    'hh': 'File:Hunting_Horn_Icon_White.png',
    'lance': 'File:Lance_Icon_White.png',
    'gl': 'File:Gunlance_Icon_White.png',
    'saf': 'File:Switch_Axe_Icon_White.png',
    'tonfa': 'File:Tonfa_Icon_White.png',
    'ms': 'File:Magnet_Spike_Icon_White.png',
    'lbg': 'File:Light_Bowgun_Icon_White.png',
    'hbg': 'File:Heavy_Bowgun_Icon_White.png',
    'bow': 'File:Bow_Icon_White.png',
}

def get_ssl_context():
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return ctx

def fetch_image_url(title):
    api_url = f"https://monsterhunter.fandom.com/api.php?action=query&titles={urllib.parse.quote(title)}&prop=imageinfo&iiprop=url&format=json"
    req = urllib.request.Request(
        api_url,
        headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json,text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
        }
    )
    try:
        with urllib.request.urlopen(req, context=get_ssl_context()) as response:
            data = json.loads(response.read().decode('utf-8'))
            pages = data.get('query', {}).get('pages', {})
            for page_id, page_info in pages.items():
                if 'imageinfo' in page_info:
                    return page_info['imageinfo'][0]['url']
    except Exception as e:
        print(f"Error fetching API for {title}: {e}")
    return None

def fallback_search_tonfa():
    api_url = "https://monsterhunter.fandom.com/api.php?action=query&list=categorymembers&cmtitle=Category:Weapon_Icons&cmlimit=500&format=json"
    req = urllib.request.Request(
        api_url,
        headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json,text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        }
    )
    try:
        with urllib.request.urlopen(req, context=get_ssl_context()) as response:
            data = json.loads(response.read().decode('utf-8'))
            members = data.get('query', {}).get('categorymembers', [])
            for m in members:
                title = m.get('title', '')
                if 'Tonfa' in title:
                    url = fetch_image_url(title)
                    if url:
                        return title, url
    except Exception as e:
        print(f"Error searching category members for Tonfa: {e}")
    return None, None

def main():
    output_dir = os.path.abspath(os.path.join('public', 'icons', 'weapons'))
    os.makedirs(output_dir, exist_ok=True)

    success_count = 0
    failed_weapons = []

    for key, filename in WEAPON_FILES.items():
        print(f"Processing weapon icon: {key} ({filename})...")
        image_url = fetch_image_url(filename)

        if not image_url and key == 'tonfa':
            print("Tonfa_Icon_White.png not found directly. Trying fallbacks...")
            for alt_title in ['File:Tonfa_Icon.png', 'File:Tonfa-Icon.png']:
                image_url = fetch_image_url(alt_title)
                if image_url:
                    break
            if not image_url:
                _, image_url = fallback_search_tonfa()

        if not image_url:
            print(f"Warning: Could not find image URL for {filename}")
            failed_weapons.append(key)
            continue

        print(f"Downloading from: {image_url}")
        dest_path = os.path.join(output_dir, f"{key}.png")
        try:
            req = urllib.request.Request(
                image_url,
                headers={
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Referer': 'https://monsterhunter.fandom.com/',
                    'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
                }
            )
            with urllib.request.urlopen(req, context=get_ssl_context()) as resp, open(dest_path, 'wb') as f:
                f.write(resp.read())
            
            if os.path.getsize(dest_path) > 0:
                print(f"Successfully saved {dest_path}")
                success_count += 1
            else:
                print(f"Error: Saved file {dest_path} is empty.")
                failed_weapons.append(key)
        except Exception as e:
            print(f"Error downloading {image_url}: {e}")
            failed_weapons.append(key)

    print(f"\n--- Download Summary ---")
    print(f"Successfully saved: {success_count}/14 weapons.")
    if failed_weapons:
        print(f"Failed weapons: {failed_weapons}")
        sys.exit(1)
    else:
        print("All 14 weapon icons successfully downloaded and validated!")

if __name__ == '__main__':
    main()


