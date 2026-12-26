import React, { useMemo } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { usePlayer } from '../context/PlayerContext';
import { formatBytes } from '../services/fileService';

const SPEED_PRESETS = [1.0, 1.25, 1.5, 2.0];

export function SettingsScreen() {
  const { colors, t, rtl, items, settings, updateSettings, clearHistory } = useApp();
  const { setPlaybackRate } = usePlayer();
  const insets = useSafeAreaInsets();

  const storage = useMemo(() => {
    const out = { audio: 0, video: 0, docs: 0, images: 0, other: 0, total: 0 };
    for (const it of items) {
      const sz = it.size || 0;
      out.total += sz;
      if (it.kind === 'audio') out.audio += sz;
      else if (it.kind === 'video') out.video += sz;
      else if (it.kind === 'pdf' || it.kind === 'doc') out.docs += sz;
      else if (it.kind === 'image') out.images += sz;
      else out.other += sz;
    }
    return out;
  }, [items]);

  const pct = (val: number) => (storage.total > 0 ? Math.max(0, (val / storage.total) * 100) : 0);

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.bg }]}
      contentContainerStyle={{
        paddingTop: Math.max(insets.top, 14) + 8,
        paddingHorizontal: 16,
        paddingBottom: 140,
        gap: 16,
      }}
    >
      <Text style={[styles.title, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}>
        {t.settings.title}
      </Text>

      {/* Appearance & Language */}
      <View style={styles.group}>
        <Text style={[styles.groupLabel, { color: colors.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
          {t.settings.appearance}
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.row, { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>{t.settings.language}</Text>
            <View style={styles.seg}>
              {(['ar', 'en'] as const).map((lang) => {
                const active = settings.language === lang;
                return (
                  <TouchableOpacity
                    key={lang}
                    onPress={() => updateSettings({ language: lang })}
                    style={[styles.segBtn, active && { backgroundColor: colors.accent }]}
                  >
                    <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>
                      {lang === 'ar' ? 'العربية' : 'EN'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.row, { borderBottomWidth: 0, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>{t.settings.theme}</Text>
            <View style={styles.seg}>
              {(['dark', 'light'] as const).map((mode) => {
                const active = settings.theme === mode;
                return (
                  <TouchableOpacity
                    key={mode}
                    onPress={() => updateSettings({ theme: mode })}
                    style={[styles.segBtn, active && { backgroundColor: colors.accent }]}
                  >
                    <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>
                      {mode === 'dark' ? t.settings.dark : t.settings.light}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </View>

      {/* Playback */}
      <View style={styles.group}>
        <Text style={[styles.groupLabel, { color: colors.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
          {t.settings.playback}
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.row, { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>{t.settings.autoPlayNext}</Text>
            <Switch
              value={settings.autoPlayNext}
              onValueChange={(v) => updateSettings({ autoPlayNext: v })}
              trackColor={{ false: colors.surface3, true: colors.accent }}
            />
          </View>

          <View style={[styles.row, { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>{t.settings.defaultSpeed}</Text>
            <View style={styles.seg}>
              {SPEED_PRESETS.map((spd) => {
                const active = Math.abs(settings.defaultPlaybackRate - spd) < 0.01;
                return (
                  <TouchableOpacity
                    key={spd}
                    onPress={() => {
                      updateSettings({ defaultPlaybackRate: spd });
                      setPlaybackRate(spd);
                    }}
                    style={[styles.segBtn, active && { backgroundColor: colors.accent }]}
                  >
                    <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 11.5, fontWeight: '700' }}>
                      {spd}x
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.row, { borderBottomWidth: 0, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>{t.settings.backgroundStatus}</Text>
            <Text style={{ color: colors.success, fontWeight: '700', fontSize: 13 }}>
              {t.settings.enabled} ✓
            </Text>
          </View>
        </View>
      </View>

      {/* Storage Usage */}
      <View style={styles.group}>
        <Text style={[styles.groupLabel, { color: colors.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
          {t.settings.storage}
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: 16, gap: 12 }]}>
          <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>{t.settings.totalUsed}</Text>
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{formatBytes(storage.total)}</Text>
          </View>

          <View style={[styles.bar, { backgroundColor: colors.surface2 }]}>
            <View style={{ width: `${pct(storage.audio)}%`, backgroundColor: '#FA2D48' }} />
            <View style={{ width: `${pct(storage.video)}%`, backgroundColor: '#0A84FF' }} />
            <View style={{ width: `${pct(storage.docs)}%`, backgroundColor: '#FF9F0A' }} />
            <View style={{ width: `${pct(storage.images)}%`, backgroundColor: '#30D158' }} />
            <View style={{ width: `${pct(storage.other)}%`, backgroundColor: '#8E8E93' }} />
          </View>

          <View style={styles.legend}>
            {[
              ['#FA2D48', t.settings.audioSpace, storage.audio],
              ['#0A84FF', t.settings.videoSpace, storage.video],
              ['#FF9F0A', t.settings.docsSpace, storage.docs],
              ['#30D158', t.settings.imagesSpace, storage.images],
              ['#8E8E93', t.settings.otherSpace, storage.other],
            ].map(([color, label, bytes]) => (
              <View key={label as string} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: color as string }]} />
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  {label}: {formatBytes(bytes as number)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Browser Data */}
      <View style={styles.group}>
        <Text style={[styles.groupLabel, { color: colors.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
          {t.settings.browserData}
        </Text>
        <TouchableOpacity
          onPress={() => {
            clearHistory();
            Alert.alert(t.common.success, t.settings.clearDone);
          }}
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border, padding: 15, flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 },
          ]}
        >
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
          <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 15 }}>
            {t.settings.clearHistoryBtn}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Build Guide */}
      <View style={[styles.guideCard, { backgroundColor: colors.surface2 }]}>
        <Text style={[styles.guideTitle, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}>
          {t.settings.buildGuideTitle}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 20, textAlign: rtl ? 'right' : 'left' }}>
          {t.settings.buildGuideText}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 11.5, marginTop: 6, textAlign: rtl ? 'right' : 'left' }}>
          {t.appName} • {t.settings.version} 1.1.0
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 30, fontWeight: '800' },
  group: { gap: 8 },
  groupLabel: { fontSize: 12.5, fontWeight: '700', paddingHorizontal: 4 },
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  rowLabel: { fontSize: 14.5, fontWeight: '600', flex: 1 },
  seg: { flexDirection: 'row', gap: 6 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  guideCard: { padding: 16, borderRadius: 16, gap: 6 },
  guideTitle: { fontSize: 14.5, fontWeight: '700' },
});
