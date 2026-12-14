import { useEffect } from 'react';
import Svg, { Circle, Path, G, Ellipse } from 'react-native-svg';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  Easing,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { springs } from '../motion/springs';
import type { VesselIconKey } from '../store/vessels';
import { resolveVesselIcon } from '../store/vessels';
import type { DrinkType } from '../store/hydrationMath';
import { useSippTheme } from '../theme/colors';

const shapes: Record<
  VesselIconKey,
  { outline: string; fill: string; detail: string }
> = {
  cup: {
    outline: 'M6 14C6 10 30 10 30 14L26 35C26 38 10 38 10 35Z',
    detail: 'M6 14C6 18 30 18 30 14',
    fill: 'M9 22Q14 20 18 22T27 22L25 34Q18 36 11 34Z',
  },
  glass: {
    outline: 'M6 8C6 4 30 4 30 8L27 36C27 40 9 40 9 36Z',
    detail: 'M6 8C6 12 30 12 30 8M10 15L12 32',
    fill: 'M9 18C15 14 20 22 27 18L25 35Q18 38 11 35Z',
  },
  bottle: {
    outline:
      'M13 7V4Q13 2 15 2H21Q23 2 23 4V7H22C22 13 26 13 26 19V37Q26 40 23 40H13Q10 40 10 37V19C10 13 14 13 14 7Z',
    detail: 'M13 7H23M15 14Q13 17 13 23',
    fill: 'M12 19C16 16 20 22 24 19V37Q24 38 22 38H14Q12 38 12 37Z M14 3H22V6H14Z',
  },
  shaker: {
    outline:
      'M9 10Q10 5 18 5T27 10H29V15H27L25 38Q25 40 23 40H13Q11 40 11 38L9 15H7V10Z',
    detail:
      'M9 10H27M9 15H27M14 5Q19 1 27 2V4H25V7M13 32a5 5 0 1 0 10 0a5 5 0 1 0-10 0M15 35L21 29',
    fill: 'M12 21Q15 19 18 21T24 21L23 38H13Z M8 11H28V14H8Z M11 9Q18 3 25 9Z',
  },
  desk: {
    outline:
      'M12 9V4C12 1 24 1 24 4V9Q28 12 28 16V36C28 41 8 41 8 36V16Q8 12 12 9Z',
    detail: 'M12 4Q18 6 24 4M12 9Q18 11 24 9M24 5C32 2 32 11 25 10M11 16V27',
    fill: 'M10 18C15 14 21 21 26 18V36Q18 39 10 36Z M13 5H23V8H13Z',
  },
  mug: {
    outline: 'M4 11C4 6 25 6 25 11V33C25 39 4 39 4 33Z',
    detail:
      'M4 11C4 15 25 15 25 11M25 15C37 12 37 32 25 30M25 18C33 16 33 28 25 27',
    fill: 'M6 20C12 17 17 23 23 20V33C23 36 6 36 6 33Z',
  },
  tumbler: {
    outline:
      'M8 12V9H28V12H30V15H28L27 26L25 29L24 39Q18 41 12 39L11 29L9 26L8 15H6V12Z',
    detail: 'M8 12H28M8 15H28M19 9L21 2L24 3L22 9',
    fill: 'M11 21Q14 19 18 21T25 21V25L23 28L22 37Q18 39 14 37L13 28L11 25Z',
  },
  can: {
    outline: 'M10 10C10 7 26 7 26 10L28 15V35L26 38Q18 40 10 38L8 35V15Z',
    detail:
      'M10 10Q18 13 26 10M8 35Q18 38 28 35M18 9L21 5Q24 3 24 6L21 9M11 17V31',
    fill: 'M10 15Q18 18 26 15V34Q18 36 10 34Z',
  },
  flask: {
    outline:
      'M14 6V2H22V6H25V10L28 14L26 21L28 28V36Q28 40 24 40H12Q8 40 8 36V28L10 21L8 14L11 10V6Z',
    detail: 'M14 6H22M11 10H25M10 21H14M22 21H26',
    fill: 'M11 17Q15 15 18 17T25 17L24 21L26 28V37H10V28L12 21Z',
  },
};

