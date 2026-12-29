export interface ArtCredit {
  title: string;
  artist: string;
  date: string;
  url: string;
}

export interface CardArtwork extends ArtCredit {
  src: string;
}

// Paintings are public-domain works from The Metropolitan Museum of Art Open Access collection.
// The original images are cropped, resized and color-graded for this game's card frame.
export const CARD_ARTWORKS: Record<string, CardArtwork> = {
  'white-1': { src: '/art/cards/white-1.jpg', title: 'Young Woman with a Water Pitcher', artist: 'Johannes Vermeer', date: 'ca. 1662', url: 'https://www.metmuseum.org/art/collection/search/437881' },
  'white-2': { src: '/art/cards/white-2.jpg', title: 'A Goldsmith in his Shop', artist: 'Petrus Christus', date: '1449', url: 'https://www.metmuseum.org/art/collection/search/459052' },
  'white-3': { src: '/art/cards/white-3.jpg', title: 'Portrait of a Woman, Probably Susanna Lunden (Susanna Fourment, 1599–1628)', artist: 'Peter Paul Rubens', date: 'ca. 1625–27', url: 'https://www.metmuseum.org/art/collection/search/437531' },
  'blue-1': { src: '/art/cards/blue-1.jpg', title: 'Harbor Scene: An English Ship with Sails Loosened Firing a Gun', artist: 'Peter Monamy', date: '', url: 'https://www.metmuseum.org/art/collection/search/437103' },
  'blue-2': { src: '/art/cards/blue-2.jpg', title: 'The Outer Harbor of Brest', artist: 'Henri Joseph van Blarenberghe', date: '1773', url: 'https://www.metmuseum.org/art/collection/search/435673' },
  'blue-3': { src: '/art/cards/blue-3.jpg', title: 'The Golden State Entering New York Harbor', artist: 'Fitz Henry Lane (formerly Fitz Hugh Lane)', date: '1854', url: 'https://www.metmuseum.org/art/collection/search/11395' },
  'green-1': { src: '/art/cards/green-1.jpg', title: 'A Forest at Dawn with a Deer Hunt', artist: 'Peter Paul Rubens', date: 'ca. 1635', url: 'https://www.metmuseum.org/art/collection/search/437526' },
  'green-2': { src: '/art/cards/green-2.jpg', title: 'The Harvesters', artist: 'Pieter Bruegel the Elder', date: '1565', url: 'https://www.metmuseum.org/art/collection/search/435809' },
  'green-3': { src: '/art/cards/green-3.jpg', title: 'Fish Market', artist: 'Joachim Beuckelaer', date: '1568', url: 'https://www.metmuseum.org/art/collection/search/679844' },
  'red-1': { src: '/art/cards/red-1.jpg', title: 'A Banquet', artist: 'Dirck Hals', date: '1628', url: 'https://www.metmuseum.org/art/collection/search/436615' },
  'red-2': { src: '/art/cards/red-2.jpg', title: 'Kitchen Scene', artist: 'Peter Wtewael', date: '1620s', url: 'https://www.metmuseum.org/art/collection/search/437956' },
  'red-3': { src: '/art/cards/red-3.jpg', title: 'The Marriage Feast at Cana', artist: 'Juan de Flandes', date: 'ca. 1497', url: 'https://www.metmuseum.org/art/collection/search/436801' },
  'black-1': { src: '/art/cards/black-1.jpg', title: 'The Forge', artist: 'Léonard Defrance', date: '', url: 'https://www.metmuseum.org/art/collection/search/436118' },
  'black-2': { src: '/art/cards/black-2.jpg', title: 'In the Laboratory', artist: 'Henry Alexander', date: 'ca. 1885–87', url: 'https://www.metmuseum.org/art/collection/search/10062' },
  'black-3': { src: '/art/cards/black-3.jpg', title: 'A Musical Party', artist: 'Gabriël Metsu', date: '1659', url: 'https://www.metmuseum.org/art/collection/search/437070' },
};

export const NOBLE_ARTWORKS: Record<string, CardArtwork> = {
  'N-01': { src: '/art/nobles/n01.jpg', title: 'Portrait of a Man', artist: 'German (Nuremberg) Painter', date: '1491', url: 'https://www.metmuseum.org/art/collection/search/436480' },
  'N-02': { src: '/art/nobles/n02.jpg', title: 'Portrait of a Man', artist: 'Anthony van Dyck', date: 'ca. 1618', url: 'https://www.metmuseum.org/art/collection/search/436254' },
  'N-03': { src: '/art/nobles/n03.jpg', title: 'Portrait of a Man', artist: 'Johannes Verspronck', date: '1645', url: 'https://www.metmuseum.org/art/collection/search/437893' },
  'N-04': { src: '/art/nobles/n04.jpg', title: 'Portrait of a Man', artist: 'Spanish (Andalusian) Painter', date: '', url: 'https://www.metmuseum.org/art/collection/search/437728' },
  'N-05': { src: '/art/nobles/n05.jpg', title: 'Portrait of a Woman', artist: 'Adriaen Hanneman', date: 'ca. 1653', url: 'https://www.metmuseum.org/art/collection/search/436630' },
  'N-06': { src: '/art/nobles/n06.jpg', title: 'Portrait of a Young Woman', artist: 'Lorenzo di Credi (Lorenzo d\'Andrea d\'Oderigo)', date: 'ca. 1490–1500', url: 'https://www.metmuseum.org/art/collection/search/436910' },
  'N-07': { src: '/art/nobles/n07.jpg', title: 'Portrait of a Woman', artist: 'Cornelis de Vos', date: '', url: 'https://www.metmuseum.org/art/collection/search/437917' },
  'N-08': { src: '/art/nobles/n08.jpg', title: 'Study of a Young Woman', artist: 'Johannes Vermeer', date: 'ca. 1665–67', url: 'https://www.metmuseum.org/art/collection/search/437879' },
  'N-09': { src: '/art/nobles/n09.jpg', title: 'Portrait of a Woman', artist: 'Master of the Castello Nativity', date: 'probably 1450s', url: 'https://www.metmuseum.org/art/collection/search/437000' },
  'N-10': { src: '/art/nobles/n10.jpg', title: 'Portrait of a Woman', artist: 'Quinten Massys', date: 'ca. 1520', url: 'https://www.metmuseum.org/art/collection/search/436986' },
};

export function cardArtwork(bonus: string, tier: number): CardArtwork {
  return CARD_ARTWORKS[`${bonus}-${tier}`] ?? CARD_ARTWORKS['white-1'];
}

export function nobleArtwork(nobleId: string): CardArtwork {
  return NOBLE_ARTWORKS[nobleId] ?? NOBLE_ARTWORKS['N-01'];
}
