import { BASE, districtById, ISLE_SHAPES as ISLES, terrainHeight, type Corridor, type DistrictId } from './layout'
import { Path, v3, type Vec3 } from './math'

export type MissionKind = 'race' | 'stroom' | 'lampen' | 'redding' | 'foto' | 'jacht' | 'zwerm' | 'baas'
export type Weather = 'helder' | 'bewolkt' | 'storm'
export type BossId = 'mega_vonk' | 'anker_bot' | 'storm_sproeier' | 'komeet_krak' | 'donder_reus' | 'dr_duister'
export type PersonKind = 'zeiler' | 'kat' | 'klimmer'

export interface PhotoTarget {
  p: Vec3
  title: string
  /** Comfortable distance to the subject. */
  near: number
  far: number
}

export interface MissionDef {
  id: string
  district: DistrictId
  /** 1..5 inside the district. */
  index: number
  title: string
  kind: MissionKind
  /** Clock hour of the scene. */
  hour: number
  weather: Weather
  start: Vec3
  /** Radio lines from Basis before take-off (child language). */
  brief: string[]
  /** Radio line after success. */
  outro: string
  /** What the first star asks for; the others follow from kind and times. */
  goal: string
  /** Third star of fights: hits you may take. */
  maxHits?: number
  /** Seconds for the 2nd and 3rd star (races, rescues, photos, lamps, hunts). */
  times?: [number, number]
  path?: Vec3[]
  closed?: boolean
  laps?: number
  gates?: number
  gateRadius?: number
  points?: Vec3[]
  people?: { kind: PersonKind; spots: Vec3[]; drop: Vec3; dropName: string }
  photos?: PhotoTarget[]
  swarm?: { anchor: Vec3; waves: number[]; spread: number }
  boss?: { id: BossId; anchor: Vec3; arena: number }
}

const p = v3
const peak = districtById('wolkenpiek')
const tower = districtById('toren_duister')

const onHill = (x: number, z: number, up = 1.4): Vec3 => p(x, terrainHeight(x, z) + up, z)

