import React from 'react';
import { Text } from 'react-native';
import { SvgXml } from 'react-native-svg';
import iconCatalog from '../../../assets/coolicons/icons.json';

interface IconEntry {
  name: string;
  category: string;
  keywords: string[];
  svg: string;
}

const ICONS_BY_NAME = new Map(
  (iconCatalog.icons as IconEntry[]).map((icon) => [icon.name, icon]),
);
const LEGACY_ICON_NAMES: Record<string, string> = {
  list: 'clipboard-list',
};

interface AppIconProps {
  name: string;
  size?: number;
  color: string;
}

export function AppIcon({ name, size = 20, color }: AppIconProps) {
  if (!name) return null;

  const iconName = name.startsWith('cool:')
    ? name.slice(5)
    : LEGACY_ICON_NAMES[name] ?? '';
  const entry = ICONS_BY_NAME.get(iconName);

  if (!entry) {
    if (name.startsWith('cool:')) return null;
    return <Text style={{ color, fontSize: size, lineHeight: size + 4 }}>{name}</Text>;
  }

  const xml = entry.svg.replace(/currentColor/g, color);
  return <SvgXml xml={xml} width={size} height={size} />;
}
