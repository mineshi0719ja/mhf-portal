export interface HornMelody {
  name: string;
  sequence: string;
  requiredNotes: string[];
  initialSec: number;
  extendSec: number;
  maxSec: number;
}

export const HORN_MELODIES: HornMelody[] = [
  { name: "自分強化", sequence: "白→白", requiredNotes: ["白"], initialSec: 600, extendSec: 240, maxSec: 600 },
  { name: "自分強化", sequence: "紫→紫", requiredNotes: ["紫"], initialSec: 600, extendSec: 240, maxSec: 600 },
  { name: "千里眼", sequence: "青→青→水", requiredNotes: ["青", "水"], initialSec: 30, extendSec: 30, maxSec: 60 },
  { name: "切れ味消費軽減", sequence: "紫→黄→紫", requiredNotes: ["紫", "黄"], initialSec: 60, extendSec: 30, maxSec: 60 },
  { name: "スタン強化", sequence: "紫→緑→紫", requiredNotes: ["紫", "緑"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "状態異常攻撃強化", sequence: "紫→青→紫", requiredNotes: ["紫", "青"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "攻撃力UP【小】", sequence: "白→赤", requiredNotes: ["白", "赤"], initialSec: 120, extendSec: 90, maxSec: 120 },
  { name: "攻撃力UP【大】", sequence: "紫→赤→赤", requiredNotes: ["紫", "赤"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "攻撃力UP【大】", sequence: "紫→赤→桃", requiredNotes: ["紫", "赤", "桃"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "攻撃力UP【大】", sequence: "紫→緑→桃", requiredNotes: ["紫", "緑", "桃"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "攻撃力UP【大】", sequence: "紫→水→桃", requiredNotes: ["紫", "水", "桃"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "攻撃力UP【大】", sequence: "紫→青→桃", requiredNotes: ["紫", "青", "桃"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "攻撃力UP【大】", sequence: "紫→黄→桃", requiredNotes: ["紫", "黄", "桃"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "属性攻撃UP", sequence: "黄→青→黄→白", requiredNotes: ["黄", "青", "白"], initialSec: 90, extendSec: 60, maxSec: 120 },
  { name: "属性攻撃UP", sequence: "水→桃→紫", requiredNotes: ["水", "桃", "紫"], initialSec: 90, extendSec: 60, maxSec: 120 },
  { name: "防御力UP【小】", sequence: "赤→黄", requiredNotes: ["赤", "黄"], initialSec: 120, extendSec: 90, maxSec: 120 },
  { name: "防御力UP【小】", sequence: "水→桃→白", requiredNotes: ["水", "桃", "白"], initialSec: 120, extendSec: 90, maxSec: 120 },
  { name: "防御力UP【大】", sequence: "赤→緑→赤", requiredNotes: ["赤", "緑"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "防御力UP【大】", sequence: "赤→水→水→紫", requiredNotes: ["赤", "水", "紫"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "スタミナ減少無効【小】", sequence: "白→青", requiredNotes: ["白", "青"], initialSec: 90, extendSec: 60, maxSec: 90 },
  { name: "スタミナ減少無効【大】", sequence: "紫→青→青", requiredNotes: ["紫", "青"], initialSec: 150, extendSec: 60, maxSec: 150 },
  { name: "体力増加【小】", sequence: "赤→青→白", requiredNotes: ["赤", "青", "白"], initialSec: 180, extendSec: 120, maxSec: 180 },
  { name: "体力増加【中】", sequence: "赤→赤→水", requiredNotes: ["赤", "水"], initialSec: 180, extendSec: 120, maxSec: 180 },
  { name: "体力増加【大】", sequence: "赤→青→赤→紫", requiredNotes: ["赤", "青", "紫"], initialSec: 180, extendSec: 120, maxSec: 180 },
  { name: "回復速度【小】", sequence: "緑→緑→黄", requiredNotes: ["緑", "黄"], initialSec: 120, extendSec: 60, maxSec: 180 },
  { name: "回復速度【大】", sequence: "緑→赤→緑→紫", requiredNotes: ["緑", "赤", "紫"], initialSec: 120, extendSec: 60, maxSec: 180 },
  { name: "寒さ無効", sequence: "水→水→黄", requiredNotes: ["水", "黄"], initialSec: 240, extendSec: 240, maxSec: 480 },
  { name: "寒さ無効", sequence: "白→桃→緑", requiredNotes: ["白", "桃", "緑"], initialSec: 240, extendSec: 240, maxSec: 480 },
  { name: "暑さ無効", sequence: "水→緑→水", requiredNotes: ["水", "緑"], initialSec: 240, extendSec: 240, maxSec: 480 },
  { name: "暑さ無効", sequence: "青→白→桃", requiredNotes: ["青", "白", "桃"], initialSec: 240, extendSec: 240, maxSec: 480 },
  { name: "気絶無効", sequence: "水→青→紫", requiredNotes: ["水", "青", "紫"], initialSec: 180, extendSec: 120, maxSec: 300 },
  { name: "気絶無効", sequence: "黄→桃→紫", requiredNotes: ["黄", "桃", "紫"], initialSec: 180, extendSec: 120, maxSec: 300 },
  { name: "麻痺無効", sequence: "水→黄→黄", requiredNotes: ["水", "黄"], initialSec: 180, extendSec: 120, maxSec: 300 },
  { name: "麻痺無効", sequence: "赤→紫→桃", requiredNotes: ["赤", "紫", "桃"], initialSec: 180, extendSec: 120, maxSec: 300 },
  { name: "怯み無効", sequence: "青→紫→黄→青", requiredNotes: ["青", "紫", "黄"], initialSec: 60, extendSec: 60, maxSec: 90 },
  { name: "怯み無効", sequence: "青→緑→青→紫", requiredNotes: ["青", "緑", "紫"], initialSec: 60, extendSec: 60, maxSec: 90 },
  { name: "女神の赦し", sequence: "緑→黄→紫→黄", requiredNotes: ["緑", "黄", "紫"], initialSec: 60, extendSec: 30, maxSec: 90 },
  { name: "風圧軽減/無効", sequence: "青→青→赤", requiredNotes: ["青", "赤"], initialSec: 180, extendSec: 120, maxSec: 120 },
  { name: "風圧無効/完全無効", sequence: "青→青→緑", requiredNotes: ["青", "緑"], initialSec: 180, extendSec: 120, maxSec: 180 },
  { name: "風圧無効/完全無効", sequence: "青→水→青", requiredNotes: ["青", "水"], initialSec: 180, extendSec: 120, maxSec: 180 },
  { name: "風圧完全無効", sequence: "青→青→黄→紫", requiredNotes: ["青", "黄", "紫"], initialSec: 180, extendSec: 120, maxSec: 180 },
  { name: "耐震", sequence: "水→黄→水", requiredNotes: ["水", "黄"], initialSec: 180, extendSec: 120, maxSec: 300 },
  { name: "耐震", sequence: "赤→桃→白", requiredNotes: ["赤", "桃", "白"], initialSec: 180, extendSec: 120, maxSec: 300 },
  { name: "聴覚保護【小/大】", sequence: "水→水→赤", requiredNotes: ["水", "赤"], initialSec: 180, extendSec: 120, maxSec: 120 },
  { name: "聴覚保護【大】", sequence: "水→水→緑→紫", requiredNotes: ["水", "緑", "紫"], initialSec: 180, extendSec: 120, maxSec: 120 },
  { name: "火耐性UP【小】", sequence: "黄→赤", requiredNotes: ["黄", "赤"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "火耐性UP【小】", sequence: "紫→緑→桃", requiredNotes: ["紫", "緑", "桃"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "火耐性UP【大】", sequence: "黄→青→白", requiredNotes: ["黄", "青", "白"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "水耐性UP【小】", sequence: "黄→青→紫", requiredNotes: ["黄", "青", "紫"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "水耐性UP【大】", sequence: "黄→青→青→白", requiredNotes: ["黄", "青", "白"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "雷耐性UP【小】", sequence: "黄→水→紫", requiredNotes: ["黄", "水", "紫"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "雷耐性UP【大】", sequence: "黄→黄→青", requiredNotes: ["黄", "黄", "青"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "氷耐性UP【小】", sequence: "黄→白→水", requiredNotes: ["黄", "白", "水"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "氷耐性UP【小】", sequence: "黄→緑→白", requiredNotes: ["黄", "緑", "白"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "氷耐性UP【小】", sequence: "青→紫→桃", requiredNotes: ["青", "紫", "桃"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "氷耐性UP【大】", sequence: "黄→紫→水", requiredNotes: ["黄", "紫", "水"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "氷耐性UP【大】", sequence: "黄→緑→紫", requiredNotes: ["黄", "緑", "紫"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "龍耐性UP【小】", sequence: "白→黄", requiredNotes: ["白", "黄"], initialSec: 60, extendSec: 60, maxSec: 60 },
  { name: "龍耐性UP【大】", sequence: "紫→黄→黄", requiredNotes: ["紫", "黄"], initialSec: 60, extendSec: 60, maxSec: 60 },
];

export function getPlayableMelodies(melodyInfoOrNotes?: string | string[]): HornMelody[] {
  if (!melodyInfoOrNotes) return [];
  const weaponNotes = new Set<string>();
  const validColors = ['白', '紫', '赤', '青', '緑', '黄', '水', '桃'];

  if (Array.isArray(melodyInfoOrNotes)) {
    for (const n of melodyInfoOrNotes) {
      const trimmed = n.trim();
      if (validColors.includes(trimmed)) {
        weaponNotes.add(trimmed);
      }
    }
  } else {
    const rawNotes = melodyInfoOrNotes.split(/[・,\/\s+]+/);
    for (const n of rawNotes) {
      const trimmed = n.trim();
      if (validColors.includes(trimmed)) {
        weaponNotes.add(trimmed);
      }
    }
  }

  return HORN_MELODIES.filter(melody => {
    const requiredWithoutPink = melody.requiredNotes.filter(note => note !== '桃');
    return requiredWithoutPink.every(note => weaponNotes.has(note));
  });
}
