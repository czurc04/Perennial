import daisy from './assets/daisy.jpg'
import lavender from './assets/lavender.jpg'
import lily from './assets/lily-garden.webp'
import lilyOfTheValley from './assets/lily-of-the-valley.jpg'
import poppy from './assets/poppy.jpg'
import tulip from './assets/tulip.jpg'
import type { Area } from './types'

/** A real photo of each part of life's flower, and the part of it to keep in view when cropped. */
export const PHOTOS: Record<Area, { src: string; position: string }> = {
  Health: { src: lily, position: '50% 62%' },
  School: { src: lilyOfTheValley, position: '50% 60%' },
  Money: { src: poppy, position: '50% 55%' },
  Mind: { src: daisy, position: '50% 50%' },
  People: { src: tulip, position: '50% 35%' },
  Fun: { src: lavender, position: '50% 40%' },
}

export const CREDITS: [name: string, link: string][] = [
  ['Natalie Kinnear', 'https://unsplash.com/photos/01o_HP0wu_E'],
  ['Darius Cotoi', 'https://unsplash.com/photos/CIFXXg_kjw8'],
  ['Anna', 'https://unsplash.com/photos/HvGrw8ZOIwI'],
  ['micheile henderson', 'https://unsplash.com/photos/8INpk0UxPGE'],
  ['Jennifer Grismer', 'https://unsplash.com/photos/vzwAunC-cfU'],
  ['Simona Sergi', 'https://unsplash.com/photos/x4pYSbKPtzA'],
  ['Michelle Tresemer', 'https://unsplash.com/photos/9BFT2qK8_Dg'],
]
