/**
 * Photos and best flights of Bliksemvlucht stay on the device, under the id of
 * the hero. Loaded on demand: the game is not part of the diary's bundle.
 */
export async function adoptFlights(fromHero: string, toHero: string): Promise<void> {
  if (fromHero === toHero) return
  const { adopt } = await import('@/flight/store')
  await adopt(fromHero, toHero)
}
