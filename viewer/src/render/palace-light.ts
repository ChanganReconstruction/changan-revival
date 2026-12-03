import { MathUtils } from 'three';
import { DAMING_WALL } from '../world/layout/northern-layout.ts';

// Blend the display lighting in only around the palace and fade it out at city scale.
export function damingLightWeight(x: number, z: number, distance: number) {
  const { west, east, south, north } = DAMING_WALL;
  const edge = Math.min(x - west, east - x, south - z, z - north);
  return MathUtils.smoothstep(edge, -34, 49) * (1 - MathUtils.smoothstep(distance, 250, 560));
}
