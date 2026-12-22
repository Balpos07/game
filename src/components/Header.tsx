import React from 'react';
import { View, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Text } from '@/components/AppText';
import { Flame } from 'lucide-react-native';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { useRouter } from 'expo-router';

type HeaderProps = {
  streak?: number;
  level?: number;
  avatar?: string;
};

export default function Header({ streak = 0, level = 1, avatar = '🇳🇬' }: HeaderProps) {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <Image
          source={require('../../assets/TOR.png')}
          style={styles.logoImage}
          accessibilityLabel="The Unpacking logo"
        />
        <View style={styles.brandCopy}>
          <Text style={styles.title}>THE UNPACKING</Text>
          <Text style={styles.subtitle}>Play Along · Think. Play. Unpack.</Text>
        </View>
      </View>

      <View style={styles.rightGroup}>
        {streak > 0 && (
          <View style={styles.streakBadge}>
            <Flame size={15} color={COLORS.orange} fill={COLORS.orangeLight} />
            <Text style={styles.streakText}>{streak}</Text>
          </View>
        )}

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Open profile, level ${level}`}
          style={styles.profileBadge}
          onPress={() => router.push('/(tabs)/profile')}
          activeOpacity={0.8}
        >
          <Text style={styles.avatarText}>{avatar}</Text>
          <View style={styles.levelTag}>
            <Text style={styles.levelText}>{level}</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  brandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  brandCopy: {
    flex: 1,
  },
  logoImage: { width: 44, height: 44, borderRadius: RADIUS.sm },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.dark,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.gray,
    fontWeight: '500',
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.orangeLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.orangeBorder,
  },
  streakText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.orange,
  },
  profileBadge: {
    position: 'relative',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.sm,
  },
  avatarText: {
    fontSize: 20,
  },
  levelTag: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: COLORS.dark,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  levelText: {
    color: COLORS.gold,
    fontSize: 9,
    fontWeight: '700',
  },
});
