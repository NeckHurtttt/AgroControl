import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

// Amanecer sobre surcos, dibujado con SVG: no pesa como una foto y no se pixela. Es decorativo.
export function Paisaje() {
  return (
    // La capa llena la tarjeta completa; un Svg al 100 % descontaba el relleno y quedaba cortado.
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
    <Svg width="100%" height="100%" viewBox="0 0 360 200" preserveAspectRatio="xMidYMax slice">
      <Defs>
        <LinearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#173B2A" />
          <Stop offset="0.6" stopColor="#2F6F3E" />
          <Stop offset="1" stopColor="#C98F23" />
        </LinearGradient>
      </Defs>
      <Rect width="360" height="200" fill="url(#cielo)" />
      <Circle cx="290" cy="74" r="46" fill="#E0A526" opacity="0.22" />
      <Circle cx="290" cy="74" r="27" fill="#F2C14E" />
      <Path d="M0 140 Q70 104 150 130 T360 112 V200 H0 Z" fill="#2B6138" />
      <Path d="M0 160 Q110 126 220 150 T360 142 V200 H0 Z" fill="#1F4D2E" />
      {[-150, -90, -40, 0, 40, 90, 150].map((x) => (
        <Path key={x} d={`M${200 + x * 0.35} 150 Q${200 + x} 172 ${200 + x * 2.1} 200`} stroke="#E0A526" strokeOpacity="0.35" strokeWidth="2" fill="none" />
      ))}
    </Svg>
    </View>
  );
}
