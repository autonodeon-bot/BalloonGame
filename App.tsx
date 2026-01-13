
import React, { useEffect, useState, useRef } from 'react';
import Phaser from 'phaser';
import gameConfig, { gameEvents } from './game/phaserGame';
import { GameState, PlayerData, Language } from './types';
import * as Yandex from './services/yandexService';
import { getTranslation } from './services/localization';
import { audio } from './services/audioService';
import { Sparkles, ShoppingBag, Trophy, Play, Settings, Zap, Target, Flame, X, Volume2, Music, Globe, Lock, Crosshair } from 'lucide-react';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [playerData, setPlayerData] = useState<PlayerData | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [stats, setStats] = useState({ score: 0, targetsLeft: 0, combo: 0 });
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    const init = async () => {
      await Yandex.initYandex();
      const data = await Yandex.loadData();
      setPlayerData(data);
      if (data.settings) audio.setVolumes(data.settings.soundVolume, data.settings.musicVolume);
    };
    init();
  }, []);

  useEffect(() => {
    const onStats = (data: any) => setStats(data);
    const onVictory = (data: { score: number }) => handleVictory(data.score);
    const onGameOver = () => {
        setGameState(GameState.GAME_OVER);
        if (gameRef.current) gameRef.current.destroy(true);
    };

    gameEvents.on('statsUpdate', onStats);
    gameEvents.on('victory', onVictory);
    gameEvents.on('gameOver', onGameOver);

    return () => {
      gameEvents.off('statsUpdate', onStats);
      gameEvents.off('victory', onVictory);
      gameEvents.off('gameOver', onGameOver);
    };
  }, [playerData]);

  const t = (key: string) => getTranslation(playerData?.language || 'ru', key);

  const startGame = (level: number) => {
    if (gameRef.current) gameRef.current.destroy(true);
    const currentData = { ...playerData!, level: level };
    gameRef.current = new Phaser.Game(gameConfig);
    gameRef.current.registry.set('playerData', currentData);
    setGameState(GameState.PLAYING);
    setStats({ score: 0, targetsLeft: 50, combo: 0 });
    Yandex.showFullscreenAd();
  };

  const handleVictory = async (score: number) => {
    if (!playerData) return;
    const currentLevel = gameRef.current?.registry.get('playerData')?.level || playerData.level;
    const nextMax = Math.max(playerData.maxLevelReached, currentLevel + 1);
    const newCoins = playerData.coins + Math.floor(score / 8);
    const newData = { ...playerData, coins: newCoins, maxLevelReached: nextMax, highScore: Math.max(playerData.highScore, score) };
    setPlayerData(newData);
    await Yandex.saveData(newData);
    setGameState(GameState.VICTORY);
    if (gameRef.current) { gameRef.current.destroy(true); gameRef.current = null; }
  };

  const buyUpgrade = (type: keyof PlayerData['upgrades'], cost: number) => {
    if (!playerData || playerData.coins < cost) return;
    const newData = { ...playerData, coins: playerData.coins - cost };
    if (type === 'shotPower') newData.upgrades.shotPower += 1;
    if (type === 'aimAssist') newData.upgrades.aimAssist = true;
    setPlayerData(newData);
    Yandex.saveData(newData);
  };

  const updateSettings = (key: 'soundVolume' | 'musicVolume' | 'language', value: any) => {
      if (!playerData) return;
      const newData = { ...playerData };
      if (key === 'language') newData.language = value;
      else {
          newData.settings = { ...newData.settings, [key]: value };
          audio.setVolumes(newData.settings.soundVolume, newData.settings.musicVolume);
      }
      setPlayerData(newData);
      Yandex.saveData(newData);
  };

  if (!playerData) return <div className="flex h-screen items-center justify-center text-white bg-slate-900">Loading...</div>;

  const costPower = 150 * playerData.upgrades.shotPower;
  const costAim = 800;

  return (
    <div className="relative w-full h-screen overflow-hidden select-none text-white pointer-events-none touch-none">
      
      {/* HUD - Redesigned for Mobile */}
      {gameState === GameState.PLAYING && (
        <>
        <div className="absolute top-0 left-0 w-full p-2 flex justify-between items-start z-10">
          <div className="flex flex-col gap-1">
              <div className="bg-black/60 p-2 rounded-lg border border-cyan-500/30 backdrop-blur-sm min-w-[80px]">
                <div className="text-[10px] text-cyan-300 uppercase">{t('score')}</div>
                <div className="text-lg font-bold font-mono">{stats.score}</div>
              </div>
              {stats.combo > 1 && (
                  <div className="animate-pulse bg-orange-600 px-2 py-0.5 rounded text-center text-xs font-bold transform -rotate-1">
                    {t('combo')} x{stats.combo}
                  </div>
              )}
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="bg-black/60 p-2 rounded-lg border border-amber-500/30 backdrop-blur-sm text-right min-w-[80px]">
                <div className="text-[10px] text-amber-300 uppercase">{t('targets')}</div>
                <div className="flex items-center gap-1 justify-end font-mono text-lg font-bold">
                    <Crosshair className="w-3 h-3 text-purple-400" />
                    {stats.targetsLeft}
                </div>
            </div>
            <div className="bg-slate-800/80 px-2 py-1 rounded-full text-xs text-amber-400 font-bold border border-amber-500/30">
                {playerData.coins} ¢
            </div>
          </div>
        </div>

        {/* Upgrade Buttons - Larger for touch */}
        <div className="absolute bottom-6 right-4 flex flex-col gap-3 pointer-events-auto z-10">
             <button 
                onClick={() => buyUpgrade('shotPower', costPower)}
                disabled={playerData.coins < costPower}
                className={`p-4 rounded-full border-2 flex flex-col items-center justify-center w-14 h-14 transition-all shadow-xl ${playerData.coins >= costPower ? 'bg-purple-600 border-purple-300 active:scale-90' : 'bg-slate-700 border-slate-500 opacity-50'}`}>
                <Zap className="w-6 h-6" />
                <span className="text-[8px] font-bold mt-1">{costPower}</span>
             </button>

             {!playerData.upgrades.aimAssist && (
                 <button 
                    onClick={() => buyUpgrade('aimAssist', costAim)}
                    disabled={playerData.coins < costAim}
                    className={`p-4 rounded-full border-2 flex flex-col items-center justify-center w-14 h-14 transition-all shadow-xl ${playerData.coins >= costAim ? 'bg-cyan-600 border-cyan-300 active:scale-90' : 'bg-slate-700 border-slate-500 opacity-50'}`}>
                    <Target className="w-6 h-6" />
                    <span className="text-[8px] font-bold mt-1">{costAim}</span>
                 </button>
             )}
        </div>
        
        <div className="absolute bottom-6 left-4 pointer-events-auto">
            <button 
                onClick={() => setGameState(GameState.MENU)}
                className="bg-red-600/60 p-2 rounded-lg text-[10px] hover:bg-red-500 active:bg-red-700 shadow-lg text-white font-bold backdrop-blur-sm border border-red-500/30 uppercase tracking-widest">
                {t('menu')}
            </button>
        </div>
        </>
      )}

      {/* Menus - Redesigned for Mobile */}
      {gameState === GameState.MENU && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/95 z-20 backdrop-blur-lg pointer-events-auto">
          <div className="absolute top-6 right-6">
              <button onClick={() => setShowSettings(true)} className="p-3 bg-slate-800 rounded-full hover:bg-slate-700 active:scale-90 shadow-lg">
                  <Settings className="w-6 h-6 text-slate-300" />
              </button>
          </div>

          <div className="mb-12 text-center">
            <h1 className="text-4xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white via-cyan-400 to-blue-600 drop-shadow-[0_0_15px_rgba(6,182,212,0.5)] leading-tight italic">
              ELEMENTAL<br/><span className="text-5xl sm:text-7xl">BATTLE</span>
            </h1>
          </div>

          <div className="flex gap-4 mb-10 w-full max-w-xs px-6">
            <div className="flex-1 bg-slate-800/50 p-3 rounded-2xl border border-slate-700/50 text-center shadow-inner">
              <div className="text-amber-400 font-bold text-lg">{playerData.coins}</div>
              <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">{t('coins')}</div>
            </div>
            <div className="flex-1 bg-slate-800/50 p-3 rounded-2xl border border-slate-700/50 text-center shadow-inner">
              <div className="text-cyan-400 font-bold text-lg">{playerData.maxLevelReached}</div>
              <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">{t('level')}</div>
            </div>
          </div>

          <button 
            onClick={() => setGameState(GameState.LEVEL_SELECT)}
            className="group relative px-16 py-5 bg-gradient-to-r from-blue-600 to-cyan-500 rounded-2xl font-black text-2xl shadow-[0_10px_30px_rgba(6,182,212,0.4)] active:scale-95 transition-all flex items-center gap-3 border-b-4 border-blue-800 uppercase italic">
            <Play className="w-7 h-7 fill-current" />
            {t('play')}
          </button>

          <div className="mt-12 flex gap-4">
            <button 
                onClick={() => setGameState(GameState.SHOP)}
                className="p-4 bg-slate-800/80 rounded-2xl hover:bg-slate-700 active:scale-90 transition-all flex flex-col items-center gap-1 min-w-[80px] border border-slate-700">
                <ShoppingBag className="w-6 h-6 text-purple-400" />
                <span className="text-[10px] font-bold uppercase">{t('shop')}</span>
            </button>
            <button className="p-4 bg-slate-800/80 rounded-2xl hover:bg-slate-700 active:scale-90 transition-all flex flex-col items-center gap-1 min-w-[80px] border border-slate-700">
                <Trophy className="w-6 h-6 text-yellow-400" />
                <span className="text-[10px] font-bold uppercase">{t('rank')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Level Select - Mobile Grid */}
      {gameState === GameState.LEVEL_SELECT && (
          <div className="absolute inset-0 bg-slate-900 z-30 p-4 flex flex-col pointer-events-auto">
            <div className="flex justify-between items-center mb-6 pt-4">
                <h2 className="text-2xl font-black text-white italic uppercase">{t('selectLevel')}</h2>
                <button onClick={() => setGameState(GameState.MENU)} className="p-2 bg-slate-800 rounded-lg"><X /></button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 overflow-y-auto pb-8 pr-1 custom-scrollbar">
                {Array.from({length: 40}).map((_, i) => {
                    const level = i + 1;
                    const locked = level > playerData.maxLevelReached;
                    return (
                        <button 
                            key={level}
                            onClick={() => !locked && startGame(level)}
                            disabled={locked}
                            className={`aspect-square rounded-xl flex items-center justify-center border-2 transition-all active:scale-90
                                ${locked 
                                    ? 'bg-slate-800/50 border-slate-800 text-slate-700' 
                                    : 'bg-slate-800 border-cyan-500/50 text-white shadow-lg font-black text-xl'
                                }`}>
                            {locked ? <Lock className="w-5 h-5 opacity-30"/> : level}
                        </button>
                    )
                })}
            </div>
          </div>
      )}

      {/* Settings - Mobile Friendly */}
      {showSettings && (
          <div className="absolute inset-0 bg-black/90 z-50 flex items-center justify-center pointer-events-auto p-4 backdrop-blur-md">
              <div className="bg-slate-800 p-8 rounded-3xl w-full max-w-sm border border-slate-700 shadow-2xl">
                  <h2 className="text-2xl font-black mb-8 text-center italic uppercase">{t('settings')}</h2>
                  <div className="space-y-8">
                      <div>
                          <label className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase mb-4">
                              <span className="flex items-center gap-2"><Volume2 className="w-4 h-4" /> {t('sound')}</span>
                              <span>{Math.round((playerData.settings?.soundVolume ?? 0.8) * 100)}%</span>
                          </label>
                          <input 
                            type="range" min="0" max="1" step="0.1" 
                            value={playerData.settings?.soundVolume ?? 0.8}
                            onChange={(e) => updateSettings('soundVolume', parseFloat(e.target.value))}
                            className="w-full accent-cyan-500 h-2 bg-slate-700 rounded-lg appearance-none"
                          />
                      </div>
                      <div>
                          <label className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase mb-4">
                              <span className="flex items-center gap-2"><Music className="w-4 h-4" /> {t('music')}</span>
                              <span>{Math.round((playerData.settings?.musicVolume ?? 0.5) * 100)}%</span>
                          </label>
                          <input 
                            type="range" min="0" max="1" step="0.1" 
                            value={playerData.settings?.musicVolume ?? 0.5}
                            onChange={(e) => updateSettings('musicVolume', parseFloat(e.target.value))}
                            className="w-full accent-cyan-500 h-2 bg-slate-700 rounded-lg appearance-none"
                          />
                      </div>
                      <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-3 text-center tracking-widest">{t('language')}</label>
                          <div className="flex gap-3">
                              <button 
                                onClick={() => updateSettings('language', 'ru')}
                                className={`flex-1 py-4 rounded-xl font-bold transition-all border-2 ${playerData.language === 'ru' ? 'bg-cyan-600 border-cyan-400' : 'bg-slate-700 border-transparent text-slate-400'}`}>
                                RU
                              </button>
                              <button 
                                onClick={() => updateSettings('language', 'en')}
                                className={`flex-1 py-4 rounded-xl font-bold transition-all border-2 ${playerData.language === 'en' ? 'bg-cyan-600 border-cyan-400' : 'bg-slate-700 border-transparent text-slate-400'}`}>
                                EN
                              </button>
                          </div>
                      </div>
                  </div>
                  <button onClick={() => setShowSettings(false)} className="mt-10 w-full py-4 bg-slate-700 rounded-xl font-bold uppercase tracking-widest active:bg-slate-600">
                    {t('returnMenu')}
                  </button>
              </div>
          </div>
      )}
      
      {/* Game Over */}
      {gameState === GameState.GAME_OVER && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-950/90 z-30 backdrop-blur-md pointer-events-auto p-6">
              <Flame className="w-20 h-20 text-red-500 mb-6 animate-pulse" />
              <h2 className="text-4xl font-black text-white mb-2 italic uppercase">{t('gameOver')}</h2>
              <p className="text-red-300 mb-10 text-center font-bold">{t('failSub')}</p>
              <button 
                onClick={() => setGameState(GameState.MENU)}
                className="w-full max-w-xs py-5 bg-white text-red-950 rounded-2xl font-black text-xl uppercase italic shadow-2xl active:scale-95">
                {t('returnMenu')}
              </button>
          </div>
      )}

      {/* Shop */}
      {gameState === GameState.SHOP && (
        <div className="absolute inset-0 bg-slate-900 z-30 p-4 flex flex-col pointer-events-auto">
            <div className="flex justify-between items-center mb-6 pt-4">
                <h2 className="text-2xl font-black text-purple-400 italic uppercase">{t('shop')}</h2>
                <div className="bg-slate-800 px-4 py-2 rounded-xl text-amber-400 font-black border border-slate-700">{playerData.coins} ¢</div>
            </div>

            <div className="flex flex-col gap-4 overflow-y-auto pb-10 custom-scrollbar">
                <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700 flex justify-between items-center shadow-lg">
                    <div className="flex-1">
                        <h3 className="text-lg font-black flex items-center gap-2 mb-1 uppercase tracking-tight"><Zap className="text-yellow-400 w-5 h-5"/> {t('power')}</h3>
                        <p className="text-slate-500 text-[10px] leading-tight mb-2">{t('shopDescPower')}</p>
                        <div className="inline-block bg-purple-900/50 text-purple-300 text-[10px] px-2 py-0.5 rounded font-bold">{t('level')}: {playerData.upgrades.shotPower}</div>
                    </div>
                    <button 
                        onClick={() => buyUpgrade('shotPower', costPower)}
                        className="ml-4 px-5 py-3 bg-purple-600 rounded-xl hover:bg-purple-500 active:scale-90 disabled:opacity-30 font-black min-w-[80px] shadow-lg border-b-4 border-purple-800"
                        disabled={playerData.coins < costPower}>
                        {costPower}
                    </button>
                </div>

                <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700 flex justify-between items-center shadow-lg">
                    <div className="flex-1">
                        <h3 className="text-lg font-black flex items-center gap-2 mb-1 uppercase tracking-tight"><Crosshair className="text-cyan-400 w-5 h-5"/> {t('aim')}</h3>
                        <p className="text-slate-500 text-[10px] leading-tight">{t('shopDescAim')}</p>
                    </div>
                    {playerData.upgrades.aimAssist ? (
                         <div className="ml-4 text-green-400 font-black italic uppercase text-sm tracking-widest">{t('owned')}</div>
                    ) : (
                        <button 
                            onClick={() => buyUpgrade('aimAssist', costAim)}
                            className="ml-4 px-5 py-3 bg-cyan-600 rounded-xl hover:bg-cyan-500 active:scale-90 disabled:opacity-30 font-black min-w-[80px] shadow-lg border-b-4 border-cyan-800"
                            disabled={playerData.coins < costAim}>
                            {costAim}
                        </button>
                    )}
                </div>
                
                <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-3xl border border-amber-500/30 flex flex-col items-center text-center shadow-xl mt-4">
                    <Sparkles className="w-10 h-10 text-amber-400 mb-2" />
                    <h3 className="text-xl font-black text-white uppercase italic">{t('freeCoins')}</h3>
                    <p className="text-slate-500 text-xs mb-6 px-4">{t('freeCoinsDesc')}</p>
                    <button 
                      onClick={() => Yandex.showRewardAd(() => {
                          const newData = {...playerData, coins: playerData.coins + 200};
                          setPlayerData(newData);
                          Yandex.saveData(newData);
                      })}
                      className="w-full py-4 bg-amber-600 rounded-2xl font-black text-lg active:scale-95 shadow-lg border-b-4 border-amber-800 uppercase italic">
                      +200 ¢
                    </button>
                </div>
            </div>

            <button onClick={() => setGameState(GameState.MENU)} className="mt-auto mb-4 py-4 bg-slate-800 rounded-2xl font-bold uppercase tracking-widest">
                {t('returnMenu')}
            </button>
        </div>
      )}

      {/* Victory */}
      {gameState === GameState.VICTORY && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-blue-950/95 z-40 backdrop-blur-xl pointer-events-auto p-8">
              <div className="relative mb-8">
                  <Sparkles className="w-24 h-24 text-yellow-400 animate-spin-slow opacity-50" />
                  <Trophy className="w-16 h-16 text-yellow-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              </div>
              <h2 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 to-yellow-600 mb-2 italic uppercase tracking-tighter">
                  {t('victory')}
              </h2>
              <p className="text-blue-300 font-bold mb-10 uppercase tracking-widest">{t('victorySub')}</p>
              
              <div className="bg-slate-900/50 p-6 rounded-3xl mb-12 w-full max-w-xs text-center border border-slate-800 shadow-inner">
                  <div className="text-[10px] text-slate-500 uppercase font-black mb-1">{t('reward')}</div>
                  <div className="text-4xl font-black text-amber-400">+{Math.floor(stats.score / 8)} ¢</div>
              </div>

              <div className="flex flex-col gap-3 w-full max-w-xs">
                  <button 
                    onClick={() => {
                        const nextLv = gameRef.current?.registry.get('playerData')?.level + 1 || playerData.level + 1;
                        startGame(nextLv);
                    }}
                    className="w-full py-5 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-2xl font-black text-xl italic uppercase shadow-xl active:scale-95 border-b-4 border-blue-800">
                    {t('nextLevel')}
                  </button>
                  <button 
                    onClick={() => setGameState(GameState.MENU)}
                    className="w-full py-4 bg-slate-800 text-slate-400 rounded-2xl font-bold uppercase tracking-widest active:bg-slate-700">
                    {t('menu')}
                  </button>
              </div>
          </div>
      )}

    </div>
  );
};

export default App;
