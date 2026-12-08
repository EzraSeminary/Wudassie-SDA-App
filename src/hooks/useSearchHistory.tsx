import React, { useCallback, useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGlassTheme } from '../components/glass/GlassBackground';

export function useSearchHistory(key: string) {
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => { let live = true; AsyncStorage.getItem(key).then((value) => { if (live && value) { const parsed = JSON.parse(value); if (Array.isArray(parsed)) setHistory(parsed.filter((item) => typeof item === 'string')); } }).catch(() => undefined); return () => { live = false; }; }, [key]);
  const remember = useCallback((query: string) => {
    const value = query.trim();
    if (!value) return;
    setHistory((previous) => {
      const next = [value, ...previous.filter((item) => item !== value)].slice(0, 8);
      AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, [key]);
  return { history, remember };
}
export function SearchHistory({ history, onSelect }: { history: string[]; onSelect: (query: string) => void }) {
  const glass = useGlassTheme();
  if (!history.length) return null;
  return <View style={{ paddingTop: 12 }}><Text style={{ color: glass.mutedText, marginBottom: 4 }}>Recent searches</Text>{history.slice(0, 5).map((query) => <TouchableOpacity key={query} onPress={() => onSelect(query)} style={{ paddingVertical: 10 }} accessibilityLabel={`Search again for ${query}`}><Text numberOfLines={1} style={{ color: glass.text }}>{query}</Text></TouchableOpacity>)}</View>;
}
