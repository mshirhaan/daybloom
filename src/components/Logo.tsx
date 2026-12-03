import React from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';

const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;

/** Falah mark: a golden crescent with an eight-pointed star (Rub el Hizb). */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="fbg" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#1DB58E" />
          <Stop offset="0.55" stopColor="#0E9077" />
          <Stop offset="1" stopColor="#0A5F66" />
        </LinearGradient>
        <LinearGradient id="fgold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE29A" />
          <Stop offset="1" stopColor="#F2B33D" />
        </LinearGradient>
        <Mask id="fcres">
          <Rect width="100" height="100" fill="#fff" />
          <Circle cx="58" cy="44" r="23" fill="#000" />
        </Mask>
      </Defs>
      <Rect width="100" height="100" rx="24" fill="url(#fbg)" />
      <Circle cx="46" cy="52" r="28" fill="url(#fgold)" mask="url(#fcres)" />
      <G fill="#fff">
        <Rect x="57" y="33" width="18" height="18" rx="1.4" />
        <Rect x="57" y="33" width="18" height="18" rx="1.4" transform="rotate(45 66 42)" />
      </G>
      <Path d={sparkle(76, 72, 4)} fill="#fff" opacity={0.9} />
      <Path d={sparkle(26, 22, 3)} fill="#fff" opacity={0.7} />
    </Svg>
  );
}
