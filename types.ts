
export enum ElementType {
  FIRE = 'FIRE',
  WATER = 'WATER',
  EARTH = 'EARTH',
  AIR = 'AIR',
  LIGHTNING = 'LIGHTNING',
  VOID = 'VOID', // Gravity well
  RAINBOW = 'RAINBOW', // Wildcard
  BOMB = 'BOMB' // Explosive
}

export enum GameState {
  MENU = 'MENU',
  LEVEL_SELECT = 'LEVEL_SELECT',
  PLAYING = 'PLAYING',
  SHOP = 'SHOP',
  GAME_OVER = 'GAME_OVER',
  VICTORY = 'VICTORY'
}

export type Language = 'ru' | 'en';

export interface PlayerData {
  coins: number;
  level: number; // Current level index being played or last played
  maxLevelReached: number; // Max unlocked level
  highScore: number;
  language: Language;
  settings: {
    soundVolume: number;
    musicVolume: number;
  };
  upgrades: {
    shotPower: number;
    aimAssist: boolean;
    magnetPet: boolean;
  };
}

export interface LevelConfig {
  levelNumber: number;
  rows: number;
  colors: ElementType[];
  windIntensity: number;
  gravityScale: number;
}
