import React from 'react';
import { Modal, Pressable, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Info, Vibrate, Volume2, VolumeX, X } from 'lucide-react-native';
import { Text } from '@/components/AppText';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useSoundEffects } from '@/hooks/useSoundEffects';

export function SettingsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { soundEnabled, hapticsEnabled, setSoundEnabled, setHapticsEnabled } = useSettingsStore();
  const { playClick } = useSoundEffects();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 24) }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>PREFERENCES</Text>
              <Text style={styles.title}>Game Settings</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close settings"
              style={styles.closeBtn}
              onPress={onClose}
            >
              <X size={20} color={COLORS.dark} />
            </TouchableOpacity>
          </View>

          <View style={styles.group}>
            <View style={[styles.row, styles.rowDivider]}>
              <View style={[styles.iconBox, { backgroundColor: COLORS.blueLight }]}>
                {soundEnabled
                  ? <Volume2 size={18} color={COLORS.blueDark} />
                  : <VolumeX size={18} color={COLORS.gray} />}
              </View>
              <View style={styles.copy}>
                <Text style={styles.label}>Sound Effects</Text>
                <Text style={styles.desc}>Chimes, countdown ticks, and victory fanfare.</Text>
              </View>
              <Switch
                value={soundEnabled}
                onValueChange={(value) => {
                  setSoundEnabled(value);
                  if (value) void playClick();
                }}
                trackColor={{ false: COLORS.border, true: COLORS.primary }}
                thumbColor={COLORS.white}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.iconBox, { backgroundColor: COLORS.orangeLight }]}>
                <Vibrate size={18} color={COLORS.orange} />
              </View>
              <View style={styles.copy}>
                <Text style={styles.label}>Haptic Feedback</Text>
                <Text style={styles.desc}>Tactile taps and pulses on supported devices.</Text>
              </View>
              <Switch
                value={hapticsEnabled}
                onValueChange={(value) => {
                  setHapticsEnabled(value);
                  if (value) void playClick();
                }}
                trackColor={{ false: COLORS.border, true: COLORS.primary }}
                thumbColor={COLORS.white}
              />
            </View>
          </View>

          <View style={styles.aboutCard}>
            <Info size={16} color={COLORS.gray} />
            <View style={styles.copy}>
              <Text style={styles.aboutTitle}>THE UNPACKING: Play Along</Text>
              <Text style={styles.aboutDesc}>Version 1.0.0 · Think · Play · Unpack</Text>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    gap: 16,
    ...SHADOWS.lg,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.primaryDark,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.dark,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  group: {
    backgroundColor: COLORS.background,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.dark,
  },
  desc: {
    fontSize: 12,
    color: COLORS.gray,
    lineHeight: 16,
  },
  aboutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 13,
  },
  aboutTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.dark,
  },
  aboutDesc: {
    fontSize: 11,
    color: COLORS.gray,
  },
});
