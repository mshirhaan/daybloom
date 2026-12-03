import React, { useEffect, useRef } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { haptic, Txt } from './ui';

const ITEM = 42;
const VISIBLE = 5;

function Wheel({ items, index, onChange, width }: { items: string[]; index: number; onChange: (i: number) => void; width: number }) {
  const ref = useRef<ScrollViewInstance>(null);
  const t = useTheme();
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(index);

  useEffect(() => {
    if (index !== last.current) {
      last.current = index;
      ref.current?.scrollTo({ y: index * ITEM, animated: true });
    }
  }, [index]);

  const commit = (y: number) => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(y / ITEM)));
    if (i !== last.current) {
      last.current = i;
      haptic('select');
      onChange(i);
    }
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => commit(y), 120);
  };

  return (
    <ScrollView
      ref={ref}
      style={{ width, height: ITEM * VISIBLE }}
      contentOffset={{ x: 0, y: index * ITEM }}
      onLayout={() => ref.current?.scrollTo({ y: index * ITEM, animated: false })}
      showsVerticalScrollIndicator={false}
      snapToInterval={ITEM}
      decelerationRate="fast"
      onScroll={onScroll}
      scrollEventThrottle={32}
      onMomentumScrollEnd={(e) => commit(e.nativeEvent.contentOffset.y)}
      nestedScrollEnabled
      contentContainerStyle={{ paddingVertical: ITEM * 2 }}
    >
      {items.map((it, i) => (
        <View key={it + i} style={{ height: ITEM, alignItems: 'center', justifyContent: 'center' }}>
          <Txt w={i === index ? 'bold' : 'medium'} size={i === index ? 22 : 18} color={i === index ? t.text : t.muted}>
            {it}
          </Txt>
        </View>
      ))}
    </ScrollView>
  );
}

const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

/** Time wheel in minutes-from-midnight, 5-minute steps. */
export function TimeWheel({ value, onChange, use24h }: { value: number; onChange: (m: number) => void; use24h: boolean }) {
  const t = useTheme();
  const v = ((Math.round(value / 5) * 5) % 1440 + 1440) % 1440;
  const h = Math.floor(v / 60);
  const m = v % 60;
  const minIdx = m / 5;

  return (
    <View style={wst.wrap}>
      <View pointerEvents="none" style={[wst.band, { backgroundColor: t.surfaceAlt }]} />
      {use24h ? (
        <Wheel
          width={72}
          items={Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))}
          index={h}
          onChange={(i) => onChange(i * 60 + m)}
        />
      ) : (
        <Wheel
          width={72}
          items={Array.from({ length: 12 }, (_, i) => String(i === 0 ? 12 : i))}
          index={h % 12}
          onChange={(i) => onChange((i + (h >= 12 ? 12 : 0)) * 60 + m)}
        />
      )}
      <Txt w="bold" size={22}>
        :
      </Txt>
      <Wheel
        width={72}
        items={MINUTES.map((x) => String(x).padStart(2, '0'))}
        index={minIdx}
        onChange={(i) => onChange(h * 60 + MINUTES[i])}
      />
      {!use24h && <Wheel width={72} items={['AM', 'PM']} index={h >= 12 ? 1 : 0} onChange={(i) => onChange(((h % 12) + i * 12) * 60 + m)} />}
    </View>
  );
}

const wst = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: ITEM * VISIBLE },
  band: { position: 'absolute', left: 8, right: 8, height: ITEM, top: ITEM * 2, borderRadius: 14 },
});
