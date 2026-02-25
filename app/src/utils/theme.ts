import { Platform } from 'react-native';

export const COLORS = {
  primary: '#1a73e8',
  text: '#1a1a1a',
  textSecondary: '#999',
  textTertiary: '#bbb',
  textMedium: '#888',
  textLabel: '#555',
  background: '#f5f5f5',
  white: '#fff',
  inputBg: '#f7f7f8',
  border: '#eee',
  danger: '#dc2626',
  dangerBg: '#fef2f2',
};

export const SHADOW = Platform.select({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
  android: { elevation: 2 },
}) as object;
