import React from "react";
import { Image, StyleSheet, View } from "react-native";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ACADEMY_LOGO = require("../../assets/logo-badge.png");

export function BrandLogoBadge({
  size = 36,
  borderColor = "rgba(255,255,255,0.16)",
}: {
  size?: number;
  borderColor?: string;
}) {
  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          borderColor,
        },
      ]}
    >
      <Image
        source={ACADEMY_LOGO}
        accessibilityLabel="Integral Academy logo"
        style={styles.img}
        resizeMode="cover"
      />
    </View>
  );
}

export function AcademyAvatar({
  size = 28,
  borderColor = "rgba(255,255,255,0.16)",
}: {
  size?: number;
  borderColor?: string;
}) {
  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size / 2),
          borderColor,
        },
      ]}
    >
      <Image
        source={ACADEMY_LOGO}
        accessibilityLabel="Integral Academy"
        style={styles.img}
        resizeMode="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: "hidden",
    backgroundColor: "#010528",
    borderWidth: 1,
  },
  img: {
    width: "100%",
    height: "100%",
  },
});
