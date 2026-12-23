import type { ModelView } from '../../scenes/globe/placeLayer'

/** Places with a 3D model and the side from which it looks best. */
export const modelViews: Partial<Record<string, ModelView>> = {
  'eiffel-tower': { heading: 20, size: [0.6, 1.2] },
  'pyramids-of-giza': { heading: -51, size: [2.7, 0.32] },
  'great-wall': { heading: 0, size: [1.4, 0.82] },
  'taj-mahal': { heading: 20, size: [1.7, 0.88] },
  'statue-of-liberty': { heading: 0, size: [0.92, 1.35] },
  'christ-the-redeemer': { heading: 12, size: [0.8, 1.1] },
  // Only this side was scanned.
  colosseum: { heading: 0, reach: 28 },
  'sydney-opera-house': { heading: 15 },
  'easter-island': { heading: 15, size: [0.7, 0.95] },
  'angkor-wat': { heading: 15 },
  'golden-gate-bridge': { heading: 55, size: [1.8, 0.4] },
  stonehenge: { heading: 0 },
  'machu-picchu': { heading: -120, size: [1.5, 0.64] },
  'mount-fuji': { heading: 0 },
  kilimanjaro: { heading: 0 },
  uluru: { heading: 10, size: [1.5, 0.2] },
  'grand-canyon': { heading: -70, size: [1.5, 0.23] },
}

/**
 * Models made by others, all under CC BY 4.0. `scripts/landmark_models.mjs` builds the pyramids and
 * the landscapes.
 */
export const modelCredits = [
  {
    name: 'Eiffel Tower',
    author: 'SDC PERFORMANCE',
    page: 'https://sketchfab.com/3d-models/8553f94d06e24cb4b0fde1080f281674',
  },
  {
    name: 'Great Wall',
    author: 'DroneScan China',
    page: 'https://sketchfab.com/3d-models/405928f2624742d18408896d26fc0d28',
  },
  {
    name: 'Taj Mahal',
    author: 'Meshick',
    page: 'https://sketchfab.com/3d-models/1c7e6ccc93d74681ae74c3d71c252789',
  },
  {
    name: 'Statue of Liberty',
    author: 'Gravity Jack',
    page: 'https://sketchfab.com/3d-models/84094e8d5e724b5c882cf576ca12e44e',
  },
  {
    name: 'Christ the Redeemer',
    author: 'JuanG3D',
    page: 'https://sketchfab.com/3d-models/d143e5357efd42529777438d0f72c79c',
  },
  {
    name: 'Colosseum',
    author: 'gabriele.l',
    page: 'https://sketchfab.com/3d-models/73c497e1f4954da0aaa54bf2918bc3c9',
  },
  {
    name: 'Sydney Opera House',
    author: 'Nick Reinhardt',
    page: 'https://sketchfab.com/3d-models/317b2d540f0a4f7e8d87dd3b0372712d',
  },
  {
    name: 'Moai',
    author: 'VidovicArts',
    page: 'https://sketchfab.com/3d-models/63b114c5e7d24f7fae421dfacfe41376',
  },
  {
    name: 'Angkor Wat',
    author: 'FUD-UJEP',
    page: 'https://sketchfab.com/3d-models/be70b89f9c264fc19d63dca2ae78b224',
  },
  {
    name: 'Golden Gate Bridge',
    author: 'JuanG3D',
    page: 'https://sketchfab.com/3d-models/a0ee5a9c285849c0819af5f366be3835',
  },
  {
    name: 'Stonehenge',
    author: 'jaymie.james',
    page: 'https://sketchfab.com/3d-models/0947e454c8ad491593ce867f3d29169e',
  },
] as const
