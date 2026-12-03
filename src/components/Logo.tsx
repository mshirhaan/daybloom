import React from 'react';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** Daybloom mark: a sun rising over the horizon, its rays opening like petals. */
export function Logo({ size = 64, plain = false }: { size?: number; plain?: boolean }) {
  const petals = [-72, -36, 0, 36, 72];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="g" x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor="#FFB45C" />
          <Stop offset="0.55" stopColor="#FF6A55" />
          <Stop offset="1" stopColor="#EE4F8C" />
        </LinearGradient>
      </Defs>
      {!plain && <Rect x="0" y="0" width="100" height="100" rx="26" fill="url(#g)" />}
      <G fill="#FFFFFF">
        {petals.map((a) => (
          <Ellipse key={a} cx="50" cy="31" rx="4.6" ry="8.5" transform={`rotate(${a} 50 62)`} opacity={a === 0 ? 1 : 0.92} />
        ))}
        <Path d="M31 62 A19 19 0 0 1 69 62 Z" />
        <Rect x="20" y="67" width="60" height="5.5" rx="2.75" />
        <Rect x="33" y="77" width="34" height="5.5" rx="2.75" opacity={0.65} />
      </G>
    </Svg>
  );
}
