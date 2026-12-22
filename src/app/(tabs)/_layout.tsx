import React from 'react';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { Home, LibraryBig, Trophy, Target, User, Volume2, VolumeX } from 'lucide-react-native';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { COLORS, FONTS, LAYOUT } from '@/constants/theme';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useSoundEffects } from '@/hooks/useSoundEffects';

const DESKTOP_RAIL_BREAKPOINT = 960;

const NAV_ITEMS = [
  { name: 'index', route: '/(tabs)', label: 'Home', Icon: Home },
  { name: 'games', route: '/(tabs)/games', label: 'Games', Icon: LibraryBig },
  { name: 'compete', route: '/(tabs)/compete', label: 'Ranks', Icon: Trophy },
  { name: 'challenges', route: '/(tabs)/challenges', label: 'Challenges', Icon: Target },
  { name: 'profile', route: '/(tabs)/profile', label: 'Profile', Icon: User },
] as const;

function TabIconWrap({ focused, children }: { focused: boolean; children: React.ReactNode }) {
  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      {children}
    </View>
  );
}

function DesktopRail() {
  const router = useRouter();
  const pathname = usePathname();
  const { soundEnabled, toggleSound } = useSettingsStore();
  const { playClick } = useSoundEffects();

  return (
    <View style={styles.rail}>
      <View style={styles.railBrand}>
        <Image
          source={require('../../../assets/TOR.png')}
          style={styles.railLogo}
          accessibilityLabel="The Unpacking logo"
        />
        <View style={styles.railBrandCopy}>
          <Text style={styles.railWordmark}>THE UNPACKING</Text>
          <Text style={styles.railSub}>Play Along</Text>
        </View>
      </View>

      <View style={styles.railNav}>
        {NAV_ITEMS.map(({ name, route, label, Icon }) => {
          const active = name === 'index'
            ? pathname === '/' || pathname === '/index'
            : pathname.startsWith(`/${name}`);
          return (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                void playClick();
                router.push(route as '/(tabs)');
              }}
              style={[styles.railItem, active && styles.railItemActive]}
            >
              <Icon
                size={19}
                color={active ? COLORS.primaryDark : COLORS.gray}
                strokeWidth={active ? 2.4 : 2}
                fill={active && (name === 'index' || name === 'compete') ? COLORS.primaryLight : 'none'}
              />
              <Text style={[styles.railLabel, active && styles.railLabelActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
        onPress={() => {
          toggleSound();
          if (!soundEnabled) void playClick();
        }}
        style={styles.railSoundToggle}
      >
        {soundEnabled
          ? <Volume2 size={16} color={COLORS.primaryDark} />
          : <VolumeX size={16} color={COLORS.gray} />}
        <Text style={[styles.railSoundText, soundEnabled && styles.railSoundTextOn]}>
          Sound {soundEnabled ? 'On' : 'Off'}
        </Text>
      </Pressable>
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= DESKTOP_RAIL_BREAKPOINT;
  const bottomInset = Platform.OS === 'web' ? 8 : Math.max(insets.bottom, 8);
  const barHeight = 58 + bottomInset;

  const tabsNode = (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: COLORS.background },
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: COLORS.primaryDark,
        tabBarInactiveTintColor: '#8B93A5',
        tabBarStyle: isDesktop
          ? { display: 'none' }
          : {
              width: '100%',
              maxWidth: LAYOUT.maxWidth,
              alignSelf: 'center',
              backgroundColor: COLORS.surface,
              borderTopColor: COLORS.border,
              borderTopWidth: 1,
              borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
              borderRightWidth: Platform.OS === 'web' ? 1 : 0,
              borderLeftColor: COLORS.border,
              borderRightColor: COLORS.border,
              height: barHeight,
              paddingBottom: bottomInset,
              paddingTop: 6,
              paddingHorizontal: 4,
              shadowColor: COLORS.dark,
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.05,
              shadowRadius: 14,
              elevation: 8,
            },
        tabBarItemStyle: {
          paddingHorizontal: 0,
          gap: 2,
        },
        tabBarLabelStyle: {
          fontSize: 10.5,
          fontFamily: FONTS.bold,
          letterSpacing: 0.05,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <Home
                size={20}
                color={color}
                strokeWidth={focused ? 2.3 : 1.9}
                fill={focused ? COLORS.primaryLight : 'none'}
              />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="games"
        options={{
          title: 'Games',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <LibraryBig size={20} color={color} strokeWidth={focused ? 2.3 : 1.9} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="compete"
        options={{
          title: 'Ranks',
          tabBarAccessibilityLabel: 'Leaderboard and friend challenges',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <Trophy
                size={20}
                color={color}
                strokeWidth={focused ? 2.3 : 1.9}
                fill={focused ? COLORS.primaryLight : 'none'}
              />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="challenges"
        options={{
          title: 'Challenges',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <Target size={20} color={color} strokeWidth={focused ? 2.3 : 1.9} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <User size={20} color={color} strokeWidth={focused ? 2.3 : 1.9} />
            </TabIconWrap>
          ),
        }}
      />
    </Tabs>
  );

  if (!isDesktop) return tabsNode;

  return (
    <View style={styles.desktopShell}>
      <DesktopRail />
      <View style={styles.desktopMain}>{tabsNode}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  desktopShell: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: COLORS.background,
  },
  desktopMain: {
    flex: 1,
    minWidth: 0,
  },
  rail: {
    width: 228,
    backgroundColor: COLORS.surface,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 22,
    gap: 20,
  },
  railBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 6,
  },
  railLogo: {
    width: 40,
    height: 40,
    borderRadius: 11,
  },
  railBrandCopy: {
    flex: 1,
    minWidth: 0,
  },
  railWordmark: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.primaryDark,
  },
  railSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.gray,
  },
  railNav: {
    flex: 1,
    gap: 5,
  },
  railItem: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  railItemActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primaryBorder,
    borderBottomWidth: 3,
    borderBottomColor: '#EBB9BF',
  },
  railLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray,
  },
  railLabelActive: {
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  railSoundToggle: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  railSoundText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.gray,
  },
  railSoundTextOn: {
    color: COLORS.primaryDark,
  },
  iconWrap: {
    width: 42,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: COLORS.primaryLight,
  },
});