export const MISSIONS: MissionDef[] = [
  // ------------------------------------------------------------------ Stroomhuis
  {
    id: 's2-1', district: 'stroomhuis', index: 1, title: 'Je eerste vlucht', kind: 'race', hour: 10, weather: 'helder',
    start: p(BASE.x + 26, 84, BASE.z + 30),
    brief: ['Hoi held! Hier is de Basis.', 'De lampen in de stad flikkeren.', 'Vlieg door de ringen naar het Stroomhuis!'],
    outro: 'Wat vlieg jij goed! Het Stroomhuis is dichtbij.',
    goal: 'Haal de laatste ring', times: [26, 17],
    path: [p(-170, 88, 500), p(-260, 96, 452), p(-380, 92, 420), p(-500, 82, 372), p(-600, 88, 290), p(-690, 112, 196), p(-770, 128, 104)],
    gates: 9, gateRadius: 13,
  },
  {
    id: 's2-2', district: 'stroomhuis', index: 2, title: 'Koeltoren-slalom', kind: 'race', hour: 12, weather: 'helder',
    start: p(-560, 72, 250),
    brief: ['Kijk, de koeltorens!', 'Slalom er twee rondjes omheen.', 'Houd BOOST vast voor extra snelheid.'],
    outro: 'Zoef! De torens draaien ervan.',
    goal: 'Vlieg twee rondjes', times: [62, 45],
    path: [p(-630, 68, 200), p(-700, 60, 118), p(-795, 58, 122), p(-885, 58, 176), p(-958, 52, 262), p(-962, 54, 352), p(-884, 62, 424), p(-778, 60, 430), p(-736, 54, 348), p(-752, 62, 280), p(-692, 74, 226)],
    closed: true, laps: 2, gates: 13, gateRadius: 12,
  },
  {
    id: 's2-3', district: 'stroomhuis', index: 3, title: 'Volg de vonken', kind: 'stroom', hour: 15, weather: 'helder',
    start: p(-760, 66, 292),
    brief: ['De stroom lekt weg uit de kabels!', 'Vang de vonken en breng ze naar de stad.', 'Elke vonk speelt een toon. Luister maar!'],
    outro: 'De eerste straatlampen doen het weer!',
    goal: 'Vlieg het hele spoor',
    path: [p(-690, 62, 262), p(-610, 52, 268), p(-552, 47, 224), p(-494, 50, 178), p(-436, 50, 128), p(-372, 44, 66), p(-300, 36, 46), p(-210, 34, 46), p(-138, 44, 52), p(-70, 70, 82), p(20, 82, 74), p(76, 88, 0), p(20, 98, -80)],
  },
  {
    id: 's2-4', district: 'stroomhuis', index: 4, title: 'Bots op het dak', kind: 'zwerm', hour: 18, weather: 'helder',
    start: p(-620, 96, 420),
    brief: ['Kortsluit-bots! Ze stelen de stroom.', 'Richt en houd BLIKSEM vast.', 'Of boost er dwars doorheen!'],
    outro: 'Alle bots zijn uitgezet. Netjes!',
    goal: 'Zet alle bots uit', times: [50, 50],
    swarm: { anchor: p(-800, 96, 260), waves: [4, 5, 6], spread: 74 },
  },
  {
    id: 's2-5', district: 'stroomhuis', index: 5, title: 'Mega-Vonk', kind: 'baas', hour: 20.6, weather: 'bewolkt',
    start: p(-520, 176, 440),
    brief: ['Daar is Mega-Vonk, boven de spoel!', 'Schiet eerst zijn accu’s kapot.', 'Dan boost je op de rode knop!'],
    outro: 'Mega-Vonk werkt nu voor het Stroomhuis!',
    goal: 'Versla Mega-Vonk', times: [100, 100],
    boss: { id: 'mega_vonk', anchor: p(-690, 192, 300), arena: 150 },
  },

  // ------------------------------------------------------------------- Havenbrug
  {
    id: 's2-6', district: 'havenbrug', index: 1, title: 'Onder de brug door', kind: 'race', hour: 9, weather: 'helder',
    start: p(270, 74, 556),
    brief: ['Welkom in de haven!', 'Duik onder de brug door.', 'Laag vliegen vult je energie. Slim hè?'],
    outro: 'De schippers toeteren voor jou!',
    goal: 'Haal de laatste ring', times: [38, 27],
    path: [p(282, 54, 630), p(300, 20, 710), p(280, 14, 790), p(240, 14, 880), p(214, 24, 970), p(250, 46, 1070), p(370, 50, 1120), p(500, 46, 1070), p(540, 52, 980), p(500, 84, 890), p(400, 142, 800), p(290, 110, 730), p(250, 70, 640)],
    gates: 14, gateRadius: 12,
  },
  {
    id: 's2-7', district: 'havenbrug', index: 2, title: 'Zeilers in nood', kind: 'redding', hour: 14, weather: 'bewolkt',
    start: p(270, 50, 1000),
    brief: ['Vijf zeilers drijven op zee!', 'Vlieg laag langs, dan pakken ze je hand.', 'Breng ze naar het licht op de kade.'],
    outro: 'Iedereen is weer droog. Held!',
    goal: 'Red alle vijf zeilers', times: [70, 46],
    people: { kind: 'zeiler', spots: [p(200, 3, 1170), p(330, 3, 1235), p(140, 3, 1290), p(420, 3, 1190), p(270, 3, 1350)], drop: p(80, 10, 905), dropName: 'de kade' },
  },
  {
    id: 's2-8', district: 'havenbrug', index: 3, title: 'De containerdief', kind: 'jacht', hour: 17.4, weather: 'helder',
    start: p(330, 60, 1180),
    brief: ['Stop die dief!', 'Blijf dichtbij om hem vast te zetten.', 'Is de meter vol? Boost en pak hem!'],
    outro: 'Gepakt! De containers zijn terug.',
    goal: 'Pak de dief', times: [70, 50],
    path: [p(290, 34, 1040), p(276, 15, 860), p(284, 15, 760), p(270, 36, 640), p(180, 62, 520), p(40, 66, 474), p(-110, 84, 452), p(-250, 82, 520), p(-236, 74, 650), p(-90, 62, 740), p(20, 70, 880), p(120, 78, 1040), p(210, 54, 1120)],
    closed: true,
  },
  {
    id: 's2-9', district: 'havenbrug', index: 4, title: 'Kraanlampen aan', kind: 'lampen', hour: 21, weather: 'helder',
    start: p(270, 120, 1090),
    brief: ['Het is pikdonker in de haven.', 'Raak alle negen lampen aan.', 'Kies zelf de slimste route!'],
    outro: 'Wauw, de haven straalt!',
    goal: 'Zet alle lampen aan', times: [44, 30],
    points: [p(125, 82, 680), p(125, 82, 880), p(125, 82, 960), p(415, 82, 680), p(415, 82, 880), p(415, 82, 960), p(140, 136, 790), p(400, 136, 790), p(460, 82, 1010)],
  },
  {
    id: 's2-10', district: 'havenbrug', index: 5, title: 'Anker-Bot', kind: 'baas', hour: 7.2, weather: 'bewolkt',
    start: p(270, 90, 950),
    brief: ['Anker-Bot blokkeert de haven!', 'Pas op voor zijn zwaaiende anker.', 'Accu’s kapot? Boost op de rode knop!'],
    outro: 'Anker-Bot tilt nu boten voor de haven.',
    goal: 'Versla Anker-Bot', times: [100, 100],
    boss: { id: 'anker_bot', anchor: p(270, 62, 1190), arena: 150 },
  },

  // ------------------------------------------------------------------- Parkweide
  {
    id: 's2-11', district: 'parkweide', index: 1, title: 'Rondje reuzenrad', kind: 'race', hour: 13, weather: 'helder',
    start: p(560, 54, 270),
    brief: ['Het park is open!', 'Vlieg over het reuzenrad en de vijver.', 'Twee rondjes. Klaar? Af!'],
    outro: 'De eendjes zijn nog duizelig.',
    goal: 'Vlieg twee rondjes', times: [62, 46],
    path: [p(616, 50, 206), p(640, 66, 120), p(696, 106, 52), p(784, 78, -14), p(884, 54, -16), p(978, 48, 48), p(978, 40, 146), p(912, 22, 234), p(842, 9, 300), p(772, 16, 338), p(690, 32, 326), p(632, 42, 278)],
    closed: true, laps: 2, gates: 14, gateRadius: 12,
  },
  {
    id: 's2-12', district: 'parkweide', index: 2, title: 'Katten in de boom', kind: 'redding', hour: 11, weather: 'helder',
    start: p(640, 60, 180),
    brief: ['Miauw! Vijf katten zitten vast.', 'Pluk ze voorzichtig uit de boom.', 'Breng ze naar de muziektent.'],
    outro: 'Spinnen maar! Alle katten zijn veilig.',
    goal: 'Red alle vijf katten', times: [50, 35],
    people: { kind: 'kat', spots: [onHill(742, 150, 15.5), onHill(704, 214, 15.5), onHill(790, 40, 15.5), onHill(948, 182, 15.5), onHill(760, 262, 15.5)], drop: p(820, 28, 180), dropName: 'de muziektent' },
  },
  {
    id: 's2-13', district: 'parkweide', index: 3, title: 'Vakantiefoto’s', kind: 'foto', hour: 18.4, weather: 'helder',
    start: p(780, 80, 260),
    brief: ['De krant wil mooie parkfoto’s!', 'Houd het doel in het kader.', 'De camera klikt vanzelf.'],
    outro: 'Voorpagina! Wat een foto’s.',
    goal: 'Maak alle vijf foto’s', times: [34, 22],
    photos: [
      { p: p(700, 50, 60), title: 'Reuzenrad', near: 55, far: 150 },
      { p: p(910, 16, 80), title: 'Plantenkas', near: 48, far: 140 },
      { p: p(980, 34, -60), title: 'Molen', near: 34, far: 130 },
      { p: p(820, 14, 180), title: 'Muziektent', near: 26, far: 110 },
      { p: p(640, 12, 300), title: 'Doolhof', near: 36, far: 120 },
    ],
  },
  {
    id: 's2-14', district: 'parkweide', index: 4, title: 'Zwerm in het park', kind: 'zwerm', hour: 16, weather: 'bewolkt',
    start: p(520, 70, 360),
    brief: ['Bots boven het doolhof!', 'Ze kietelen de wandelaars.', 'Rol opzij als er een bal aankomt.'],
    outro: 'Het park is weer rustig. Bedankt!',
    goal: 'Zet alle bots uit', times: [55, 55],
    swarm: { anchor: p(690, 62, 250), waves: [5, 6, 7], spread: 84 },
  },
  {
    id: 's2-15', district: 'parkweide', index: 5, title: 'Storm-Sproeier', kind: 'baas', hour: 12, weather: 'storm',
    start: p(660, 110, 420),
    brief: ['Storm-Sproeier zet het park blank!', 'Ontwijk zijn natte golven.', 'Accu’s kapot? Boost op de rode knop!'],
    outro: 'Hij geeft nu elke dag de bloemen water.',
    goal: 'Versla Storm-Sproeier', times: [100, 100],
    boss: { id: 'storm_sproeier', anchor: p(850, 86, 300), arena: 150 },
  },

  // ----------------------------------------------------------------- Kometenplein
  {
    id: 's2-16', district: 'kometenplein', index: 1, title: 'Straatracer', kind: 'race', hour: 17, weather: 'helder',
    start: p(-20, 44, 460),
    brief: ['Nu wordt het smal!', 'Race door de straten van de stad.', 'Rakelings langs een gebouw? Extra energie!'],
    outro: 'Zelfs de trams zijn langzamer.',
    goal: 'Haal de laatste ring', times: [44, 32],
    path: [p(46, 36, 372), p(46, 25, 262), p(58, 23, 150), p(132, 25, 58), p(140, 26, -52), p(122, 30, -142), p(24, 36, -178), p(-84, 34, -150), p(-138, 30, -60), p(-146, 28, 40), p(-206, 28, 124), p(-232, 34, 232), p(-150, 42, 322), p(-40, 48, 330)],
    gates: 17, gateRadius: 11,
  },
  {
    id: 's2-17', district: 'kometenplein', index: 2, title: 'Neonspoor', kind: 'stroom', hour: 22, weather: 'helder',
    start: p(400, 74, 400),
    brief: ['Nacht in de grote stad.', 'Volg het neonspoor langs de torens.', 'Hou je reeks heel lang vol!'],
    outro: 'De hele binnenstad gloeit!',
    goal: 'Vlieg het hele spoor',
    path: [p(330, 60, 330), p(232, 52, 236), p(140, 62, 146), p(58, 86, 66), p(-46, 96, -40), p(-70, 116, -150), p(24, 134, -214), p(138, 124, -146), p(206, 92, -44), p(230, 62, 66), p(146, 46, 146), p(6, 60, 186), p(-134, 54, 142), p(-232, 58, 36), p(-330, 52, -46)],
  },
  {
    id: 's2-18', district: 'kometenplein', index: 3, title: 'De komeetdief', kind: 'jacht', hour: 19.3, weather: 'helder',
    start: p(60, 120, 420),
    brief: ['Iemand steelt stukjes komeet!', 'Hij is snel. Gebruik je boost slim.', 'Blijf dichtbij en grijp hem!'],
    outro: 'De komeet is weer compleet.',
    goal: 'Pak de dief', times: [55, 38],
    path: [p(46, 90, 300), p(60, 64, 180), p(150, 60, 60), p(232, 76, -60), p(180, 118, -200), p(20, 150, -262), p(-150, 128, -190), p(-232, 84, -50), p(-230, 58, 90), p(-140, 62, 230), p(-40, 84, 330)],
    closed: true,
  },
  {
    id: 's2-19', district: 'kometenplein', index: 4, title: 'Voorpaginanieuws', kind: 'foto', hour: 8, weather: 'helder',
    start: p(-60, 110, 380),
    brief: ['De krant belt: vijf foto’s!', 'Vlieg de hele stad rond.', 'Wie is het snelst? Jij natuurlijk.'],
    outro: 'De krant is al uitverkocht!',
    goal: 'Maak alle vijf foto’s', times: [80, 55],
    photos: [
      { p: p(0, 58, 0), title: 'De komeet', near: 40, far: 150 },
      { p: p(BASE.x, 60, BASE.z), title: 'De Basis', near: 60, far: 170 },
      { p: p(270, 66, 790), title: 'Havenbrug', near: 70, far: 240 },
      { p: p(700, 50, 60), title: 'Reuzenrad', near: 60, far: 180 },
      { p: p(20, 36, -470), title: 'Kabelbaan', near: 40, far: 170 },
    ],
  },
  {
    id: 's2-20', district: 'kometenplein', index: 5, title: 'Komeet-Krak', kind: 'baas', hour: 21.4, weather: 'helder',
    start: p(150, 210, 190),
    brief: ['Komeet-Krak hangt boven het plein!', 'Rode ringen? Wegwezen daar!', 'Accu’s kapot? Boost op de rode knop!'],
    outro: 'Komeet-Krak geeft nu lichtshows.',
    goal: 'Versla Komeet-Krak', times: [100, 100],
    boss: { id: 'komeet_krak', anchor: p(0, 236, 0), arena: 160 },
  },

  // ------------------------------------------------------------------- Wolkenpiek
  {
    id: 's2-21', district: 'wolkenpiek', index: 1, title: 'Wolkenslalom', kind: 'race', hour: 9, weather: 'helder',
    start: p(120, 190, -360),
    brief: ['Trek een jas aan, het is fris!', 'Vlieg helemaal rond de berg.', 'Dwars door de wolken mag.'],
    outro: 'Je hebt sneeuw in je haar!',
    goal: 'Haal de laatste ring', times: [52, 38],
    path: [p(20, 216, -462), p(-120, 282, -646), p(-256, 336, -830), p(-204, 384, -1000), p(-44, 438, -1166), p(120, 452, -1196), p(244, 410, -1156), p(384, 366, -1010), p(356, 330, -812), p(236, 296, -650), p(110, 246, -520)],
    gates: 17, gateRadius: 14,
  },
  {
    id: 's2-22', district: 'wolkenpiek', index: 2, title: 'Zwevende eilanden', kind: 'lampen', hour: 16, weather: 'helder',
    start: p(20, 250, -430),
    brief: ['Op de eilanden liggen kristallen.', 'Raak ze aan, dan gaan ze stralen.', 'Het hoogste kristal is op de top!'],
    outro: 'De berg schittert in alle kleuren.',
    goal: 'Laat alle kristallen stralen', times: [56, 38],
    points: [...ISLES.map(([x, y, z]) => p(x, y + 13, z)), p(peak.x, terrainHeight(peak.x, peak.z) + 52, peak.z)],
  },
  {
    id: 's2-23', district: 'wolkenpiek', index: 3, title: 'Klimmers gezocht', kind: 'redding', hour: 17.6, weather: 'bewolkt',
    start: p(30, 170, -440),
    brief: ['Vijf klimmers zijn moe.', 'Zoek ze op de berg en neem ze mee.', 'Bij de kabelbaan is warme choco!'],
    outro: 'Iedereen heeft een warme beker.',
    goal: 'Red alle klimmers', times: [120, 85],
    people: { kind: 'klimmer', spots: [onHill(20, -720), onHill(210, -730), onHill(-20, -830), onHill(262, -860), onHill(120, -690)], drop: p(20, 38, -438), dropName: 'de kabelbaan' },
  },
  {
    id: 's2-24', district: 'wolkenpiek', index: 4, title: 'Bots in de wolken', kind: 'zwerm', hour: 11, weather: 'bewolkt',
    start: p(-60, 330, -420),
    brief: ['Ze verstoppen zich in de wolken!', 'Luister en kijk goed.', 'SUPER ruimt een hele groep op.'],
    outro: 'De lucht is weer van de vogels.',
    goal: 'Zet alle bots uit', times: [65, 65],
    swarm: { anchor: p(-130, 330, -600), waves: [5, 7, 8], spread: 92 },
  },
  {
    id: 's2-25', district: 'wolkenpiek', index: 5, title: 'Donder-Reus', kind: 'baas', hour: 15, weather: 'storm',
    start: p(0, 410, -400),
    brief: ['Donder-Reus is wakker!', 'Vlieg weg waar de lucht oplicht.', 'Accu’s kapot? Boost op de rode knop!'],
    outro: 'Hij maakt nu alleen nog zachte regen.',
    goal: 'Versla Donder-Reus', times: [110, 110],
    boss: { id: 'donder_reus', anchor: p(20, 452, -610), arena: 160 },
  },

  // --------------------------------------------------------------- Toren van Duister
  {
    id: 's2-26', district: 'toren_duister', index: 1, title: 'Door de storm', kind: 'race', hour: 18.8, weather: 'storm',
    start: p(-480, 150, -440),
    brief: ['Daar staat de toren van Dr. Duister.', 'Hij heeft alle stroom gepikt!', 'Vlieg door de storm naar boven.'],
    outro: 'Je bent er! Nu zijn wij aan de beurt.',
    goal: 'Haal de laatste ring', times: [50, 36],
    path: [p(-560, 140, -510), p(-690, 116, -600), p(-810, 84, -690), p(-900, 72, -786), p(-956, 92, -890), p(-1010, 118, -974), p(-1100, 144, -996), p(-1190, 168, -936), p(-1208, 190, -836), p(-1140, 210, -752), p(-1040, 228, -748), p(-968, 246, -826), p(-990, 262, -930), p(-1080, 280, -976), p(-1180, 298, -910)],
    gates: 19, gateRadius: 13,
  },
  {
    id: 's2-27', district: 'toren_duister', index: 2, title: 'Stroom terughalen', kind: 'lampen', hour: 22.5, weather: 'bewolkt',
    start: p(-930, 120, -640),
    brief: ['Hier zit onze stroom!', 'Raak alle spoelen rond de toren aan.', 'Draai omhoog als een kurkentrekker.'],
    outro: 'Hoor je dat? De stad zoemt weer!',
    goal: 'Haal alle stroom terug', times: [48, 32],
    points: Array.from({ length: 9 }, (_, i) => {
      const a = i * 1.24 + 0.6
      return p(tower.x + Math.cos(a) * 84, 46 + i * 26, tower.z + Math.sin(a) * 84)
    }),
  },
  {
    id: 's2-28', maxHits: 3, district: 'toren_duister', index: 3, title: 'De Duister-drones', kind: 'zwerm', hour: 19.6, weather: 'storm',
    start: p(-900, 210, -640),
    brief: ['Dr. Duister stuurt al zijn drones!', 'Blijf bewegen en rol opzij.', 'Jij kunt dit!'],
    outro: 'Zijn drones zijn op. Nu hijzelf nog.',
    goal: 'Zet alle drones uit', times: [85, 85],
    swarm: { anchor: p(-1000, 214, -690), waves: [6, 8, 9], spread: 96 },
  },
  {
    id: 's2-29', district: 'toren_duister', index: 4, title: 'De grote achtervolging', kind: 'jacht', hour: 20.2, weather: 'bewolkt',
    start: p(-820, 190, -560),
    brief: ['Hij vlucht met zijn raketstoel!', 'Dwars door heel Bliksemstad.', 'Laat hem niet ontsnappen!'],
    outro: 'Hij zit klem bij zijn toren!',
    goal: 'Haal Dr. Duister in', times: [90, 62],
    path: [p(-820, 150, -640), p(-640, 104, -380), p(-520, 72, -60), p(-452, 62, 220), p(-280, 74, 430), p(-40, 72, 516), p(200, 74, 560), p(470, 70, 500), p(610, 74, 300), p(590, 92, 40), p(452, 110, -240), p(210, 128, -420), p(-80, 140, -470), p(-420, 150, -540)],
    closed: true,
  },
  {
    id: 's2-30', maxHits: 3, district: 'toren_duister', index: 5, title: 'Dr. Duister', kind: 'baas', hour: 22, weather: 'storm',
    start: p(-900, 250, -520),
    brief: ['Dit is het. De laatste slag.', 'De hele stad kijkt naar jou.', 'Samen zetten we het licht weer aan!'],
    outro: 'Het licht is terug. Jij bent onze held!',
    goal: 'Versla Dr. Duister', times: [130, 130],
    boss: { id: 'dr_duister', anchor: p(-1010, 226, -650), arena: 165 },
  },
]

