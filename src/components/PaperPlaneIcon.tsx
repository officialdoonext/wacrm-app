import React from 'react';
import { Image } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

const brandLogo = require('../assets/logo.png');

export const PaperPlaneIcon: React.FC<IconProps> = ({
  size = 90,
  color,
}) => {
  // Keep crisp white SVG send icon for white-on-green send buttons
  if (color === '#FFFFFF' || color === 'white') {
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        style={{ transform: [{ rotate: '-8deg' }] }}>
        <Path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" fill={color} />
      </Svg>
    );
  }

  return (
    <Image
      source={brandLogo}
      style={{ width: size, height: size }}
      resizeMode="contain"
    />
  );
};
