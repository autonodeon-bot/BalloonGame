
import { Language } from '../types';

type Translations = {
    [key in Language]: {
        [key: string]: string;
    }
};

export const TEXTS: Translations = {
    ru: {
        play: "ИГРАТЬ",
        shop: "Магазин",
        rank: "Рейтинг",
        score: "СЧЕТ",
        level: "Уровень",
        coins: "МОНЕТЫ",
        menu: "Меню",
        settings: "Настройки",
        gameOver: "ИГРА ОКОНЧЕНА",
        victory: "ПОБЕДА!",
        victorySub: "Уровень пройден",
        failSub: "Элементы поглотили вас",
        returnMenu: "В меню",
        nextLevel: "След. уровень",
        reward: "Награда",
        watchAd: "Смотреть рекламу (+100)",
        buy: "Купить",
        owned: "КУПЛЕНО",
        power: "Сила",
        aim: "Прицел",
        sound: "Звуки",
        music: "Музыка",
        language: "Язык",
        notEnough: "Мало монет",
        left: "Волн", 
        targets: "Цели",
        combo: "КОМБО",
        swapped: "СМЕНА!",
        ping: "ДЗЫНЬ!",
        fall: "УПАЛ!",
        shopDescPower: "Увеличивает скорость полета шара и силу удара.",
        shopDescAim: "Увеличивает длину линии прицеливания.",
        freeCoins: "Бесплатные монеты",
        freeCoinsDesc: "Посмотри рекламу и получи 100 монет.",
        selectLevel: "Выбор уровня",
        locked: "Закрыто",
        wind: "Ветер",
    },
    en: {
        play: "PLAY",
        shop: "Shop",
        rank: "Rank",
        score: "SCORE",
        level: "Level",
        coins: "COINS",
        menu: "Menu",
        settings: "Settings",
        gameOver: "GAME OVER",
        victory: "VICTORY!",
        victorySub: "Level Cleared",
        failSub: "The elements overwhelmed you",
        returnMenu: "Menu",
        nextLevel: "Next Level",
        reward: "Reward",
        watchAd: "Watch Ad (+100)",
        buy: "Buy",
        owned: "OWNED",
        power: "Power",
        aim: "Aim",
        sound: "Sound",
        music: "Music",
        language: "Language",
        notEnough: "No Coins",
        left: "Waves", 
        targets: "Targets",
        combo: "COMBO",
        swapped: "SWAP!",
        ping: "PING!",
        fall: "FALL!",
        shopDescPower: "Increases orb speed and impact force.",
        shopDescAim: "Increases aiming line length.",
        freeCoins: "Free Coins",
        freeCoinsDesc: "Watch an ad to get 100 coins.",
        selectLevel: "Select Level",
        locked: "Locked",
        wind: "Wind",
    }
};

export const getTranslation = (lang: Language, key: string): string => {
    return TEXTS[lang][key] || key;
};