export function VesselIcon({
  icon,
  active,
  size = 30,
}: {
  icon: VesselIconKey;
  active: boolean;
  size?: number;
}) {
  const shape = shapes[resolveVesselIcon(icon)],
    t = useSippTheme();
  const scale = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(active ? 1.06 : 1, springs.snappy) }],
  }));
  const hero = size > 70;
  const level = useSharedValue(active && !hero ? 1 : 0);
  useEffect(() => {
    level.set(
      withTiming(active ? 1 : 0, {
        duration: hero ? 530 : 220,
        easing: Easing.bezier(0.22, 0.72, 0.25, 1),
      }),
    );
  }, [level, active, hero]);
  const fill = useAnimatedStyle(() => ({
    opacity: Math.min(1, level.value * 2),
    transform: [{ translateY: size * (1 - level.value) }],
  }));
  // Counter-translate the artwork so only the clipping edge moves.
  const liquid = useAnimatedStyle(() => ({
    transform: [{ translateY: size * (level.value - 1) }],
  }));
  const width = (size * 36) / 42;
  return (
    <Animated.View style={[{ width, height: size }, scale]}>
      <Svg
        width={width}
        height={size}
        viewBox="0 0 36 42"
        fill="none"
        stroke={t.ink}
        strokeWidth={size > 70 ? 0.95 : 1.65}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <Path d={shape.outline} fill={active ? t.accentSoft : 'none'} />
        <Path d={shape.detail} />
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', bottom: 0, overflow: 'hidden' }, fill]}
      >
        <Animated.View style={liquid}>
          <Svg width={width} height={size} viewBox="0 0 36 42">
            <Path
              d={shape.fill}
              fill={t.accent}
              opacity={size > 70 ? 0.73 : 1}
            />
            {size > 70 && (
              <G fill="white" opacity={0.78}>
                <Circle cx={20} cy={26} r={0.85} />
                <Circle cx={18} cy={29} r={0.5} />
              </G>
            )}
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

export function DrinkIcon({
  type,
  size = 30,
}: {
  type: DrinkType | 'heatBoost' | 'workoutBoost';
  size?: number;
}) {
  const coffee = type === 'Coffee';
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === 'Water' && (
        <>
          <Path
            d="M18 2C15 7 9 14 9 20a9 9 0 0 0 18 0C27 14 21 7 18 2Z"
            stroke="#315D74"
            fill="#579BBA"
          />
          <Path d="M12 20Q13 25 17 25" stroke="#D7EDF5" />
          <Path d="M8 26Q0 30 14 33M28 26Q36 30 22 33" stroke="#7CA6BB" />
        </>
      )}
      {type === 'Milk' && (
        <G stroke="#A99071">
          <Path
            d="M13 6H23Q23 10 26 15V30Q26 33 23 33H13Q10 33 10 30V15Q13 10 13 6Z"
            fill="#FFFCF4"
          />
          <Path
            d="M10 16Q14 13 18 16T26 16V30Q26 33 23 33H13Q10 33 10 30Z M13 2H23Q25 2 24 6H12Q11 2 13 2Z"
            fill="#E8D6BD"
          />
        </G>
      )}
      {type === 'Electrolytes' && (
        <G stroke="#406C59">
          <Path
            d="M18 2C14 8 7 16 7 22a11 11 0 0 0 22 0C29 16 22 8 18 2Z"
            fill="#80B7A1"
          />
          <Path
            d="M20 11L12 23H17L16 29L24 18H19Z"
            fill="white"
            strokeWidth={1.2}
          />
        </G>
      )}
      {(coffee || type === 'Tea') && (
        <G stroke={coffee ? '#704429' : '#9E733C'}>
          <Path d="M26 18C36 15 34 27 25 26M5 32H28" />
          <Path
            d="M5 16H27Q27 32 16 32T5 16Z"
            fill={coffee ? '#BD815C' : '#E4AA62'}
          />
          {coffee ? (
            <Path
              d="M11 12C14 9 8 8 11 5M16 12C19 9 13 7 16 3M21 12C24 9 18 8 21 5"
              opacity={0.55}
            />
          ) : (
            <Path
              d="M14 12Q12 5 23 3Q23 13 14 12L19 7M14 12L13 14"
              fill="#DBA257"
            />
          )}
        </G>
      )}
      {type === 'soft_drink' && (
        <G stroke="#9F524C">
          <Path
            d="M10 8L12 6H24L26 8L27 11V30L24 33H12L9 30V11Z"
            fill="#E88E82"
          />
          <Path
            d="M10 6H26V8H10Z M10 30H26 M19 6L22 2Q26 1 24 5"
            fill="#F9C8BC"
          />
          <G fill="#F9C8BC" stroke="none">
            <Circle cx={17} cy={21} r={2} />
            <Circle cx={20} cy={15} r={1.35} />
            <Circle cx={21} cy={25} r={1} />
          </G>
        </G>
      )}
      {type === 'heatBoost' && (
        <G stroke="#B96F44">
          <Circle cx={17} cy={17} r={9} fill="#F2A567" />
          <Path d="M17 2V5M17 29V32M2 17H5M29 17H32M6 6L9 9M25 9L28 6M6 28L9 25" />
        </G>
      )}
      {type === 'workoutBoost' && (
        <G stroke="#1B3442" transform="rotate(-45 17 17)">
          <Path d="M5 15H29V19H5Z" fill="#BED1DC" />
          <Path
            d="M5 9H9V25H5ZM25 9H29V25H25ZM2 12H5V22H2ZM29 12H32V22H29Z"
            fill="#4C697C"
          />
        </G>
      )}
      {(type === 'heatBoost' || type === 'workoutBoost') && (
        <>
          <Path
            d="M28 19Q18 33 28 34Q38 33 28 19Z"
            fill="#579BBA"
            stroke="#315D74"
          />
          <Ellipse cx={26} cy={30} rx={0.8} ry={1.3} fill="white" />
        </>
      )}
    </Svg>
  );
}
