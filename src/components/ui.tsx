import { forwardRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, layout, radius, shadow, spacing } from '../lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;

/* --------------------------------- Écran -------------------------------- */

export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const content = (
    <View style={[styles.screenInner, { maxWidth: layout.maxWidth }, style]}>{children}</View>
  );

  return (
    <LinearGradient colors={gradients.screen} style={styles.screen}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={Boolean(refreshing)}
                onRefresh={onRefresh}
                tintColor={colors.red}
                colors={[colors.red]}
                progressBackgroundColor={colors.surface}
              />
            ) : undefined
          }
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </LinearGradient>
  );
}

/* -------------------------------- Typographie --------------------------- */

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Subtitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.subtitle, style]}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={styles.sectionBar} />
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* -------------------------------- Boutons ------------------------------- */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  fullWidth = true,
  small = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = disabled || loading;

  const content = (
    <>
      {loading ? (
        <ActivityIndicator size="small" color={variant === 'primary' || variant === 'danger' ? '#fff' : colors.red} />
      ) : (
        <>
          {icon ? (
            <Ionicons
              name={icon}
              size={small ? 15 : 18}
              color={variant === 'primary' || variant === 'danger' ? '#fff' : variant === 'success' ? '#04140C' : colors.red}
            />
          ) : null}
          <Text
            style={[
              styles.buttonLabel,
              small && styles.buttonLabelSmall,
              variant === 'primary' || variant === 'danger' ? styles.buttonLabelOnRed : null,
              variant === 'success' ? styles.buttonLabelOnSuccess : null,
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </>
  );

  if (variant === 'primary' || variant === 'danger' || variant === 'success') {
    const gradient =
      variant === 'danger'
        ? (['#FF5A4E', '#C2181D'] as const)
        : variant === 'success'
          ? (['#39E08C', '#17A35D'] as const)
          : gradients.red;

    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          fullWidth ? styles.buttonFull : styles.buttonAuto,
          small && styles.buttonSmall,
          shadow.redGlow as ViewStyle,
          pressed && styles.pressed,
          isDisabled && styles.disabled,
          style,
        ]}
      >
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.buttonGradient, small && styles.buttonGradientSmall]}
        >
          {content}
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        fullWidth ? styles.buttonFull : styles.buttonAuto,
        small && styles.buttonSmall,
        styles.buttonOutline,
        variant === 'ghost' && styles.buttonGhost,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {content}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  color = colors.text,
  size = 20,
  badge,
  style,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  color?: string;
  size?: number;
  badge?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, style]}
    >
      <Ionicons name={icon} size={size} color={color} />
      {badge && badge > 0 ? (
        <View style={styles.iconBadge}>
          <Text style={styles.iconBadgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/* -------------------------------- Formulaires --------------------------- */

type InputProps = TextInputProps & {
  label?: string;
  error?: string | null;
  icon?: IconName;
  hint?: string;
};

export const Input = forwardRef<any, InputProps>(function Input(
  { label, error, icon, hint, style, ...props },
  ref,
) {
  return (
    <View style={styles.inputWrapper}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <View style={[styles.inputShell, Boolean(error) && styles.inputShellError]}>
        {icon ? <Ionicons name={icon} size={18} color={colors.textFaint} style={styles.inputIcon} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.red}
          style={[styles.input, style]}
          {...props}
        />
      </View>
      {error ? <Text style={styles.inputError}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.inputHint}>{hint}</Text> : null}
    </View>
  );
});

export const TextArea = forwardRef<TextInput, InputProps>(function TextArea(
  { label, error, hint, style, ...props },
  ref,
) {
  return (
    <View style={styles.inputWrapper}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <View style={[styles.inputShell, styles.textAreaShell, Boolean(error) && styles.inputShellError]}>
        <TextInput
          ref={ref as any}
          multiline
          textAlignVertical="top"
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.red}
          style={[styles.input, styles.textArea, style]}
          {...props}
        />
      </View>
      {error ? <Text style={styles.inputError}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.inputHint}>{hint}</Text> : null}
    </View>
  );
});

/* -------------------------------- Surfaces ------------------------------ */

export function Card({
  children,
  style,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({
  label,
  tone = 'red',
  icon,
  style,
}: {
  label: string;
  tone?: 'red' | 'neutral' | 'success' | 'warning';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const tones = {
    red: { bg: colors.redSoft, text: colors.redBright, border: 'rgba(255,30,39,0.35)' },
    neutral: { bg: 'rgba(255,255,255,0.06)', text: colors.textMuted, border: colors.border },
    success: { bg: 'rgba(47,208,123,0.14)', text: colors.success, border: 'rgba(47,208,123,0.35)' },
    warning: { bg: 'rgba(255,176,32,0.14)', text: colors.warning, border: 'rgba(255,176,32,0.35)' },
  } as const;
  const palette = tones[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }, style]}>
      {icon ? <Ionicons name={icon} size={11} color={palette.text} /> : null}
      <Text style={[styles.badgeText, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={active ? colors.redBright : colors.textMuted} /> : null}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

export function Avatar({
  uri,
  name,
  size = 44,
  ring = false,
}: {
  uri?: string | null;
  name?: string | null;
  size?: number;
  ring?: boolean;
}) {
  const initial = (name?.trim()?.[0] ?? 'R').toUpperCase();
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ring ? colors.red : colors.border,
          borderWidth: ring ? 2 : 1,
        },
      ]}
    >
      {uri ? (
        <AvatarImage uri={uri} size={size} />
      ) : (
        <Text style={[styles.avatarInitial, { fontSize: size * 0.4 }]}>{initial}</Text>
      )}
    </View>
  );
}

