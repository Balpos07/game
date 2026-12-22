import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

export function SunburstRays({
  size = 200,
  color = 'rgba(255,255,255,0.08)',
  rays = 12,
  style,
}: {
  size?: number;
  color?: string;
  rays?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const center = size / 2;
  const radius = size * 0.72;
  const step = (Math.PI * 2) / rays;
  const halfWedge = step * 0.24;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.wrap, { width: size, height: size }, style]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {Array.from({ length: rays }, (_, i) => {
          const angle = i * step;
          const x1 = center + Math.cos(angle - halfWedge) * radius;
          const y1 = center + Math.sin(angle - halfWedge) * radius;
          const x2 = center + Math.cos(angle + halfWedge) * radius;
          const y2 = center + Math.sin(angle + halfWedge) * radius;
          return (
            <Polygon
              key={i}
              points={`${center},${center} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`}
              fill={color}
            />
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
