export const velocity = (seconds: number) => 2 - seconds;
export const displacement = (seconds: number) => 2 * seconds - seconds ** 2 / 2;
export function isFirstReturn(seconds: number) {
  return seconds > 0 && seconds <= 4 && displacement(seconds) === 0;
}
