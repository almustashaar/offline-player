import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { DetectedMedia } from '../types';
import {
  getExtension,
  getMediaKind,
  isDirectMediaUrl,
  sanitizeFileName,
} from '../services/fileService';

const MEDIA_SCAN_JS = `
(function() {
  try {
    const found = new Set();
    const out = [];
    const exts = /\\.(mp3|m4a|wav|flac|aac|ogg|mp4|mov|m4v|webm|pdf|jpg|jpeg|png|webp|gif)(\\?|#|$)/i;
    function pushUrl(raw, label) {
      if (!raw || typeof raw !== 'string') return;
      if (raw.startsWith('blob:') || raw.startsWith('data:')) return;
      let abs = raw;
      try { abs = new URL(raw, location.href).href; } catch(e) { return; }
      if (found.has(abs)) return;
      if (!/^https?:/i.test(abs)) return;
      found.add(abs);
      out.push({ url: abs, label: (label || abs.split('/').pop() || 'file').slice(0, 60) });
    }
    document.querySelectorAll('audio[src], audio source[src]').forEach(el => pushUrl(el.src, el.title || 'audio'));
    document.querySelectorAll('video[src], video source[src]').forEach(el => pushUrl(el.src, el.title || 'video'));
    document.querySelectorAll('a[href]').forEach(el => {
      if (exts.test(el.href)) pushUrl(el.href, el.textContent && el.textContent.trim());
    });
    document.querySelectorAll('img[src]').forEach(el => {
      if (el.naturalWidth >= 180 || el.width >= 180) pushUrl(el.src, el.alt || 'image');
    });
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'media_scan', items: out.slice(0, 40) }));
  } catch (e) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'media_scan', items: [] }));
  }
})();
true;
`;

function normalizeInputToUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'https://archive.org/details/audio';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes('.') && !trimmed.includes(' ')) return `https://${trimmed}`;
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

