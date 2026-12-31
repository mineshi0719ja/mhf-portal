import { useState, useMemo, useRef, useEffect } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Search,
  Sword,
  X,
  Package,
  FileText,
  Sparkles,
  ExternalLink,
  Hash,
  Loader2,
  Music,
} from 'lucide-react';
import materialsData from '../data/materials.json';
import materialDetailsData from '../data/materialDetails.json';
import type { MaterialItem, MaterialDetail } from '../types/material';
import { getPlayableMelodies } from '../data/hornMelodies';

const ALL_MATERIALS = materialsData as MaterialItem[];
const DETAILS_MAP = materialDetailsData as Record<string, MaterialDetail>;

const NOTE_TEXT_COLORS: Record<string, string> = {
  '白': 'text-slate-100',
  '紫': 'text-purple-400',
  '赤': 'text-red-400',
  '青': 'text-blue-400',
  '緑': 'text-emerald-400',
  '黄': 'text-yellow-400',
  '水': 'text-cyan-400',
  '桃': 'text-pink-400',
};

const BOTTLE_COLOR_CLASSES: Record<string, string> = {
  '強撃ビン': 'text-red-300 bg-red-950/70 border-red-700/60',
  '強属性ビン': 'text-cyan-300 bg-cyan-950/70 border-cyan-700/60',
  'スタンビン': 'text-yellow-300 bg-yellow-950/70 border-yellow-700/60',
  '強異常ビン': 'text-fuchsia-300 bg-fuchsia-950/70 border-fuchsia-700/60',
};

const SHELL_COLOR_CLASSES: Record<string, string> = {
  '通常型': 'text-amber-300 bg-amber-950/70 border-amber-700/60',
  '放射型': 'text-orange-300 bg-orange-950/70 border-orange-700/60',
  '拡散型': 'text-rose-300 bg-rose-950/70 border-rose-700/60',
};

const getBottleBadgeClass = (bottleInfo?: string) => {
  if (!bottleInfo) return 'text-amber-300 bg-amber-950/70 border-amber-700/60';
  return BOTTLE_COLOR_CLASSES[bottleInfo] || 'text-amber-300 bg-amber-950/70 border-amber-700/60';
};

const getShellBadgeClass = (shellInfo?: string) => {
  if (!shellInfo) return 'text-amber-300 bg-amber-950/70 border-amber-700/60';
  for (const key of Object.keys(SHELL_COLOR_CLASSES)) {
    if (shellInfo.includes(key)) {
      return SHELL_COLOR_CLASSES[key];
    }
  }
  return 'text-amber-300 bg-amber-950/70 border-amber-700/60';
};

// 譜面文字列（例: "紫→赤→青" または "紫・赤・青"）を色付き ♪ 表示するヘルパー
const renderMelodyNotes = (melodyInfo?: string) => {
  if (!melodyInfo) return <span className="text-slate-500">-</span>;
  // 分割文字 (→, ・, , 等)
  const notes = melodyInfo.split(/[→・,\/\s]+/).filter(n => n.trim().length > 0);
  if (notes.length === 0) return <span className="text-slate-500">{melodyInfo}</span>;

  return (
    <span className="inline-flex items-center gap-1 font-mono">
      {notes.map((note, idx) => {
        const trimmed = note.trim();
        const colorClass = NOTE_TEXT_COLORS[trimmed] || 'text-slate-200';
        return (
          <span key={idx} className={`${colorClass} font-bold inline-flex items-center`} title={trimmed}>
            ♪<span className="text-[10px] ml-0.5 opacity-90">{trimmed}</span>
          </span>
        );
      })}
    </span>
  );
};

export interface WeaponItem {
  id: string;
  name: string;
  weaponType: string;
  category?: string;
  paths?: Array<{ href: string; text: string }>;
  rarity: number;
  attack: number;
  affinity: number;
  element?: string;
  defense: number;
  sharpness: number[];
  sharpnessPlus1: number[];
  slots: number;
  rank: string;
  price: number;
  craftMaterials: Array<{ id: string; name: string; quantity: number }>;
  upgradeMaterials: Array<{ id: string; name: string; quantity: number }>;
  description: string;
  reach?: string;
  specialSkill?: string;
  ammoInfo?: string;
  recoilInfo?: string;
  reloadInfo?: string;
  rapidInfo?: string;
  bottleInfo?: string;
  shotType?: string;
  melodyInfo?: string;
  shellType?: string;
  zenithSkill?: string;
  notes?: string[];
  isLevelWeapon?: boolean;
  lv?: number;
  isMaxLv?: boolean;
  reload?: string;
  recoil?: string;
  bulletSpeed?: string;
  heatBeam?: string;
  ammo?: Record<string, string>;
  rapidFire?: Array<{ type: string; ammo: string }>;
}

const WEAPON_TYPES = [
  '片手剣', '双剣', '大剣', '太刀', 'ハンマー', '狩猟笛',
  'ランス', 'ガンランス', 'スラッシュアックスF', '穿龍棍',
  'マグネットスパイク', 'ライトボウガン', 'ヘビィボウガン', '弓'
];

const WEAPON_TYPE_KEYS: Record<string, string> = {
  '片手剣': 'katate',
  '双剣': 'souken',
  '大剣': 'taiken',
  '太刀': 'tachi',
  'ハンマー': 'hammer',
  '狩猟笛': 'horn',
  'ランス': 'lance',
  'ガンランス': 'gunlance',
  'スラッシュアックスF': 'slaxe',
  '穿龍棍': 'tonfa',
  'マグネットスパイク': 'magspike',
  'ライトボウガン': 'right',
  'ヘビィボウガン': 'heavy',
  '弓': 'yumi',
};

const WEAPON_TYPE_ICON_FILES: Record<string, string> = {
  '片手剣': 'sns',
  '双剣': 'ds',
  '大剣': 'gs',
  '太刀': 'ls',
  'ハンマー': 'hammer',
  '狩猟笛': 'hh',
  'ランス': 'lance',
  'ガンランス': 'gl',
  'スラッシュアックスF': 'saf',
  '穿龍棍': 'tonfa',
  'マグネットスパイク': 'ms',
  'ライトボウガン': 'lbg',
  'ヘビィボウガン': 'hbg',
  '弓': 'bow',
};

const getWeaponIconSrc = (weaponType: string) => {
  const fileKey = WEAPON_TYPE_ICON_FILES[weaponType];
  if (!fileKey) return null;
  return `${import.meta.env.BASE_URL}icons/weapons/${fileKey}.png`;
};

const WEAPON_COEFFS: Record<string, number> = {
  '片手剣': 1.4,
  '双剣': 1.4,
  '大剣': 4.8,
  '太刀': 4.8,
  'ハンマー': 5.2,
  '狩猟笛': 5.2,
  'ランス': 2.3,
  'ガンランス': 2.3,
  'スラッシュアックスF': 5.4,
  '穿龍棍': 2.3,
  'マグネットスパイク': 4.8,
  'ライトボウガン': 1.2,
  'ヘビィボウガン': 1.2,
  '弓': 1.2,
};

const RARITY_FILTERS = ['すべて', 'R1-3', 'R4-6', 'R7-9', 'R10+'];

const SHARPNESS_COLORS = [
  '#e03131', '#f76707', '#fcc419', '#40c057', '#228be6', '#f8f9fa', '#e599f7', '#22d3ee'
];

const SHARPNESS_LABELS = ['赤', '橙', '黄', '緑', '青', '白', '紫', '空'];

interface WeaponSearchProps {
  onSelectMaterial?: (materialId: string, materialName: string) => void;
  onSelectTab?: (tab: string) => void;
}

