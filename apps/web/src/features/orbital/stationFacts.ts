import type { PartId } from '../../scenes/globe/stationParts'

// Checked against the linked agency pages on 23 December 2026. Leave out figures that sources
// disagree on or that change with every visiting spacecraft.

export const figures: readonly (readonly [label: string, value: string])[] = [
  ['Span', '109 m'],
  ['Mass', 'About 420 t'],
  ['Living space', '388 m³'],
  ['Crewed since', 'November 2000'],
]

export const facts: readonly { text: string; source: string; url: string }[] = [
  {
    text: 'Gravity up here is still about 90% as strong as on the ground. The crew floats because the station is always falling around Earth.',
    source: 'NASA',
    url: 'https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-microgravity-grades-5-8/',
  },
  {
    text: 'The crew sees about 16 sunrises and 16 sunsets every day.',
    source: 'NASA',
    url: 'https://www.nasa.gov/international-space-station/space-station-facts-and-figures/',
  },
  {
    text: 'The US side of the station has shown it can recover 98% of its water, including sweat, breath and urine.',
    source: 'NASA',
    url: 'https://www.nasa.gov/missions/station/iss-research/nasa-achieves-water-recovery-milestone-on-international-space-station/',
  },
  {
    text: 'Flames up here can burn as round balls instead of pointed tongues.',
    source: 'NASA',
    url: 'https://www.nasa.gov/missions/station/studying-flames-in-microgravity-is-helping-make-combustion-on-earth-cleaner-and-space-safer/',
  },
  {
    text: 'From the ground it looks like a very bright star that moves steadily and does not flash. Look near dawn or dusk.',
    source: 'NASA',
    url: 'https://www.nasa.gov/spot-the-station/',
  },
  {
    text: 'A trace of air still slows the station down, so engines have to push it back up from time to time.',
    source: 'ESA',
    url: 'https://www.esa.int/ESA_Multimedia/Videos/2021/07/Space_Station_reboost_from_the_inside',
  },
]

export const parts: Record<PartId, { name: string; text: string }> = {
  truss: {
    name: 'Integrated Truss',
    text: 'The 94 m backbone. It carries the solar arrays, the radiators and experiments that work in open space.',
  },
  arrays: {
    name: 'Solar arrays',
    text: 'Eight large wings power the station. Smaller roll-out arrays now sit in front of them and add more.',
  },
  radiators: {
    name: 'Radiators',
    text: 'Ammonia flows through these panels and gives the station’s waste heat away to space.',
  },
  cupola: {
    name: 'Cupola',
    text: 'Seven windows facing Earth. The crew watches the planet and controls the robotic arm from here.',
  },
  columbus: {
    name: 'Columbus',
    text: 'The European laboratory, ESA’s largest single contribution to the station.',
  },
  kibo: {
    name: 'Kibo',
    text: 'The Japanese laboratory. It has its own robotic arm and a platform for experiments outside.',
  },
  destiny: { name: 'Destiny', text: 'The main US research laboratory.' },
  zvezda: {
    name: 'Zvezda',
    text: 'The Russian service module, with living quarters, life support and engines. Launched in July 2000.',
  },
  zarya: {
    name: 'Zarya',
    text: 'The first piece of the station, launched on 20 November 1998. Built in Russia and paid for by the US.',
  },
  canadarm: {
    name: 'Canadarm2',
    text: 'A robotic arm about 17 m long. It helped build the station, catches spacecraft and can walk end over end to a new spot.',
  },
}