export function BrowserScreen() {
  const {
    colors,
    t,
    rtl,
    bookmarks,
    history,
    downloads,
    toggleBookmark,
    addHistoryEntry,
    clearHistory,
    startDownload,
    clearCompletedDownloads,
  } = useApp();
  const insets = useSafeAreaInsets();
  const webRef = useRef<WebView<{}> | null>(null);

  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [pageTitle, setPageTitle] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const [detected, setDetected] = useState<DetectedMedia[]>([]);
  const [mediaModal, setMediaModal] = useState(false);
  const [downloadsModal, setDownloadsModal] = useState(false);
  const [historyModal, setHistoryModal] = useState(false);

  const isBookmarked = currentUrl ? bookmarks.some((b) => b.url === currentUrl) : false;
  const activeCount = downloads.filter((d) => d.status === 'downloading').length;

  const navigateTo = (raw: string) => {
    const target = normalizeInputToUrl(raw);
    if (isDirectMediaUrl(target)) {
      Alert.alert(t.browser.saveFile, sanitizeFileName(target), [
        { text: t.common.open, onPress: () => { setCurrentUrl(target); setUrlInput(target); } },
        {
          text: t.browser.saveFile,
          onPress: () => handleDownload(target),
        },
      ]);
      return;
    }
    setCurrentUrl(target);
    setUrlInput(target);
  };

  const handleDownload = async (url: string, label?: string) => {
    setMediaModal(false);
    setDownloadsModal(true);
    const saved = await startDownload(url, { fileName: label, source: 'browser' });
    if (saved) {
      Alert.alert(t.common.success, `${t.browser.downloadDone}\n${saved.fileName}`);
    } else {
      Alert.alert(t.common.error, t.browser.downloadError);
    }
  };

  const handleScanPage = () => {
    if (!currentUrl || !webRef.current) return;
    webRef.current.injectJavaScript(MEDIA_SCAN_JS);
    setMediaModal(true);
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data);
      if (payload?.type === 'media_scan' && Array.isArray(payload.items)) {
        const mapped: DetectedMedia[] = payload.items.map((it: { url: string; label: string }) => {
          const ext = getExtension(it.url);
          return {
            url: it.url,
            label: sanitizeFileName(it.label || it.url),
            extension: ext,
            kind: getMediaKind(ext),
          };
        });
        setDetected(mapped);
      }
    } catch {
      // ignore
    }
  };

  const handleBookmarkPress = () => {
    if (!currentUrl) return;
    const added = toggleBookmark(pageTitle || currentUrl, currentUrl);
    Alert.alert(
      t.browser.bookmarks,
      added ? t.browser.bookmarkAdded : t.browser.bookmarkRemoved
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Address Bar */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Math.max(insets.top, 12) + 4,
          },
        ]}
      >
        <View style={[styles.addrRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View
            style={[
              styles.urlBox,
              {
                backgroundColor: colors.surface2,
                flexDirection: rtl ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Ionicons
              name={currentUrl?.startsWith('https') ? 'lock-closed' : 'globe-outline'}
              size={15}
              color={currentUrl?.startsWith('https') ? colors.success : colors.textMuted}
            />
            <TextInput
              value={urlInput}
              onChangeText={setUrlInput}
              onSubmitEditing={() => navigateTo(urlInput)}
              placeholder={t.browser.urlPlaceholder}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              style={[styles.urlInput, { color: colors.text }]}
            />
            {loading ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : urlInput ? (
              <TouchableOpacity onPress={() => setUrlInput('')}>
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={() => navigateTo(urlInput)}
            style={[styles.goBtn, { backgroundColor: colors.accent }]}
          >
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Browser Controls Strip */}
        <View style={styles.ctrlStrip}>
          <TouchableOpacity
            disabled={!canGoBack}
            onPress={() => webRef.current?.goBack()}
            style={styles.stripBtn}
          >
            <Ionicons
              name="chevron-back"
              size={22}
              color={canGoBack ? colors.text : colors.textMuted}
            />
          </TouchableOpacity>
          <TouchableOpacity
            disabled={!canGoForward}
            onPress={() => webRef.current?.goForward()}
            style={styles.stripBtn}
          >
            <Ionicons
              name="chevron-forward"
              size={22}
              color={canGoForward ? colors.text : colors.textMuted}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setCurrentUrl(null);
              setUrlInput('');
            }}
            style={styles.stripBtn}
          >
            <Ionicons name="home-outline" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleBookmarkPress}
            disabled={!currentUrl}
            style={styles.stripBtn}
          >
            <Ionicons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={isBookmarked ? colors.accent : currentUrl ? colors.text : colors.textMuted}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setHistoryModal(true)}
            style={styles.stripBtn}
          >
            <Ionicons name="time-outline" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleScanPage}
            disabled={!currentUrl}
            style={[
              styles.scanBtn,
              {
                backgroundColor: currentUrl ? colors.accentSoft : colors.surface2,
              },
            ]}
          >
            <Ionicons
              name="scan-outline"
              size={16}
              color={currentUrl ? colors.accent : colors.textMuted}
            />
            <Text
              style={{
                color: currentUrl ? colors.accent : colors.textMuted,
                fontSize: 11.5,
                fontWeight: '700',
              }}
            >
              {t.browser.scanPage}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setDownloadsModal(true)} style={styles.stripBtn}>
            <View>
              <Ionicons name="download-outline" size={21} color={colors.text} />
              {activeCount > 0 && (
                <View style={[styles.dlDot, { backgroundColor: colors.accent }]} />
              )}
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Body: Home Bookmarks or Live WebView */}
      {!currentUrl ? (
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 140 }}>
          <Text
            style={[
              styles.homeHeading,
              { color: colors.text, textAlign: rtl ? 'right' : 'left' },
            ]}
          >
            {t.browser.bookmarks}
          </Text>
          <View style={styles.bmGrid}>
            {bookmarks.map((bm) => (
              <TouchableOpacity
                key={bm.id}
                onPress={() => navigateTo(bm.url)}
                style={[
                  styles.bmCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={[styles.bmIcon, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons
                    name={(bm.icon as keyof typeof Ionicons.glyphMap) || 'globe-outline'}
                    size={24}
                    color={colors.accent}
                  />
                </View>
                <Text style={[styles.bmTitle, { color: colors.text }]} numberOfLines={2}>
                  {bm.title}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[styles.noticeCard, { backgroundColor: colors.surface2 }]}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
            <Text
              style={[
                styles.noticeText,
                { color: colors.textSecondary, textAlign: rtl ? 'right' : 'left' },
              ]}
            >
              {t.browser.legalNotice}
            </Text>
          </View>
        </ScrollView>
      ) : (
        <WebView<{}>
          ref={webRef}
          source={{ uri: currentUrl }}
          style={{ flex: 1 }}
          allowsInlineMediaPlayback
          allowsFullscreenVideo
          mediaPlaybackRequiresUserAction={false}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onMessage={handleMessage}
          onNavigationStateChange={(nav: WebViewNavigation) => {
            setCanGoBack(nav.canGoBack);
            setCanGoForward(nav.canGoForward);
            if (nav.url) {
              setUrlInput(nav.url);
              setCurrentUrl(nav.url);
              if (!nav.loading) {
                setPageTitle(nav.title || nav.url);
                addHistoryEntry(nav.title || nav.url, nav.url);
              }
            }
          }}
        />
      )}

      {/* Detected Media Modal */}
      <Modal visible={mediaModal} transparent animationType="slide">
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setMediaModal(false)}
          style={[styles.overlay, { backgroundColor: colors.overlay }]}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.sheet, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.sheetTitle, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t.browser.detectedMedia} ({detected.length})
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {detected.length === 0 ? (
                <Text style={{ color: colors.textMuted, paddingVertical: 20, textAlign: 'center' }}>
                  {t.browser.noMediaDetected}
                </Text>
              ) : (
                detected.map((item, idx) => (
                  <View
                    key={`${item.url}-${idx}`}
                    style={[
                      styles.mediaRow,
                      { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' },
                    ]}
                  >
                    <Ionicons
                      name={
                        item.kind === 'audio'
                          ? 'musical-note'
                          : item.kind === 'video'
                          ? 'videocam'
                          : item.kind === 'pdf'
                          ? 'document-text'
                          : 'image'
                      }
                      size={20}
                      color={colors.accent}
                    />
                    <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                      <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '600' }} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }} numberOfLines={1}>
                        {item.extension.toUpperCase() || item.kind.toUpperCase()}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleDownload(item.url, item.label)}
                      style={[styles.saveSmallBtn, { backgroundColor: colors.accent }]}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
                        {t.browser.saveFile}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Downloads Modal */}
      <Modal visible={downloadsModal} transparent animationType="slide">
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setDownloadsModal(false)}
          style={[styles.overlay, { backgroundColor: colors.overlay }]}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.sheet, { backgroundColor: colors.surface }]}
          >
            <View style={[styles.sheetHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {t.browser.downloads} ({downloads.length})
              </Text>
              <TouchableOpacity onPress={clearCompletedDownloads}>
                <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>
                  {t.common.close}
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 320 }}>
              {downloads.length === 0 ? (
                <Text style={{ color: colors.textMuted, paddingVertical: 20, textAlign: 'center' }}>
                  {t.browser.emptyDownloads}
                </Text>
              ) : (
                downloads.map((d) => (
                  <View key={d.id} style={[styles.dlRow, { borderBottomColor: colors.border }]}>
                    <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '600', flex: 1 }} numberOfLines={1}>
                        {d.fileName}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color:
                            d.status === 'done'
                              ? colors.success
                              : d.status === 'error'
                              ? colors.danger
                              : colors.accent,
                        }}
                      >
                        {d.status === 'done'
                          ? '✓'
                          : d.status === 'error'
                          ? '!'
                          : `${Math.round(d.progress * 100)}%`}
                      </Text>
                    </View>
                    {d.status === 'downloading' && (
                      <View style={[styles.progBg, { backgroundColor: colors.surface3 }]}>
                        <View
                          style={[
                            styles.progFill,
                            { backgroundColor: colors.accent, width: `${Math.round(d.progress * 100)}%` },
                          ]}
                        />
                      </View>
                    )}
                    {d.error && (
                      <Text style={{ color: colors.danger, fontSize: 11.5 }}>{d.error}</Text>
                    )}
                  </View>
                ))
              )}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* History Modal */}
      <Modal visible={historyModal} transparent animationType="slide">
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setHistoryModal(false)}
          style={[styles.overlay, { backgroundColor: colors.overlay }]}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.sheet, { backgroundColor: colors.surface }]}
          >
            <View style={[styles.sheetHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>{t.browser.history}</Text>
              <TouchableOpacity onPress={clearHistory}>
                <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 13 }}>
                  {t.browser.clearHistory}
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 320 }}>
              {history.map((h) => (
                <TouchableOpacity
                  key={h.id}
                  onPress={() => {
                    setHistoryModal(false);
                    navigateTo(h.url);
                  }}
                  style={[styles.mediaRow, { borderBottomColor: colors.border }]}
                >
                  <Ionicons name="time-outline" size={18} color={colors.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 13.5 }} numberOfLines={1}>
                      {h.title}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11 }} numberOfLines={1}>
                      {h.url}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 8,
  },
  addrRow: { alignItems: 'center', gap: 8 },
  urlBox: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  urlInput: { flex: 1, fontSize: 13.5 },
  goBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  ctrlStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  stripBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  dlDot: { position: 'absolute', top: -1, right: -2, width: 8, height: 8, borderRadius: 4 },
  homeHeading: { fontSize: 20, fontWeight: '800', marginBottom: 14 },
  bmGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  bmCard: {
    width: '48%',
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 10,
  },
  bmIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bmTitle: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    marginTop: 22,
  },
  noticeText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34, gap: 10 },
  sheetHead: { alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontSize: 17, fontWeight: '800' },
  mediaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  saveSmallBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  dlRow: { paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, gap: 6 },
  progBg: { height: 5, borderRadius: 3, overflow: 'hidden' },
  progFill: { height: 5, borderRadius: 3 },
});
