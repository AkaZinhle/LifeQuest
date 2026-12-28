import React, { useEffect, useRef } from 'react';
import { PanResponder, View, TouchableOpacity, StyleSheet } from 'react-native';
import { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { AppIcon } from './AppIcon';
import { SPACING, RADIUS } from '../../constants/theme';

const CLOSE_DISTANCE = 90;
const CLOSE_VELOCITY = 0.7;

/**
 * Drag-down-to-close logic for a bottom sheet.
 * Attach `animatedStyle` to the sheet wrapper and `panHandlers` to the top bar.
 */
export function useSheetDrag(visible: boolean, onClose: () => void) {
  const translateY = useSharedValue(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Reset position each time the sheet opens.
  useEffect(() => {
    if (visible) translateY.value = 0;
  }, [visible, translateY]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dy) > 3 && Math.abs(g.dy) >= Math.abs(g.dx),
      onPanResponderMove: (_e, g) => {
        if (g.dy > 0) translateY.value = g.dy;
      },
      onPanResponderRelease: (_e, g) => {
        if (g.dy > CLOSE_DISTANCE || (g.dy > 20 && g.vy > CLOSE_VELOCITY)) {
          onCloseRef.current();
        } else {
          translateY.value = withSpring(0, { damping: 20, stiffness: 200 });
        }
      },
      onPanResponderTerminate: () => {
        translateY.value = withSpring(0, { damping: 20, stiffness: 200 });
      },
    })
  ).current;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return { panHandlers: panResponder.panHandlers, animatedStyle };
}

interface SheetTopBarProps {
  panHandlers: any;
  onClose: () => void;
  borderColor: string;
  iconColor: string;
}

/** Top bar of a sheet: centered drag handle (slide down to close) and an X button on the left. */
export function SheetTopBar({ panHandlers, onClose, borderColor, iconColor }: SheetTopBarProps) {
  return (
    <View style={styles.topBar}>
      <View style={styles.dragZone} {...panHandlers}>
        <View style={[styles.handleBar, { backgroundColor: borderColor }]} />
      </View>
      <TouchableOpacity
        onPress={onClose}
        style={styles.closeBtn}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="Close"
      >
        <AppIcon name="cool:x" size={16} color={iconColor} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    height:      36,
    justifyContent: 'center',
  },
  dragZone: {
    height:         36,
    alignItems:     'center',
    justifyContent: 'center',
  },
  handleBar: {
    width:        40,
    height:       4,
    borderRadius: RADIUS.full,
  },
  closeBtn: {
    position:       'absolute',
    left:           SPACING[2],
    width:          32,
    height:         36,
    alignItems:     'center',
    justifyContent: 'center',
  },
});
