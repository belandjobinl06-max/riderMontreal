import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, spacing } from '../lib/theme';

const TILE = 256;
const MAX_LAT = 85.05112878;

export type MapPoint = {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  sublabel?: string;
  avatarUrl?: string | null;
  kind: 'rider' | 'ride' | 'me';
};

function lonToWorldX(lon: number, zoom: number) {
  return ((lon + 180) / 360) * Math.pow(2, zoom) * TILE;
}

function latToWorldY(lat: number, zoom: number) {
  const clamped = Math.max(Math.min(lat, MAX_LAT), -MAX_LAT);
  const rad = (clamped * Math.PI) / 180;
  const y = Math.log(Math.tan(Math.PI / 4 + rad / 2));
  return (1 - y / Math.PI) / 2 * Math.pow(2, zoom) * TILE;
}

function worldXToLon(x: number, zoom: number) {
  return (x / (Math.pow(2, zoom) * TILE)) * 360 - 180;
}

function worldYToLat(y: number, zoom: number) {
  const n = Math.PI - (2 * Math.PI * y) / (Math.pow(2, zoom) * TILE);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

/**
 * Carte interactive (tuiles OpenStreetMap) sans module natif : elle
 * fonctionne à l'identique sur iOS, Android et le web.
 * Aucun point n'est affiché sans consentement explicite du rider.
 */
export function LiveMap({
  points,
  initialCenter = { latitude: 45.5019, longitude: -73.5674 },
  initialZoom = 11,
  height = 360,
  onSelectPoint,
}: {
  points: MapPoint[];
  initialCenter?: { latitude: number; longitude: number };
  initialZoom?: number;
  height?: number;
  onSelectPoint?: (point: MapPoint) => void;
}) {
  const [size, setSize] = useState({ width: 0, height });
  const [zoom, setZoom] = useState(initialZoom);
  const [center, setCenter] = useState(() => ({
    x: lonToWorldX(initialCenter.longitude, initialZoom),
    y: latToWorldY(initialCenter.latitude, initialZoom),
  }));
  const centerRef = useRef(center);
  centerRef.current = center;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const [selected, setSelected] = useState<string | null>(null);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height: h } = event.nativeEvent.layout;
      setSize({ width, height: h });
    },
    [],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          Math.abs(gesture.dx) > 2 || Math.abs(gesture.dy) > 2,
        onPanResponderGrant: () => setSelected(null),
        onPanResponderMove: (_evt, gesture) => {
          setCenter({
            x: centerRef.current.x - gesture.dx,
            y: centerRef.current.y - gesture.dy,
          });
        },
      }),
    [],
  );

  function changeZoom(delta: number) {
    const nextZoom = Math.min(17, Math.max(4, zoom + delta));
    if (nextZoom === zoom) return;
    const scale = Math.pow(2, nextZoom - zoom);
    setZoom(nextZoom);
    setCenter({ x: center.x * scale, y: center.y * scale });
  }

  const topLeft = {
    x: center.x - size.width / 2,
    y: center.y - size.height / 2,
  };

  const tiles: { key: string; uri: string; left: number; top: number }[] = [];
  if (size.width > 0) {
    const startX = Math.floor(topLeft.x / TILE);
    const startY = Math.floor(topLeft.y / TILE);
    const cols = Math.ceil(size.width / TILE) + 2;
    const rows = Math.ceil(size.height / TILE) + 2;
    const maxTile = Math.pow(2, zoom);
    for (let dx = 0; dx < cols; dx += 1) {
      for (let dy = 0; dy < rows; dy += 1) {
        const tileX = ((startX + dx) % maxTile + maxTile) % maxTile;
        const tileY = startY + dy;
        if (tileY < 0 || tileY >= maxTile) continue;
        tiles.push({
          key: `${zoom}-${tileX}-${tileY}-${dx}-${dy}`,
          uri: `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`,
          left: startX * TILE + dx * TILE - topLeft.x,
          top: startY * TILE + dy * TILE - topLeft.y,
        });
      }
    }
  }

  const positioned = points
    .map((point) => {
      const px = lonToWorldX(point.longitude, zoom) - topLeft.x;
      const py = latToWorldY(point.latitude, zoom) - topLeft.y;
      return { point, px, py };
    })
    .filter(({ px, py }) => px > -60 && py > -60 && px < size.width + 60 && py < size.height + 60);

  const active = positioned.find((entry) => entry.point.id === selected);

  return (
    <View style={[styles.wrapper, { height }]} onLayout={onLayout}>
      <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers}>
        {tiles.map((tile) => (
          <Image
            key={tile.key}
            source={{ uri: tile.uri }}
            style={[styles.tile, { left: tile.left, top: tile.top }]}
          />
        ))}

        {positioned.map(({ point, px, py }) => {
          const isMe = point.kind === 'me';
          const isRide = point.kind === 'ride';
          return (
            <Pressable
              key={point.id}
              onPress={() => {
                setSelected(point.id);
                onSelectPoint?.(point);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${point.label}${point.sublabel ? `, ${point.sublabel}` : ''}`}
              style={[styles.marker, { left: px - 18, top: py - 18 }]}
            >
              <View
                style={[
                  styles.markerBubble,
                  isMe && styles.markerMe,
                  isRide && styles.markerRide,
                ]}
              >
                {isMe ? (
                  <Ionicons name="navigate" size={16} color="#fff" />
                ) : isRide ? (
                  <Ionicons name="flag" size={15} color="#fff" />
                ) : (
                  <Text style={styles.markerInitial}>
                    {(point.label.trim()[0] ?? 'R').toUpperCase()}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.controls}>
        <Pressable
          style={styles.controlButton}
          onPress={() => changeZoom(1)}
          accessibilityRole="button"
          accessibilityLabel="Zoom avant"
        >
          <Ionicons name="add" size={18} color={colors.text} />
        </Pressable>
        <Pressable
          style={styles.controlButton}
          onPress={() => changeZoom(-1)}
          accessibilityRole="button"
          accessibilityLabel="Zoom arrière"
        >
          <Ionicons name="remove" size={18} color={colors.text} />
        </Pressable>
        <Pressable
          style={styles.controlButton}
          onPress={() => {
            const next = Math.pow(2, 11 - zoom);
            setZoom(11);
            setCenter({
              x: lonToWorldX(initialCenter.longitude, 11),
              y: latToWorldY(initialCenter.latitude, 11),
            });
            void next;
          }}
          accessibilityRole="button"
          accessibilityLabel="Recentrer sur Montréal"
        >
          <Ionicons name="locate" size={17} color={colors.redBright} />
        </Pressable>
      </View>

      <View style={styles.attribution}>
        <Text style={styles.attributionText}>© OpenStreetMap</Text>
      </View>

      {active ? (
        <View style={styles.callout}>
          <View style={{ flex: 1 }}>
            <Text style={styles.calloutTitle} numberOfLines={1}>
              {active.point.label}
            </Text>
            {active.point.sublabel ? (
              <Text style={styles.calloutSub} numberOfLines={1}>
                {active.point.sublabel}
              </Text>
            ) : null}
          </View>
          <Pressable onPress={() => setSelected(null)} accessibilityLabel="Fermer">
            <Ionicons name="close" size={16} color={colors.textMuted} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function mapCenterFromWorld(x: number, y: number, zoom: number) {
  return { latitude: worldYToLat(y, zoom), longitude: worldXToLon(x, zoom) };
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    backgroundColor: '#0B0F14',
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  tile: { position: 'absolute', width: TILE, height: TILE, opacity: 0.92 },
  marker: { position: 'absolute', width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  markerBubble: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 4,
    borderRadius: 15,
    backgroundColor: colors.red,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.red,
    shadowOpacity: 0.8,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  markerMe: { backgroundColor: '#1E90FF' },
  markerRide: { backgroundColor: '#FF9F1C' },
  markerInitial: { fontFamily: fonts.display, fontSize: 13, color: '#fff' },
  controls: {
    position: 'absolute',
    right: spacing.sm,
    top: spacing.sm,
    gap: 6,
  },
  controlButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(8,8,10,0.88)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attribution: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  attributionText: { fontFamily: fonts.body, fontSize: 8.5, color: '#CFCFCF' },
  callout: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    backgroundColor: 'rgba(12,12,16,0.95)',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  calloutTitle: { fontFamily: fonts.display, fontSize: 13, color: colors.text, letterSpacing: 0.4 },
  calloutSub: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
});
