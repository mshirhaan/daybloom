import { Ionicons } from '@expo/vector-icons';
import { Coordinates, Qibla as qiblaBearing } from 'adhan';
import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { haptic, Tap, Txt } from './ui';

const KAABA = { lat: 21.4225, lng: 39.8262 };
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const dirName = (deg: number) => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

function distanceKm(lat: number, lng: number) {
  const R = 6371;
  const r = (x: number) => (x * Math.PI) / 180;
  const a = Math.sin(r(KAABA.lat - lat) / 2) ** 2 + Math.cos(r(lat)) * Math.cos(r(KAABA.lat)) * Math.sin(r(KAABA.lng - lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const DIAL = 280;

export function QiblaScreen({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { settings } = useStore();
  const { lat, lng, place } = settings.prayer;
  const [heading, setHeading] = useState<number | null>(null);
  const [noCompass, setNoCompass] = useState(false);
  const aligned = useRef(false);

  const bearing = lat !== null && lng !== null ? qiblaBearing(new Coordinates(lat, lng)) : 0;
  const km = lat !== null && lng !== null ? distanceKm(lat, lng) : 0;

  useEffect(() => {
    if (!visible || Platform.OS === 'web') {
      if (Platform.OS === 'web') setNoCompass(true);
      return;
    }
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) return setNoCompass(true);
        const s = await Location.watchHeadingAsync((h) => {
          const v = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          setHeading(v);
        });
        if (cancelled) s.remove();
        else sub = s;
      } catch {
        setNoCompass(true);
      }
    })();
    return () => {
      cancelled = true;
      sub?.remove();
      setHeading(null);
    };
  }, [visible]);

  // Angle of the Kaaba relative to where the top of the phone points.
  const rel = heading === null ? bearing : (((bearing - heading) % 360) + 540) % 360 - 180;
  const isAligned = heading !== null && Math.abs(rel) <= 4;
  useEffect(() => {
    if (isAligned && !aligned.current) haptic('success');
    aligned.current = isAligned;
  }, [isAligned]);

  const dialRotation = heading === null ? 0 : -heading;
  const accent = isAligned ? t.gold : t.primary;

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top, paddingBottom: insets.bottom + 20 }}>
        <View style={st.header}>
          <View>
            <Txt w="extrabold" size={28}>
              Qibla
            </Txt>
            <Txt w="medium" size={13} muted>
              🕋 {Math.round(km).toLocaleString()} km to the Kaaba{place ? ` from ${place.split(',')[0]}` : ''}
            </Txt>
          </View>
          <Tap accessibilityLabel="Close Qibla" onPress={onClose} style={[st.close, { backgroundColor: t.surfaceAlt }]}>
            <Ionicons name="close" size={20} color={t.text} />
          </Tap>
        </View>

        <View style={st.center}>
          <Txt w="extrabold" size={22} color={accent} style={{ textAlign: 'center' }}>
            {heading === null ? `${Math.round(bearing)}° ${dirName(bearing)}` : isAligned ? 'You’re facing the Qibla' : rel > 0 ? 'Turn right' : 'Turn left'}
          </Txt>
          <Txt w="medium" size={14} muted style={{ textAlign: 'center', marginTop: 4, marginBottom: 26 }}>
            {heading === null
              ? 'Qibla direction, measured clockwise from North'
              : isAligned
                ? 'Alhamdulillah'
                : `${Math.abs(Math.round(rel))}° · Qibla is ${Math.round(bearing)}° ${dirName(bearing)}`}
          </Txt>

          {/* Fixed pointer: the top of your phone */}
          <View style={[st.pointer, { borderBottomColor: accent }]} />
          <View style={[st.dial, { borderColor: accent + '55', backgroundColor: t.surface, transform: [{ rotate: `${dialRotation}deg` }] }]}>
            {Array.from({ length: 72 }, (_, i) => (
              <View key={i} style={[st.tickWrap, { transform: [{ rotate: `${i * 5}deg` }] }]}>
                <View style={[st.tick, { height: i % 18 === 0 ? 14 : i % 2 === 0 ? 8 : 4, backgroundColor: i === 0 ? t.danger : t.line }]} />
              </View>
            ))}
            {['N', 'E', 'S', 'W'].map((d, i) => (
              <View key={d} style={[st.tickWrap, { transform: [{ rotate: `${i * 90}deg` }] }]}>
                <Txt w="bold" size={15} color={d === 'N' ? t.danger : t.muted} style={{ marginTop: 20 }}>
                  {d}
                </Txt>
              </View>
            ))}
            {/* Kaaba marker and line at the Qibla bearing */}
            <View style={[st.tickWrap, { transform: [{ rotate: `${bearing}deg` }] }]}>
              <View style={[st.kaaba, { backgroundColor: accent }]}>
                <Txt size={22}>🕋</Txt>
              </View>
              <View style={[st.beam, { backgroundColor: accent }]} />
            </View>
            <View style={[st.hub, { backgroundColor: accent }]} />
          </View>
        </View>

        <View style={[st.tip, { backgroundColor: t.surfaceAlt }]}>
          <Ionicons name="information-circle-outline" size={18} color={t.textSoft} />
          <Txt size={13} color={t.textSoft} style={{ flex: 1, lineHeight: 18 }}>
            {noCompass
              ? 'Live compass isn’t available here. Face the direction above using any compass.'
              : 'Hold your phone flat, away from metal and magnets. If it seems off, move it in a figure 8 to calibrate.'}
          </Txt>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12 },
  close: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pointer: { width: 0, height: 0, borderLeftWidth: 12, borderRightWidth: 12, borderBottomWidth: 18, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginBottom: 6 },
  dial: { width: DIAL, height: DIAL, borderRadius: DIAL / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  tickWrap: { position: 'absolute', top: 0, left: 0, width: DIAL - 6, height: DIAL - 6, alignItems: 'center' },
  tick: { width: 2, borderRadius: 1, marginTop: 4 },
  kaaba: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: 46 },
  beam: { width: 3, height: DIAL / 2 - 92, borderRadius: 2, opacity: 0.5 },
  hub: { position: 'absolute', width: 14, height: 14, borderRadius: 7 },
  tip: { flexDirection: 'row', gap: 8, marginHorizontal: 20, padding: 14, borderRadius: 16 },
});
