import Svg, { Path } from 'react-native-svg';

import { BODY_PATHS, type BodySide } from '../lib/bodyPaths';
import { accent } from '../lib/theme';

// The drawn area of each figure in the artwork's own space.
const VIEW_BOX = {
  male: { front: '48 90 632 1256', back: '768 90 632 1256' },
  female: { front: '0 -4 640 1436', back: '822 -4 640 1436' },
} as const;

const MUSCLE = '#3A3A46';
const REST = '#26262F'; // head, hands, feet and joints

const PLAIN = new Set(['head', 'hair', 'neck', 'hands', 'feet', 'ankles', 'knees']);

interface Props {
  sex: 'male' | 'female';
  side: BodySide;
  heat: Record<string, number>; // artwork muscle name -> 0 (rested) to 1 (full)
  width: number;
}

// One side of the anatomical figure, with each muscle lit by its own heat.
export function BodyFigure({ sex, side, heat, width }: Props) {
  const viewBox = VIEW_BOX[sex][side];
  const [, , w, h] = viewBox.split(' ').map(Number);
  return (
    <Svg width={width} height={(width * h) / w} viewBox={viewBox}>
      {Object.entries(BODY_PATHS[sex][side]).flatMap(([muscle, paths]) => {
        const amount = heat[muscle] ?? 0;
        return paths.flatMap((d, i) => [
          <Path key={`${muscle}-${i}`} d={d} fill={PLAIN.has(muscle) ? REST : MUSCLE} />,
          amount > 0 ? (
            <Path key={`${muscle}-${i}-heat`} d={d} fill={accent.ember} fillOpacity={0.35 + 0.65 * Math.min(1, amount)} />
          ) : null,
        ]);
      })}
    </Svg>
  );
}
