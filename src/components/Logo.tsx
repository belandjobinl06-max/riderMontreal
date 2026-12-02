import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts } from '../lib/theme';

/**
 * Logo RIDER MONTRÉAL — barre rouge inclinée + lettrage condensé,
 * avec halo rouge subtil.
 */
export function Logo({
  size = 58,
  tagline,
  align = 'center',
  style,
}: {
  size?: number;
  tagline?: string;
  align?: 'center' | 'flex-start';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ alignItems: align }, style]}>
      <View style={styles.row}>
        <View
          style={[
            styles.slash,
            {
              width: size * 0.15,
              height: size * 0.92,
              borderRadius: size * 0.05,
              marginRight: size * 0.13,
              shadowColor: colors.red,
              shadowOpacity: 0.9,
              shadowRadius: size * 0.35,
              shadowOffset: { width: 0, height: 0 },
            },
          ]}
        />
        <Text style={[styles.word, { fontSize: size, lineHeight: size * 1.02 }]}>RIDER</Text>
      </View>
      <Text
        style={[
          styles.city,
          { fontSize: size * 0.29, letterSpacing: size * 0.13, marginTop: size * 0.06 },
        ]}
      >
        MONTRÉAL
      </Text>
      {tagline ? <Text style={styles.tagline}>{tagline}</Text> : null}
    </View>
  );
}

/** Marque compacte pour les en-têtes d'écran. */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <View style={styles.markRow}>
      <View
        style={[
          styles.slash,
          {
            width: size * 0.2,
            height: size,
            borderRadius: 2,
            marginRight: size * 0.22,
            shadowColor: colors.red,
            shadowOpacity: 0.8,
            shadowRadius: size * 0.4,
            shadowOffset: { width: 0, height: 0 },
          },
        ]}
      />
      <Text style={[styles.mark, { fontSize: size }]}>RIDER MONTRÉAL</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  slash: { backgroundColor: colors.red, transform: [{ skewX: '-14deg' }] },
  word: {
    fontFamily: fonts.display,
    color: colors.text,
    letterSpacing: 2,
    includeFontPadding: false,
  },
  city: {
    fontFamily: fonts.display,
    color: colors.redBright,
    includeFontPadding: false,
  },
  tagline: {
    marginTop: 10,
    fontFamily: fonts.body,
    fontSize: 11.5,
    letterSpacing: 2.4,
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  markRow: { flexDirection: 'row', alignItems: 'center' },
  mark: {
    fontFamily: fonts.display,
    color: colors.text,
    letterSpacing: 1.6,
  },
});
