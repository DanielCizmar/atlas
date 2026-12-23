/** Places with a 3D model, and the direction in degrees from north in which it looks best. */
export const modelHeadings: Partial<Record<string, number>> = {
  'eiffel-tower': 20,
  'pyramids-of-giza': 0,
  'taj-mahal': 18,
  'statue-of-liberty': 0,
  colosseum: 0,
  'easter-island': 15,
  'golden-gate-bridge': 55,
  stonehenge: 0,
}

/** Models made by others. The remaining ones are built by `scripts/landmark_models.mjs`. */
export const modelCredits = [
  {
    name: 'Eiffel Tower',
    author: 'Scott Marshall',
    license: 'CC BY 3.0',
    page: 'https://poly.pizza/m/aIpJchqtRTg',
  },
  {
    name: 'Statue of Liberty',
    author: 'Anna M',
    license: 'CC BY 3.0',
    page: 'https://poly.pizza/m/ef9Yd09Doxh',
  },
  {
    name: 'Colosseum',
    author: 'Poly by Google',
    license: 'CC BY 3.0',
    page: 'https://poly.pizza/m/cvCqP8aHvn5',
  },
  {
    name: 'Golden Gate Bridge',
    author: 'Steren Giannini',
    license: 'CC BY 3.0',
    page: 'https://poly.pizza/m/a648BwpXx-A',
  },
  {
    name: 'Moai',
    author: 'Microsoft',
    license: 'CC BY 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:Moai.stl',
  },
] as const