export default function WeaponSearch({ onSelectMaterial, onSelectTab }: WeaponSearchProps) {

  const [selectedWeaponType, setSelectedWeaponType] = useState<string>('片手剣');
  const [weapons, setWeapons] = useState<WeaponItem[]>([]);
  const [isLoadingWeapons, setIsLoadingWeapons] = useState<boolean>(true);
  const weaponsCacheRef = useRef<Map<string, WeaponItem[]>>(new Map());

  // 選択中の武器種別JSONをLazy Load
  useEffect(() => {
    let isMounted = true;
    const key = WEAPON_TYPE_KEYS[selectedWeaponType];
    if (!key) return;

    if (weaponsCacheRef.current.has(selectedWeaponType)) {
      setWeapons(weaponsCacheRef.current.get(selectedWeaponType)!);
      setIsLoadingWeapons(false);
      return;
    }

    setIsLoadingWeapons(true);
    fetch(`${import.meta.env.BASE_URL}data/weapons/${key}.json`)
      .then(res => {
        if (!res.ok) throw new Error(`Failed to load ${key}.json`);
        return res.json();
      })
      .then((data: WeaponItem[]) => {
        if (!isMounted) return;
        weaponsCacheRef.current.set(selectedWeaponType, data);
        setWeapons(data);
        setIsLoadingWeapons(false);
      })
      .catch(err => {
        if (!isMounted) return;
        console.error("Failed to load weapon data:", err);
        setWeapons([]);
        setIsLoadingWeapons(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedWeaponType]);
  const [query, setQuery] = useState<string>('');
  const [rarityFilter, setRarityFilter] = useState<string>('すべて');
  const [categoryFilter, setCategoryFilter] = useState<string>('すべて'); 
  const [lvDisplayFilter, setLvDisplayFilter] = useState<string>('簡'); // '簡' | '最大Lv' | '全'
  const [weaponStatusFilter, setWeaponStatusFilter] = useState<string>('すべて'); // 'すべて' | '生産可能' | '最終強化'
  const [elementFilter, setElementFilter] = useState<string>('すべて');
  const [statusFilter, setStatusFilter] = useState<string>('すべて'); // 'すべて' | '毒' | '麻痺' | '睡眠' | '爆破'
  const [sourceFilters, setSourceFilters] = useState<Record<string, boolean>>({
    通常: false,
    猟団: false,
    祭: false,
    狩衛戦: false,
    パローネ: false,
    韋駄天: false,
    イベント: false,
    カフェ: false,
    ガチャ: false,
    キット: false,
    パッケ: false,
    特典: false,
  });
  void setSourceFilters;
  const [reachFilter, setReachFilter] = useState<string>('すべて');
  const [slotsFilter, setSlotsFilter] = useState<string>('すべて');
  const [shellTypeFilter, setShellTypeFilter] = useState<string>('すべて');
  const [bottleFilter, setBottleFilter] = useState<string>('すべて');
  const [hornMelodyFilter, setHornMelodyFilter] = useState<string>('すべて');
  const [lbgReloadFilter, setLbgReloadFilter] = useState<string>('すべて');
  const [lbgRecoilFilter, setLbgRecoilFilter] = useState<string>('すべて');
  const [lbgBulletSpeedFilter, setLbgBulletSpeedFilter] = useState<string>('すべて');
  const [lbgAmmoFilter1, setLbgAmmoFilter1] = useState<string>('すべて');
  const [lbgAmmoFilter2, setLbgAmmoFilter2] = useState<string>('すべて');
  const [lbgRapidFilter, setLbgRapidFilter] = useState<string>('すべて');
  const [lbgSpecialAmmoFilter, setLbgSpecialAmmoFilter] = useState<string>('すべて');
  const [targetSpecialSkill, setTargetSpecialSkill] = useState<string>('すべて');
  const [targetFounderSkill, setTargetFounderSkill] = useState<string>('すべて');
  const [sortBy, setSortBy] = useState<string>('default'); // 'default' | 'attackDesc' | 'attackAsc' | 'attackRateDesc'

  // 素材詳細ポップアップモーダル用 state
  const [modalMaterialId, setModalMaterialId] = useState<string | null>(null);
  const [modalMaterialName, setModalMaterialName] = useState<string>('');

  const hasLevelVariantsSet = useMemo(() => {
    const lvBaseNames = new Set<string>();
    weapons.forEach(w => {
      const m = w.name.match(/^(.*?)\s*Lv\s*\d+/i);
      if (m) {
        const baseName = m[1].trim();
        lvBaseNames.add(`${w.weaponType}:${baseName}`);
      }
    });

    const set = new Set<string>();
    weapons.forEach(w => {
      const nameKey = `${w.weaponType}:${w.name}`;
      if (lvBaseNames.has(nameKey)) {
        set.add(nameKey);
      }
    });
    return set;
  }, [weapons]);

  const baseDescriptionMap = useMemo(() => {
    const map = new Map<string, string>();
    weapons.forEach(w => {
      if (!w.description || !w.description.trim()) return;
      const m = w.name.match(/^(.*?)\s*Lv\s*\d+/i);
      const baseName = m ? m[1].trim() : w.name.trim();
      const key = `${w.weaponType}:${baseName}`;
      const isLv1 = /Lv\s*1\b/i.test(w.name) || w.lv === 1;
      if (isLv1 || !map.has(key)) {
        map.set(key, w.description);
      }
    });
    return map;
  }, [weapons]);


  const getWeaponDescription = (w: WeaponItem) => w.description || '';
  const isWeaponMaxLvOrNoLv = (w: WeaponItem) => w.isMaxLv ?? true;
  const getComputedCategory = (w: WeaponItem & { category?: string }) => {
    const cat = w.category || '通常武器';
    if (cat === '進化武器' || cat === 'G級進化武器' || cat === '辿異進化武器') {
      const rank = w.rank || '';
      const isGr200to800 = (() => {
        const m = rank.match(/^GR(\d+)$/);
        if (m) {
          const val = parseInt(m[1], 10);
          return val >= 200 && val <= 800;
        }
        return false;
      })();
      if (cat === '辿異進化武器' || w.zenithSkill || isGr200to800) {
        return '辿異進化武器';
      }
      if (rank.startsWith('GR')) {
        return 'G級進化武器';
      }
      if (rank.startsWith('HR') || rank.startsWith('SR')) {
        return '進化武器';
      }
      return rank.startsWith('GR') ? 'G級進化武器' : '進化武器';
    }
    return cat;
  };
  const getEvolutionWeaponDisplayName = (w: WeaponItem) => {
    return w.name.replace(/[\s\/]*Lv\s*\d+$/i, '').trim();
  };

  const getEvolutionLvLabel = (w: WeaponItem) => {
    const nameLvMatch = w.name.match(/\/Lv\s*(\d+)$/i) || w.name.match(/Lv\s*(\d+)$/i);
    if (nameLvMatch) return 'Lv' + nameLvMatch[1];
    if (w.lv && w.lv > 1) return 'Lv' + w.lv;
    if (w.isLevelWeapon || /Lv\s*1$/i.test(w.name)) return 'Lv1';
    if (/Lv\s*50$/i.test(w.name)) return 'Lv50';
    const computedCat = w.category || '通常武器';
    const isEvoCat = computedCat === '進化武器' || computedCat === 'G級進化武器' || computedCat === '辿異進化武器';
    if (isEvoCat && !/Lv\s*\d+/i.test(w.name)) {
      if (w.id.endsWith('100') || w.id === '100') return 'Lv100';
      return 'Lv1';
    }
    if (!isEvoCat && !/Lv\s*\d+/i.test(w.name) && hasLevelVariantsSet.has(`${w.weaponType}:${w.name}`)) {
      return 'Lv1';
    }
    return null;
  };

  const renderSlotsView = (w: WeaponItem & { category?: string }) => {
    const s = Math.max(0, Math.min(3, w.slots));
    const rank = w.rank || '';
    const computedCategory = getComputedCategory(w);

    const isTaïou = computedCategory === '辿異武器' || computedCategory === '辿異進化武器';
    const isSenyū = computedCategory === '遷悠武器' || rank === 'GR100';
    const isGClass = computedCategory === 'G級武器' || computedCategory === 'G級進化武器' || computedCategory === 'G級技巧武器' || computedCategory === '祈歌武器' || rank === 'GR';
    const isHREvolution = computedCategory === '進化武器';

    // ④ HR進化武器（無印進化）は通常スロット扱いに
    if (isHREvolution) {
      if (s === 0) return <span className="text-slate-500 font-mono">-</span>;
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs text-[#e2e8f0]" title="装飾品スロット">
          <span className="text-slate-400 font-sans text-[11px] mr-0.5">スロ:</span>
          {Array.from({ length: s }).map((_, i) => (
            <span key={i} className="text-[#e2e8f0] font-sans">○</span>
          ))}
        </span>
      );
    }

    // 1. 辿異・辿異進化
    if (isTaïou) {
      if (s === 0) return <span className="text-slate-500 font-mono">-</span>;
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs" title="辿異スロット">
          <span className="text-slate-400 font-sans text-[11px] mr-0.5">スロ:</span>
          {Array.from({ length: s }).map((_, i) => {
            const colorClass = i === 0 ? 'text-[#fb7185]' : 'text-[#38bdf8]';
            return (
              <svg key={i} className={`w-3.5 h-3.5 inline-block ${colorClass}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 5 L19 12 L12 19 L5 12 Z" fill="currentColor" stroke="currentColor" strokeWidth="1" />
              </svg>
            );
          })}
        </span>
      );
    }

    // 2. 遷悠武器のみ（ユニバーサルスロット）
    if (isSenyū) {
      if (s === 0) return <span className="text-slate-500 font-mono">-</span>;
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs" title="遷悠スロット">
          <span className="text-slate-400 font-sans text-[11px] mr-0.5">スロ:</span>
          {Array.from({ length: s }).map((_, i) => (
            <svg key={i} className="w-3.5 h-3.5 inline-block text-[#38bdf8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 5 L19 12 L12 19 L5 12 Z" fill="currentColor" stroke="currentColor" strokeWidth="1" />
            </svg>
          ))}
        </span>
      );
    }

    // 3. G級武器・G級進化武器・祈歌武器（シジル専用）
    if (isGClass) {
      if (s === 0) return <span className="text-slate-500 font-mono">-</span>;
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs text-[#e2e8f0]" title="シジル枠">
          <span className="text-slate-400 font-sans text-[11px] mr-0.5">シジル:</span>
          {Array.from({ length: s }).map((_, i) => (
            <span key={i} className="text-[#e2e8f0] font-sans">◇</span>
          ))}
        </span>
      );
    }

    // 4. その他（始種・烈種・覇種・天嵐・剛種・通常・無印進化など）
    if (s === 0) return <span className="text-slate-500 font-mono">-</span>;
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs text-[#e2e8f0]" title="装飾品スロット">
        <span className="text-slate-400 font-sans text-[11px] mr-0.5">スロ:</span>
        {Array.from({ length: s }).map((_, i) => (
          <span key={i} className="text-[#e2e8f0] font-sans">○</span>
        ))}
      </span>
    );
  };

  const handleOpenMaterialModal = (matId: string, matName: string) => {
    setModalMaterialId(matId);
    setModalMaterialName(matName);
  };

  const currentModalMaterialItem = useMemo(() => {
    if (!modalMaterialId && !modalMaterialName) return null;
    return ALL_MATERIALS.find(m => m.id === modalMaterialId || m.name === modalMaterialName) ?? null;
  }, [modalMaterialId, modalMaterialName]);

  const maxSharpnessValue = useMemo(() => {
    let max = 1;
    weapons.forEach(w => {
      if (w.sharpness) {
        const sum1 = w.sharpness.reduce((a, b) => a + b, 0);
        if (sum1 > max) max = sum1;
      }
      if (w.sharpnessPlus1) {
        const sum2 = w.sharpnessPlus1.reduce((a, b) => a + b, 0);
        if (sum2 > max) max = sum2;
      }
    });
    return max;
  }, [weapons]);

  // （maxLvMapは上部の事前集計useMemo内で構築済み）

  const currentModalDetail = useMemo(() => {
    if (!currentModalMaterialItem) return null;
    return DETAILS_MAP[currentModalMaterialItem.id] ?? null;
  }, [currentModalMaterialItem]);
  
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponItem | null>(null);

  // 武器種が切り替わったら、選択中武器をその武器種の先頭（または最初のマッチ）にリセット
  useEffect(() => {
    if (weapons.length > 0) {
      setSelectedWeapon(weapons[0] ?? null);
    } else {
      setSelectedWeapon(null);
    }
  }, [weapons]);

  const { weaponMap, parentMap, childrenMap } = useMemo(() => {
    const wMap = new Map<string, WeaponItem>();
    const pMap = new Map<string, string[]>(); // childCompositeKey -> parentCompositeKeys
    const cMap = new Map<string, string[]>(); // parentCompositeKey -> childCompositeKeys

    // ファイル名（htm名）から武器種へのマッピング
    const htmToWeaponType: Record<string, string> = {
      'katate': '片手剣',
      'souken': '双剣',
      'daitou': '大剣',
      'taitou': '太刀',
      'hammer': 'ハンマー',
      'syuryu': '狩猟笛',
      'lance': 'ランス',
      'gunlance': 'ガンランス',
      'slash': 'スラッシュアックスF',
      'senryu': '穿龍棍',
      'magnet': 'マグネットスパイク',
      'light': 'ライトボウガン',
      'heavy': 'ヘビィボウガン',
      'yumi': '弓',
    };

    weapons.forEach(w => {
      const compositeKey = `${w.weaponType}:${w.id}`;
      wMap.set(compositeKey, w);
    });

    weapons.forEach(w => {
      if (w.paths) {
        w.paths.forEach(p => {
          const currentKey = `${w.weaponType}:${w.id}`;
          const text = p.text || '';
          const href = p.href || '';

          // href から他武器種ファイル名とIDを抽出するパターン (例: souken.htm#100EA)
          let targetWeaponType = w.weaponType;
          let targetId = '';

          if (href.includes('.htm#')) {
            const parts = href.split('.htm#');
            const htmName = parts[0].toLowerCase();
            targetId = parts[1];
            if (htmToWeaponType[htmName]) {
              targetWeaponType = htmToWeaponType[htmName];
            }
          } else if (href.startsWith('#')) {
            targetId = href.replace(/^#/, '');
          }

          if (!targetId) return;
          const targetKey = `${targetWeaponType}:${targetId}`;

          if (!wMap.has(targetKey)) return;

          // path.text が "→" で始まるものは「派生先（子）」
          // path.text が "←" で終わる（または含まれる）ものは「強化元（親）」
          if (text.startsWith('→')) {
            // w の子（派生先）が targetKey
            const children = cMap.get(currentKey) || [];
            if (!children.includes(targetKey)) {
              children.push(targetKey);
            }
            cMap.set(currentKey, children);

            const parents = pMap.get(targetKey) || [];
            if (!parents.includes(currentKey)) {
              parents.push(currentKey);
            }
            pMap.set(targetKey, parents);
          } else if (text.endsWith('←') || text.includes('←')) {
            // w の親（強化元）が targetKey
            const parents = pMap.get(currentKey) || [];
            if (!parents.includes(targetKey)) {
              parents.push(targetKey);
            }
            pMap.set(currentKey, parents);

            const children = cMap.get(targetKey) || [];
            if (!children.includes(currentKey)) {
              children.push(currentKey);
            }
            cMap.set(targetKey, children);
          }
        });
      }
    });

    return { weaponMap: wMap, parentMap: pMap, childrenMap: cMap };
  }, [weapons]);

  interface TreeNode {
    weapon: WeaponItem;
    depth: number;
    prefix: string;
    isCurrent: boolean;
  }

  const weaponTreeNodes = useMemo(() => {
    if (!selectedWeapon) return [];

    const selectedKey = `${selectedWeapon.weaponType}:${selectedWeapon.id}`;

    // 1. 現在の武器から親を辿って最上位ルートをすべて特定（無限ループ防止のため visited 使用）
    const rootKeys = new Set<string>();
    const findRoots = (currKey: string, visited: Set<string>) => {
      if (visited.has(currKey)) return;
      visited.add(currKey);
      const parents = parentMap.get(currKey);
      if (!parents || parents.length === 0) {
        rootKeys.add(currKey);
      } else {
        parents.forEach(pKey => findRoots(pKey, visited));
      }
    };
    findRoots(selectedKey, new Set<string>());

    if (rootKeys.size === 0) {
      rootKeys.add(selectedKey);
    }

    // 2. 各ルートから再帰的に下方向へ展開し、ツリーノードを構築（最大200件上限の安全弁付き）
    const nodes: TreeNode[] = [];
    const visitedNodes = new Set<string>();
    const MAX_TREE_NODES = 200;

    const traverse = (currKey: string, prefixSegments: boolean[]) => {
      if (nodes.length >= MAX_TREE_NODES) return;
      if (visitedNodes.has(currKey)) return;
      visitedNodes.add(currKey);

      const weapon = weaponMap.get(currKey);
      if (!weapon) return;

      // 罫線プレフィックスの構築（等幅フォントで綺麗に階段状に繋がるようにする）
      let prefixStr = '';
      for (let i = 0; i < prefixSegments.length - 1; i++) {
        prefixStr += prefixSegments[i] ? '│ ' : '　';
      }
      if (prefixSegments.length > 0) {
        prefixStr += prefixSegments[prefixSegments.length - 1] ? '├─' : '└─';
      }

      nodes.push({
        weapon,
        depth: prefixSegments.length,
        prefix: prefixStr,
        isCurrent: `${weapon.weaponType}:${weapon.id}` === selectedKey,
      });

      const children = childrenMap.get(currKey) || [];
      children.forEach((childKey, idx) => {
        if (nodes.length >= MAX_TREE_NODES) return;
        const isLast = idx === children.length - 1;
        traverse(childKey, [...prefixSegments, !isLast]);
      });
    };

    rootKeys.forEach(rKey => {
      if (nodes.length < MAX_TREE_NODES) {
        traverse(rKey, []);
      }
    });

    return nodes;
  }, [selectedWeapon, weaponMap, parentMap, childrenMap]);

  const parentRef = useRef<HTMLDivElement>(null);

  // 1. 属性のリスト（ダメージシミュレーター完全準拠：単属性＋複属性の割合表記付き）
  const elementOptions = useMemo(() => {
    return [
      'すべて',
      '無属性',
      '火',
      '水',
      '雷',
      '氷',
      '龍',
      '炎 (火70%+龍70%)',
      '雷極 (雷70%+龍70%)',
      '光 (火70%+雷70%)',
      '天翔 (火30%+水100%+雷70%)',
      '熾凍 (火80%+氷80%+龍40%)',
      '黒焔 (火50%+龍150%)',
      '奏 (水100%+氷100%)',
      '闇 (氷80%+龍80%)',
      '風 (雷80%+氷80%)',
      '響 (水100%+龍100%)',
      '紅魔 (火150%+龍50%)',
      '灼零 (火125%+氷125%)',
      '皇鳴 (雷150%+龍50%)',
    ];
  }, []);

  const specialSkillOptions = useMemo(() => {
    const set = new Set<string>();
    weapons.forEach(w => {
      if (w.specialSkill && w.specialSkill.trim()) {
        set.add(w.specialSkill.trim());
      }
    });
    return ['すべて', '辿異スキルあり', ...Array.from(set).sort()];
  }, [weapons]);

  const founderSkillOptions = useMemo(() => {
    const set = new Set<string>();
    weapons.forEach(w => {
      const text = `${w.specialSkill || ''} ${w.description || ''} ${w.ammoInfo || ''}`;
      if (text.includes('始種')) {
        const matches = text.match(/≪始種[^＞]*≫/g);
        if (matches) {
          matches.forEach(m => set.add(m));
        } else if (w.rank === '始種' || w.specialSkill?.includes('始種')) {
          if (w.specialSkill) set.add(w.specialSkill.trim());
        }
      }
    });
    return ['すべて', '始種スキルあり', ...Array.from(set).sort()];
  }, [weapons]);

  const getWeaponAttackRate = (w: WeaponItem) => {
    const coeff = WEAPON_COEFFS[w.weaponType] || 1;
    return Math.round(w.attack / coeff);
  };

  const filteredWeapons = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = weapons.filter((w) => {
      if (selectedWeaponType && w.weaponType !== selectedWeaponType) return false;

      if (rarityFilter === 'R1-3' && w.rarity > 3) return false;
      if (rarityFilter === 'R4-6' && (w.rarity < 4 || w.rarity > 6)) return false;
      if (rarityFilter === 'R7-9' && (w.rarity < 7 || w.rarity > 9)) return false;
      if (rarityFilter === 'R10+' && w.rarity < 10) return false;

      // 属性フィルタ（ダメージシミュレーター準拠の単属性・複属性判定）
      if (elementFilter !== 'すべて') {
        if (!w.element) return false;
        const elemStr = w.element.trim();
        const baseElemName = elementFilter.split(' ')[0]; // 例: '炎 (火70%+龍70%)' -> '炎'
        const cleanedElem = elemStr.replace(/[\d\s\(\)\.\+\-]+/g, '').trim();

        if (baseElemName === '無属性') {
          if (elemStr && !elemStr.includes('無') && cleanedElem !== '') return false;
        } else {
          if (cleanedElem !== baseElemName && !elemStr.includes(baseElemName)) return false;
        }
      }

      // 状態異常フィルタ
      if (statusFilter !== 'すべて') {
        if (!w.element || !w.element.includes(statusFilter)) return false;
      }

      // 入手区分（複数選択可）フィルタ
      const activeSources = Object.keys(sourceFilters).filter(k => sourceFilters[k]);
      if (activeSources.length > 0) {
        const textToCheck = `${w.description || ''} ${w.rank || ''} ${w.specialSkill || ''}`;
        const matchedAnySource = activeSources.some(src => {
          if (src === '通常') return !textToCheck.includes('ガチャ') && !textToCheck.includes('キット') && !textToCheck.includes('パッケ') && !textToCheck.includes('イベント') && !textToCheck.includes('猟団');
          return textToCheck.includes(src);
        });
        if (!matchedAnySource) return false;
      }

      // 状態フィルタ ('すべて' | '生産可能' | '最終強化')
      if (weaponStatusFilter === '生産可能') {
        const hasCraft = w.craftMaterials && w.craftMaterials.length > 0;
        const isRootOrCraftable = hasCraft || (!parentMap.has(`${w.weaponType}:${w.id}`) || parentMap.get(`${w.weaponType}:${w.id}`)?.length === 0);
        if (!isRootOrCraftable) return false;
      } else if (weaponStatusFilter === '最終強化') {
        const children = childrenMap.get(`${w.weaponType}:${w.id}`) || [];
        const isTerminal = children.length === 0;
        if (!isTerminal) return false;
      }

      // 種類（旧：区分）フィルタ
      if (categoryFilter !== 'すべて') {
        const computedCategory = getComputedCategory(w);
        if (computedCategory !== categoryFilter) {
          return false;
        }
      }

      // Lv 表示フィルタ (デフォルト: 簡)
      if (lvDisplayFilter !== '全') {
        const evoLabel = getEvolutionLvLabel(w);
        if ((lvDisplayFilter === 'max' || lvDisplayFilter === '最大Lv') && evoLabel === 'Lv1') {
          return false;
        }

        const name = w.name || '';
        const lvMatch = name.match(/Lv\s*(\d+)/i);
        const maxLv = w.lv ?? 1;
        const computedCat = getComputedCategory(w);
        const isEvoCat = computedCat === '進化武器' || computedCat === 'G級進化武器' || computedCat === '辿異進化武器';
        const isLv50 = /Lv\s*50$/i.test(name) || w.lv === 50;
        const effectiveMaxLv = isEvoCat ? 100 : (isLv50 ? 50 : (w.isLevelWeapon ? 50 : maxLv));

        if (lvMatch) {
          const lvNum = parseInt(lvMatch[1], 10);

          if (lvDisplayFilter === '簡') {
            // `Lv: 簡` 選択時は、「初期段階（Lv1）」と「最大段階（Lv50 / Lv100 等）」の両方を表示し、中間レベルのみ除外する
            if (lvNum !== 1 && lvNum !== effectiveMaxLv) {
              return false;
            }
          } else if (lvDisplayFilter === '最大Lv' || lvDisplayFilter === 'max') {
            // レベル制武器（進化武器、isLevelWeapon、あるいは evoLabel === 'Lv1'）について、初期段階（Lv1）を除外
            if (lvNum === 1 && (isEvoCat || w.isLevelWeapon || evoLabel === 'Lv1')) {
              return false;
            }
            if (lvNum !== effectiveMaxLv) {
              return false;
            }
          }
        } else {
          // `Lv` 表記がないもの
          if (lvDisplayFilter === '最大Lv' || lvDisplayFilter === 'max') {
            if (isEvoCat) {
              if (evoLabel !== 'Lv100') {
                return false;
              }
            } else {
              if (!isWeaponMaxLvOrNoLv(w)) {
                return false;
              }
            }
          }
        }
      }

      // リーチフィルタ
      if (reachFilter !== 'すべて') {
        if (!w.reach || !w.reach.includes(reachFilter)) return false;
      }

      // スロットフィルタ
      if (slotsFilter === 'スロ1以上') {
        if (w.slots < 1) return false;
      } else if (slotsFilter === 'スロ2以上') {
        if (w.slots < 2) return false;
      } else if (slotsFilter === 'スロ3') {
        if (w.slots !== 3) return false;
      }

      // 砲撃タイプフィルタ (ガンランス専用)
      if (selectedWeaponType === 'ガンランス' && shellTypeFilter !== 'すべて') {
        if (!w.shellType || !w.shellType.includes(shellTypeFilter)) return false;
      }

      // ビン種フィルタ (スラッシュアックスF専用)
      if (selectedWeaponType === 'スラッシュアックスF' && bottleFilter !== 'すべて') {
        if (!w.bottleInfo || !w.bottleInfo.includes(bottleFilter)) return false;
      }

      // 音色フィルタ (狩猟笛専用)
      if (selectedWeaponType === '狩猟笛' && hornMelodyFilter !== 'すべて') {
        const getNormalizedNotesArray = (weapon: WeaponItem) => {
          if (weapon.notes && Array.isArray(weapon.notes) && weapon.notes.length > 0) {
            return weapon.notes.map(n => n.trim()).filter(Boolean);
          }
          if (weapon.melodyInfo) {
            return weapon.melodyInfo.split(/[・,\/\s+]+/).map(n => n.trim()).filter(Boolean);
          }
          return [];
        };
        const weaponNotesArr = getNormalizedNotesArray(w);
        const filterNotesArr = hornMelodyFilter.split(/[・,\/\s+]+/).map(n => n.trim()).filter(Boolean);
        if (weaponNotesArr.length !== filterNotesArr.length || !weaponNotesArr.every((n, i) => n === filterNotesArr[i])) {
          return false;
        }
      }
      // ボウガン専用フィルタ（ライト・ヘビィ共通：装填・反動・弾速・弾種1/2・特殊弾、ライト：速射、ヘビィ：排熱）
      if (selectedWeaponType === 'ライトボウガン' || selectedWeaponType === 'ヘビィボウガン') {
        if (lbgReloadFilter !== 'すべて' && w.reload !== lbgReloadFilter) return false;
        if (lbgRecoilFilter !== 'すべて' && w.recoil !== lbgRecoilFilter) return false;
        if (lbgBulletSpeedFilter !== 'すべて' && w.bulletSpeed !== lbgBulletSpeedFilter) return false;

        const canLoadAmmo = (ammoSpec: string): boolean => {
          if (ammoSpec === 'すべて') return true;
          const ammoMap = w.ammo || {};
          const m = ammoSpec.match(/^(通常|貫通|散弾|徹甲|拡散|回復|毒弾|麻痺|睡眠)([1-3])$/);
          if (m) {
            const raw = ammoMap[m[1]];
            if (!raw || raw === '-') return false;
            const parts = raw.split('/');
            const idx = parseInt(m[2], 10) - 1;
            const slot = parts[idx]?.trim();
            return Boolean(slot && slot !== '-');
          }
          const val = ammoMap[ammoSpec];
          return Boolean(val && val !== '-');
        };
        if (!canLoadAmmo(lbgAmmoFilter1)) return false;
        if (!canLoadAmmo(lbgAmmoFilter2)) return false;

        if (selectedWeaponType === 'ライトボウガン' && lbgRapidFilter !== 'すべて') {
          const rfList = w.rapidFire || [];
          if (lbgRapidFilter === '速射あり') {
            const hasRegular = rfList.some(r => r.type === '速射');
            const hasStringInfo = w.rapidInfo?.includes('速射') && !w.rapidInfo?.includes('超速射');
            if (!hasRegular && !hasStringInfo && rfList.length === 0) return false;
          } else if (lbgRapidFilter === '超速射あり') {
            const hasSuper = rfList.some(r => r.type === '超速射') || w.rapidInfo?.includes('超速射');
            if (!hasSuper) return false;
          } else if (lbgRapidFilter.includes(': ')) {
            const [targetType, targetAmmo] = lbgRapidFilter.split(': ');
            const matchedExact = rfList.some(r => r.type === targetType && r.ammo === targetAmmo);
            if (!matchedExact) return false;
          } else {
            const matchedAmmo = rfList.some(r => r.ammo === lbgRapidFilter) || Boolean(w.rapidInfo?.includes(lbgRapidFilter));
            if (!matchedAmmo) return false;
          }
        }

        if (lbgSpecialAmmoFilter !== 'すべて') {
          const ammoMap = w.ammo || {};
          const val = ammoMap[lbgSpecialAmmoFilter];
          if (!val || val === '-' || val === '') return false;
        }
      }

      // 辿異スキルフィルタ
      if (targetSpecialSkill !== 'すべて') {
        if (targetSpecialSkill === '辿異スキルあり') {
          if (!w.specialSkill || !w.specialSkill.trim()) return false;
        } else {
          if (!w.specialSkill || !w.specialSkill.includes(targetSpecialSkill)) return false;
        }
      }

      // 始種スキルフィルタ
      if (targetFounderSkill !== 'すべて') {
        const text = `${w.specialSkill || ''} ${w.description || ''} ${w.ammoInfo || ''}`;
        if (targetFounderSkill === '始種スキルあり') {
          if (!text.includes('始種')) return false;
        } else {
          if (!text.includes(targetFounderSkill)) return false;
        }
      }

      if (!q) return true;

      const matchName = w.name.toLowerCase().includes(q);
      const matchDesc = w.description.toLowerCase().includes(q);
      const matchSkill = w.specialSkill?.toLowerCase().includes(q) ?? false;
      const matchId = w.id.toLowerCase() === q;
      const matchCraft = w.craftMaterials?.some(m => m.name.toLowerCase().includes(q) || m.id === q);
      const matchUpgrade = w.upgradeMaterials?.some(m => m.name.toLowerCase().includes(q) || m.id === q);

      return matchName || matchDesc || matchSkill || matchId || matchCraft || matchUpgrade;
    });

    if (sortBy === 'attackRateDesc') {
      list = [...list].sort((a, b) => getWeaponAttackRate(b) - getWeaponAttackRate(a));
    } else if (sortBy === 'attackDesc') {
      list = [...list].sort((a, b) => b.attack - a.attack);
    } else if (sortBy === 'attackAsc') {
      list = [...list].sort((a, b) => a.attack - b.attack);
    }

    return list;
  }, [weapons, selectedWeaponType, query, rarityFilter, elementFilter, statusFilter, categoryFilter, lvDisplayFilter, weaponStatusFilter, reachFilter, slotsFilter, shellTypeFilter, bottleFilter, hornMelodyFilter, lbgReloadFilter, lbgRecoilFilter, lbgBulletSpeedFilter, lbgAmmoFilter1, lbgAmmoFilter2, lbgRapidFilter, lbgSpecialAmmoFilter, targetSpecialSkill, targetFounderSkill, sortBy, parentMap, childrenMap]);

  // リストの項目（武器 or 境界バー）を構築する配列
  const virtualListItems = useMemo(() => {
    if (sortBy !== 'attackRateDesc') {
      return filteredWeapons.map(w => ({ type: 'weapon' as const, weapon: w }));
    }
    const result: Array<{ type: 'weapon'; weapon: WeaponItem } | { type: 'separator'; attackRate: number }> = [];
    let lastRate: number | null = null;
    filteredWeapons.forEach(w => {
      const rate = getWeaponAttackRate(w);
      if (lastRate === null || lastRate !== rate) {
        result.push({ type: 'separator', attackRate: rate });
        lastRate = rate;
      }
      result.push({ type: 'weapon', weapon: w });
    });
    return result;
  }, [filteredWeapons, sortBy]);

  const rowVirtualizer = useVirtualizer({
    count: virtualListItems.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) => {
      return virtualListItems[index].type === 'separator' ? 28 : 52;
    },
    overscan: 15,
  });

  const hornMelodyOptions = useMemo(() => {
    if (selectedWeaponType !== '狩猟笛') return [];
    const set = new Set<string>();
    weapons.forEach(w => {
      if (w.notes && Array.isArray(w.notes) && w.notes.length > 0) {
        set.add(w.notes.join('・'));
      } else if (w.melodyInfo && w.melodyInfo.trim()) {
        set.add(w.melodyInfo.trim());
      }
    });
    return ['すべて', ...Array.from(set).sort()];
  }, [weapons, selectedWeaponType]);

  const handleWeaponTypeChange = (wType: string) => {
    setSelectedWeaponType(wType);
    setShellTypeFilter('すべて');
    setBottleFilter('すべて');
    setHornMelodyFilter('すべて');
    setLbgReloadFilter('すべて');
    setLbgRecoilFilter('すべて');
    setLbgBulletSpeedFilter('すべて');
    setLbgAmmoFilter1('すべて');
    setLbgAmmoFilter2('すべて');
    setLbgRapidFilter('すべて');
    setLbgSpecialAmmoFilter('すべて');
  };






  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-950 text-slate-100">
      <div className="bg-slate-900 border-b border-slate-800 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {WEAPON_TYPES.map((wType) => {
          const isActive = selectedWeaponType === wType;
          return (
            <button
              key={wType}
              onClick={() => handleWeaponTypeChange(wType)}
              className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              {getWeaponIconSrc(wType) ? (
                <img src={getWeaponIconSrc(wType)!} alt={wType} className={`w-4 h-4 object-contain ${isActive ? 'filter brightness-0' : 'filter brightness-0 invert'}`} />
              ) : (
                <Sword className="w-3.5 h-3.5" />
              )}
              {wType}
            </button>
          );
        })}
      </div>

      <div className="border-b border-slate-800 bg-slate-900/60 px-4 py-2.5 flex flex-wrap items-center gap-2.5 shrink-0">
        <div className="relative w-60">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="武器名・素材名・辿異スキル・説明文..."
            className="w-full bg-slate-950 border border-slate-700 rounded pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex gap-1">
          {RARITY_FILTERS.map((rf) => (
            <button
              key={rf}
              onClick={() => setRarityFilter(rf)}
              className={`px-2 py-1 rounded text-xs transition ${
                rarityFilter === rf
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {rf}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">種類:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="すべて">すべて</option>
            <option value="辿異武器">辿異武器</option>
            <option value="辿異進化武器">辿異進化武器</option>
            <option value="G級進化武器">G級進化武器</option>
            <option value="進化武器">進化武器</option>
            <option value="始種武器">始種武器</option>
            <option value="烈種武器">烈種武器</option>
            <option value="覇種武器">覇種武器</option>
            <option value="天嵐武器">天嵐武器</option>
            <option value="剛種武器">剛種武器</option>
            <option value="遷悠武器">遷悠武器</option>
            <option value="G級技巧武器">G級技巧武器</option>
            <option value="祈歌武器">祈歌武器</option>
            <option value="G級武器">G級武器</option>
            <option value="通常武器">通常武器</option>
          </select>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">Lv:</span>
          <select
            value={lvDisplayFilter}
            onChange={(e) => setLvDisplayFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="簡">簡</option>
            <option value="最大Lv">最大Lv</option>
            <option value="全">全</option>
          </select>
        </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">状態:</span>
          <select
            value={weaponStatusFilter}
            onChange={(e) => setWeaponStatusFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="すべて">すべて</option>
            <option value="生産可能">生産可能</option>
            <option value="最終強化">最終強化</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">属性:</span>
          <select
            value={elementFilter}
            onChange={(e) => setElementFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            {elementOptions.map((elem) => (
              <option key={elem} value={elem}>
                {elem}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">状態異常:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="すべて">すべて</option>
            <option value="毒">毒</option>
            <option value="麻痺">麻痺</option>
            <option value="睡眠">睡眠</option>
            <option value="爆破">爆破</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">リーチ:</span>
          <select
            value={reachFilter}
            onChange={(e) => setReachFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="すべて">すべて</option>
            <option value="極短">極短</option>
            <option value="短">短</option>
            <option value="中">中</option>
            <option value="長">長</option>
            <option value="極長">極長</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">スロ:</span>
          <select
            value={slotsFilter}
            onChange={(e) => setSlotsFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="すべて">すべて</option>
            <option value="スロ1以上">スロ1以上</option>
            <option value="スロ2以上">スロ2以上</option>
            <option value="スロ3">スロ3</option>
          </select>
        </div>
      {selectedWeaponType === 'ガンランス' && (
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">砲撃:</span>
          <select
            value={shellTypeFilter}
            onChange={(e) => setShellTypeFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="すべて">すべて</option>
            <option value="通常型">通常型</option>
            <option value="放射型">放射型</option>
            <option value="拡散型">拡散型</option>
          </select>
        </div>
      )}

      {selectedWeaponType === 'スラッシュアックスF' && (
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">ビン種:</span>
          <select
            value={bottleFilter}
            onChange={(e) => setBottleFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="すべて">すべて</option>
            <option value="強撃ビン">強撃ビン</option>
            <option value="強属性ビン">強属性ビン</option>
            <option value="スタンビン">スタンビン</option>
            <option value="強異常ビン">強異常ビン</option>
          </select>
        </div>
      )}

        {selectedWeaponType === '狩猟笛' && (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400">音色:</span>
            <select
              value={hornMelodyFilter}
              onChange={(e) => setHornMelodyFilter(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400 max-w-[160px] truncate"
            >
              {hornMelodyOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'すべて' ? 'すべて' : opt}
                </option>
              ))}
            </select>
          </div>
        )}
{(selectedWeaponType === 'ライトボウガン' || selectedWeaponType === 'ヘビィボウガン') && (<><div className="flex items-center gap-1.5 text-xs"><span className="text-slate-400">装填:</span><select value={lbgReloadFilter} onChange={(e) => setLbgReloadFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"><option value="すべて">すべて</option><option value="速い">速い</option><option value="やや速い">やや速い</option><option value="普通">普通</option><option value="やや遅い">やや遅い</option><option value="遅い">遅い</option></select></div><div className="flex items-center gap-1.5 text-xs"><span className="text-slate-400">反動:</span><select value={lbgRecoilFilter} onChange={(e) => setLbgRecoilFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"><option value="すべて">すべて</option><option value="最小">最小</option><option value="極小">極小</option><option value="やや小">やや小</option><option value="中">中</option><option value="やや大">やや大</option><option value="大">大</option></select></div><div className="flex items-center gap-1.5 text-xs"><span className="text-slate-400">弾速:</span><select value={lbgBulletSpeedFilter} onChange={(e) => setLbgBulletSpeedFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"><option value="すべて">すべて</option><option value="速い">速い</option><option value="やや速い">やや速い</option><option value="普通">普通</option><option value="やや遅い">やや遅い</option><option value="遅い">遅い</option></select></div><div className="flex items-center gap-1.5 text-xs"><span className="text-slate-400">弾1:</span><select value={lbgAmmoFilter1} onChange={(e) => setLbgAmmoFilter1(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"><option value="すべて">すべて</option><optgroup label="物理・爆発"><option value="通常1">通常1</option><option value="通常2">通常2</option><option value="通常3">通常3</option><option value="貫通1">貫通1</option><option value="貫通2">貫通2</option><option value="貫通3">貫通3</option><option value="散弾1">散弾1</option><option value="散弾2">散弾2</option><option value="散弾3">散弾3</option><option value="徹甲1">徹甲1</option><option value="徹甲2">徹甲2</option><option value="徹甲3">徹甲3</option><option value="拡散1">拡散1</option><option value="拡散2">拡散2</option><option value="拡散3">拡散3</option></optgroup><optgroup label="回復・状態異常"><option value="回復1">回復1</option><option value="回復2">回復2</option><option value="毒弾1">毒1</option><option value="毒弾2">毒2</option><option value="麻痺1">麻痺1</option><option value="麻痺2">麻痺2</option><option value="睡眠1">睡眠1</option><option value="睡眠2">睡眠2</option></optgroup><optgroup label="属性・補助"><option value="火炎">火炎</option><option value="水冷">水冷</option><option value="電撃">電撃</option><option value="氷結">氷結</option><option value="滅龍">滅龍</option><option value="捕獲">捕獲</option><option value="ペ弾">ペ弾</option><option value="鬼人">鬼人</option><option value="硬化">硬化</option></optgroup></select></div><div className="flex items-center gap-1.5 text-xs"><span className="text-slate-400">弾2:</span><select value={lbgAmmoFilter2} onChange={(e) => setLbgAmmoFilter2(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"><option value="すべて">すべて</option><optgroup label="物理・爆発"><option value="通常1">通常1</option><option value="通常2">通常2</option><option value="通常3">通常3</option><option value="貫通1">貫通1</option><option value="貫通2">貫通2</option><option value="貫通3">貫通3</option><option value="散弾1">散弾1</option><option value="散弾2">散弾2</option><option value="散弾3">散弾3</option><option value="徹甲1">徹甲1</option><option value="徹甲2">徹甲2</option><option value="徹甲3">徹甲3</option><option value="拡散1">拡散1</option><option value="拡散2">拡散2</option><option value="拡散3">拡散3</option></optgroup><optgroup label="回復・状態異常"><option value="回復1">回復1</option><option value="回復2">回復2</option><option value="毒弾1">毒1</option><option value="毒弾2">毒2</option><option value="麻痺1">麻痺1</option><option value="麻痺2">麻痺2</option><option value="睡眠1">睡眠1</option><option value="睡眠2">睡眠2</option></optgroup><optgroup label="属性・補助"><option value="火炎">火炎</option><option value="水冷">水冷</option><option value="電撃">電撃</option><option value="氷結">氷結</option><option value="滅龍">滅龍</option><option value="捕獲">捕獲</option><option value="ペ弾">ペ弾</option><option value="鬼人">鬼人</option><option value="硬化">硬化</option></optgroup></select></div>{selectedWeaponType === 'ライトボウガン' && (<div className="flex items-center gap-1.5 text-xs"><span className="text-slate-400">速射:</span><select value={lbgRapidFilter} onChange={(e) => setLbgRapidFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"><option value="すべて">すべて</option><option value="速射あり">速射あり</option><option value="超速射あり">超速射あり</option><optgroup label="速射"><option value="速射: LV1通常弾">速射: LV1通常弾</option><option value="速射: LV2通常弾">速射: LV2通常弾</option><option value="速射: LV1貫通弾">速射: LV1貫通弾</option><option value="速射: LV1散弾">速射: LV1散弾</option><option value="速射: LV1徹甲榴弾">速射: LV1徹甲榴弾</option><option value="速射: 火炎弾">速射: 火炎弾</option><option value="速射: 水冷弾">速射: 水冷弾</option><option value="速射: 電撃弾">速射: 電撃弾</option><option value="速射: 氷結弾">速射: 氷結弾</option></optgroup><optgroup label="超速射"><option value="超速射: LV2通常弾">超速射: LV2通常弾</option><option value="超速射: LV1貫通弾">超速射: LV1貫通弾</option><option value="超速射: LV1散弾">超速射: LV1散弾</option><option value="超速射: LV1徹甲榴弾">超速射: LV1徹甲榴弾</option><option value="超速射: 火炎弾">超速射: 火炎弾</option><option value="超速射: 水冷弾">超速射: 水冷弾</option><option value="超速射: 電撃弾">超速射: 電撃弾</option><option value="超速射: 氷結弾">超速射: 氷結弾</option></optgroup></select></div>)}<div className="flex items-center gap-1.5 text-xs"><span className="text-slate-400">特殊弾:</span><select value={lbgSpecialAmmoFilter} onChange={(e) => setLbgSpecialAmmoFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400"><option value="すべて">すべて</option>{selectedWeaponType === 'ライトボウガン' ? (<><option value="強酸弾">強酸弾対応</option><option value="龍酸弾">龍酸弾対応</option></>) : (<><option value="爆撃弾">爆撃弾対応</option><option value="火爆撃弾">火爆撃弾対応</option><option value="水爆撃弾">水爆撃弾対応</option><option value="雷爆撃弾">雷爆撃弾対応</option><option value="氷爆撃弾">氷爆撃弾対応</option><option value="龍爆撃弾">龍爆撃弾対応</option></>)}</select></div></>)}

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">辿異スキル:</span>
          <select
            value={targetSpecialSkill}
            onChange={(e) => setTargetSpecialSkill(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400 max-w-[140px] truncate"
          >
            {specialSkillOptions.map((skill) => (
              <option key={skill} value={skill}>
                {skill}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">始種スキル:</span>
          <select
            value={targetFounderSkill}
            onChange={(e) => setTargetFounderSkill(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-400 max-w-[140px] truncate"
          >
            {founderSkillOptions.map((fSkill) => (
              <option key={fSkill} value={fSkill}>
                {fSkill}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">並び順:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-amber-300 font-medium focus:outline-none focus:border-amber-400"
          >
            <option value="default">デフォルト</option>
            <option value="attackRateDesc">攻撃力（武器倍率）順</option>
            <option value="attackDesc">表示攻撃力 高い順</option>
            <option value="attackAsc">表示攻撃力 低い順</option>
          </select>
        </div>

        <div className="ml-auto text-xs text-slate-400">
          該当武器: <span className="text-amber-400 font-bold">{filteredWeapons.length.toLocaleString()}</span> 件
        </div>
      </div>

      <div className="bg-amber-950/30 border-b border-amber-500/30 px-4 py-1.5 text-xs text-amber-200/90 flex items-center gap-2 shrink-0">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
        <span>※ 弓のビン情報は現在未実装です（順次対応予定）。</span>
      </div>

      <main className="flex-1 flex overflow-hidden">
        <div ref={parentRef} className="w-5/12 border-r border-slate-800 overflow-y-auto relative">
          {isLoadingWeapons && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/80 z-10 text-slate-400 text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
              <span>武器データを読み込み中...</span>
            </div>
          )}
          <div
            style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}
            className="w-full"
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const rowItem = virtualListItems[virtualRow.index];
              
              if (rowItem.type === 'separator') {
                return (
                  <div
                    key={`sep-${virtualRow.index}`}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                    className="bg-cyan-950/80 border-y border-cyan-500/50 px-4 flex items-center text-xs font-bold text-cyan-300 tracking-wider shadow-inner"
                  >
                    - 武器倍率: {rowItem.attackRate} -
                  </div>
                );
              }

              const weapon = rowItem.weapon;
              const isSelected = selectedWeapon?.id === weapon.id;
              const rate = getWeaponAttackRate(weapon);
              return (
                <div
                  key={weapon.id}
                  onClick={() => setSelectedWeapon(weapon)}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className={`px-3.5 flex items-center justify-between border-b border-slate-800/60 cursor-pointer text-sm transition ${
                    isSelected ? 'bg-amber-500/15 text-amber-300' : 'hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span className="text-xs px-1.5 py-0.5 rounded bg-slate-800 text-amber-400/90 font-mono w-9 text-center shrink-0">
                      R{weapon.rarity}
                    </span>
                    <div className="truncate">
                      <div className="font-medium truncate flex items-center gap-1.5">
                        <span>{getEvolutionWeaponDisplayName(weapon)}</span>
                        {(() => {
                          const evoLabel = getEvolutionLvLabel(weapon);
                          if (!evoLabel) return null;
                          return (
                            <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold font-mono shrink-0">
                              {evoLabel}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-2">
                        <span>攻:{weapon.attack} <span className="text-cyan-300 font-mono">(倍率:{rate})</span></span>
                        {weapon.element && <span className="text-emerald-400">{weapon.element}</span>}
                        {weapon.affinity !== 0 && (
                          <span className={weapon.affinity > 0 ? 'text-sky-400' : 'text-rose-400'}>
                            会:{weapon.affinity}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0 text-[11px]">
                    {weapon.weaponType === '狩猟笛' && (weapon.notes || weapon.melodyInfo) ? (
                      <div className="flex items-center gap-0.5 text-xs bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                        {weapon.notes && Array.isArray(weapon.notes) && weapon.notes.length > 0 ? (
                          <span className="inline-flex items-center gap-1 font-mono">
                            {weapon.notes.map((note, idx) => {
                              const trimmed = note.trim();
                              const colorClass = NOTE_TEXT_COLORS[trimmed] || 'text-slate-200';
                              return (
                                <span key={idx} className={`${colorClass} font-bold inline-flex items-center`} title={trimmed}>
                                  ♪<span className="text-[10px] ml-0.5 opacity-90">{trimmed}</span>
                                </span>
                              );
                            })}
                          </span>
                        ) : (
                          renderMelodyNotes(weapon.melodyInfo)
                        )}
                      </div>
                    ) : weapon.weaponType === 'スラッシュアックスF' && weapon.bottleInfo ? (
                      <span className={`px-1.5 py-0.5 rounded border font-mono text-[10px] ${getBottleBadgeClass(weapon.bottleInfo)}`}>
                        {weapon.bottleInfo}
                      </span>
                    ) : weapon.weaponType === 'ガンランス' && weapon.shellType ? (
                      <span className={`px-1.5 py-0.5 rounded border font-mono text-[10px] ${getShellBadgeClass(weapon.shellType)}`}>
                        {weapon.shellType}
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                        {weapon.rank}
                      </span>
                    )}
                    <span className="text-slate-500 font-mono">#{weapon.id}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>


        <div className="w-7/12 p-5 overflow-y-auto bg-slate-950">

          {selectedWeapon ? (
            <div className="space-y-5">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-4 flex-wrap min-w-0">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="px-2 py-0.5 text-xs rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                        RARE {selectedWeapon.rarity}
                      </span>
                      {(() => {
                        const r = selectedWeapon.rank || '';
                        const isG = r.includes('Ｇ') || r.includes('G') || r.includes('GR') || selectedWeapon.rarity >= 20 || r.includes('辿異');
                        const displayRank = r ? r : (isG ? `GR${Math.min(999, Math.max(1, selectedWeapon.rarity * 10))}` : 'HR');
                        return <span className={`px-2 py-0.5 text-xs rounded border font-mono ${isG ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>{displayRank}</span>;
                      })()}
                      <span className="px-2 py-0.5 text-xs rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 font-mono">{selectedWeapon.weaponType}</span>
                      <span className="text-xs text-slate-500 font-mono">#{selectedWeapon.id}</span>
                    </div>
                    <h2 className="text-xl font-bold text-white flex items-center gap-2 truncate">
                      {getWeaponIconSrc(selectedWeapon.weaponType) ? (
                        <img src={getWeaponIconSrc(selectedWeapon.weaponType)!} alt={selectedWeapon.weaponType} className="w-5 h-5 object-contain filter brightness-0 invert shrink-0" />
                      ) : (
                        <Sword className="w-5 h-5 text-amber-400 shrink-0" />
                      )}
                      <span className="truncate">{getEvolutionWeaponDisplayName(selectedWeapon)}</span>
                      {(() => {
                        const evoLabel = getEvolutionLvLabel(selectedWeapon);
                        if (!evoLabel) return null;
                        return (
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold font-mono shrink-0">
                            {evoLabel}
                          </span>
                        );
                      })()}
                    </h2>
                  </div>

                  {/* 斬れ味 or 遠距離情報 / ガンランス砲撃 / 狩猟笛音色 */}
                  {selectedWeapon.weaponType === 'ライトボウガン' || selectedWeapon.weaponType === 'ヘビィボウガン' || selectedWeapon.weaponType === '弓' ? (
                    <div className="bg-[#0d1117] border border-[#30363d] rounded-[4px] px-3 py-1.5 space-y-0.5 text-xs text-slate-300 shrink-0 max-w-xs">
                      {selectedWeapon.weaponType === '弓' ? (
                        <>
                          <div className="text-[10px] text-amber-400 font-bold">溜め攻撃・ビン</div>
                          <div className="truncate"><span className="text-slate-400">矢:</span> {selectedWeapon.shotType || '---'}</div>
                          <div className="truncate"><span className="text-slate-400">ビン:</span> {selectedWeapon.bottleInfo || '---'}</div>
                        </>
                      ) : (
                        <>
                          <div className="text-[10px] text-amber-400 font-bold">ボウガン詳細</div>
                          <div className="flex gap-2.5">
                            <span><span className="text-slate-400">反動:</span> {selectedWeapon.recoil || selectedWeapon.recoilInfo || '---'}</span>
                            <span><span className="text-slate-400">リロード:</span> {selectedWeapon.reload || selectedWeapon.reloadInfo || '---'}</span>
                            <span><span className="text-slate-400">弾速:</span> {selectedWeapon.bulletSpeed || '---'}</span>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      {selectedWeapon.weaponType === 'ガンランス' && (
                        <div className="bg-[#0d1117] border border-[#30363d] rounded-[4px] px-3 py-1.5 space-y-0.5 text-xs text-slate-300 shrink-0 max-w-xs">
                          <div className="text-[10px] text-amber-400 font-bold">砲撃タイプ</div>
                          <div className={`font-bold text-sm truncate px-1.5 py-0.5 rounded border inline-block ${getShellBadgeClass(selectedWeapon.shellType)}`}>{selectedWeapon.shellType || '---'}</div>
                        </div>
                      )}
                      {selectedWeapon.weaponType === 'スラッシュアックスF' && (
                        <div className="bg-[#0d1117] border border-[#30363d] rounded-[4px] px-3 py-1.5 space-y-0.5 text-xs text-slate-300 shrink-0 max-w-xs">
                          <div className="text-[10px] text-amber-400 font-bold">ビン種</div>
                          <div className={`font-bold text-sm truncate px-1.5 py-0.5 rounded border inline-block ${getBottleBadgeClass(selectedWeapon.bottleInfo)}`}>{selectedWeapon.bottleInfo || '---'}</div>
                        </div>
                      )}
                      {selectedWeapon.weaponType === '狩猟笛' && (
                        <div className="bg-[#0d1117] border border-[#30363d] rounded-[4px] px-3 py-1.5 space-y-0.5 text-xs text-slate-300 shrink-0 max-w-xs">
                          <div className="text-[10px] text-amber-400 font-bold flex items-center gap-1">
                            <Music className="w-3 h-3 text-amber-400" /> 音色 (♪×3)
                          </div>
                          <div className="text-sm truncate py-0.5">
                            {selectedWeapon.notes && Array.isArray(selectedWeapon.notes) && selectedWeapon.notes.length > 0 ? (
                              <span className="inline-flex items-center gap-1 font-mono">
                                {selectedWeapon.notes.map((note, idx) => {
                                  const trimmed = note.trim();
                                  const colorClass = NOTE_TEXT_COLORS[trimmed] || 'text-slate-200';
                                  return (
                                    <span key={idx} className={`${colorClass} font-bold inline-flex items-center`} title={trimmed}>
                                      ♪<span className="text-[10px] ml-0.5 opacity-90">{trimmed}</span>
                                    </span>
                                  );
                                })}
                              </span>
                            ) : (
                              renderMelodyNotes(selectedWeapon.melodyInfo)
                            )}
                          </div>
                        </div>
                      )}
                      <div className="w-[220px] sm:w-[260px] bg-[#0d1117] border border-[#30363d] rounded-[4px] px-[8px] py-[6px] space-y-1 shrink-0">
                        <div className="flex items-center justify-between text-[10px] text-[#8b949e]">
                          <span>切れ味 (上:normal / 下:+1)</span>
                          {selectedWeapon.reach && <span className="bg-[#21262d] text-[#e6edf3] px-1.5 py-0.2 rounded text-[9px] font-bold">{selectedWeapon.reach}</span>}
                        </div>
                        <div className="bg-[#5c6370] border border-[#7d8590] p-[1.5px] space-y-[1.5px]">
                          {(() => {
                            const bar = (arr: number[]) => {
                              if (!arr || arr.reduce((a, b) => a + b, 0) <= 0) return <div className="h-[7px] bg-[#3b4048]"></div>;
                              return (
                                <div className="h-[7px] bg-[#3b4048] flex shrink-0 overflow-hidden">
                                  {arr.map((val, idx) => val <= 0 ? null : <div key={idx} className="h-full" style={{ width: `${(val / maxSharpnessValue) * 100}%`, backgroundColor: SHARPNESS_COLORS[idx] || '#5c6370' }} title={`${SHARPNESS_LABELS[idx]}: ${val}`} />)}
                                </div>
                              );
                            };
                            return <>{bar(selectedWeapon.sharpness)}{bar(selectedWeapon.sharpnessPlus1)}</>;
                          })()}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="text-right text-xs text-slate-400 shrink-0">
                  <div>生産/強化費</div>
                  <div className="text-sm font-mono text-slate-200">{selectedWeapon.price.toLocaleString()} z</div>
                </div>
              </div>

              {/* ヘッダー直下：全幅（1行丸々）の説明文・武器固有情報カード */}
              <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-300">説明文・固有情報</h3>
                  {selectedWeapon.reach && (
                    <span className="bg-[#21262d] text-[#e6edf3] px-2 py-0.5 rounded text-[10px] font-bold font-mono">
                      リーチ: {selectedWeapon.reach}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-2.5 rounded border border-slate-800">
                  {(() => {
                    const desc = getWeaponDescription(selectedWeapon);
                    if (desc) return desc;
                    const match = selectedWeapon.name.match(/^(.*?)\s*Lv\s*\d+/i);
                    const baseName = match ? match[1].trim() : selectedWeapon.name.trim();
                    return baseDescriptionMap.get(`${selectedWeapon.weaponType}:${baseName}`) || '説明文はありません。';
                  })()}
                </p>

                {(selectedWeapon.specialSkill || selectedWeapon.ammoInfo || selectedWeapon.melodyInfo || selectedWeapon.shotType || selectedWeapon.recoilInfo || selectedWeapon.reloadInfo) && (
                  <div className="pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                    {selectedWeapon.specialSkill && (
                      <div className="flex gap-1.5 truncate">
                        <span className="text-slate-400 shrink-0">特殊効果:</span>
                        <span className="text-slate-200 truncate">{selectedWeapon.specialSkill}</span>
                      </div>
                    )}
                    {selectedWeapon.ammoInfo && (
                      <div className="flex gap-1.5 truncate">
                        <span className="text-slate-400 shrink-0">弾薬情報:</span>
                        <span className="text-slate-200 truncate">{selectedWeapon.ammoInfo}</span>
                      </div>
                    )}
                    {selectedWeapon.melodyInfo && (
                      <div className="flex gap-1.5 truncate">
                        <span className="text-slate-400 shrink-0">音色効果:</span>
                        <span className="text-slate-200 truncate">{selectedWeapon.melodyInfo}</span>
                      </div>
                    )}
                    {selectedWeapon.shotType && (
                      <div className="flex gap-1.5 truncate">
                        <span className="text-slate-400 shrink-0">射撃タイプ:</span>
                        <span className="text-slate-200 truncate">{selectedWeapon.shotType}</span>
                      </div>
                    )}
                    {selectedWeapon.recoilInfo && (
                      <div className="flex gap-1.5 truncate">
                        <span className="text-slate-400 shrink-0">反動:</span>
                        <span className="text-slate-200 truncate">{selectedWeapon.recoilInfo}</span>
                      </div>
                    )}
                    {selectedWeapon.reloadInfo && (
                      <div className="flex gap-1.5 truncate">
                        <span className="text-slate-400 shrink-0">リロード:</span>
                        <span className="text-slate-200 truncate">{selectedWeapon.reloadInfo}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 狩猟笛専用「吹ける旋律一覧」カード */}
              {selectedWeapon.weaponType === '狩猟笛' && (
                <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <Music className="w-4 h-4 text-amber-400" /> 吹ける旋律一覧
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      全 <span className="text-amber-400 font-bold">{getPlayableMelodies(selectedWeapon.notes && selectedWeapon.notes.length > 0 ? selectedWeapon.notes : selectedWeapon.melodyInfo).length}</span> 旋律
                    </span>
                  </div>

                  {(() => {
                    const playable = getPlayableMelodies(selectedWeapon.notes && selectedWeapon.notes.length > 0 ? selectedWeapon.notes : selectedWeapon.melodyInfo);
                    if (playable.length === 0) {
                      return <div className="text-xs text-slate-500 py-2">吹ける旋律がありません。</div>;
                    }
                    return (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-slate-800 text-slate-400 font-medium">
                              <th className="py-1.5 px-2">旋律名</th>
                              <th className="py-1.5 px-2">譜面順（色付き♪）</th>
                              <th className="py-1.5 px-2 text-right">初回(秒)</th>
                              <th className="py-1.5 px-2 text-right">延長(秒)</th>
                              <th className="py-1.5 px-2 text-right">上限(秒)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60 font-mono">
                            {playable.map((m, idx) => (
                              <tr key={idx} className="hover:bg-slate-950/60 transition">
                                <td className="py-1.5 px-2 font-sans font-medium text-slate-200">{m.name}</td>
                                <td className="py-1.5 px-2">{renderMelodyNotes(m.sequence)}</td>
                                <td className="py-1.5 px-2 text-right text-amber-300">{m.initialSec}s</td>
                                <td className="py-1.5 px-2 text-right text-sky-300">{m.extendSec}s</td>
                                <td className="py-1.5 px-2 text-right text-emerald-300">{m.maxSec}s</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}

                  <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/80 leading-relaxed">
                    ※『桃』は極ノ型・嵐ノ型の音色変換（桜音符）を指します
                  </div>
                </div>
              )}
              {/* ボウガン専用「速射・固有機能・特殊弾」および「装填可能弾種一覧」 */}
              {(selectedWeapon.weaponType === 'ライトボウガン' || selectedWeapon.weaponType === 'ヘビィボウガン') && (
                <>
                  <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-300 flex items-center justify-between">
                      <span>{selectedWeapon.weaponType === 'ライトボウガン' ? '速射・超速射対応弾' : '固有機能・特殊弾'}</span>
                      <span className="text-[10px] text-slate-400 font-normal">
                        {selectedWeapon.weaponType === 'ライトボウガン'
                          ? (selectedWeapon.rapidFire && selectedWeapon.rapidFire.length > 0
                            ? `全 ${selectedWeapon.rapidFire.length} 件`
                            : (selectedWeapon.ammo?.['強酸弾'] && selectedWeapon.ammo['強酸弾'] !== '-' || selectedWeapon.ammo?.['龍酸弾'] && selectedWeapon.ammo['龍酸弾'] !== '-')
                              ? ''
                              : '速射対応弾なし')
                          : (selectedWeapon.heatBeam || ['爆撃弾','火爆撃弾','水爆撃弾','雷爆撃弾','氷爆撃弾','龍爆撃弾'].some(k => selectedWeapon.ammo?.[k] && selectedWeapon.ammo[k] !== '-'))
                            ? ''
                            : '固有機能なし'}
                      </span>
                    </h3>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      {selectedWeapon.weaponType === 'ヘビィボウガン' && selectedWeapon.heatBeam && (
                        <span className="px-2 py-1 rounded text-xs font-mono font-bold inline-flex items-center gap-1 bg-amber-950/80 text-amber-200 border border-amber-500/50">
                          {selectedWeapon.heatBeam}
                        </span>
                      )}
                      {selectedWeapon.weaponType === 'ライトボウガン' && selectedWeapon.ammo?.['強酸弾'] && selectedWeapon.ammo['強酸弾'] !== '-' && (
                        <span className="px-2 py-1 rounded text-xs font-mono font-bold inline-flex items-center gap-1 bg-gradient-to-r from-rose-600/80 to-red-500/80 text-rose-100 border border-rose-400/50 animate-pulse">
                          強酸弾対応
                        </span>
                      )}
                      {selectedWeapon.weaponType === 'ライトボウガン' && selectedWeapon.ammo?.['龍酸弾'] && selectedWeapon.ammo['龍酸弾'] !== '-' && (
                        <span className="px-2 py-1 rounded text-xs font-mono font-bold inline-flex items-center gap-1 bg-gradient-to-r from-purple-600/80 to-indigo-500/80 text-purple-100 border border-purple-400/50 animate-pulse">
                          龍酸弾対応
                        </span>
                      )}
                      {selectedWeapon.weaponType === 'ヘビィボウガン' && [
                        { key: '爆撃弾', cls: 'from-rose-600/80 to-orange-500/80 text-rose-100 border-rose-400/50' },
                        { key: '火爆撃弾', cls: 'from-red-600/80 to-orange-500/80 text-red-100 border-red-400/50' },
                        { key: '水爆撃弾', cls: 'from-sky-600/80 to-blue-500/80 text-sky-100 border-sky-400/50' },
                        { key: '雷爆撃弾', cls: 'from-amber-600/80 to-yellow-500/80 text-amber-100 border-amber-400/50' },
                        { key: '氷爆撃弾', cls: 'from-cyan-600/80 to-teal-500/80 text-cyan-100 border-cyan-400/50' },
                        { key: '龍爆撃弾', cls: 'from-purple-600/80 to-indigo-500/80 text-purple-100 border-purple-400/50' },
                      ].map(({ key, cls }) =>
                        selectedWeapon.ammo?.[key] && selectedWeapon.ammo[key] !== '-' && (
                          <span key={key} className={`px-2 py-1 rounded text-xs font-mono font-bold inline-flex items-center gap-1 bg-gradient-to-r border ${cls} animate-pulse`}>
                            {key}対応
                          </span>
                        )
                      )}
                      {selectedWeapon.rapidFire && selectedWeapon.rapidFire.length > 0 ? (
                        selectedWeapon.rapidFire.map((rf, idx) => (
                          <span
                            key={idx}
                            className={`px-2 py-1 rounded border text-xs font-mono font-bold inline-flex items-center gap-1 ${
                              rf.type.includes('超')
                                ? 'bg-fuchsia-950/60 text-fuchsia-300 border-fuchsia-700/60'
                                : 'bg-sky-950/60 text-sky-300 border-sky-700/60'
                            }`}
                          >
                            <span className="text-[10px] opacity-85 font-sans">{rf.type}:</span>
                            <span>{rf.ammo}</span>
                          </span>
                        ))
                      ) : (!selectedWeapon.ammo?.['強酸弾'] || selectedWeapon.ammo['強酸弾'] === '-') && (!selectedWeapon.ammo?.['龍酸弾'] || selectedWeapon.ammo['龍酸弾'] === '-') && (
                        <div className="text-xs text-slate-500 py-1 font-mono">速射対応弾なし</div>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded bg-slate-900 border border-slate-800 space-y-3">
                    <h3 className="text-xs font-bold text-slate-300">装填可能弾種一覧</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {/* 左カラム：物理・爆発 */}
                      <div className="bg-slate-950 p-2.5 rounded border border-slate-800 space-y-1.5">
                        <div className="text-[11px] text-amber-400 font-bold border-b border-slate-800 pb-1">物理・爆発</div>
                        <div className="space-y-1 font-mono text-xs">
                          {['通常', '貫通', '散弾', '徹甲', '拡散'].map((ammoName) => {
                            const val = selectedWeapon.ammo?.[ammoName];
                            const isValid = val && val !== '-' && val !== '-/-' && val !== '';
                            return (
                              <div key={ammoName} className="flex items-center justify-between text-xs">
                                <span className="text-slate-400">{ammoName}</span>
                                <span className={isValid ? 'text-amber-300 font-bold' : 'text-slate-600'}>
                                  {isValid ? val : '-'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 中カラム：回復・状態異常 */}
                      <div className="bg-slate-950 p-2.5 rounded border border-slate-800 space-y-1.5">
                        <div className="text-[11px] text-cyan-400 font-bold border-b border-slate-800 pb-1">回復・状態異常</div>
                        <div className="space-y-1 font-mono text-xs">
                          {['回復', '毒弾', '麻痺', '睡眠'].map((ammoName) => {
                            const val = selectedWeapon.ammo?.[ammoName];
                            const isValid = val && val !== '-' && val !== '-/-' && val !== '';
                            return (
                              <div key={ammoName} className="flex items-center justify-between text-xs">
                                <span className="text-slate-400">{ammoName}</span>
                                <span className={isValid ? 'text-cyan-300 font-bold' : 'text-slate-600'}>
                                  {isValid ? val : '-'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 右カラム：属性・補助 */}
                      <div className="bg-slate-950 p-2.5 rounded border border-slate-800 space-y-1.5">
                        <div className="text-[11px] text-emerald-400 font-bold border-b border-slate-800 pb-1">属性・補助</div>
                        <div className="space-y-1 font-mono text-xs">
                          {['火炎', '水冷', '電撃', '氷結', '滅龍', ...(selectedWeapon.weaponType === 'ライトボウガン' ? ['強酸弾', '龍酸弾'] : ['爆撃弾', '火爆撃弾', '水爆撃弾', '雷爆撃弾', '氷爆撃弾', '龍爆撃弾']), '捕獲', 'ペ弾', '鬼人', '硬化'].map((ammoName) => {
                            const val = selectedWeapon.ammo?.[ammoName];
                            const isValid = val && val !== '-' && val !== '-/-' && val !== '';
                            const isSpecialAcid = ['強酸弾', '龍酸弾', '爆撃弾', '火爆撃弾', '水爆撃弾', '雷爆撃弾', '氷爆撃弾', '龍爆撃弾'].includes(ammoName);
                            return (
                              <div key={ammoName} className="flex items-center justify-between text-xs">
                                <span className="text-slate-400">{ammoName}</span>
                                <span className={isValid ? (isSpecialAcid ? 'text-rose-300 bg-rose-950/60 px-1 py-0.2 rounded border border-rose-800 font-bold text-[11px]' : 'text-emerald-300 font-bold') : 'text-slate-600'}>
                                  {isValid ? (isSpecialAcid ? '対応' : val) : '-'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
              {/* 3. 4カラム基本ステータス（攻撃力/武器倍率・会心率・属性/状態異常・スロット/防御力） */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-center">
                  <div className="text-slate-400 text-[11px] mb-0.5">攻撃力 / 武器倍率</div>
                  <div className="text-base font-bold font-mono text-amber-400">
                    {selectedWeapon.attack} <span className="text-xs text-cyan-300 font-normal">({getWeaponAttackRate(selectedWeapon)})</span>
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-center">
                  <div className="text-slate-400 text-[11px] mb-0.5">会心率</div>
                  <div className={`text-base font-bold font-mono ${selectedWeapon.affinity > 0 ? 'text-sky-400' : selectedWeapon.affinity < 0 ? 'text-rose-400' : 'text-slate-200'}`}>
                    {selectedWeapon.affinity > 0 ? `+${selectedWeapon.affinity}%` : `${selectedWeapon.affinity}%`}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-center">
                  <div className="text-slate-400 text-[11px] mb-0.5">属性・状態異常</div>
                  <div className="text-sm font-bold text-emerald-400 truncate px-1 pt-0.5">
                    {selectedWeapon.element || '無属性'}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-center">
                  <div className="text-slate-400 text-[11px] mb-0.5">スロット / 防御力</div>
                  <div className="text-xs font-bold font-mono text-slate-200 pt-1 flex items-center justify-center gap-1.5">
                    <span>{renderSlotsView(selectedWeapon)}</span>
                    <span className="text-slate-400 font-normal text-[11px]">防:{selectedWeapon.defense}</span>
                  </div>
                </div>
              </div>

              {/* 生産素材・強化素材の2カラム (grid-cols-1 md:grid-cols-2 gap-4) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">


                {/* 2列目: 生産素材カード */}
                <div className="p-3.5 rounded bg-slate-900 border border-slate-800 h-fit">
                  <h3 className="text-xs font-bold text-slate-300 mb-2">生産素材</h3>
                  {selectedWeapon.craftMaterials && selectedWeapon.craftMaterials.length > 0 ? (
                    <div className="space-y-1.5">
                      {selectedWeapon.craftMaterials.map((mat, i) => (
                        <div
                          key={i}
                          onClick={() => handleOpenMaterialModal(mat.id, mat.name)}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-950 hover:bg-amber-500/20 hover:border-amber-500/40 cursor-pointer transition text-xs border border-slate-800/80 group"
                        >
                          <span className="text-amber-300 group-hover:underline flex items-center gap-1.5 truncate">
                            <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate">{mat.name}</span>
                          </span>
                          <span className="font-mono text-slate-400 shrink-0">×{mat.quantity}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 py-2">生産不可 / 素材データなし</div>
                  )}
                </div>

                {/* 3列目: 強化素材カード */}
                <div className="p-3.5 rounded bg-slate-900 border border-slate-800 h-fit">
                  <h3 className="text-xs font-bold text-slate-300 mb-2">強化素材</h3>
                  {selectedWeapon.upgradeMaterials && selectedWeapon.upgradeMaterials.length > 0 ? (
                    <div className="space-y-1.5">
                      {selectedWeapon.upgradeMaterials.map((mat, i) => (
                        <div
                          key={i}
                          onClick={() => handleOpenMaterialModal(mat.id, mat.name)}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-950 hover:bg-amber-500/20 hover:border-amber-500/40 cursor-pointer transition text-xs border border-slate-800/80 group"
                        >
                          <span className="text-amber-300 group-hover:underline flex items-center gap-1.5 truncate">
                            <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate">{mat.name}</span>
                          </span>
                          <span className="font-mono text-slate-400 shrink-0">×{mat.quantity}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 py-2">強化素材なし</div>
                  )}
                </div>
              </div>
              {/* 派生ルート（全階層ツリー） */}
              <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-2">
                <h3 className="text-xs font-bold text-slate-300 flex items-center justify-between">
                  <span>派生ルート（全階層ツリー）</span>
                  <span className="text-[10px] text-slate-400 font-normal">全 {weaponTreeNodes.length} 段階</span>
                </h3>
                {weaponTreeNodes.length > 0 ? (
                  <div className="bg-slate-950 rounded border border-slate-800 p-1.5 max-h-72 overflow-y-auto space-y-0.5 font-mono text-xs">
                    {weaponTreeNodes.map((node) => {
                      const w = node.weapon;
                      const isCurrent = node.isCurrent;
                      const rate = getWeaponAttackRate(w);
                      return (
                        <div
                          key={`${w.weaponType}:${w.id}`}
                          onClick={() => {
                            setSelectedWeaponType(w.weaponType);
                            setSelectedWeapon(w);
                          }}
                          className={`flex items-center justify-between px-2 py-1 rounded cursor-pointer transition ${
                            isCurrent
                              ? 'bg-amber-500/25 border border-amber-500/60 text-amber-300 font-bold shadow'
                              : 'hover:bg-slate-900 text-slate-300 font-normal border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="text-slate-400 whitespace-nowrap text-[11px] select-none font-mono">
                              {node.prefix}
                            </span>
                            <span className="px-1 py-0.5 rounded bg-slate-900 text-amber-400 text-[10px] shrink-0 font-mono">
                              R{w.rarity}
                            </span>
                            <span className="px-1 py-0.5 rounded bg-slate-900 text-sky-300 text-[10px] shrink-0">
                              {w.weaponType}
                            </span>
                            <span className="truncate hover:underline">{w.name}</span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-bold shrink-0">
                                選択中
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0 text-[11px] text-slate-400 font-mono">
                            <span>攻:{w.attack} <span className="text-cyan-300">(倍:{rate})</span></span>
                            {w.element && <span className="text-emerald-400">{w.element}</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500">派生ルートデータなし</div>
                )}
              </div>


            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-500 text-sm">
              左のリストから武器を選択してください
            </div>
          )}
        </div>
      </main>

      {/* 素材詳細ポップアップモーダル */}
      {modalMaterialId !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setModalMaterialId(null)}
        >
          <div
            className="bg-slate-900 border border-amber-500/50 rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* モーダルヘッダー */}
            <div className="bg-slate-950 px-5 py-3 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-400" />
                <span className="font-bold text-base text-white">{currentModalMaterialItem?.name || modalMaterialName}</span>
                {currentModalMaterialItem && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono">
                    RARE {currentModalMaterialItem.rarity}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {currentModalMaterialItem && onSelectMaterial && onSelectTab && (
                  <button
                    onClick={() => {
                      window.open(`./?tab=materials&item=${encodeURIComponent(currentModalMaterialItem.id)}`, '_blank', 'noopener,noreferrer');
                      setModalMaterialId(null);
                    }}
                    className="px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 text-xs font-bold transition flex items-center gap-1"
                    title="素材タブで詳しく開く"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    素材タブで詳しく開く
                  </button>
                )}
                <button
                  onClick={() => setModalMaterialId(null)}
                  className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition"
                  title="閉じる"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* モーダルコンテンツ */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {currentModalMaterialItem ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded bg-slate-950 border border-slate-800">
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400 font-mono flex items-center gap-1">
                        <Hash className="w-3.5 h-3.5" />
                        {currentModalMaterialItem.id}
                      </span>
                      <span className="text-slate-400">HR要: <strong className="text-slate-200">{currentModalMaterialItem.hrReq}</strong></span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span>最大所持: <strong className="text-slate-200">{currentModalMaterialItem.maxStack}個</strong></span>
                      <span>売値: <strong className="text-amber-300 font-mono">{currentModalMaterialItem.price.toLocaleString()} z</strong></span>
                    </div>
                  </div>

                  <div className="p-3 rounded bg-slate-950/80 border border-slate-800 text-slate-300 flex items-start gap-2">
                    <FileText className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{currentModalMaterialItem.description || '説明文はありません。'}</span>
                  </div>

                  {currentModalDetail ? (
                    <div className="space-y-4">
                      {/* 入手方法（モンスター） */}
                      {currentModalDetail.monsters.length > 0 && (
                        <div>
                          <div className="font-bold text-rose-300 mb-1.5">モンスター剥ぎ取り・部位破壊 ({currentModalDetail.monsters.length})</div>
                          <div className="border border-slate-800 rounded overflow-hidden">
                            <table className="w-full text-xs">
                              <thead className="bg-slate-900 text-slate-400">
                                <tr>
                                  <th className="py-1 px-2.5 text-left w-16">ランク</th>
                                  <th className="py-1 px-2.5 text-left w-36">モンスター</th>
                                  <th className="py-1 px-2.5 text-left">部位・方法・確率</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/60">
                                {currentModalDetail.monsters.map((m, i) => (
                                  <tr key={i} className="hover:bg-slate-900/40">
                                    <td className="py-1 px-2.5 text-slate-400">{m.rank}</td>
                                    <td className="py-1 px-2.5 font-medium text-slate-200">{m.target}</td>
                                    <td className="py-1 px-2.5 text-amber-300">{m.detail}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* クエスト報酬 */}
                      {currentModalDetail.quests.length > 0 && (
                        <div>
                          <div className="font-bold text-sky-300 mb-1.5">クエスト報酬 ({currentModalDetail.quests.length})</div>
                          <div className="border border-slate-800 rounded overflow-hidden max-h-48 overflow-y-auto">
                            <table className="w-full text-xs">
                              <thead className="bg-slate-900 text-slate-400 sticky top-0">
                                <tr>
                                  <th className="py-1 px-2 text-left w-14">ランク</th>
                                  <th className="py-1 px-2 text-left">クエスト名</th>
                                  <th className="py-1 px-2 text-left w-24">報酬枠</th>
                                  <th className="py-1 px-2 text-right w-24">確率</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/60">
                                {currentModalDetail.quests.map((q, i) => (
                                  <tr key={i} className="hover:bg-slate-900/40">
                                    <td className="py-1 px-2 text-slate-400">{q.rank}</td>
                                    <td className="py-1 px-2 text-slate-200">{q.quest}</td>
                                    <td className="py-1 px-2 text-slate-300">{q.slot}</td>
                                    <td className="py-1 px-2 text-right font-mono text-amber-300">{q.rate || '-'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* 採取情報 */}
                      {currentModalDetail.saisyu.length > 0 && (
                        <div>
                          <div className="font-bold text-emerald-300 mb-1.5">採取・採掘・虫・釣り ({currentModalDetail.saisyu.length})</div>
                          <div className="border border-slate-800 rounded overflow-hidden">
                            <table className="w-full text-xs">
                              <thead className="bg-slate-900 text-slate-400">
                                <tr>
                                  <th className="py-1 px-2.5 text-left w-16">ランク</th>
                                  <th className="py-1 px-2.5 text-left">フィールド・エリア</th>
                                  <th className="py-1 px-2.5 text-left w-24">方法</th>
                                  <th className="py-1 px-2.5 text-right w-16">確率</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/60">
                                {currentModalDetail.saisyu.map((s, i) => (
                                  <tr key={i} className="hover:bg-slate-900/40">
                                    <td className="py-1 px-2.5 text-slate-400">{s.rank}</td>
                                    <td className="py-1 px-2.5 text-slate-200">{s.location}</td>
                                    <td className="py-1 px-2.5 text-slate-300">{s.method}</td>
                                    <td className="py-1 px-2.5 text-right font-mono text-emerald-300">{s.rate || '-'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Rain情報 */}
                      {currentModalDetail.rainInfo && (
                        <div className="p-3 rounded bg-sky-950/40 border border-sky-800/60 space-y-1.5">
                          <div className="font-bold text-sky-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" />
                            Rainサーバー価格・入手情報
                          </div>
                          {currentModalDetail.rainInfo.price && (
                            <div>価格: <strong className="text-amber-300 font-mono">{currentModalDetail.rainInfo.price}</strong></div>
                          )}
                          {currentModalDetail.rainInfo.sources && currentModalDetail.rainInfo.sources.map((src, i) => (
                            <div key={i} className="text-sky-300">・{src}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-6 text-slate-500">詳細データがありません</div>
                  )}
                </>
              ) : (
                <div className="text-center py-8 text-slate-400">
                  素材「{modalMaterialName}」の詳細情報が見つかりませんでした。
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


