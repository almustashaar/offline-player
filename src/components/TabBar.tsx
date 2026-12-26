import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabName } from '../types';
import { useApp } from '../context/AppContext';

interface TabBarProps {
  activeTab: TabName;
  onSelect: (tab: TabName) => void;
}

const TAB_ITEMS: {
  key: TabName;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'library', icon: 'folder-open-outline', activeIcon: 'folder-open' },
  { key: 'playlists', icon: 'list-outline', activeIcon: 'list' },
  { key: 'browser', icon: 'musical-notes-outline', activeIcon: 'musical-notes' },
  { key: 'transfer', icon: 'cloud-download-outline', activeIcon: 'cloud-download' },
  { key: 'settings', icon: 'settings-outline', activeIcon: 'settings' },
];

export function TabBar({ activeTab, onSelect }: TabBarProps) {
  const { colors, t, rtl, downloads } = useApp();
  const insets = useSafeAreaInsets();
  const activeDownloads = downloads.filter((d) => d.status === 'downloading').length;

  const list = rtl ? [...TAB_ITEMS].reverse() : TAB_ITEMS;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {list.map((tab) => {
        const focused = activeTab === tab.key;
        const color = focused ? colors.accent : colors.textMuted;
        const showBadge = tab.key === 'browser' && activeDownloads > 0;

        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            activeOpacity={0.7}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onSelect(tab.key);
            }}
          >
            <View style={styles.iconWrap}>
              <Ionicons name={focused ? tab.activeIcon : tab.icon} size={23} color={color} />
              {showBadge && (
                <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                  <Text style={styles.badgeText}>{activeDownloads}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.label, { color, fontWeight: focused ? '700' : '500' }]} numberOfLines={1}>
              {t.tabs[tab.key]}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconWrap: {
    position: 'relative',
  },
  label: {
    fontSize: 10.5,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 9.5,
    fontWeight: '700',
  },
});
