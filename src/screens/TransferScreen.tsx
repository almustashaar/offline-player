import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import {
  formatBytes,
  importFromFiles,
  importFromPhotos,
} from '../services/fileService';

interface WifiRemoteFile {
  name: string;
  size: number;
  mimeType: string;
  url: string;
}

export function TransferScreen() {
  const {
    colors,
    t,
    rtl,
    settings,
    addMediaItems,
    startDownload,
    updateSettings,
  } = useApp();
  const insets = useSafeAreaInsets();

  const [directUrl, setDirectUrl] = useState('');
  const [downloadingUrl, setDownloadingUrl] = useState(false);

  const [wifiUrl, setWifiUrl] = useState(settings.wifiServerUrl);
  const [wifiLoading, setWifiLoading] = useState(false);
  const [wifiFiles, setWifiFiles] = useState<WifiRemoteFile[]>([]);

  const handleImportFiles = async () => {
    try {
      const added = await importFromFiles(null);
      if (added.length) {
        addMediaItems(added);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        Alert.alert(t.common.success, `${t.transfer.importedCount} ${added.length} ${t.transfer.filesAdded}`);
      }
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || 'Import failed');
    }
  };

  const handleImportPhotos = async () => {
    try {
      const added = await importFromPhotos(null);
      if (added.length) {
        addMediaItems(added);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        Alert.alert(t.common.success, `${t.transfer.importedCount} ${added.length} ${t.transfer.filesAdded}`);
      }
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || 'Photos import failed');
    }
  };

  const handleDirectDownload = async () => {
    const clean = directUrl.trim();
    if (!/^https?:\/\//i.test(clean)) {
      Alert.alert(t.common.error, t.transfer.directUrlPlaceholder);
      return;
    }
    setDownloadingUrl(true);
    const saved = await startDownload(clean, { source: 'url' });
    setDownloadingUrl(false);
    if (saved) {
      setDirectUrl('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert(t.common.success, `${t.browser.downloadDone}\n${saved.fileName}`);
    } else {
      Alert.alert(t.common.error, t.browser.downloadError);
    }
  };

  const handleFetchWifi = async () => {
    const base = wifiUrl.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(base)) {
      Alert.alert(t.common.error, t.transfer.wifiServerPlaceholder);
      return;
    }
    updateSettings({ wifiServerUrl: base });
    setWifiLoading(true);
    try {
      const res = await fetch(`${base}/api/files`);
      const data = await res.json();
      setWifiFiles(Array.isArray(data.files) ? data.files : []);
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || 'Could not reach Wi-Fi server');
    } finally {
      setWifiLoading(false);
    }
  };

  const handlePullSingle = async (f: WifiRemoteFile) => {
    const saved = await startDownload(f.url, { fileName: f.name, source: 'wifi' });
    if (saved) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert(t.common.success, `${saved.fileName}`);
    } else {
      Alert.alert(t.common.error, t.browser.downloadError);
    }
  };

  const handlePullAll = async () => {
    let ok = 0;
    for (const f of wifiFiles) {
      const saved = await startDownload(f.url, { fileName: f.name, source: 'wifi' });
      if (saved) ok++;
    }
    Alert.alert(t.common.success, `${t.transfer.importedCount} ${ok} ${t.transfer.filesAdded}`);
  };

  const copyCmd = async () => {
    await Clipboard.setStringAsync('node wifi-server/server.js');
    Alert.alert(t.common.copied, 'node wifi-server/server.js');
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.bg }]}
      contentContainerStyle={{
        paddingTop: Math.max(insets.top, 14) + 8,
        paddingHorizontal: 16,
        paddingBottom: 140,
        gap: 14,
      }}
    >
      <View style={{ alignItems: rtl ? 'flex-end' : 'flex-start' }}>
        <Text style={[styles.title, { color: colors.text }]}>{t.transfer.title}</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t.transfer.subtitle}</Text>
      </View>

      {/* Import from Files */}
      <TouchableOpacity
        onPress={handleImportFiles}
        activeOpacity={0.85}
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' },
        ]}
      >
        <View style={[styles.cardIcon, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="folder-open" size={26} color={colors.accent} />
        </View>
        <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t.transfer.fromFilesTitle}</Text>
          <Text style={[styles.cardSub, { color: colors.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
            {t.transfer.fromFilesSub}
          </Text>
        </View>
        <Ionicons
          name={rtl ? 'chevron-back' : 'chevron-forward'}
          size={20}
          color={colors.textMuted}
        />
      </TouchableOpacity>

      {/* Import from Photos */}
      <TouchableOpacity
        onPress={handleImportPhotos}
        activeOpacity={0.85}
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' },
        ]}
      >
        <View style={[styles.cardIcon, { backgroundColor: 'rgba(10,132,255,0.14)' }]}>
          <Ionicons name="images" size={26} color="#0A84FF" />
        </View>
        <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t.transfer.fromPhotosTitle}</Text>
          <Text style={[styles.cardSub, { color: colors.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
            {t.transfer.fromPhotosSub}
          </Text>
        </View>
        <Ionicons
          name={rtl ? 'chevron-back' : 'chevron-forward'}
          size={20}
          color={colors.textMuted}
        />
      </TouchableOpacity>

      {/* Direct URL Download */}
      <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.panelHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.cardIcon, { backgroundColor: 'rgba(48,209,88,0.14)' }]}>
            <Ionicons name="link" size={24} color="#30D158" />
          </View>
          <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{t.transfer.directUrlTitle}</Text>
            <Text style={[styles.cardSub, { color: colors.textMuted }]}>{t.transfer.directUrlSub}</Text>
          </View>
        </View>

        <TextInput
          value={directUrl}
          onChangeText={setDirectUrl}
          placeholder={t.transfer.directUrlPlaceholder}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, { backgroundColor: colors.surface2, color: colors.text }]}
        />

        <TouchableOpacity
          onPress={handleDirectDownload}
          disabled={downloadingUrl}
          style={[styles.actionBtn, { backgroundColor: colors.accent }]}
        >
          {downloadingUrl ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="cloud-download" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>{t.transfer.downloadBtn}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Wi-Fi Transfer */}
      <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.panelHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.cardIcon, { backgroundColor: 'rgba(191,90,242,0.16)' }]}>
            <Ionicons name="wifi" size={24} color="#BF5AF2" />
          </View>
          <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{t.transfer.wifiTitle}</Text>
            <Text style={[styles.cardSub, { color: colors.textMuted }]}>{t.transfer.wifiSub}</Text>
          </View>
        </View>

        <Text style={[styles.stepText, { color: colors.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
          {t.transfer.wifiStep1}
        </Text>
        <TouchableOpacity
          onPress={copyCmd}
          style={[styles.codeBox, { backgroundColor: colors.surface2 }]}
        >
          <Text style={[styles.codeText, { color: colors.text }]}>node wifi-server/server.js</Text>
          <Ionicons name="copy-outline" size={16} color={colors.accent} />
        </TouchableOpacity>
        <Text style={[styles.stepText, { color: colors.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
          {t.transfer.wifiStep2}{'\n'}{t.transfer.wifiStep3}
        </Text>

        <TextInput
          value={wifiUrl}
          onChangeText={setWifiUrl}
          placeholder={t.transfer.wifiServerPlaceholder}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, { backgroundColor: colors.surface2, color: colors.text }]}
        />

        <TouchableOpacity
          onPress={handleFetchWifi}
          disabled={wifiLoading}
          style={[styles.actionBtn, { backgroundColor: '#BF5AF2' }]}
        >
          {wifiLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="sync" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>{t.transfer.wifiFetchBtn}</Text>
            </>
          )}
        </TouchableOpacity>

        {wifiFiles.length > 0 && (
          <View style={styles.wifiList}>
            <TouchableOpacity
              onPress={handlePullAll}
              style={[styles.pullAllBtn, { backgroundColor: colors.accentSoft }]}
            >
              <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 13 }}>
                {t.transfer.wifiFetchAll} ({wifiFiles.length})
              </Text>
            </TouchableOpacity>
            {wifiFiles.map((f) => (
              <TouchableOpacity
                key={f.url}
                onPress={() => handlePullSingle(f)}
                style={[styles.wifiItem, { borderBottomColor: colors.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '600' }} numberOfLines={1}>
                    {f.name}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{formatBytes(f.size)}</Text>
                </View>
                <Ionicons name="download-outline" size={20} color={colors.accent} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Tip Banner */}
      <View style={[styles.tipBox, { backgroundColor: colors.surface2 }]}>
        <Ionicons name="bulb-outline" size={19} color={colors.warning} />
        <Text
          style={{
            flex: 1,
            color: colors.textSecondary,
            fontSize: 12.5,
            lineHeight: 19,
            textAlign: rtl ? 'right' : 'left',
          }}
        >
          {t.transfer.iosFilesTip}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 12.5, marginTop: 3 },
  card: {
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15.5, fontWeight: '700' },
  cardSub: { fontSize: 12.5, marginTop: 2 },
  panel: {
    padding: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  panelHead: { alignItems: 'center', gap: 14 },
  input: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 13,
  },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 14.5 },
  stepText: { fontSize: 12.5, lineHeight: 19 },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  codeText: { fontFamily: 'Courier', fontSize: 13, fontWeight: '600' },
  wifiList: { marginTop: 6, gap: 6 },
  pullAllBtn: { paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  wifiItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 14,
  },
});
