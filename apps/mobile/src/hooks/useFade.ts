import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { useReduceMotion } from './useReduceMotion';

const FADE_MS = 450;

/** 1 while `on`, 0 otherwise, passing smoothly from one to the other unless motion is reduced. */
export function useFade(on: boolean): Animated.Value {
  const reduced = useReduceMotion();
  const value = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (reduced !== false) { value.setValue(on ? 1 : 0); return; }
    const fade = Animated.timing(value, { toValue: on ? 1 : 0, duration: FADE_MS, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [on, reduced, value]);
  return value;
}
