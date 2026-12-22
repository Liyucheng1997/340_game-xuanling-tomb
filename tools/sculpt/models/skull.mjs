import { Sculpt, xf } from '../sdf.mjs';
import { cranium, mandible, bonePaint } from './_skull.mjs';
export default () => {
  const S = new Sculpt(); S.add(cranium(), {}); S.add(mandible(), {}); bonePaint(S);
  return { sculpt: S, min: [-0.09, -0.12, -0.115], max: [0.09, 0.13, 0.125], voxel: 0.0009, tris: 26000, aoRadius: 0.05, cavity: 0.003 };
};
