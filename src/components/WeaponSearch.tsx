import { useState, useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Search,
  Sword,
} from 'lucide-react';
import weaponsData from '../data/weapons.json';

export interface WeaponItem {
  id: string;
  name: string;
  weaponType: string;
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
}

const ALL_WEAPONS = weaponsData as WeaponItem[];

const WEAPON_TYPES = [
  '片手剣', '双剣', '大剣', '太刀', 'ハンマー', '狩猟笛',
  'ランス', 'ガンランス', 'スラッシュアックスF', '穿龍棍',
  'マグネットスパイク', 'ライトボウガン', 'ヘビィボウガン', '弓'
];

const RARITY_FILTERS = ['すべて', 'R1-3', 'R4-6', 'R7-9', 'R10+'];

const SHARPNESS_COLORS = [
  'bg-red-600', 'bg-orange-500', 'bg-yellow-400', 'bg-green-500',
  'bg-blue-600', 'bg-slate-100', 'bg-purple-600', 'bg-sky-300'
];

const SHARPNESS_LABELS = ['赤', '橙', '黄', '緑', '青', '白', '紫', '空'];

interface WeaponSearchProps {
  onSelectMaterial?: (materialId: string, materialName: string) => void;
}

export default function WeaponSearch({ onSelectMaterial: _onSelectMaterial }: WeaponSearchProps) {

  const [selectedWeaponType, setSelectedWeaponType] = useState<string>('片手剣');
  const [query, setQuery] = useState<string>('');
  const [rarityFilter, setRarityFilter] = useState<string>('すべて');
  const [elementFilter, setElementFilter] = useState<string>('すべて');
  
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponItem | null>(() => {
    return ALL_WEAPONS.find(w => w.weaponType === '片手剣') ?? ALL_WEAPONS[0] ?? null;
  });

  const parentRef = useRef<HTMLDivElement>(null);

  const elementOptions = useMemo(() => {
    const set = new Set<string>();
    ALL_WEAPONS.forEach(w => {
      if (w.element && w.element.trim()) {
        set.add(w.element.trim());
      }
    });
    return ['すべて', ...Array.from(set).slice(0, 30)];
  }, []);

  const filteredWeapons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_WEAPONS.filter((w) => {
      if (selectedWeaponType && w.weaponType !== selectedWeaponType) return false;

      if (rarityFilter === 'R1-3' && w.rarity > 3) return false;
      if (rarityFilter === 'R4-6' && (w.rarity < 4 || w.rarity > 6)) return false;
      if (rarityFilter === 'R7-9' && (w.rarity < 7 || w.rarity > 9)) return false;
      if (rarityFilter === 'R10+' && w.rarity < 10) return false;

      if (elementFilter !== 'すべて' && w.element !== elementFilter) return false;

      if (!q) return true;

      const matchName = w.name.toLowerCase().includes(q);
      const matchDesc = w.description.toLowerCase().includes(q);
      const matchSkill = w.specialSkill?.toLowerCase().includes(q) ?? false;
      const matchId = w.id.toLowerCase() === q;
      const matchCraft = w.craftMaterials?.some(m => m.name.toLowerCase().includes(q) || m.id === q);
      const matchUpgrade = w.upgradeMaterials?.some(m => m.name.toLowerCase().includes(q) || m.id === q);

      return matchName || matchDesc || matchSkill || matchId || matchCraft || matchUpgrade;
    });
  }, [selectedWeaponType, query, rarityFilter, elementFilter]);

  const rowVirtualizer = useVirtualizer({
    count: filteredWeapons.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 52,
    overscan: 15,
  });

  const handleWeaponTypeChange = (wType: string) => {
    setSelectedWeaponType(wType);
    const firstMatch = ALL_WEAPONS.find(w => w.weaponType === wType);
    if (firstMatch) {
      setSelectedWeapon(firstMatch);
    } else {
      setSelectedWeapon(null);
    }
  };

  const handleSelectWeaponByIdOrHref = (href: string) => {
    const cleanId = href.replace(/^#/, '');
    const found = ALL_WEAPONS.find(w => w.id === cleanId);
    if (found) {
      setSelectedWeaponType(found.weaponType);
      setSelectedWeapon(found);
    }
  };
  void handleSelectWeaponByIdOrHref;

  const renderSharpnessBar = (sharpnessArr: number[]) => {
    if (!sharpnessArr || sharpnessArr.length === 0) return <span className="text-slate-500 text-xs">-</span>;
    const total = sharpnessArr.reduce((acc, val) => acc + val, 0);
    if (total <= 0) {
      return <div className="h-3 w-full bg-slate-800 rounded"></div>;
    }

    return (
      <div className="flex h-3.5 w-full bg-slate-900 rounded overflow-hidden border border-slate-700 shadow-inner">
        {sharpnessArr.map((val, idx) => {
          if (val <= 0) return null;
          return (
            <div
              key={idx}
              className={`${SHARPNESS_COLORS[idx] || 'bg-slate-650'} h-full transition-all`}
              style={{ width: `${Math.max(val, 2)}px`, flexGrow: val, minWidth: val > 0 ? '4px' : '0' }}
              title={`${SHARPNESS_LABELS[idx]}: ${val}`}
            />
          );
        })}
      </div>
    );
  };
  void renderSharpnessBar;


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
              <Sword className="w-3.5 h-3.5" />
              {wType}
            </button>
          );
        })}
      </div>

      <div className="border-b border-slate-800 bg-slate-900/60 px-4 py-2.5 flex flex-wrap items-center gap-3 shrink-0">
        <div className="relative w-72">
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
              className={`px-2.5 py-1 rounded text-xs transition ${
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

        <div className="ml-auto text-xs text-slate-400">
          該当武器: <span className="text-amber-400 font-bold">{filteredWeapons.length.toLocaleString()}</span> 件
        </div>
      </div>

      <main className="flex-1 flex overflow-hidden">
        <div ref={parentRef} className="w-5/12 border-r border-slate-800 overflow-y-auto">
          <div
            style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}
            className="w-full"
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const weapon = filteredWeapons[virtualRow.index];
              const isSelected = selectedWeapon?.id === weapon.id;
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
                      <div className="font-medium truncate">{weapon.name}</div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-2">
                        <span>攻:{weapon.attack}</span>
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
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                      {weapon.rank}
                    </span>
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
              <div className="border-b border-slate-800 pb-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-2 py-0.5 text-xs rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                      RARE {selectedWeapon.rarity}
                    </span>
                    <span className="px-2 py-0.5 text-xs rounded bg-slate-800 text-slate-300 font-mono">
                      {selectedWeapon.rank}
                    </span>
                    <span className="px-2 py-0.5 text-xs rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 font-mono">
                      {selectedWeapon.weaponType}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">#{selectedWeapon.id}</span>
                  </div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2 truncate">
                    <Sword className="w-5 h-5 text-amber-400 shrink-0" />
                    <span className="truncate">{selectedWeapon.name}</span>
                  </h2>
                </div>

                <div className="flex gap-4 text-right text-xs text-slate-400 shrink-0 pr-1">
                  <div>
                    <div>生産/強化費</div>
                    <div className="text-sm font-mono text-slate-200">
                      {selectedWeapon.price.toLocaleString()} z
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-center">
                  <div className="text-slate-400 text-[11px] mb-0.5">攻撃力</div>
                  <div className="text-base font-bold font-mono text-amber-400">{selectedWeapon.attack}</div>
                </div>
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-center">
                  <div className="text-slate-400 text-[11px] mb-0.5">会心率</div>
                  <div className={`text-base font-bold font-mono ${selectedWeapon.affinity > 0 ? 'text-sky-400' : selectedWeapon.affinity < 0 ? 'text-rose-400' : 'text-slate-200'}`}>
                    {selectedWeapon.affinity > 0 ? `+${selectedWeapon.affinity}%` : `${selectedWeapon.affinity}%`}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-center">
                  <div className="text-slate-400 text-[11px] mb-0.5">属性・状態異常</div>
                  <div className="text-sm font-bold text-emerald-400 truncate px-1">
                    {selectedWeapon.element || '無属性'}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-center">
                  <div className="text-slate-400 text-[11px] mb-0.5">スロット / 防御力</div>
                  <div className="text-xs font-bold font-mono text-slate-200 pt-1">
                    S:{selectedWeapon.slots} / 防:{selectedWeapon.defense}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-500 text-sm">
              左のリストから武器を選択してください
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

