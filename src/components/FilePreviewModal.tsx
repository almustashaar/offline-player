import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MediaItem } from '../types';
import { useApp } from '../context/AppContext';
import { formatBytes, readTextFilePreview } from '../services/fileService';

const TEXT_EXTS = new Set(['txt', 'md', 'json', 'csv', 'xml', 'log', 'js', 'ts', 'py', 'css', 'html', 'htm']);

interface FilePreviewModalProps {
  item: MediaItem | null;
  onClose: () => void;
}

export function FilePreviewModal({ item, onClose }: FilePreviewModalProps) {
  const { colors, t, rtl } = useApp();
  const insets = useSafeAreaInsets();
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isText = item ? TEXT_EXTS.has(item.extension.toLowerCase()) : false;
  const isImage = item?.kind === 'image';
  const isPdfOrWeb = item ? item.kind === 'pdf' || item.extension === 'html' || item.extension === 'htm' : false;

  useEffect(() => {
    let active = true;
    setTextContent(null);
    if (item && isText && item.extension !== 'html' && item.extension !== 'htm') {
      setLoading(true);
      readTextFilePreview(item.uri)
        .then((txt) => {
          if (active) setTextContent(txt);
        })
        .catch(() => {
          if (active) setTextContent(null);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [item, isText]);

  if (!item) return null;

  const handleShare = async () => {
    try {
      const ok = await Sharing.isAvailableAsync();
      if (ok) await Sharing.shareAsync(item.uri);
    } catch {
      // ignore
    }
  };

  return (
    <Modal visible={Boolean(item)} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
              paddingTop: Math.max(insets.top, 14) + 6,
              flexDirection: rtl ? 'row-reverse' : 'row',
            },
          ]}
        >
          <TouchableOpacity onPress={onClose} style={styles.hBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>
              {item.extension.toUpperCase()} • {formatBytes(item.size)}
            </Text>
          </View>
          <TouchableOpacity onPress={handleShare} style={styles.hBtn}>
            <Ionicons name="share-outline" size={22} color={colors.accent} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          {isImage ? (
            <Image source={{ uri: item.uri }} style={styles.image} resizeMode="contain" />
          ) : isPdfOrWeb ? (
            <WebView
              source={{ uri: item.uri }}
              originWhitelist={['*']}
              allowFileAccess
              allowFileAccessFromFileURLs
              allowUniversalAccessFromFileURLs
              style={{ flex: 1, backgroundColor: colors.bg }}
              startInLoadingState
              renderLoading={() => (
                <View style={styles.center}>
                  <ActivityIndicator size="large" color={colors.accent} />
                </View>
              )}
            />
          ) : loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          ) : textContent !== null ? (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18 }}>
              <Text style={[styles.codeText, { color: colors.text }]}>{textContent}</Text>
            </ScrollView>
          ) : (
            <View style={styles.center}>
              <Ionicons name="document-outline" size={64} color={colors.textMuted} />
              <Text style={[styles.fallbackText, { color: colors.textSecondary }]}>
                {t.preview.cannotPreview}
              </Text>
              <TouchableOpacity
                onPress={handleShare}
                style={[styles.openBtn, { backgroundColor: colors.accent }]}
              >
                <Ionicons name="share-outline" size={18} color="#fff" />
                <Text style={styles.openBtnText}>{t.preview.openWith}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  sub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  codeText: {
    fontSize: 14,
    lineHeight: 22,
  },
  fallbackText: {
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 22,
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 6,
  },
  openBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14.5,
  },
});
