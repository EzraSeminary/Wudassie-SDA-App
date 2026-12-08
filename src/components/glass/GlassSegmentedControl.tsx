import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { glassSurface, useGlassTheme } from './GlassBackground';

type Props<T extends string> = {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  style?: ViewStyle;
};

export const GlassSegmentedControl = <T extends string>({ options, value, onChange, style }: Props<T>) => {
  const glass = useGlassTheme();
  const [width, setWidth] = useState(0);
  const slide = useRef(new Animated.Value(Math.max(0, options.indexOf(value)))).current;
  const selectedIndex = Math.max(0, options.indexOf(value));
  const itemWidth = width > 0 ? (width - 12) / options.length : 0;

  useEffect(() => {
    Animated.spring(slide, { toValue: selectedIndex, useNativeDriver: true, friction: 8, tension: 120 }).start();
  }, [selectedIndex, slide]);

  return <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.track, glassSurface(glass, true), style]}>
    {itemWidth > 0 ? <Animated.View pointerEvents="none" style={[styles.highlight, { width: itemWidth, backgroundColor: glass.accent, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, itemWidth] }) }] }]} /> : null}
    {options.map((option) => <TouchableOpacity key={option} accessibilityRole="button" accessibilityState={{ selected: value === option }} onPress={() => onChange(option)} style={styles.button}><Text style={[styles.label, { color: value === option ? '#fff' : glass.text }]}>{option}</Text></TouchableOpacity>)}
  </View>;
};

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 999, padding: 6, overflow: 'hidden' },
  highlight: { position: 'absolute', top: 6, bottom: 6, left: 6, borderRadius: 999 },
  button: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
});
