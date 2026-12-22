import { useColorScheme } from 'react-native';

const light = {
  background: '#FFFFFF',
  text: '#000000',
  secondary: '#5F6368',
  line: '#DADCE0',
  blankTape: '#ECEEF0',
  allowed: '#17713F',
  blocked: '#B3261E',
  buttonText: '#FFFFFF',
};

const dark: typeof light = {
  background: '#000000',
  text: '#FFFFFF',
  secondary: '#A5A9AE',
  line: '#36393D',
  blankTape: '#2A2D30',
  allowed: '#6CCB91',
  blocked: '#FF8A80',
  buttonText: '#000000',
};

export type Theme = typeof light;

export const TAPE_YELLOW = '#FFC928';

/** Side margin of everything except the tape, which runs edge to edge. */
export const GUTTER = 20;

export const useTheme = (): Theme =>
  useColorScheme() === 'dark' ? dark : light;
