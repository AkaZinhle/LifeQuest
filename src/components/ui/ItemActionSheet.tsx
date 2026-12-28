import React from 'react';
import {
  View, Text, TouchableOpacity, Modal, Pressable, StyleSheet,
} from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { GlassPanel } from './GlassPanel';
import { SheetTopBar } from './SheetTopBar';
import { AppIcon } from './AppIcon';
import { FONTS, FONT_SIZE, SPACING, RADIUS } from '../../constants/theme';

export interface ItemAction {
  key:        string;
  label:      string;
  icon:       string;
  color?:     string;
  disabled?:  boolean;
  destructive?: boolean;
}

interface ItemActionSheetProps {
  visible:   boolean;
  title:     string;
  subtitle?: string;
  actions:   ItemAction[];
  onAction:  (key: string) => void;
  onClose:   () => void;
}

const NO_PAN = {};

/** Bottom sheet with a list of actions for a long-pressed item. */
export function ItemActionSheet({
  visible, title, subtitle, actions, onAction, onClose,
}: ItemActionSheetProps) {
  const t = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.scrim, { backgroundColor: 'rgba(10,10,25,0.75)' }]}
        onPress={onClose}
      >
        <Animated.View entering={SlideInDown.springify().damping(22)} style={styles.sheetWrap}>
          <Pressable onPress={(e) => e.stopPropagation()}>
            <GlassPanel padding={false} radius={24} accentBorder>
              <SheetTopBar
                panHandlers={NO_PAN}
                onClose={onClose}
                borderColor={t.bgPanelBorder}
                iconColor={t.textMuted}
              />
              <View style={styles.content}>
                <Text style={[styles.title, { color: t.textPrimary }]} numberOfLines={1}>
                  {title}
                </Text>
                {subtitle ? (
                  <Text style={[styles.subtitle, { color: t.textMuted }]} numberOfLines={1}>
                    {subtitle}
                  </Text>
                ) : null}

                <View style={styles.actions}>
                  {actions.map((action) => {
                    const color = action.color ?? t.textPrimary;
                    return (
                      <TouchableOpacity
                        key={action.key}
                        disabled={action.disabled}
                        onPress={() => onAction(action.key)}
                        activeOpacity={0.75}
                        style={[
                          styles.actionRow,
                          {
                            backgroundColor: action.destructive ? `${t.accentRed}14` : t.bgCard,
                            borderColor:     action.destructive ? t.accentRed : t.bgPanelBorder,
                            opacity:         action.disabled ? 0.4 : 1,
                          },
                        ]}
                      >
                        <View style={[styles.actionIconWrap, { backgroundColor: `${color}22` }]}>
                          <AppIcon name={action.icon} size={16} color={color} />
                        </View>
                        <Text
                          style={[
                            styles.actionLabel,
                            { color: action.destructive ? t.accentRed : t.textPrimary },
                          ]}
                        >
                          {action.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </GlassPanel>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex:            1,
    justifyContent:  'flex-end',
  },
  sheetWrap: {
    width:           '100%',
    paddingHorizontal: SPACING[4],
    paddingBottom:   SPACING[6],
  },
  content: {
    paddingHorizontal: SPACING[4],
    paddingBottom:     SPACING[4],
    gap:               SPACING[1],
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.lg,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  2,
  },
  actions: {
    marginTop: SPACING[3],
    gap:       SPACING[2],
  },
  actionRow: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[3],
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[3],
    borderRadius:      RADIUS.xl,
    borderWidth:       1,
  },
  actionIconWrap: {
    width:          34,
    height:         34,
    borderRadius:   RADIUS.md,
    alignItems:     'center',
    justifyContent: 'center',
  },
  actionLabel: {
    flex:       1,
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
});

export default ItemActionSheet;
