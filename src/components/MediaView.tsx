import { useVideoPlayer, VideoView } from 'expo-video';
import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius } from '../lib/theme';
import type { MediaType } from '../lib/types';

/**
 * Affiche une photo ou une vidéo réelle provenant du stockage Supabase.
 * `uri` doit être une URL publique ou signée déjà résolue.
 */
export function MediaView({
  uri,
  type,
  style,
  aspectRatio = 4 / 5,
  rounded = true,
}: {
  uri: string;
  type: MediaType | null;
  style?: StyleProp<ViewStyle>;
  aspectRatio?: number;
  rounded?: boolean;
}) {
  if (type === 'video') {
    return (
      <View style={[styles.frame, rounded && styles.rounded, { aspectRatio }, style]}>
        <VideoSurface uri={uri} />
      </View>
    );
  }

  return (
    <View style={[styles.frame, rounded && styles.rounded, { aspectRatio }, style]}>
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={220}
        cachePolicy="memory-disk"
      />
    </View>
  );
}

function VideoSurface({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
    instance.muted = false;
  });

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      nativeControls
      contentFit="cover"
      allowsFullscreen
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  rounded: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
