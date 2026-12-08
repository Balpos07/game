import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Flame, Sparkles } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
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
        <View style={styles.logoBadge}>
          <Text style={styles.logoEmoji}>💡</Text>
        </View>
        <View>
          <Text style={styles.title}>THE UNPACKING</Text>
          <Text style={styles.subtitle}>Play Along · Think. Play. Unpack.</Text>
        </View>
      </View>

      <View style={styles.rightGroup}>
        {streak > 0 && (
          <View style={styles.streakBadge}>
            <Flame size={16} color="#FA7B17" />
            <Text style={styles.streakText}>{streak}</Text>
          </View>
        )}

        <TouchableOpacity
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
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#F0D060',
  },
  logoEmoji: {
    fontSize: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.dark,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.gray,
    fontWeight: '600',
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
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FCD8BA',
  },
  streakText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FA7B17',
  },
  profileBadge: {
    position: 'relative',
    width: 38,
    height: 38,
    borderRadius: 19,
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
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: COLORS.white,
  },
  levelText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: '800',
  },
});
