import React, { useRef } from 'react';
import { Modal, Pressable, ScrollView, Switch, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Slider from '@react-native-community/slider';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { useReadingSheet } from '../hooks/useReadingSheet';
import { getDefaultFontStyle } from '../utils/platformUtils';
import { CheckIcon } from 'react-native-heroicons/outline';
import { AppDispatch, RootState, setFontSize, setFontSizeWithPersistence, setGlassPaletteWithPersistence, setKeepDisplayOnWithPersistence, toggleDarkModeWithPersistence } from '../store';
import { glassPaletteOptions, glassSurface, useGlassTheme } from './glass/GlassBackground';

type Props = { visible: boolean; onClose: () => void; previewText?: string };
const FontControls = ({ onClose, previewText = 'ኢየሱስ ክርስቶስ የኔ ወዳጅ' }: Omit<Props, 'visible'>) => {
  const glass = useGlassTheme();
  const dispatch = useDispatch<AppDispatch>();
  const size = useSelector((s: RootState) => s.fontSize.fontSize);
  const keepOn = useSelector((s: RootState) => s.display.keepDisplayOn);
  const palette = useSelector((s: RootState) => s.theme.glassPalette);
  const latest = useRef(size);
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const insets = useSafeAreaInsets();
  const close = () => { dispatch(setFontSizeWithPersistence(latest.current)); onClose(); };
  const sheet = useReadingSheet(height, close);
  const font = getDefaultFontStyle('bold');
  const switchColors = { trackColor: { false: glass.border, true: glass.accent }, thumbColor: '#FFFFFF', ios_backgroundColor: glass.strongGlass };
  const liveSize = (value: number) => { latest.current = Math.round(value); dispatch(setFontSize(latest.current)); };
  const label = { ...font, color: glass.text, fontSize: 16 };
  const toggleRow = { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, minHeight: 46 };
  return <View style={{ flex: 1, justifyContent: 'flex-end' }}>
    <Pressable accessibilityLabel="Dismiss reading settings" onPress={close} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,.5)' }} />
    <Animated.View style={[{ backgroundColor: glass.base, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: Math.max(insets.bottom, 12) }, sheet.style]}>
      <View {...sheet.handlers} collapsable={false} accessible accessibilityRole="adjustable" accessibilityLabel="Resize reading settings" accessibilityHint="Drag up to expand, down to minimize or dismiss" accessibilityActions={[{ name: 'increment', label: 'Expand' }, { name: 'decrement', label: 'Minimize' }]} onAccessibilityAction={({ nativeEvent }) => nativeEvent.actionName === 'increment' ? sheet.expand() : sheet.minimize()} style={{ height: 40, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 54, height: 5, borderRadius: 3, backgroundColor: glass.mutedText }} /></View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }} bounces={false}>
        <View style={{ flexDirection: landscape ? 'row' : 'column', gap: 20 }}>
          <View style={{ flex: landscape ? 1 : undefined }}>
            <View style={toggleRow}><Text style={label}>Font size · {size}</Text><TouchableOpacity onPress={close} accessibilityLabel="Close reading settings"><Text style={{ ...font, color: glass.accent }}>Done</Text></TouchableOpacity></View>
            <Slider accessibilityLabel="Lyrics font size" minimumValue={12} maximumValue={64} step={1} value={size} onValueChange={liveSize} onSlidingComplete={(value) => { liveSize(value); dispatch(setFontSizeWithPersistence(Math.round(value))); }} minimumTrackTintColor={glass.accent} maximumTrackTintColor={glass.border} thumbTintColor={glass.accent} style={{ height: 48 }} tapToSeek />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ ...font, color: glass.mutedText }}>12</Text><Text style={{ ...font, color: glass.mutedText }}>64</Text></View>
            <Text numberOfLines={1} style={{ ...font, fontSize: size, lineHeight: size * 1.4, color: glass.text, textAlign: 'center', marginTop: 12 }}>{previewText}</Text>
          </View>
          <View style={{ flex: landscape ? 1 : undefined }}>
            <View style={toggleRow}><Text style={label}>Keep display on</Text><Switch {...switchColors} accessibilityLabel="Keep display on" value={keepOn} onValueChange={(value) => dispatch(setKeepDisplayOnWithPersistence(value))} /></View>
            <View style={toggleRow}><Text style={label}>Dark mode</Text><Switch {...switchColors} accessibilityLabel="Dark mode" value={glass.isDarkMode} onValueChange={() => dispatch(toggleDarkModeWithPersistence())} /></View>
            <Text style={[label, { marginVertical: 8 }]}>Theme</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {glassPaletteOptions.map((item) => {
                const selected = palette === item.id;
                return <TouchableOpacity key={item.id} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${item.name} theme`} onPress={() => dispatch(setGlassPaletteWithPersistence(item.id))} style={[glassSurface(glass), { flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', minHeight: 48, padding: 10, borderRadius: 16 }, selected ? { backgroundColor: glass.accent } : null]}>
                  <View style={{ width: 18, height: 18, borderRadius: 9, marginRight: 8, backgroundColor: item.accent, borderWidth: 1, borderColor: 'rgba(255,255,255,.7)' }} />
                  <Text numberOfLines={1} style={{ ...font, flex: 1, fontSize: 13, color: selected ? '#FFFFFF' : glass.text }}>{item.name}</Text>
                  {selected ? <CheckIcon size={16} color="#FFFFFF" /> : null}
                </TouchableOpacity>;
              })}
            </View>
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  </View>;
};
export default function FontSizePopup({ visible, ...props }: Props) {
  const size = useSelector((s: RootState) => s.fontSize.fontSize);
  const dispatch = useDispatch<AppDispatch>();
  return <Modal visible={visible} transparent presentationStyle="overFullScreen" supportedOrientations={['portrait', 'landscape-left', 'landscape-right']} statusBarTranslucent animationType="fade" onRequestClose={() => { dispatch(setFontSizeWithPersistence(size)); props.onClose(); }}>{visible ? <FontControls {...props} /> : null}</Modal>;
}
