export interface SaisyuEntry {
  rank: string;
  location: string;
  method: string;
  rate: string;
}

export interface MonsterEntry {
  rank: string;
  target: string;
  detail: string;
}

export interface QuestEntry {
  rank: string;
  quest: string;
  category?: string;
  condition?: string;
  field?: string;
  slot?: string;
  fixed?: boolean;
  rate: string;
}

export interface WeaponUseEntry {
  type: string;
  name: string;
  craft: string;
  count: number;
}

export interface ArmorUseEntry {
  part: string;
  name: string;
  lv: string;
  count: number;
}

export interface MaterialDetail {
  saisyu: SaisyuEntry[];
  monsters: MonsterEntry[];
  quests: QuestEntry[];
  shops: string[];
  others: string[];
  weapons: WeaponUseEntry[];
  armors: ArmorUseEntry[];
  rainInfo?: {
    price?: string;
    status?: string;
    sources?: string[];
    bounty?: string;
    usedFor?: string;
  };
}


export interface MaterialItem {
  id: string;
  name: string;
  rarity: number;
  boxNg: boolean;
  hrReq: string;
  price: number;
  maxStack: number;
  sortKey: string;
  description: string;
  hasSource: boolean;
  useCount: number;
  kouka?: string;
  bomb?: string;
}
