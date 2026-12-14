export const DEFAULT_GAMES_CATALOG = [
  {
    id: 'bgmi',
    name: 'BGMI',
    genre: 'Battle Royale',
    logo: '/assets/tournament_bgmi_showdown_4k.jpg',
    approved: true
  },
  {
    id: 'pubg',
    name: 'PUBG',
    genre: 'Battle Royale',
    logo: '/assets/tournament_pubg_mobile_4k.jpg',
    approved: true
  },
  {
    id: 'free-fire',
    name: 'Free Fire',
    genre: 'Battle Royale',
    logo: '/assets/tournament_bgmi_lan_warriors_4k.jpg',
    approved: true
  },
  {
    id: 'chess',
    name: 'Chess.com',
    genre: 'Strategy',
    logo: 'https://d3h9qea4qy4169.cloudfront.net/chess_logo_v1_8b2f61713b.png',
    approved: true
  },
  {
    id: 'cs2',
    name: 'Counter-Strike 2',
    genre: 'Tactical FPS',
    logo: 'https://d3h9qea4qy4169.cloudfront.net/cs2_00be38ddd1.png',
    approved: false
  },
  {
    id: 'valorant',
    name: 'Valorant',
    genre: 'Hero Shooter',
    logo: 'https://d3h9qea4qy4169.cloudfront.net/Valorant_1710f7c511.png',
    approved: false
  },
  {
    id: 'fatal-fury',
    name: 'Fatal Fury: CotW',
    genre: 'Fighting',
    logo: 'https://d3h9qea4qy4169.cloudfront.net/Fatal_Fury_5779ac62be.png',
    approved: false
  },
  {
    id: 'dota2',
    name: 'Dota 2',
    genre: 'MOBA',
    logo: 'https://d3h9qea4qy4169.cloudfront.net/dota2_logo_v1_c810ca7889.png',
    approved: false
  }
];

export const GAMES_CATALOG_VERSION = 2;

export function getManagedGamesList() {
  if (typeof window === 'undefined') return DEFAULT_GAMES_CATALOG;
  try {
    const saved = localStorage.getItem('lt_platform_settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (
        parsed.gamesCatalogVersion === GAMES_CATALOG_VERSION &&
        Array.isArray(parsed.games) &&
        parsed.games.length > 0
      ) {
        return parsed.games;
      }
    }
  } catch (e) {}
  return DEFAULT_GAMES_CATALOG;
}
