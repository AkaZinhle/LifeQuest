import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Animated,
  TouchableOpacity,
  StyleProp,
  ViewStyle,
} from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon } from './AppIcon';
import { FONTS, FONT_SIZE, RADIUS, SPACING } from '../../constants/theme';

export interface SwipeToDeleteProps {
  children:        React.ReactNode;
  onDelete:        () => void | Promise<void>;
  confirmTitle?:   string;
  confirmMessage?: string;
  enabled?:        boolean;
  radius?:         number;
  style?:          StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

export function SwipeToDelete({
  children,
  onDelete,
  confirmTitle,
  confirmMessage,
  enabled = true,
  radius = RADIUS.lg,
  style,
  containerStyle,
}: SwipeToDeleteProps) {
  const t = useTheme();
  const swipeableRef = useRef<Swipeable>(null);
  const isPrompting = useRef(false);

  const promptConfirm = () => {
    if (isPrompting.current) return;
    isPrompting.current = true;

    Alert.alert(
      confirmTitle || 'Delete',
      confirmMessage || 'Are you sure you want to delete this? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {
            isPrompting.current = false;
            swipeableRef.current?.close();
          },
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            isPrompting.current = false;
            swipeableRef.current?.close();
            try {
              await onDelete();
            } catch (err) {
              console.error('[SwipeToDelete] Delete error:', err);
            }
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: () => {
          isPrompting.current = false;
          swipeableRef.current?.close();
        },
      }
    );
  };

  const renderRightActions = (
    progress: Animated.AnimatedInterpolation<number>,
    _dragX: Animated.AnimatedInterpolation<number>
  ) => {
    const trans = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [80, 0],
    });
    const opacity = progress.interpolate({
      inputRange: [0, 0.35, 1],
      outputRange: [0, 0.7, 1],
    });
    const scale = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0.75, 1],
    });

    return (
      <View style={[styles.rightActionWrap, { borderRadius: radius }]}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={promptConfirm}
          style={[styles.deleteButton, { backgroundColor: t.accentRed, borderRadius: radius }]}
        >
          <Animated.View style={[styles.actionContent, { opacity, transform: [{ translateX: trans }, { scale }] }]}>
            <AppIcon name="cool:trash" size={20} color="#FFFFFF" />
            <Text style={styles.actionText}>Delete</Text>
          </Animated.View>
        </TouchableOpacity>
      </View>
    );
  };

  if (!enabled) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Swipeable
      ref={swipeableRef}
      friction={1.6}
      rightThreshold={45}
      overshootRight={false}
      renderRightActions={renderRightActions}
      onSwipeableOpen={(direction) => {
        if (direction === 'right') {
          promptConfirm();
        }
      }}
      containerStyle={[styles.swipeContainer, containerStyle]}
      childrenContainerStyle={style}
    >
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    overflow: 'visible',
  },
  rightActionWrap: {
    width:           84,
    marginLeft:      SPACING[2],
    justifyContent:  'center',
    alignItems:      'stretch',
    overflow:        'hidden',
  },
  deleteButton: {
    flex:            1,
    justifyContent:  'center',
    alignItems:      'center',
    paddingVertical: SPACING[2],
  },
  actionContent: {
    alignItems:     'center',
    justifyContent: 'center',
    gap:            2,
  },
  actionIcon: {
    fontSize: 18,
    color:    '#FFFFFF',
  },
  actionText: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.xs,
    color:      '#FFFFFF',
    letterSpacing: 0.5,
  },
});

export default SwipeToDelete;
