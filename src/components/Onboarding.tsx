import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requestPermission } from '../notifications';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { fmtDuration, fmtTime } from '../time';
import { Logo } from './Logo';
import { haptic, Tap, Toggle, Txt } from './ui';
import { TimeWheel } from './WheelPicker';

export function Onboarding() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { settings: s, updateSettings, updatePrayer, seedSampleDay } = useStore();
  const [salah, setSalah] = useState(true);
  const [step, setStep] = useState(0);
  const [which, setWhich] = useState<'wake' | 'bed'>('wake');
  const [sample, setSample] = useState(true);

  const next = async () => {
    haptic('medium');
    if (step < 2) return setStep(step + 1);
    await requestPermission();
    if (sample) seedSampleDay();
    if (salah) updatePrayer({ enabled: true });
    updateSettings({ onboarded: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20, paddingHorizontal: 24 }}>
      <View style={st.dots}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[st.dot, { backgroundColor: i === step ? t.primary : t.line, width: i === step ? 22 : 8 }]} />
        ))}
      </View>

      <View style={{ flex: 1, justifyContent: 'center' }}>
        {step === 0 && (
          <View style={{ alignItems: 'center' }}>
            <Logo size={112} />
            <Txt w="extrabold" size={36} style={{ marginTop: 28, textAlign: 'center' }}>
              Falah
            </Txt>
            <Txt w="bold" size={15} color={t.primary} style={{ marginTop: 2, textAlign: 'center' }}>
              فلاح
            </Txt>
            <Txt w="medium" size={17} muted style={{ marginTop: 10, textAlign: 'center', lineHeight: 25 }}>
              Plan your day around Salah.{'\n'}Gentle reminders keep you on track.
            </Txt>
            <View style={{ marginTop: 36, gap: 14, alignSelf: 'stretch' }}>
              {[
                ['🕌', 'Prayer times for your city, with adhan'],
                ['🗓️', 'Your whole day on one calm timeline'],
                ['📖', 'Quran, dhikr & durood that move with Salah'],
                ['💚', 'Free forever. No ads, no account.'],
              ].map(([e, l]) => (
                <View key={l} style={[st.feature, { backgroundColor: t.surface, borderColor: t.line }]}>
                  <Txt size={22}>{e}</Txt>
                  <Txt w="semibold" size={15} style={{ flex: 1 }}>
                    {l}
                  </Txt>
                </View>
              ))}
            </View>
          </View>
        )}

        {step === 1 && (
          <View>
            <Txt w="extrabold" size={30}>
              What’s your rhythm?
            </Txt>
            <Txt w="medium" size={16} muted style={{ marginTop: 8, lineHeight: 23 }}>
              Your day will start and end here. We’ll wake you with your plan and remind you to wind down.
            </Txt>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 28 }}>
              {(['wake', 'bed'] as const).map((k) => {
                const sel = which === k;
                return (
                  <Tap key={k} onPress={() => setWhich(k)} style={[st.timeBox, { backgroundColor: t.surface, borderColor: sel ? t.primary : t.line }]}>
                    <Txt size={24}>{k === 'wake' ? '☀️' : '🌙'}</Txt>
                    <Txt w="semibold" size={13} muted style={{ marginTop: 6 }}>
                      {k === 'wake' ? 'Wake up' : 'Bedtime'}
                    </Txt>
                    <Txt w="extrabold" size={22} color={sel ? t.primary : t.text}>
                      {fmtTime(s[k], s.use24h)}
                    </Txt>
                  </Tap>
                );
              })}
            </View>
            <View style={[st.wheel, { backgroundColor: t.surface, borderColor: t.line }]}>
              <TimeWheel key={which} value={s[which]} onChange={(v) => updateSettings({ [which]: v })} use24h={s.use24h} />
            </View>
            <Txt w="semibold" size={14} muted style={{ textAlign: 'center', marginTop: 14 }}>
              {fmtDuration(((s.wake - s.bed + 1440) % 1440) || 1440)} of sleep 😴
            </Txt>
          </View>
        )}

        {step === 2 && (
          <View style={{ alignItems: 'center' }}>
            <View style={[st.bell, { backgroundColor: t.surface, borderColor: t.line }]}>
              <Txt size={56}>🔔</Txt>
            </View>
            <Txt w="extrabold" size={30} style={{ marginTop: 24, textAlign: 'center' }}>
              Never miss a beat
            </Txt>
            <Txt w="medium" size={16} muted style={{ marginTop: 8, lineHeight: 23, textAlign: 'center' }}>
              {Platform.OS === 'web'
                ? 'Reminders work in the iOS and Android apps.'
                : 'Allow notifications so Falah can call the adhan, remind you before each task and wake you with your plan.'}
            </Txt>
            <View style={[st.sampleRow, { backgroundColor: t.surface, borderColor: t.line }]}>
              <Txt size={22}>🕌</Txt>
              <View style={{ flex: 1 }}>
                <Txt w="bold" size={15}>
                  Set up prayer times
                </Txt>
                <Txt size={13} muted>
                  Next, choose your city for Salah times
                </Txt>
              </View>
              <Toggle value={salah} onChange={setSalah} />
            </View>
            <View style={[st.sampleRow, { backgroundColor: t.surface, borderColor: t.line, marginTop: 10 }]}>
              <Txt size={22}>✨</Txt>
              <View style={{ flex: 1 }}>
                <Txt w="bold" size={15}>
                  Start with a sample day
                </Txt>
                <Txt size={13} muted>
                  A few example tasks you can edit or delete
                </Txt>
              </View>
              <Toggle value={sample} onChange={setSample} />
            </View>
          </View>
        )}
      </View>

      <Tap onPress={next}>
        <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.cta}>
          <Txt w="bold" size={17} color="#fff">
            {step === 0 ? 'Get started' : step === 1 ? 'Continue' : 'Turn on reminders'}
          </Txt>
        </LinearGradient>
      </Tap>
      {step > 0 && (
        <Tap onPress={() => setStep(step - 1)} style={{ alignItems: 'center', paddingTop: 14 }}>
          <Txt w="semibold" size={14.5} muted>
            Back
          </Txt>
        </Tap>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { height: 8, borderRadius: 4 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth },
  timeBox: { flex: 1, borderRadius: 22, borderWidth: 2, padding: 16 },
  wheel: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, marginTop: 16, paddingVertical: 4 },
  bell: { width: 120, height: 120, borderRadius: 40, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  sampleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, marginTop: 32, alignSelf: 'stretch' },
  cta: { borderRadius: 20, paddingVertical: 18, alignItems: 'center' },
});
