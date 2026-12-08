import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

export const PlaybackLoadingRing = ({ buttonSize, visible }: { buttonSize: number; visible: boolean }) => {
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return undefined;
    rotation.setValue(0);
    const animation = Animated.loop(Animated.timing(rotation, {
      toValue: 1,
      duration: 900,
      easing: Easing.linear,
      useNativeDriver: true,
    }));
    animation.start();
    return () => animation.stop();
  }, [rotation, visible]);

  if (!visible) return null;
  const size = buttonSize + 12;
  const radius = size / 2 - 2;
  const circumference = 2 * Math.PI * radius;

  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: -6, top: -6, width: size, height: size, transform: [{ rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(255,255,255,0.25)" strokeWidth={3} fill="none" />
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeDasharray={`${circumference * .26} ${circumference * .74}`} fill="none" />
    </Svg>
  </Animated.View>;
};
