import type { PlaceMark } from '../../scenes/globe/placeLayer'
import { modelHeadings } from './models'
import { placeIcons } from './placeIcons'

export interface Place extends PlaceMark {
  text: string
  source: { name: string; url: string }
}

/** Where icons would overlap, earlier places win. */
export const places: readonly Place[] = (
  [
    {
      id: 'eiffel-tower',
      name: 'Eiffel Tower',
      latitude: 48.8584,
      longitude: 2.2945,
      icon: placeIcons['eiffel-tower'],
      text: 'Built for the 1889 fair in Paris and originally meant to last only 20 years. Its use for radio helped save it.',
      source: {
        name: 'IMechE',
        url: 'https://imeche.org/news/news-article/archive-on-the-paris-skyline',
      },
    },
    {
      id: 'pyramids-of-giza',
      name: 'Pyramids of Giza',
      latitude: 29.9792,
      longitude: 31.1342,
      icon: placeIcons['pyramids-of-giza'],
      text: 'The Great Pyramid was built as a tomb for King Khufu around 2600 BC, from about 2.3 million stone blocks. It was the tallest structure on Earth until 1311.',
      source: {
        name: 'Egypt Exploration Society',
        url: 'https://www.ees.ac.uk/resource/who-built-the-egyptian-pyramids.html',
      },
    },
    {
      id: 'great-wall',
      name: 'Great Wall',
      latitude: 40.6767,
      longitude: 117.2444,
      icon: placeIcons['great-wall'],
      text: 'With all its branches, the wall measures 21,196 km. Different dynasties built its parts over more than 2,000 years. This is the section at Jinshanling.',
      source: {
        name: 'ChinaCulture.org',
        url: 'https://en.chinaculture.org/info/2012-08/14/content_438457.htm',
      },
    },
    {
      id: 'taj-mahal',
      name: 'Taj Mahal',
      latitude: 27.1751,
      longitude: 78.0421,
      icon: placeIcons['taj-mahal'],
      text: 'The Mughal emperor Shah Jahan built it in memory of his wife Mumtaz Mahal.',
      source: { name: 'Taj Mahal', url: 'https://www.tajmahal.gov.in/taj-story.aspx' },
    },
    {
      id: 'statue-of-liberty',
      name: 'Statue of Liberty',
      latitude: 40.6892,
      longitude: -74.0445,
      icon: placeIcons['statue-of-liberty'],
      text: 'A gift from the people of France, it reached New York in June 1885 in 214 crates. Its 350 pieces were then put back together.',
      source: {
        name: 'White House archives',
        url: 'https://obamawhitehouse.archives.gov/blog/2015/06/17/day-history-statue-liberty-came-america',
      },
    },
    {
      id: 'machu-picchu',
      name: 'Machu Picchu',
      latitude: -13.1631,
      longitude: -72.545,
      icon: placeIcons['machu-picchu'],
      text: 'The Inca cut its stones to fit without mortar, so tightly that a knife blade cannot slip between them. The site was abandoned in the early 16th century.',
      source: {
        name: 'National Geographic',
        url: 'https://www.nationalgeographic.com/travel/world-heritage/machu-picchu/',
      },
    },
    {
      id: 'christ-the-redeemer',
      name: 'Christ the Redeemer',
      latitude: -22.9519,
      longitude: -43.2105,
      icon: placeIcons['christ-the-redeemer'],
      text: 'The statue is 30 m tall and made of reinforced concrete covered in soapstone mosaic. It has stood on Corcovado, 710 m high, since 1931.',
      source: {
        name: 'São Paulo Legislative Assembly',
        url: 'https://www.al.sp.gov.br/noticia/?id=310849',
      },
    },
    {
      id: 'colosseum',
      name: 'Colosseum',
      latitude: 41.8902,
      longitude: 12.4922,
      icon: placeIcons['colosseum'],
      text: 'Begun under Vespasian in AD 72 and completed by Titus, it held more than 50,000 spectators. Its opening games lasted 100 days.',
      source: { name: 'PBS', url: 'https://www.pbs.org/empires/romans/special/timeline_26.html' },
    },
    {
      id: 'sydney-opera-house',
      name: 'Sydney Opera House',
      latitude: -33.8568,
      longitude: 151.2153,
      icon: placeIcons['sydney-opera-house'],
      text: 'It opened on 20 October 1973. More than a million roof tiles, made in Sweden, cover about 1.62 hectares.',
      source: {
        name: 'Sydney Opera House',
        url: 'https://sydneyoperahouse.com/our-story/sydney-opera-house-facts.html',
      },
    },
    {
      id: 'mount-fuji',
      name: 'Mount Fuji',
      latitude: 35.3606,
      longitude: 138.7274,
      icon: placeIcons['mount-fuji'],
      text: 'At 3,776 m, it is Japan’s tallest peak. It last erupted in 1707, when ash fell on distant Edo, now Tokyo, the same day.',
      source: { name: 'Nippon.com', url: 'https://www.nippon.com/en/japan-data/h00420' },
    },
    {
      id: 'easter-island',
      name: 'Easter Island',
      latitude: -27.1258,
      longitude: -109.2769,
      icon: placeIcons['easter-island'],
      text: 'The Rapa Nui carved and erected some 900 moai across the island. They average 4 m tall and 14 tons.',
      source: {
        name: 'National Geographic',
        url: 'https://www.nationalgeographic.com/travel/world-heritage/article/easter-island',
      },
    },
    {
      id: 'angkor-wat',
      name: 'Angkor Wat',
      latitude: 13.4125,
      longitude: 103.867,
      icon: placeIcons['angkor-wat'],
      text: 'The Khmer king Suryavarman II began this Hindu temple in the first half of the 12th century. It was rededicated as a Buddhist site in the 1300s.',
      source: {
        name: 'National Geographic',
        url: 'https://www.nationalgeographic.com/history/history-magazine/article/angkor-wat-the-worlds-biggest-religious-complex-served-two-faiths',
      },
    },
    {
      id: 'golden-gate-bridge',
      name: 'Golden Gate Bridge',
      latitude: 37.8199,
      longitude: -122.4783,
      icon: placeIcons['golden-gate-bridge'],
      text: 'It opened to vehicles on 28 May 1937. Its 1,280 m main span was the world’s longest until New York’s Verrazzano-Narrows Bridge opened in 1964.',
      source: {
        name: 'Golden Gate Bridge District',
        url: 'https://www.goldengate.org/bridge/history-research/statistics-data/faqs/',
      },
    },
    {
      id: 'kilimanjaro',
      name: 'Kilimanjaro',
      latitude: -3.0758,
      longitude: 37.3533,
      icon: placeIcons['kilimanjaro'],
      text: 'At 5,895 m, this volcano is the highest point in Africa. It stands alone, rising 4,877 m above the surrounding plains.',
      source: { name: 'IUCN', url: 'https://worldheritageoutlook.iucn.org/node/1030' },
    },
    {
      id: 'uluru',
      name: 'Uluru',
      latitude: -25.3444,
      longitude: 131.0369,
      icon: placeIcons['uluru'],
      text: 'It rises 348 m above the plain, higher than the Eiffel Tower. The Anangu own it and have lived on this land for many millennia.',
      source: {
        name: 'Parks Australia',
        url: 'https://uluru.gov.au/discover/highlights/amazing-facts/',
      },
    },
    {
      id: 'stonehenge',
      name: 'Stonehenge',
      latitude: 51.1789,
      longitude: -1.8262,
      icon: placeIcons['stonehenge'],
      text: 'The central stones were set up around 2500 BC. The bluestones came from the Preseli Hills in Wales, and the larger sarsens weigh 25 tons on average.',
      source: {
        name: 'English Heritage',
        url: 'https://www.english-heritage.org.uk/visit/places/stonehenge/history-and-stories/building-stonehenge/',
      },
    },
    {
      id: 'grand-canyon',
      name: 'Grand Canyon',
      latitude: 36.1069,
      longitude: -112.1129,
      icon: placeIcons['grand-canyon'],
      text: 'The canyon is 446 km long and 1,829 m deep at its deepest. It formed only in the past five or six million years.',
      source: { name: 'US National Park Service', url: 'https://www.nps.gov/grca/faqs.htm' },
    },
  ] satisfies Place[]
).map((place) => ({ ...place, modelHeading: modelHeadings[place.id] }))
