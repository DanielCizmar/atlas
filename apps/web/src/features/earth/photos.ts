export interface Photo {
  alt: string
  author: string
  license: string
  licenseUrl: string
  /** Where the original and its licence are described. */
  page: string
  /** Size of the large file in pixels. The small one is at most 640 on its longer side. */
  width: number
  height: number
}

/** Photos from Wikimedia Commons, made smaller. Files are in `public/photos`, by place id. */
export const photos: Partial<Record<string, Photo>> = {
  'eiffel-tower': {
    alt: 'The Eiffel Tower above the lawns of the Champ de Mars',
    author: 'Benh Lieu Song',
    license: 'public domain',
    licenseUrl:
      'https://commons.wikimedia.org/wiki/File:Tour_Eiffel_Wikimedia_Commons_(cropped).jpg',
    page: 'https://commons.wikimedia.org/wiki/File:Tour_Eiffel_Wikimedia_Commons_(cropped).jpg',
    width: 961,
    height: 1600,
  },
  'pyramids-of-giza': {
    alt: 'The pyramids of Giza standing in the desert',
    author: 'Ricardo Liberato',
    license: 'CC BY-SA 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
    page: 'https://commons.wikimedia.org/wiki/File:All_Gizah_Pyramids.jpg',
    width: 1600,
    height: 1063,
  },
  'great-wall': {
    alt: 'The wall climbing over green ridges at Jinshanling',
    author: 'Severin.stalder',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    page: 'https://commons.wikimedia.org/wiki/File:The_Great_Wall_of_China_at_Jinshanling-edit.jpg',
    width: 1600,
    height: 1063,
  },
  'taj-mahal': {
    alt: 'The Taj Mahal and its four minarets behind a long pool',
    author: 'Yann, edited by Jim Carter',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Taj_Mahal_(Edited).jpeg',
    width: 1600,
    height: 1052,
  },
  'statue-of-liberty': {
    alt: 'The Statue of Liberty on its pedestal by the water',
    author: 'William Warby',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0',
    page: 'https://commons.wikimedia.org/wiki/File:Statue_of_Liberty,_NY.jpg',
    width: 1600,
    height: 1200,
  },
  'machu-picchu': {
    alt: 'Stone terraces and walls of Machu Picchu below a steep peak',
    author: 'Keith Gandy',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    page: 'https://commons.wikimedia.org/wiki/File:Maccu_Picchu_Peru_(132679159).jpeg',
    width: 1600,
    height: 1067,
  },
  'christ-the-redeemer': {
    alt: 'Christ the Redeemer with open arms above visitors on the summit',
    author: 'Arne Müseler / www.arne-mueseler.com',
    license: 'CC BY-SA 3.0 DE',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en',
    page: 'https://commons.wikimedia.org/wiki/File:Christ_the_Redeemer_-_Cristo_Redentor.jpg',
    width: 1067,
    height: 1600,
  },
  colosseum: {
    alt: 'The outer wall of the Colosseum with its rows of arches',
    author: 'FeaturedPics',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Colosseo_2020.jpg',
    width: 1600,
    height: 1121,
  },
  'sydney-opera-house': {
    alt: 'The white roofs of the Sydney Opera House beside the harbour',
    author: 'Bernard Spragg',
    license: 'CC0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    page: 'https://commons.wikimedia.org/wiki/File:Sydney_Australia._(21339175489).jpg',
    width: 1600,
    height: 983,
  },
  'mount-fuji': {
    alt: 'Mount Fuji with a snowy summit above Lake Kawaguchi',
    author: 'Marion & Christoph Aistleitner',
    license: 'CC0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    page: 'https://commons.wikimedia.org/wiki/File:Fuji_Kawaguchi_357.JPG',
    width: 1600,
    height: 1067,
  },
  'easter-island': {
    alt: 'Six of the moai at Ahu Tongariki',
    author: 'Rivi',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    page: 'https://commons.wikimedia.org/wiki/File:Ahu_Tongariki.jpg',
    width: 1600,
    height: 1064,
  },
  'angkor-wat': {
    alt: 'The towers of Angkor Wat reflected in a pond',
    author: 'Bjørn Christian Tørrissen',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Angkor_Wat.jpg',
    width: 1600,
    height: 1088,
  },
  'golden-gate-bridge': {
    alt: 'The red towers of the Golden Gate Bridge over the bay',
    author: 'Frank Schulenburg',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Golden_Gate_Bridge_as_seen_from_Battery_East.jpg',
    width: 1600,
    height: 1000,
  },
  kilimanjaro: {
    alt: 'Snow on Kilimanjaro above the acacias of Amboseli',
    author: 'Sergey Pesterev',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Kilimanjaro_from_Amboseli.jpg',
    width: 1600,
    height: 1071,
  },
  uluru: {
    alt: 'Uluru glowing orange above the plain',
    author: 'Ek2030372672',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    page: 'https://commons.wikimedia.org/wiki/File:ULURU.jpg',
    width: 1600,
    height: 1200,
  },
  stonehenge: {
    alt: 'The standing stones of Stonehenge on a lawn',
    author: 'Operarius',
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0',
    page: 'https://commons.wikimedia.org/wiki/File:Stonehenge,_Salisbury_retouched.jpg',
    width: 1600,
    height: 1093,
  },
  'grand-canyon': {
    alt: 'Layers of red rock in the Grand Canyon',
    author: 'Lennart Sikkema',
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0',
    page: 'https://commons.wikimedia.org/wiki/File:Canyon_River_Tree_(165872763).jpeg',
    width: 1600,
    height: 1028,
  },
}
