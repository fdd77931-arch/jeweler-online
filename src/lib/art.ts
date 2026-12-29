export interface ArtCredit {
  title: string;
  artist: string;
  date: string;
  url: string;
  sourceLabel: string;
}

export interface CardArtwork extends ArtCredit {
  src: string;
}

// Development cards use custom AI-generated illustrations for this project.
// Noble portraits remain public-domain works from The Metropolitan Museum of Art Open Access.
export const CARD_ARTWORKS: Record<string, CardArtwork> = {
  'white-1': { src: '/art/cards/white-1.jpg', title: 'A Quiet Atelier', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'white-2': { src: '/art/cards/white-2.jpg', title: "The Goldsmith's Table", artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'white-3': { src: '/art/cards/white-3.jpg', title: 'The Ivory Salon', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'blue-1': { src: '/art/cards/blue-1.jpg', title: 'A Storm-lit Harbor', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'blue-2': { src: '/art/cards/blue-2.jpg', title: 'The Blue Map Room', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'blue-3': { src: '/art/cards/blue-3.jpg', title: 'The Sapphire Ballroom', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'green-1': { src: '/art/cards/green-1.jpg', title: 'The Forest Path', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'green-2': { src: '/art/cards/green-2.jpg', title: 'The Harvest Field', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'green-3': { src: '/art/cards/green-3.jpg', title: 'The Orangery', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'red-1': { src: '/art/cards/red-1.jpg', title: 'The Candlelit Banquet', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'red-2': { src: '/art/cards/red-2.jpg', title: 'The Ruby Kitchen', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'red-3': { src: '/art/cards/red-3.jpg', title: 'The Ruby Feast', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'black-1': { src: '/art/cards/black-1.jpg', title: 'The Forge', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'black-2': { src: '/art/cards/black-2.jpg', title: 'The Onyx Laboratory', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
  'black-3': { src: '/art/cards/black-3.jpg', title: 'The Night Music Room', artist: 'AI 生成原创插画', date: '2026', url: '', sourceLabel: '本项目专用' },
};

export const NOBLE_ARTWORKS: Record<string, CardArtwork> = {
  'N-01': { src: '/art/nobles/n01.jpg', title: 'Portrait of a Man', artist: 'German (Nuremberg) Painter', date: '1491', url: 'https://www.metmuseum.org/art/collection/search/436480', sourceLabel: 'The Met 公有领域' },
  'N-02': { src: '/art/nobles/n02.jpg', title: 'Portrait of a Man', artist: 'Anthony van Dyck', date: 'ca. 1618', url: 'https://www.metmuseum.org/art/collection/search/436254', sourceLabel: 'The Met 公有领域' },
  'N-03': { src: '/art/nobles/n03.jpg', title: 'Portrait of a Man', artist: 'Johannes Verspronck', date: '1645', url: 'https://www.metmuseum.org/art/collection/search/437893', sourceLabel: 'The Met 公有领域' },
  'N-04': { src: '/art/nobles/n04.jpg', title: 'Portrait of a Man', artist: 'Spanish (Andalusian) Painter', date: '', url: 'https://www.metmuseum.org/art/collection/search/437728', sourceLabel: 'The Met 公有领域' },
  'N-05': { src: '/art/nobles/n05.jpg', title: 'Portrait of a Woman', artist: 'Adriaen Hanneman', date: 'ca. 1653', url: 'https://www.metmuseum.org/art/collection/search/436630', sourceLabel: 'The Met 公有领域' },
  'N-06': { src: '/art/nobles/n06.jpg', title: 'Portrait of a Young Woman', artist: "Lorenzo di Credi (Lorenzo d'Andrea d'Oderigo)", date: 'ca. 1490–1500', url: 'https://www.metmuseum.org/art/collection/search/436910', sourceLabel: 'The Met 公有领域' },
  'N-07': { src: '/art/nobles/n07.jpg', title: 'Portrait of a Woman', artist: 'Cornelis de Vos', date: '', url: 'https://www.metmuseum.org/art/collection/search/437917', sourceLabel: 'The Met 公有领域' },
  'N-08': { src: '/art/nobles/n08.jpg', title: 'Study of a Young Woman', artist: 'Johannes Vermeer', date: 'ca. 1665–67', url: 'https://www.metmuseum.org/art/collection/search/437879', sourceLabel: 'The Met 公有领域' },
  'N-09': { src: '/art/nobles/n09.jpg', title: 'Portrait of a Woman', artist: 'Master of the Castello Nativity', date: 'probably 1450s', url: 'https://www.metmuseum.org/art/collection/search/437000', sourceLabel: 'The Met 公有领域' },
  'N-10': { src: '/art/nobles/n10.jpg', title: 'Portrait of a Woman', artist: 'Quinten Massys', date: 'ca. 1520', url: 'https://www.metmuseum.org/art/collection/search/436986', sourceLabel: 'The Met 公有领域' },
};

export function cardArtwork(bonus: string, tier: number): CardArtwork {
  return CARD_ARTWORKS[`${bonus}-${tier}`] ?? CARD_ARTWORKS['white-1'];
}

export function nobleArtwork(nobleId: string): CardArtwork {
  return NOBLE_ARTWORKS[nobleId] ?? NOBLE_ARTWORKS['N-01'];
}
