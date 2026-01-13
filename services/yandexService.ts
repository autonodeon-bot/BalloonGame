import { PlayerData } from '../types';

let ysdk: any = null;
let player: any = null;

const DEFAULT_DATA: PlayerData = {
  coins: 500,
  level: 1,
  maxLevelReached: 1,
  highScore: 0,
  language: 'ru', // Default Russian
  settings: {
      soundVolume: 0.8,
      musicVolume: 0.5
  },
  upgrades: {
    shotPower: 1,
    aimAssist: false,
    magnetPet: false
  }
};

export const initYandex = async (): Promise<void> => {
    // Create a timeout promise to prevent hanging
    const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Yandex SDK Initialization Timeout')), 3000)
    );

    const sdkPromise = new Promise<void>(async (resolve, reject) => {
        try {
            // @ts-ignore
            if (window.YaGames) {
                 // @ts-ignore
                ysdk = await window.YaGames.init();
                
                if (ysdk && ysdk.features && ysdk.features.LoadingAPI) {
                    ysdk.features.LoadingAPI.ready();
                }
                
                if (ysdk && typeof ysdk.getPlayer === 'function') {
                    player = await ysdk.getPlayer();
                }
                resolve();
            } else {
                reject(new Error('YaGames object not found'));
            }
        } catch (e) {
            reject(e);
        }
    });

    try {
        await Promise.race([sdkPromise, timeoutPromise]);
        console.log('Yandex SDK initialized successfully');
    } catch (e: any) {
        // Log the error more verbosely to avoid [object Object]
        const errorMsg = e instanceof Error ? e.message : JSON.stringify(e);
        console.warn('Yandex SDK failed to init or timed out (offline mode):', errorMsg);
    }
};

export const loadData = async (): Promise<PlayerData> => {
  if (!player) {
      console.log('Player not initialized, utilizing default data');
      return DEFAULT_DATA;
  }
  try {
    const data = await player.getData();
    // Merge with default to ensure all fields exist even if save is partial
    const merged = { ...DEFAULT_DATA, ...data };
    merged.settings = { ...DEFAULT_DATA.settings, ...(data.settings || {}) };
    merged.upgrades = { ...DEFAULT_DATA.upgrades, ...(data.upgrades || {}) };
    // Ensure maxLevelReached exists (migration for old saves)
    if (!merged.maxLevelReached) merged.maxLevelReached = merged.level || 1;
    
    return merged;
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : JSON.stringify(e);
    console.warn('Failed to load data, using defaults:', errorMsg);
    return DEFAULT_DATA;
  }
};

export const saveData = async (data: PlayerData): Promise<void> => {
  if (!player) return;
  try {
      await player.setData(data);
  } catch (e) {
      console.warn('Failed to save data:', e);
  }
};

export const showFullscreenAd = (): void => {
  if (ysdk) {
    ysdk.adv.showFullscreenAdv({
      callbacks: {
        onClose: function(wasShown: boolean) {
          // console.log('Ad closed');
        },
        onError: function(error: any) {
          // console.log('Ad error:', error);
        }
      }
    });
  }
};

export const showRewardAd = (onReward: () => void): void => {
  if (ysdk) {
    ysdk.adv.showRewardedVideo({
      callbacks: {
        onOpen: () => {},
        onRewarded: () => {
          onReward();
        },
        onClose: () => {},
        onError: (e: any) => { console.error(e); }
      }
    });
  } else {
    // Dev mode fallback
    if (confirm("Watch Ad for Reward?")) {
      onReward();
    }
  }
};