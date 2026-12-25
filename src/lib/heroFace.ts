/**
 * The hero's face and hair, drawn once. The 2D figure (`HeroFigure`), the
 * picture file (`loek-held.svg`) and the 3D head (`flight/view/heroFace`) all
 * use these shapes, so it is the same child on every screen.
 *
 * Coordinates are those of the figure: viewBox `10 28 225 350`, head around
 * (124, 98). Shapes are listed from back to front.
 */

export const FACE_COLORS = {
  ink: '#141414',
  skin: '#F6C89E',
  skinShade: '#E9AE80',
  cheek: '#EE8672',
  brow: '#7A5230',
  iris: '#7F9F92',
  irisRing: '#4C6A60',
  mask: '#1D243B',
  mouth: '#7A1F1F',
  tongue: '#E4705F',
  teeth: '#FFFFFF',
  nose: '#C98457',
  /** Honey blond: darker at the roots and behind, light where the sun gets. */
  hair: '#CB9A52',
  hairBack: '#9A6A33',
  hairShade: '#93662F',
  hairLight: '#EED193',
} as const

export const FACE_PATHS = {
  hairBack:
    'M78 98 C68 60 92 36 125 36 C158 36 180 62 175 102 C175 120 178 131 184 139 C177 148 168 152 157 150 L93 150 C82 152 72 150 65 143 C73 134 76 118 78 98 Z',
  neck: 'M113 130 L113 152 Q124 158 135 152 L135 130 Z',
  neckShade: 'M115 139 Q124 150 133 139 L133 145 Q124 151 115 145 Z',
  head: 'M124 53 C150 53 167 72 167 98 C167 117 157 132 143 139.5 C133 145 115 145 105 139.5 C91 132 81 117 81 98 C81 72 98 53 124 53 Z',
  mask:
    'M84 96 C94 87.5 113 88 124 94 C135 88 154 87.5 164 96 C163 107 151 111.5 140 110 C132 109 128 104.5 124 102.5 C120 104.5 116 109 108 110 C97 111.5 85 107 84 96 Z',
  browLeft: 'M95 83.5 C101 80.5 108 80 115 82.5',
  browRight: 'M133.5 82.5 C140 79.5 149 79.5 155.5 83.5',
  nose: 'M120.5 115 Q124 118.5 127.5 115',
  /** Laughing cheeks. */
  smileLines: 'M95.5 114 q-2.4 3 -0.4 6.5 M152.5 113 q2.4 3 0.4 6.5',
  mouth: 'M98.5 118 C108 122.5 140 122.5 149.5 117 C148.5 127.5 139 133.5 124.5 133.5 C110 133.5 100 128.5 98.5 118 Z',
  tongue: 'M114 131.8 C119 130.2 130 130.2 135 131.4 C129 133.6 120 133.6 114 131.8 Z',
  /** Two big new front teeth with room between them, smaller ones beside. */
  teeth: [
    'M112.4 121.2 L123.2 121.6 L123.1 128.8 Q118 131 113 128.4 Z',
    'M125.6 121.6 L136.4 121.1 L135.8 128.2 Q130.6 130.9 125.7 128.8 Z',
    'M104 120 L110 121 L110.4 126.2 Q107.4 127.2 105.3 125 Z',
    'M138.8 121 L144.8 119.7 L143.7 124.4 Q141.4 126.7 138.5 125.9 Z',
  ],
  /** Side parting; the long side sweeps over the forehead and hangs in points. */
  hairLong:
    'M151 47.5 C133 51 111 63 99 82 C91 95 86.5 107 86 118 C86 128 88.5 137 94 144 C88.5 144.5 84.5 142.5 81.5 139 C81.5 145 79.5 149.5 74.5 153.5 C74.5 149 73.5 145.5 71.5 142.5 C68.5 146.5 64 148.5 58.5 148 C65.5 142 69 134 69.8 124 C70.8 115 70 107 71 98 C70 63 91 35 126 35 C138.5 35 147 39.5 151 47.5 Z',
  hairShort:
    'M139 35.8 C165 38.5 179.5 64 178.5 98 C178 113 179 126 183 134.5 C185.5 139 189 142 193.5 143.5 C189 147 183 147 178 144 C178 149 176.5 152.5 172.5 155.5 C172.5 150 171 146 169 142.5 C166 145.5 162 146.5 157.5 145.5 C161.5 139 164.5 130 165 117 C166.5 90 164 66 147.5 47.5 Z',
  /** Loose strands over the forehead that never stay where they are combed. */
  hairStrands: 'M147 49.5 C132 55 118 68 111 88 M150 52 C139 58 130 68 126 79 M152 55 C146 61 143 67 141.5 74',
  hairShadeLines:
    'M139 44.5 C117 51 96 70 84.5 97 C80 109 78.5 120 80 130 M123 42 C103 49 87 66 80 91 C77 105 77.5 116 74.5 128 M158 50 C167 62 172 82 171 104 C170.5 116 172 128 175.5 137',
  hairLightLines: 'M131 48.5 C114 55 99 69 91 87 M101 48 C90 56 82 69 78.5 84 M164 57 C171.5 71 175 87 174.5 101',
} as const

/** One laughing eye around (0, 0): the cheek pushes the lower lid up. */
export const EYE_PATH = 'M-10.5 1.8 C-9 -4.5 -4.5 -7.4 0.5 -7.4 C5.5 -7.4 9.3 -4.8 10.5 0.8 C6 4.6 -6 5.6 -10.5 1.8 Z'
/** Middle of both eyes. */
export const EYES = [
  { x: 105.5, y: 98 },
  { x: 142.5, y: 98 },
] as const