const clock = (seconds: number): string => {
  if (seconds < 100) return `${seconds} seconden`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest ? `${minutes} min. ${rest} sec.` : `${minutes} minuten`
}

/** The three star goals in child language. */
export function missionGoals(m: MissionDef): [string, string, string] {
  if (m.kind === 'stroom') return [m.goal, 'Vang 70 van de 100 vonken', 'Vang 92 van de 100 vonken']
  const [two, three] = m.times ?? [0, 0]
  const fight = m.kind === 'zwerm' || m.kind === 'baas'
  return [m.goal, `Binnen ${clock(two)}`, fight ? `Hooguit ${m.maxHits ?? 2} keer geraakt` : `Binnen ${clock(three)}`]
}

export const missionById = (id: string): MissionDef | undefined => MISSIONS.find((m) => m.id === id)

/** Hidden comic pages: four per district, found in free flight. */
export const PAGES: ReadonlyArray<{ id: number; district: DistrictId; p: Vec3; hint: string }> = [
  { id: 1, district: 'stroomhuis', p: p(-900, 96, 320), hint: 'Boven een koeltoren' },
  { id: 2, district: 'stroomhuis', p: p(-797, 60, 172), hint: 'Tussen de schoorstenen' },
  { id: 3, district: 'stroomhuis', p: p(-985, 62, 60), hint: 'Bij een molen aan zee' },
  { id: 4, district: 'stroomhuis', p: p(-1230, 40, 148), hint: 'Tussen de windmolens op zee' },
  { id: 5, district: 'havenbrug', p: p(270, 14, 790), hint: 'Onder de brug' },
  { id: 6, district: 'havenbrug', p: p(460, 80, 1010), hint: 'Boven op de vuurtoren' },
  { id: 7, district: 'havenbrug', p: p(60, 38, 1330), hint: 'Boven een schip op zee' },
  { id: 8, district: 'havenbrug', p: p(BASE.x, BASE.roof + 34, BASE.z), hint: 'Vlak boven je eigen Basis' },
  { id: 9, district: 'parkweide', p: p(700, 98, 60), hint: 'Boven het reuzenrad' },
  { id: 10, district: 'parkweide', p: p(640, 18, 300), hint: 'In het hart van het doolhof' },
  { id: 11, district: 'parkweide', p: p(850, 6, 300), hint: 'Laag boven de vijver' },
  { id: 12, district: 'parkweide', p: p(980, 60, -60), hint: 'Bij de molen in het park' },
  { id: 13, district: 'kometenplein', p: p(24, 44, 24), hint: 'Vlak naast de komeet' },
  { id: 14, district: 'kometenplein', p: p(400, 10, 0), hint: 'Boven de gracht in het oosten' },
  { id: 15, district: 'kometenplein', p: p(-230, 20, -46), hint: 'Laag in een smalle straat' },
  { id: 16, district: 'kometenplein', p: p(0, 262, 0), hint: 'Heel hoog boven het plein' },
  { id: 17, district: 'wolkenpiek', p: p(330, 352, -700), hint: 'Op het grootste eiland' },
  { id: 18, district: 'wolkenpiek', p: p(peak.x, terrainHeight(peak.x, peak.z) + 44, peak.z), hint: 'Op het puntje van de berg' },
  { id: 19, district: 'wolkenpiek', p: p(70, 180, -650), hint: 'Langs de kabelbaan' },
  { id: 20, district: 'wolkenpiek', p: p(300, 374, -1060), hint: 'Onder een zwevend eiland' },
  { id: 21, district: 'toren_duister', p: p(tower.x, 262, tower.z + 46), hint: 'Naast het rode oog' },
  { id: 22, district: 'toren_duister', p: onHill(-1190, -980, 12), hint: 'Achter het stormeiland' },
  { id: 23, district: 'toren_duister', p: p(-1080, 380, -860), hint: 'In het hart van de draaikolk' },
  { id: 24, district: 'toren_duister', p: p(-760, 12, -640), hint: 'Laag over zee, onderweg' },
]

/** Volumes that must stay clear of houses and trees. */
export function missionCorridors(): Corridor[] {
  const list: Corridor[] = []
  const column = (at: Vec3, radius: number, up = 40): void => {
    list.push({ points: [at, v3(at.x, at.y + up, at.z)], radius })
  }
  for (const m of MISSIONS) {
    if (m.path) {
      const path = new Path(m.path, m.closed ?? false, 8)
      list.push({ points: path.points, radius: m.kind === 'race' ? 11 : 13 })
    }
    column(m.start, 14)
    m.points?.forEach((q) => column(q, 14))
    m.people?.spots.forEach((q) => column(q, 14))
    if (m.people) column(m.people.drop, 20)
  }
  for (const page of PAGES) column(page.p, 7, 10)
  return list
}
