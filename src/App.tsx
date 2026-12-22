import { useState, useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Search,
  Database,
  Package,
  FileText,
  Hash,
  Sword,
  Shield,
  Sparkles,
  Skull,
  ArrowUpDown,
  ScrollText,
  MapPin,
  Store,
} from 'lucide-react';
import materialsData from './data/materials.json';
import materialDetailsData from './data/materialDetails.json';
import fieldMapsData from './data/fieldMaps.json';
import type { MaterialItem, MaterialDetail } from './types/material';
import WeaponSearch from './components/WeaponSearch';

const ALL_MATERIALS = materialsData as MaterialItem[];
const DETAILS_MAP = materialDetailsData as Record<string, MaterialDetail>;
const FIELD_MAPS = fieldMapsData as Record<string, { field: string; area: string; season: string; time: string; image: string; fileId: string }>;

const RARITY_FILTERS = ['すべて', 'R1-3', 'R4-6', 'R7-9', 'R10+'];

// マップ画像パスをサブディレクトリ（GitHub Pages等）対応に解決するヘルパー
const getMapAssetPath = (path: string) => {
  if (!path) return '';
  const clean = path.replace(/^\//, '');
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : base + '/'}${clean}`;
};

// 外部ツールリンク設定
const EXTERNAL_LINKS = {
  damageSim: 'https://mineshi0719ja.github.io/mhf-damage-sim/',
  sigilViewer: 'https://mineshi0719ja.github.io/sigil-viewer/',
  multiTimer: 'https://github.com/mineshi0719ja/mhf-multi-timer',
};

function extractPercent(rateStr: string): number {
  if (!rateStr) return -1;
  const m = rateStr.match(/(\d+(?:\.\d+)?)%/);
  return m ? parseFloat(m[1]) : -1;
}

export default function App() {
  const [query, setQuery] = useState('');
  const [rarityFilter, setRarityFilter] = useState('すべて');
  const [onlyHasSource, setOnlyHasSource] = useState(false);
  const [onlyHasUse, setOnlyHasUse] = useState(false);
  // 初期URLパラメータ（?tab=materials&item=... など）の読み取り
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return { tab: 'materials', itemId: null };
    const params = new URLSearchParams(window.location.search);
    return {
      tab: params.get('tab') || 'materials',
      itemId: params.get('item') || params.get('material'),
    };
  }, []);

  const [selectedItem, setSelectedItem] = useState<MaterialItem | null>(() => {
    if (initialParams.itemId) {
      const found = ALL_MATERIALS.find(m => m.id === initialParams.itemId || m.name === initialParams.itemId);
      if (found) return found;
    }
    return ALL_MATERIALS[0] ?? null;
  });

  const [activeTab, setActiveTab] = useState<'sources' | 'weapons' | 'armors'>('sources');
  const [activeHeaderTab, setActiveHeaderTab] = useState<'materials' | 'weapons' | 'armors'>(() => {
    if (initialParams.tab === 'weapons') return 'weapons';
    if (initialParams.tab === 'materials') return 'materials';
    return 'materials';
  });
  const [sortByRate, setSortByRate] = useState(false);

  // マップポップアップ用 state
  const [hoveredLocation, setHoveredLocation] = useState<string | null>(null);
  const [popupPos, setPopupPos] = useState<{ x: number; y: number } | null>(null);
  const [pinnedLocation, setPinnedLocation] = useState<string | null>(null);

  const parentRef = useRef<HTMLDivElement>(null);

  const handleMouseEnterLocation = (e: React.MouseEvent<HTMLElement>, loc: string) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(rect.left, window.innerWidth - 340);
    const y = rect.bottom + 8 > window.innerHeight - 300 ? rect.top - 280 : rect.bottom + 8;
    setPopupPos({ x, y });
    setHoveredLocation(loc);
  };

  const handleMouseLeaveLocation = () => {
    setHoveredLocation(null);
    setPopupPos(null);
  };

  const handleClickLocation = (loc: string) => {
    if (pinnedLocation === loc) {
      setPinnedLocation(null);
    } else {
      setPinnedLocation(loc);
    }
  };

  // 武器詳細から素材名/IDがクリックされたとき、素材検索タブに切り替えて該当素材を選択する関数
  const handleSelectMaterialFromWeapon = (materialId: string, materialName: string) => {
    setActiveHeaderTab('materials');
    // IDが一致するもの、あるいは名前が一致するものを探す
    const found = ALL_MATERIALS.find(m => m.id === materialId || m.name === materialName);
    if (found) {
      setSelectedItem(found);
    } else {
      // 見つからない場合はクエリにセット
      setQuery(materialName);
    }
  };
  // Reference it to avoid TS6133
  void handleSelectMaterialFromWeapon;



  const filteredMaterials = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_MATERIALS.filter((item) => {
      if (rarityFilter === 'R1-3' && item.rarity > 3) return false;
      if (rarityFilter === 'R4-6' && (item.rarity < 4 || item.rarity > 6)) return false;
      if (rarityFilter === 'R7-9' && (item.rarity < 7 || item.rarity > 9)) return false;
      if (rarityFilter === 'R10+' && item.rarity < 10) return false;
      if (onlyHasSource && !item.hasSource) return false;
      if (onlyHasUse && item.useCount === 0) return false;

      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.id.toLowerCase() === q
      );
    });
  }, [query, rarityFilter, onlyHasSource, onlyHasUse]);

  const rowVirtualizer = useVirtualizer({
    count: filteredMaterials.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 12,
  });

  const currentDetail: MaterialDetail | null = useMemo(() => {
    if (!selectedItem) return null;
    return DETAILS_MAP[selectedItem.id] ?? null;
  }, [selectedItem]);

  const totalSourceCount = useMemo(() => {
    if (!currentDetail) return 0;
    return (
      currentDetail.monsters.length +
      currentDetail.quests.length +
      currentDetail.saisyu.length +
      currentDetail.shops.length +
      currentDetail.others.length
    );
  }, [currentDetail]);

  const displayedMonsters = useMemo(() => {
    if (!currentDetail) return [];
    const list = [...currentDetail.monsters];
    if (sortByRate) {
      list.sort((a, b) => extractPercent(b.detail) - extractPercent(a.detail));
    }
    return list;
  }, [currentDetail, sortByRate]);

  const displayedQuests = useMemo(() => {
    if (!currentDetail) return [];
    const list = [...currentDetail.quests];
    if (sortByRate) {
      list.sort((a, b) => {
        const aScore = a.fixed ? 999 : extractPercent(a.rate);
        const bScore = b.fixed ? 999 : extractPercent(b.rate);
        return bScore - aScore;
      });
    }
    return list;
  }, [currentDetail, sortByRate]);

  const displayedSaisyu = useMemo(() => {
    if (!currentDetail) return [];
    const list = [...currentDetail.saisyu];
    if (sortByRate) {
      list.sort((a, b) => extractPercent(b.rate) - extractPercent(a.rate));
    }
    return list;
  }, [currentDetail, sortByRate]);

  return (
    <div className="h-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* ヘッダー */}
      <header className="h-12 border-b border-slate-800 bg-slate-900 px-4 flex items-center justify-between shrink-0 gap-4">
        <div className="flex items-center gap-2 font-bold text-amber-400 shrink-0">
          <Database className="w-5 h-5" />
          <span>MHF Portal</span>
          <span className="text-xs font-normal text-slate-400 ml-2 hidden sm:inline">
            素材データベース（全 {ALL_MATERIALS.length.toLocaleString()} 件）
          </span>
        </div>
        
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
          <nav className="flex gap-2 text-xs shrink-0">
            <button
              onClick={() => setActiveHeaderTab('materials')}
              className={`px-2.5 py-1 rounded transition ${
                activeHeaderTab === 'materials'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              素材検索
            </button>
            <button
              onClick={() => setActiveHeaderTab('weapons')}
              className={`px-2.5 py-1 rounded transition ${
                activeHeaderTab === 'weapons'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              武器検索
            </button>
            <span className="px-2.5 py-1 rounded text-slate-500 cursor-not-allowed hidden md:inline">防具（予定）</span>
          </nav>

          <div className="flex items-center gap-1.5 border-l border-slate-800 pl-3 shrink-0 text-xs">
            <a
              href={EXTERNAL_LINKS.damageSim}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded bg-sky-950/60 hover:bg-sky-900/80 text-sky-300 border border-sky-800/80 transition flex items-center gap-1 whitespace-nowrap shadow-sm"
              title="ダメージシミュレーターを開く"
            >
              <span>⚔️</span>
              <span>ダメージシミュレーター</span>
            </a>
            <a
              href={EXTERNAL_LINKS.sigilViewer}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded bg-sky-950/60 hover:bg-sky-900/80 text-sky-300 border border-sky-800/80 transition flex items-center gap-1 whitespace-nowrap shadow-sm"
              title="シジルビューアを開く"
            >
              <span>🔮</span>
              <span>シジルビューア</span>
            </a>
            <a
              href={EXTERNAL_LINKS.multiTimer}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded bg-sky-950/60 hover:bg-sky-900/80 text-sky-300 border border-sky-800/80 transition flex items-center gap-1 whitespace-nowrap shadow-sm"
              title="マルチタイマーを開く"
            >
              <span>⏱️</span>
              <span>マルチタイマー</span>
            </a>
          </div>
        </div>
      </header>

      {/* 検索・フィルタバー （素材検索タブ選択時のみ表示） */}
      {activeHeaderTab === 'materials' && (
      <div className="border-b border-slate-800 bg-slate-900/60 px-4 py-2 flex flex-wrap items-center gap-2.5 shrink-0">
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="素材名・説明文・IDで検索..."
            className="w-full bg-slate-950 border border-slate-700 rounded pl-9 pr-3 py-1 text-sm focus:outline-none focus:border-amber-400"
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

        <div className="flex gap-1.5 border-l border-slate-700 pl-2.5">
          <button
            onClick={() => setOnlyHasSource((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs border transition ${
              onlyHasSource
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-bold'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            入手先あり
          </button>
          <button
            onClick={() => setOnlyHasUse((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs border transition ${
              onlyHasUse
                ? 'bg-sky-500/20 border-sky-500/50 text-sky-300 font-bold'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            装備用途あり
          </button>
        </div>

        <div className="ml-auto text-xs text-slate-400">
          該当: <span className="text-amber-400 font-bold">{filteredMaterials.length.toLocaleString()}</span> 件
        </div>
      </div>
      )}

      {/* メイン2ペインエリア */}
      <main className="flex-1 flex overflow-hidden">
        {activeHeaderTab === 'weapons' ? (
          <WeaponSearch
            onSelectMaterial={handleSelectMaterialFromWeapon}
            onSelectTab={(tab) => {
              if (tab === 'material') setActiveHeaderTab('materials');
            }}
          />
        ) : (
          <>
        {/* 左ペイン：仮想スクロール素材リスト */}
        <div ref={parentRef} className="w-5/12 border-r border-slate-800 overflow-y-auto">
          <div
            style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}
            className="w-full"
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const item = filteredMaterials[virtualRow.index];
              const isSelected = selectedItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedItem(item)}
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
                  <div className="flex items-center gap-2 truncate">
                    <span className="text-xs px-1.5 py-0.5 rounded bg-slate-800 text-amber-400/90 font-mono w-9 text-center shrink-0">
                      R{item.rarity}
                    </span>
                    <span className="font-medium truncate">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                    {item.kouka && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono">
                        効果
                      </span>
                    )}
                    {item.bomb && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 font-mono">
                        威力
                      </span>
                    )}
                    {item.useCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono">
                        用途{item.useCount}
                      </span>
                    )}
                    <span className="text-slate-500 font-mono">#{item.id}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 右ペイン：詳細パネル */}
        <div className="w-7/12 p-5 overflow-y-auto bg-slate-950">
          {selectedItem && currentDetail ? (
            <div className="space-y-4">
              {/* ヘッダー情報 */}
              <div className="border-b border-slate-800 pb-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 text-xs rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                      RARE {selectedItem.rarity}
                    </span>
                    <span className="px-2 py-0.5 text-xs rounded bg-slate-800 text-slate-300 font-mono">
                      {selectedItem.hrReq}
                    </span>
                    {selectedItem.boxNg && (
                      <span className="px-2 py-0.5 text-xs rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        宅配不可
                      </span>
                    )}
                    <span className="text-xs text-slate-500 font-mono flex items-center gap-0.5">
                      <Hash className="w-3 h-3" />
                      {selectedItem.id}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2 truncate">
                    <Package className="w-5 h-5 text-amber-400 shrink-0" />
                    <span className="truncate">{selectedItem.name}</span>
                  </h2>
                </div>

                <div className="flex gap-4 text-right text-xs text-slate-400 shrink-0 pr-1">
                  <div>
                    <div>最大所持</div>
                    <div className="text-sm font-mono text-slate-200">{selectedItem.maxStack} 個</div>
                  </div>
                  <div>
                    <div>売値</div>
                    <div className="text-sm font-mono text-slate-200">
                      {selectedItem.price.toLocaleString()} z
                    </div>
                  </div>
                </div>
              </div>

              {/* 説明文 */}
              <div className="p-3 rounded bg-slate-900/80 border border-slate-800 text-xs text-slate-300 flex items-start gap-2">
                <FileText className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{selectedItem.description || '説明文なし'}</span>
              </div>
              {/* 使用効果・アイテム威力 */}
              {(selectedItem.kouka || selectedItem.bomb) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selectedItem.kouka && (
                    <div className="p-3 rounded bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200">
                      <div className="font-bold text-emerald-300 mb-1 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        [使用効果]
                      </div>
                      <div>{selectedItem.kouka}</div>
                    </div>
                  )}
                  {selectedItem.bomb && (
                    <div className="p-3 rounded bg-rose-950/40 border border-rose-500/30 text-xs text-rose-200">
                      <div className="font-bold text-rose-300 mb-1 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        [アイテム威力]
                      </div>
                      <div>{selectedItem.bomb}</div>
                    </div>
                  )}
                </div>
              )}


              {/* サブタブ切り替え＆確率ソート */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setActiveTab('sources')}
                    className={`px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 transition ${
                      activeTab === 'sources'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    入手方法 ({totalSourceCount})
                  </button>
                  <button
                    onClick={() => setActiveTab('weapons')}
                    className={`px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 transition ${
                      activeTab === 'weapons'
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Sword className="w-3.5 h-3.5" />
                    武器用途 ({currentDetail.weapons.length})
                  </button>
                  <button
                    onClick={() => setActiveTab('armors')}
                    className={`px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 transition ${
                      activeTab === 'armors'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    防具・装飾品用途 ({currentDetail.armors.length})
                  </button>
                </div>

                {activeTab === 'sources' && totalSourceCount > 0 && (
                  <button
                    onClick={() => setSortByRate((v) => !v)}
                    className={`px-2.5 py-1.5 rounded text-xs border flex items-center gap-1.5 transition ${
                      sortByRate
                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    {sortByRate ? '確率高い順: ON' : '確率高い順'}
                  </button>
                )}
              </div>

              {/* タブ1：入手方法 */}
              {activeTab === 'sources' && (
                <div className="space-y-4">
                  {totalSourceCount === 0 && (
                    <div className="text-center py-8 text-xs text-slate-500">
                      登録されている入手方法はありません
                    </div>
                  )}

                  {/* モンスター剥ぎ取り・部位破壊 */}
                  {displayedMonsters.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-rose-300 mb-1.5 flex items-center gap-1.5">
                        <Skull className="w-3.5 h-3.5" />
                        モンスター剥ぎ取り・部位破壊・捕獲 ({displayedMonsters.length})
                      </h3>
                      <div className="border border-slate-800 rounded overflow-hidden">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-900 text-slate-400">
                            <tr>
                              <th className="py-1.5 px-3 text-left w-16">ランク</th>
                              <th className="py-1.5 px-3 text-left w-40">モンスター</th>
                              <th className="py-1.5 px-3 text-left">部位・方法・確率</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {displayedMonsters.map((m, i) => (
                              <tr key={i} className="hover:bg-slate-900/40">
                                <td className="py-1.5 px-3 text-slate-400">{m.rank}</td>
                                <td className="py-1.5 px-3 font-medium text-slate-200">{m.target}</td>
                                <td className="py-1.5 px-3 text-amber-300/90">{m.detail}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* クエスト報酬 */}
                  {displayedQuests.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-sky-300 mb-1.5 flex items-center gap-1.5">
                        <ScrollText className="w-3.5 h-3.5" />
                        クエスト報酬 ({displayedQuests.length})
                      </h3>
                      <div className="border border-slate-800 rounded overflow-hidden">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-900 text-slate-400">
                            <tr>
                              <th className="py-1.5 px-2.5 text-left w-14">ランク</th>
                              <th className="py-1.5 px-2.5 text-left w-36">条件 / 場所</th>
                              <th className="py-1.5 px-2.5 text-left">種別・クエスト名</th>
                              <th className="py-1.5 px-2.5 text-left w-28">報酬枠</th>
                              <th className="py-1.5 px-2.5 text-right w-28">個数・確率</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {displayedQuests.map((q, i) => (
                              <tr key={i} className="hover:bg-slate-900/40 align-top">
                                <td className="py-2 px-2.5">
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-medium whitespace-nowrap">
                                    {q.rank}
                                  </span>
                                </td>
                                <td className="py-2 px-2.5 text-slate-300 space-y-0.5">
                                  {q.condition && (
                                    <div className="font-mono text-[11px] text-slate-200">
                                      {q.condition}
                                    </div>
                                  )}
                                  {q.field && (
                                    <div className="text-[11px] text-slate-400">{q.field}</div>
                                  )}
                                </td>
                                <td className="py-2 px-2.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {q.category && (
                                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700 text-[10px] shrink-0">
                                        {q.category}
                                      </span>
                                    )}
                                    <span className="text-slate-100 font-medium">{q.quest}</span>
                                  </div>
                                </td>
                                <td className="py-2 px-2.5">
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${
                                      q.fixed
                                        ? 'bg-pink-500/20 text-pink-300 border border-pink-500/40 font-bold'
                                        : 'bg-slate-800/90 text-slate-300'
                                    }`}
                                  >
                                    {q.slot}
                                    {q.fixed ? '〈確定〉' : ''}
                                  </span>
                                </td>
                                <td
                                  className={`py-2 px-2.5 text-right font-mono whitespace-nowrap ${
                                    q.fixed ? 'text-pink-300 font-bold' : 'text-amber-300'
                                  }`}
                                >
                                  {q.rate || '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* 採取・採掘・虫・釣り */}
                  {displayedSaisyu.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-emerald-300 mb-1.5 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        採取・採掘・虫網・釣り ({displayedSaisyu.length})
                      </h3>
                      <div className="border border-slate-800 rounded overflow-hidden">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-900 text-slate-400">
                            <tr>
                              <th className="py-1.5 px-3 text-left w-16">ランク</th>
                              <th className="py-1.5 px-3 text-left">フィールド・エリア</th>
                              <th className="py-1.5 px-3 text-left w-24">方法</th>
                              <th className="py-1.5 px-3 text-right w-16">確率</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {displayedSaisyu.map((s, i) => {
                              return (
                                <tr key={i} className="hover:bg-slate-900/40">
                                  <td className="py-1.5 px-3 text-slate-400">{s.rank}</td>
                                  <td className="py-1.5 px-3 text-slate-200">
                                    <span
                                      onMouseEnter={(e) => handleMouseEnterLocation(e, s.location)}
                                      onMouseLeave={handleMouseLeaveLocation}
                                      onClick={() => handleClickLocation(s.location)}
                                      className={`cursor-pointer hover:text-amber-400 hover:underline inline-flex items-center gap-1 ${
                                        pinnedLocation === s.location ? 'text-amber-400 font-bold underline' : ''
                                      }`}
                                      title="クリックしてマップを固定（ピン留め）"
                                    >
                                      <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                                      {s.location}
                                      {pinnedLocation === s.location && (
                                        <span className="text-[10px] px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 ml-1">
                                          固定中
                                        </span>
                                      )}
                                    </span>
                                  </td>
                                  <td className="py-1.5 px-3 text-slate-300">{s.method}</td>
                                  <td className="py-1.5 px-3 text-right font-mono text-emerald-300">
                                    {s.rate || '-'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* マップホバーポップアップ */}
                  {hoveredLocation && popupPos && (
                    <div
                      style={{ left: `${popupPos.x}px`, top: `${popupPos.y}px` }}
                      className="fixed z-50 w-72 bg-slate-900 border border-amber-500/50 rounded-lg shadow-2xl p-3 text-xs pointer-events-none animate-in fade-in zoom-in-95 duration-150"
                    >
                      <div className="font-bold text-amber-300 mb-1.5 flex items-center justify-between border-b border-slate-800 pb-1">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          {hoveredLocation}
                        </span>
                      </div>
                      {(() => {
                        const mapInfo = FIELD_MAPS[hoveredLocation];
                        const fileId = mapInfo?.fileId;
                        const area = mapInfo?.area;
                        const rawImgPath = fileId && area ? `/maps/${fileId}-${area}.png` : (mapInfo?.image || '');
                        const imgPath = getMapAssetPath(rawImgPath);
                        return imgPath ? (
                          <div className="relative bg-slate-950 rounded border border-slate-800 overflow-hidden flex items-center justify-center p-1">
                            <img
                              src={imgPath}
                              alt={hoveredLocation}
                              className="max-h-48 w-auto object-contain rounded"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                if (fileId && area && target.src.includes(`-${area}.png`)) {
                                  target.src = getMapAssetPath(`/maps/${fileId}-${area}d.png`);
                                } else if (fileId && area && target.src.includes(`-${area}d.png`)) {
                                  target.src = getMapAssetPath(`/maps/${fileId}-${area}n.png`);
                                } else if (fileId && target.src.includes('-')) {
                                  target.src = getMapAssetPath(`/maps/${fileId}.png`);
                                } else {
                                  target.style.display = 'none';
                                }
                              }}
                            />
                          </div>
                        ) : (
                          <div className="text-center py-6 text-slate-500">
                            マップ画像がありません
                          </div>
                        );
                      })()}
                      <div className="mt-1.5 text-[10px] text-slate-400 text-center font-medium">
                        白：採取　赤：採掘　/　黄：虫網　青：釣り
                      </div>
                    </div>
                  )}

                  {/* ショップ・調合・その他 */}
                  {(currentDetail.shops.length > 0 || currentDetail.others.length > 0) && (
                    <div>
                      <h3 className="text-xs font-bold text-amber-300 mb-1.5 flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5" />
                        ショップ・調合・交換・その他
                      </h3>
                      <div className="p-3 rounded bg-slate-900/60 border border-slate-800 space-y-1.5 text-xs">
                        {currentDetail.shops.map((sp, i) => (
                          <div key={`sp-${i}`} className="text-emerald-300">
                            ・店売り: {sp}
                          </div>
                        ))}
                        {currentDetail.others.map((ot, i) => (
                          <div key={`ot-${i}`} className="text-slate-200">
                            ・{ot}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* Rainサーバー入手方法・24h Market価格 */}
                  {currentDetail.rainInfo && (
                    <div className="mt-3 p-3 rounded-lg bg-sky-950/40 border border-sky-800/60 space-y-2">
                      <div className="text-xs font-bold text-sky-300 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                          Rainサーバー入手方法・24h Market価格
                        </span>
                        {currentDetail.rainInfo.status && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-sky-900/80 text-sky-200 border border-sky-700">
                            {currentDetail.rainInfo.status}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 text-xs">
                        {currentDetail.rainInfo.price && (
                          <div className="flex items-center justify-between text-slate-200">
                            <span className="text-slate-400">価格 / Bounty:</span>
                            <span className="font-mono font-bold text-amber-300">{currentDetail.rainInfo.price}</span>
                          </div>
                        )}
                        {currentDetail.rainInfo.sources && currentDetail.rainInfo.sources.length > 0 && (
                          <div className="text-slate-200">
                            <span className="text-slate-400 block mb-0.5">入手先 (More Info):</span>
                            {currentDetail.rainInfo.sources.map((src, i) => (
                              <div key={`rain-src-${i}`} className="text-sky-300 pl-2">
                                ・{src}
                              </div>
                            ))}
                          </div>
                        )}
                        {currentDetail.rainInfo.usedFor && (
                          <div className="text-slate-300 text-[11px] border-t border-sky-900/60 pt-1 mt-1">
                            <span className="text-slate-400">用途 / 備考:</span> {currentDetail.rainInfo.usedFor}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                </div>
              )}

              {/* タブ2：武器用途 */}
              {activeTab === 'weapons' && (
                <div>
                  {currentDetail.weapons.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500">
                      この素材を使用する武器はありません
                    </div>
                  ) : (
                    <div className="border border-slate-800 rounded overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-900 text-slate-400">
                          <tr>
                            <th className="py-1.5 px-3 text-left w-32">武器種</th>
                            <th className="py-1.5 px-3 text-left">武器名</th>
                            <th className="py-1.5 px-3 text-left w-28">用途</th>
                            <th className="py-1.5 px-3 text-right w-16">必要数</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {currentDetail.weapons.map((w, i) => (
                            <tr key={i} className="hover:bg-slate-900/40">
                              <td className="py-1.5 px-3 text-slate-400">{w.type}</td>
                              <td className="py-1.5 px-3 font-medium text-slate-200">{w.name}</td>
                              <td className="py-1.5 px-3 text-sky-300">{w.craft}</td>
                              <td className="py-1.5 px-3 text-right font-mono text-amber-300">
                                {w.count} 個
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* タブ3：防具・装飾品用途 */}
              {activeTab === 'armors' && (
                <div>
                  {currentDetail.armors.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500">
                      この素材を使用する防具・装飾品はありません
                    </div>
                  ) : (
                    <div className="border border-slate-800 rounded overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-900 text-slate-400">
                          <tr>
                            <th className="py-1.5 px-3 text-left w-24">部位・種別</th>
                            <th className="py-1.5 px-3 text-left">防具・装飾品名</th>
                            <th className="py-1.5 px-3 text-left w-20">強化Lv</th>
                            <th className="py-1.5 px-3 text-right w-16">必要数</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {currentDetail.armors.map((a, i) => (
                            <tr key={i} className="hover:bg-slate-900/40">
                              <td className="py-1.5 px-3 text-slate-400">{a.part}</td>
                              <td className="py-1.5 px-3 font-medium text-slate-200">{a.name}</td>
                              <td className="py-1.5 px-3 text-emerald-300">Lv{a.lv}</td>
                              <td className="py-1.5 px-3 text-right font-mono text-amber-300">
                                {a.count} 個
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-500 text-sm">
              左のリストから素材を選択してください
            </div>
          )}
        </div>
        </>
      )}
      </main>

      {/* ピン留め（固定）マップカード（画面右下） */}
      {pinnedLocation && (
        <div className="fixed right-5 bottom-5 z-50 w-80 bg-slate-900 border-2 border-amber-500 rounded-lg shadow-2xl p-3.5 text-xs animate-in fade-in zoom-in-95 duration-150">
          <div className="font-bold text-amber-300 mb-2 flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="flex items-center gap-1.5 truncate">
              <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">{pinnedLocation}</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                固定中（ピン留め）
              </span>
              <button
                onClick={() => setPinnedLocation(null)}
                className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition"
                title="閉じる"
              >
                ×
              </button>
            </div>
          </div>
          <div className="relative bg-slate-950 rounded border border-slate-800 overflow-hidden flex items-center justify-center p-1">
            {(() => {
              const mi = FIELD_MAPS[pinnedLocation];
              const fi = mi?.fileId;
              const ar = mi?.area;
              const rawImg = fi && ar ? `/maps/${fi}-${ar}.png` : (mi?.image || '');
              const img = getMapAssetPath(rawImg);
              return img ? (
                <img
                  src={img}
                  alt={pinnedLocation}
                  className="max-h-52 w-auto object-contain rounded"
                  onError={(e) => {
                    const t = e.target as HTMLImageElement;
                    if (fi && ar && t.src.includes(`-${ar}.png`)) {
                      t.src = getMapAssetPath(`/maps/${fi}-${ar}d.png`);
                    } else if (fi && ar && t.src.includes(`-${ar}d.png`)) {
                      t.src = getMapAssetPath(`/maps/${fi}-${ar}n.png`);
                    } else if (fi && t.src.includes('-')) {
                      t.src = getMapAssetPath(`/maps/${fi}.png`);
                    } else {
                      t.style.display = 'none';
                    }
                  }}
                />
              ) : (
                <div className="text-center py-6 text-slate-500">マップ画像がありません</div>
              );
            })()}
          </div>
          <div className="mt-2 text-[10px] text-slate-400 text-center font-medium">
            白：採取　赤：採掘　/　黄：虫網　青：釣り
          </div>
        </div>
      )}

      {/* 出典・非公式表記フッター */}
      <footer className="border-t border-slate-800 bg-slate-900/90 px-4 py-2 text-xs text-slate-400 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-1.5 leading-relaxed">
        <div className="space-y-0.5 text-center sm:text-left">
          <div>※本サイトは個人制作の非公式ファンツールです。Rainサーバーおよび各データ提供元とは一切関係ありません。</div>
          <div>データ参照元：MHF猟団FreeDomの小部屋 / Rain Frontier Community Sheet</div>
        </div>
        <div className="text-slate-500 text-[11px] text-center sm:text-right shrink-0">
          ※Rainサーバーの24h Market価格・入手条件はデータ取得時点のものです。最新情報はRainサーバー公式Discordをご確認ください。
        </div>
      </footer>
    </div>
  );
}
