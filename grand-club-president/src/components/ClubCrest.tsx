import React from "react";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

interface ClubCrestProps {
  clubId: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  size?: number;
}

export default function ClubCrest({
  clubId,
  shortName,
  primaryColor,
  secondaryColor,
  accentColor,
  size = 48,
}: ClubCrestProps) {
  // 1) REAL MADRID ICONIC ROYAL CREST (Crown + Golden Ring + Royal Violet Sash + MCF Monogram)
  if (clubId === "real_madrid") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="rmGold" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FFF2B2" />
            <Stop offset="50%" stopColor="#F5C451" />
            <Stop offset="100%" stopColor="#B47B15" />
          </LinearGradient>
          <ClipPath id="rmInner">
            <Circle cx="50" cy="60" r="30" />
          </ClipPath>
        </Defs>
        {/* Royal Crown */}
        <Path
          d="M34 26 L38 14 L45 20 L50 10 L55 20 L62 14 L66 26 Z"
          fill="url(#rmGold)"
          stroke="#78350F"
          strokeWidth="1.8"
        />
        <Path d="M40 24 Q50 18 60 24 L64 29 L36 29 Z" fill="#C81E1E" />
        <Rect x="35" y="26" width="30" height="5" rx="2.5" fill="url(#rmGold)" stroke="#78350F" strokeWidth="1.2" />
        <Circle cx="50" cy="9" r="2.6" fill="#FDE68A" />
        <Circle cx="38" cy="13" r="2" fill="#FDE68A" />
        <Circle cx="62" cy="13" r="2" fill="#FDE68A" />
        {/* Golden Outer Circle */}
        <Circle cx="50" cy="60" r="34" fill="url(#rmGold)" stroke="#78350F" strokeWidth="2" />
        <Circle cx="50" cy="60" r="30" fill="#FFFFFF" />
        {/* Royal Blue/Violet Diagonal Sash */}
        <G clipPath="url(#rmInner)">
          <Polygon points="15,44 31,26 88,76 72,94" fill="#3B3998" />
          <Polygon points="21,47 32,35 82,78 71,90" fill="#5B5CE6" opacity="0.45" />
        </G>
        {/* Inner Gold Rim & Classic MCF Monogram */}
        <Circle cx="50" cy="60" r="29" fill="none" stroke="url(#rmGold)" strokeWidth="2.5" />
        <SvgText
          x="50"
          y="65"
          textAnchor="middle"
          fontSize="18"
          fontWeight="900"
          fill="#B47B15"
          stroke="#FFFFFF"
          strokeWidth="0.9"
        >
          MCF
        </SvgText>
      </Svg>
    );
  }

  // 2) FC BARCELONA ICONIC BLAUGRANA CREST (St. George Cross + Senyera + FCB Gold Band + Blaugrana Stripes + Ball)
  if (clubId === "barcelona") {
    const shieldPath =
      "M16 14 L84 14 L84 44 C84 68 72 82 50 93 C28 82 16 68 16 44 Z";
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="fcbGold" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FEF08A" />
            <Stop offset="50%" stopColor="#EDBB00" />
            <Stop offset="100%" stopColor="#B45309" />
          </LinearGradient>
          <ClipPath id="fcbClip">
            <Path d={shieldPath} />
          </ClipPath>
        </Defs>

        {/* Gold Border Shield */}
        <Path d={shieldPath} fill="url(#fcbGold)" stroke="#78350F" strokeWidth="3.5" />

        <G clipPath="url(#fcbClip)">
          {/* Top-Left: White + St. George Red Cross */}
          <Rect x="16" y="14" width="34" height="30" fill="#FFFFFF" />
          <Rect x="30" y="14" width="6" height="30" fill="#DB0030" />
          <Rect x="16" y="26" width="34" height="6" fill="#DB0030" />

          {/* Top-Right: Catalan Senyera Yellow & Red Stripes */}
          <Rect x="50" y="14" width="34" height="30" fill="#FACC15" />
          <Rect x="55" y="14" width="4.5" height="30" fill="#DB0030" />
          <Rect x="64" y="14" width="4.5" height="30" fill="#DB0030" />
          <Rect x="73" y="14" width="4.5" height="30" fill="#DB0030" />

          {/* Center Golden Band with FCB */}
          <Rect x="14" y="42" width="72" height="13" fill="url(#fcbGold)" stroke="#111827" strokeWidth="1.5" />
          <SvgText x="50" y="52" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#111827">
            FCB
          </SvgText>

          {/* Bottom Half: Iconic Blaugrana Stripes */}
          <Rect x="16" y="55" width="68" height="40" fill="#004D98" />
          <Rect x="25" y="55" width="11" height="40" fill="#A50044" />
          <Rect x="44.5" y="55" width="11" height="40" fill="#A50044" />
          <Rect x="64" y="55" width="11" height="40" fill="#A50044" />

          {/* Classic Golden Football */}
          <Circle cx="50" cy="73" r="10.5" fill="#FDE68A" stroke="#78350F" strokeWidth="1.5" />
          <Path d="M43 69 Q50 73 57 69 M43 77 Q50 73 57 77 M50 63 L50 83" stroke="#92400E" strokeWidth="1.1" fill="none" />
        </G>

        {/* Outer crisp gold outline */}
        <Path d={shieldPath} fill="none" stroke="url(#fcbGold)" strokeWidth="3.2" />
      </Svg>
    );
  }

  // 3) DISTINCTIVE SHIELD CREST FOR ALL OTHER 18 LA LIGA CLUBS
  const genericShield = "M18 12 L82 12 L82 48 C82 70 68 83 50 92 C32 83 18 70 18 48 Z";
  const clipId = `clip_${clubId}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={clipId}>
          <Path d={genericShield} />
        </ClipPath>
      </Defs>
      <Path d={genericShield} fill={primaryColor} stroke={accentColor} strokeWidth="4" />
      <G clipPath={`url(#${clipId})`}>
        <Rect x="18" y="12" width="16" height="82" fill={secondaryColor} opacity="0.9" />
        <Rect x="50" y="12" width="16" height="82" fill={secondaryColor} opacity="0.9" />
        <Rect x="14" y="38" width="72" height="22" fill="#0F172A" opacity="0.88" />
      </G>
      <Path d={genericShield} fill="none" stroke={accentColor} strokeWidth="3.5" />
      <SvgText x="50" y="54" textAnchor="middle" fontSize="17" fontWeight="900" fill="#FFFFFF">
        {shortName}
      </SvgText>
    </Svg>
  );
}