function AvatarImage({ uri, size }: { uri: string; size: number }) {
  const { Image } = require('react-native') as typeof import('react-native');
  return (
    <Image
      source={{ uri }}
      style={{ width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }}
      resizeMode="cover"
    />
  );
}

/* ----------------------------- États d'écran ---------------------------- */

export function LoadingView({ label = 'Chargement…' }: { label?: string }) {
  return (
    <View style={styles.centerState}>
      <ActivityIndicator size="large" color={colors.red} />
      <Text style={styles.stateText}>{label}</Text>
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.centerState}>
      <View style={styles.stateIcon}>
        <Ionicons name="warning-outline" size={26} color={colors.redBright} />
      </View>
      <Text style={styles.stateTitle}>Ça n’a pas fonctionné</Text>
      <Text style={styles.stateText}>{message}</Text>
      {onRetry ? (
        <Button label="Réessayer" onPress={onRetry} icon="refresh" fullWidth={false} small style={{ marginTop: spacing.md }} />
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon = 'trail-sign-outline',
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.centerState}>
      <View style={styles.stateIcon}>
        <Ionicons name={icon} size={26} color={colors.redBright} />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateText}>{message}</Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} fullWidth={false} small style={{ marginTop: spacing.md }} />
      ) : null}
    </View>
  );
}

/* --------------------------------- Modale ------------------------------- */

export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer" />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <IconButton icon="close" label="Fermer" onPress={onClose} color={colors.textMuted} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* -------------------------------- Styles -------------------------------- */

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  screenInner: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  scrollContent: { flexGrow: 1, paddingTop: spacing.sm },

  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: 0.6,
    color: colors.text,
    textTransform: 'uppercase',
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textMuted,
    lineHeight: 22,
  },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.text, lineHeight: 22 },
  muted: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, lineHeight: 19 },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionBar: { width: 3, height: 16, borderRadius: 2, backgroundColor: colors.red },
  sectionSubtitle: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  sectionTitle: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 16,
    letterSpacing: 1.2,
    color: colors.text,
    textTransform: 'uppercase',
  },
  sectionAction: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.redBright,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },

  buttonFull: { width: '100%' },
  buttonAuto: { alignSelf: 'flex-start' },
  buttonSmall: { borderRadius: radius.md },
  buttonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 15,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.lg,
  },
  buttonGradientSmall: { paddingVertical: 9, paddingHorizontal: spacing.lg, borderRadius: radius.md },
  buttonOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,30,39,0.55)',
    backgroundColor: 'rgba(255,30,39,0.06)',
  },
  buttonGhost: {
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  buttonLabel: {
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 1.1,
    color: colors.redBright,
    textTransform: 'uppercase',
  },
  buttonLabelSmall: { fontSize: 12.5, letterSpacing: 0.8 },
  buttonLabelOnRed: { color: colors.onRed },
  buttonLabelOnSuccess: { color: '#04140C' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.45 },

  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeText: { fontFamily: fonts.body, fontSize: 10, color: '#fff', fontWeight: '700' },

  inputWrapper: { marginBottom: spacing.md, gap: 6 },
  inputLabel: {
    fontFamily: fonts.display,
    fontSize: 11.5,
    letterSpacing: 1.1,
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  inputShellError: { borderColor: colors.danger },
  textAreaShell: { alignItems: 'flex-start', paddingVertical: spacing.sm },
  inputIcon: { marginRight: spacing.sm },
  input: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
    paddingVertical: Platform.OS === 'web' ? 12 : 13,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as unknown as undefined } : null),
  },
  textArea: { minHeight: 110 },
  inputError: { fontFamily: fonts.body, fontSize: 12, color: colors.danger },
  inputHint: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    ...(shadow.card as object),
  },
  cardPressed: { borderColor: 'rgba(255,30,39,0.4)', opacity: 0.95 },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontFamily: fonts.body,
    fontSize: 10.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    fontWeight: '600',
  },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { borderColor: 'rgba(255,30,39,0.6)', backgroundColor: colors.redSoft },
  chipText: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted },
  chipTextActive: { color: colors.redBright, fontWeight: '600' },

  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.lg },

  avatar: {
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarInitial: { fontFamily: fonts.display, color: colors.textMuted },

  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  stateIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.redSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,30,39,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  stateTitle: {
    fontFamily: fonts.display,
    fontSize: 17,
    letterSpacing: 0.8,
    color: colors.text,
    textAlign: 'center',
  },
  stateText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },

  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    maxHeight: '88%',
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  sheetHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sheetTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    letterSpacing: 1,
    color: colors.text,
    textTransform: 'uppercase',
  },
});
