import type { DistrictId } from '../sim/layout'

/** The hidden comic: four pictures per district, together one short strip. */
export const STRIPS: ReadonlyArray<{ district: DistrictId; title: string; lines: [string, string, string, string] }> = [
  { district: 'stroomhuis', title: 'De eerste vonk', lines: ['Een oude spoel. Een gewone middag.', 'Toen sprong er een vonk over…', 'En de zwaartekracht liet los!', 'Zo begon het allemaal.'] },
  { district: 'havenbrug', title: 'Vis voor Anker-Bot', lines: ['Anker-Bot kon niet zwemmen.', 'Hij zonk. Elke keer weer.', 'Dus gooide ik hem een touw toe.', 'Nu bewaakt hij de brug.'] },
  { district: 'parkweide', title: 'De natte picknick', lines: ['Zon, een kleed, een fijne plek.', 'Wie zette de sproeier aan?', 'Sproeier spoot. Ik vloog.', 'Regenboog als toetje!'] },
  { district: 'kometenplein', title: 'De wens', lines: ['Op het plein landde een ster.', 'Hij was zijn weg kwijt.', 'Samen vlogen we omhoog.', 'Kijk maar: daar hangt hij weer.'] },
  { district: 'wolkenpiek', title: 'Het nest op de piek', lines: ['Een ei, heel hoog in de sneeuw.', 'Donder! Het rolde weg…', 'Hebbes! Net op tijd.', 'En toen kwam er een snavel uit.'] },
  { district: 'toren_duister', title: 'Waarom Duister?', lines: ['Dr. Duister is bang in het licht.', 'Niemand had dat ooit gevraagd.', 'Dus kreeg hij een zonnebril.', 'Hij zei zelfs: dankjewel.'] },
]

export const pageUrl = (id: number): string => `${import.meta.env.BASE_URL}assets/flight/page-${String(id).padStart(2, '0')}.webp`
