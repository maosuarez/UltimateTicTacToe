import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { STICKERS, type StickerId } from '@ultimate-tricki/ui/stickers';

/** A face of the chat. Leave `named` out when the control around it already has a name. */
export const Sticker: FC<{ id: StickerId; size: number; named?: boolean }> = ({ id, size, named = false }) => {
  const { t } = useTranslation();
  return (
    <View
      testID={`sticker-${id}`}
      {...(named
        ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: t(`quickChat.stickers.${id}`) }
        : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true })}
    >
      <SvgXml xml={STICKERS[id]} width={size} height={size} />
    </View>
  );
};
