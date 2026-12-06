import React from "react";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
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
  // 1) REAL MADRID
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
        <Path d="M34 26 L38 14 L45 20 L50 10 L55 20 L62 14 L66 26 Z" fill="url(#rmGold)" stroke="#78350F" strokeWidth="1.8" />
        <Path d="M40 24 Q50 18 60 24 L64 29 L36 29 Z" fill="#C81E1E" />
        <Rect x="35" y="26" width="30" height="5" rx="2.5" fill="url(#rmGold)" stroke="#78350F" strokeWidth="1.2" />
        <Circle cx="50" cy="9" r="2.6" fill="#FDE68A" />
        <Circle cx="50" cy="60" r="34" fill="url(#rmGold)" stroke="#78350F" strokeWidth="2" />
        <Circle cx="50" cy="60" r="30" fill="#FFFFFF" />
        <G clipPath="url(#rmInner)">
          <Polygon points="15,44 31,26 88,76 72,94" fill="#3B3998" />
          <Polygon points="21,47 32,35 82,78 71,90" fill="#5B5CE6" opacity="0.45" />
        </G>
        <Circle cx="50" cy="60" r="29" fill="none" stroke="url(#rmGold)" strokeWidth="2.5" />
        <SvgText x="50" y="65" textAnchor="middle" fontSize="18" fontWeight="900" fill="#B47B15" stroke="#FFFFFF" strokeWidth="0.9">
          MCF
        </SvgText>
      </Svg>
    );
  }

  // 2) FC BARCELONA
  if (clubId === "barcelona") {
    const shieldPath = "M16 14 L84 14 L84 44 C84 68 72 82 50 93 C28 82 16 68 16 44 Z";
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
        <Path d={shieldPath} fill="url(#fcbGold)" stroke="#78350F" strokeWidth="3.5" />
        <G clipPath="url(#fcbClip)">
          <Rect x="16" y="14" width="34" height="30" fill="#FFFFFF" />
          <Rect x="30" y="14" width="6" height="30" fill="#DB0030" />
          <Rect x="16" y="26" width="34" height="6" fill="#DB0030" />
          <Rect x="50" y="14" width="34" height="30" fill="#FACC15" />
          <Rect x="55" y="14" width="4.5" height="30" fill="#DB0030" />
          <Rect x="64" y="14" width="4.5" height="30" fill="#DB0030" />
          <Rect x="73" y="14" width="4.5" height="30" fill="#DB0030" />
          <Rect x="14" y="42" width="72" height="13" fill="url(#fcbGold)" stroke="#111827" strokeWidth="1.5" />
          <SvgText x="50" y="52" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#111827">
            FCB
          </SvgText>
          <Rect x="16" y="55" width="68" height="40" fill="#004D98" />
          <Rect x="25" y="55" width="11" height="40" fill="#A50044" />
          <Rect x="44.5" y="55" width="11" height="40" fill="#A50044" />
          <Rect x="64" y="55" width="11" height="40" fill="#A50044" />
          <Circle cx="50" cy="73" r="10.5" fill="#FDE68A" stroke="#78350F" strokeWidth="1.5" />
          <Path d="M43 69 Q50 73 57 69 M43 77 Q50 73 57 77 M50 63 L50 83" stroke="#92400E" strokeWidth="1.1" fill="none" />
        </G>
        <Path d={shieldPath} fill="none" stroke="url(#fcbGold)" strokeWidth="3.2" />
      </Svg>
    );
  }

  // 3) MANCHESTER CITY
  if (clubId === "man_city") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="44" fill="#FFFFFF" stroke="#6CABDD" strokeWidth="4" />
        <Circle cx="50" cy="50" r="35" fill="#6CABDD" stroke="#1C2C5B" strokeWidth="2.5" />
        {/* Inner Shield */}
        <Path d="M30 28 L70 28 L70 54 C70 68 61 77 50 83 C39 77 30 68 30 54 Z" fill="#FFFFFF" stroke="#1C2C5B" strokeWidth="2" />
        {/* Golden Ship */}
        <Path d="M37 46 L63 46 L59 53 L41 53 Z" fill="#D97706" />
        <Path d="M50 32 L50 46 M43 37 L57 37" stroke="#D97706" strokeWidth="2.5" />
        {/* Red Lancashire Rose */}
        <Circle cx="50" cy="65" r="7.5" fill="#DC2626" stroke="#FACC15" strokeWidth="1.8" />
        <SvgText x="50" y="21" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#1C2C5B">
          MAN CITY
        </SvgText>
      </Svg>
    );
  }

  // 4) LIVERPOOL FC
  if (clubId === "liverpool") {
    const sh = "M22 18 L78 18 L78 52 C78 72 66 84 50 93 C34 84 22 72 22 52 Z";
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d="M22 18 Q50 5 78 18" fill="#00A398" stroke="#F5C451" strokeWidth="2" />
        <Path d={sh} fill="#C8102E" stroke="#F5C451" strokeWidth="3.2" />
        <Rect x="22" y="18" width="56" height="14" fill="#00A398" />
        <SvgText x="50" y="28.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF">
          LIVERPOOL
        </SvgText>
        {/* Stylized Liverbird Wing & Emblem */}
        <Path d="M50 36 C42 42 36 52 40 66 L50 76 L60 66 C64 52 58 42 50 36 Z" fill="#FDE68A" />
        <Path d="M36 46 Q50 56 64 46" stroke="#C8102E" strokeWidth="2.2" fill="none" />
        <SvgText x="50" y="62" textAnchor="middle" fontSize="13" fontWeight="900" fill="#C8102E">
          LFC
        </SvgText>
      </Svg>
    );
  }

  // 5) ARSENAL FC
  if (clubId === "arsenal") {
    const sh = "M18 14 L82 14 L82 52 C82 72 68 84 50 93 C32 84 18 72 18 52 Z";
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={sh} fill="#EF0107" stroke="#F5C451" strokeWidth="4" />
        <Path d="M50 14 L82 14 L82 52 C82 72 68 84 50 93 Z" fill="#9C0004" opacity="0.5" />
        <Rect x="22" y="20" width="56" height="15" rx="3" fill="#063672" />
        <SvgText x="50" y="31" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FFFFFF">
          ARSENAL
        </SvgText>
        {/* Golden Cannon */}
        <Rect x="31" y="51" width="38" height="9" rx="4" fill="#F5C451" stroke="#78350F" strokeWidth="1.5" />
        <Circle cx="45" cy="63" r="9.5" fill="none" stroke="#F5C451" strokeWidth="3.5" />
        <Circle cx="45" cy="63" r="3" fill="#F5C451" />
      </Svg>
    );
  }

  // 6) CHELSEA FC
  if (clubId === "chelsea") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="44" fill="#034694" stroke="#F5C451" strokeWidth="3.5" />
        <Circle cx="50" cy="50" r="34" fill="#FFFFFF" stroke="#034694" strokeWidth="2.5" />
        <Circle cx="50" cy="50" r="24" fill="#034694" />
        <SvgText x="50" y="22" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#034694">
          CHELSEA
        </SvgText>
        <SvgText x="50" y="56" textAnchor="middle" fontSize="16" fontWeight="900" fill="#F5C451">
          CFC
        </SvgText>
        <Circle cx="30" cy="50" r="3.5" fill="#DC2626" />
        <Circle cx="70" cy="50" r="3.5" fill="#DC2626" />
      </Svg>
    );
  }

  // 7) MANCHESTER UNITED
  if (clubId === "man_utd") {
    const sh = "M20 20 L80 20 L76 62 C72 78 62 87 50 93 C38 87 28 78 24 62 Z";
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={sh} fill="#FBE122" stroke="#DA291C" strokeWidth="4" />
        <Path d="M26 26 L74 26 L71 60 C68 73 60 80 50 86 C40 80 32 73 29 60 Z" fill="#DA291C" />
        <Rect x="14" y="12" width="72" height="14" rx="5" fill="#DA291C" stroke="#FBE122" strokeWidth="2" />
        <SvgText x="50" y="22" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FBE122">
          MAN UNITED
        </SvgText>
        <Path d="M37 40 L63 40 L59 48 L41 48 Z" fill="#FBE122" />
        <SvgText x="50" y="69" textAnchor="middle" fontSize="15" fontWeight="900" fill="#FBE122">
          MUFC
        </SvgText>
      </Svg>
    );
  }

  // 8) TOTTENHAM HOTSPUR
  if (clubId === "tottenham") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="43" fill="#FFFFFF" stroke="#132257" strokeWidth="4" />
        <Circle cx="50" cy="68" r="14" fill="#132257" stroke="#94A3B8" strokeWidth="2" />
        <Path d="M44 52 C42 36 47 22 54 20 C60 22 58 34 55 44 L61 52 Z" fill="#132257" />
        <SvgText x="50" y="72" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">
          THFC
        </SvgText>
      </Svg>
    );
  }

  // 9) INTER MILAN
  if (clubId === "inter") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="44" fill="#010E80" stroke="#F5C451" strokeWidth="4" />
        <Circle cx="50" cy="50" r="35" fill="#111827" stroke="#FFFFFF" strokeWidth="2" />
        <Circle cx="50" cy="50" r="28" fill="#010E80" />
        <SvgText x="50" y="58" textAnchor="middle" fontSize="26" fontWeight="900" fill="#FFFFFF" stroke="#F5C451" strokeWidth="1">
          IM
        </SvgText>
      </Svg>
    );
  }

  // 10) AC MILAN
  if (clubId === "ac_milan") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id="acmClip">
            <Ellipse cx="50" cy="50" rx="34" ry="42" />
          </ClipPath>
        </Defs>
        <Ellipse cx="50" cy="50" rx="36" ry="44" fill="#F5C451" stroke="#111827" strokeWidth="3" />
        <G clipPath="url(#acmClip)">
          {/* Left: Rossoneri Stripes */}
          <Rect x="16" y="8" width="34" height="84" fill="#FB090B" />
          <Rect x="24" y="8" width="8" height="84" fill="#111827" />
          <Rect x="39" y="8" width="8" height="84" fill="#111827" />
          {/* Right: St. George Cross */}
          <Rect x="50" y="8" width="34" height="84" fill="#FFFFFF" />
          <Rect x="64" y="8" width="6" height="84" fill="#FB090B" />
          <Rect x="50" y="46" width="34" height="7" fill="#FB090B" />
          <Rect x="16" y="10" width="68" height="14" fill="#111827" />
          <Rect x="16" y="76" width="68" height="14" fill="#111827" />
        </G>
        <SvgText x="50" y="21" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">
          ACM
        </SvgText>
        <SvgText x="50" y="86" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#F5C451">
          1899
        </SvgText>
      </Svg>
    );
  }

  // 11) JUVENTUS
  if (clubId === "juventus") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Rect x="12" y="10" width="76" height="80" rx="18" fill="#111827" stroke="#FFFFFF" strokeWidth="3" />
        <Path d="M30 22 L68 22 L68 58 C68 74 56 82 38 82 L38 72 C50 72 56 67 56 56 L56 32 L30 32 Z" fill="#FFFFFF" />
        <Path d="M40 36 L50 36 L50 56 C50 63 45 67 36 67 L36 60 C41 60 43 58 43 54 L43 43 L40 43 Z" fill="#FFFFFF" />
      </Svg>
    );
  }

  // 12) NAPOLI
  if (clubId === "napoli") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="44" fill="#003C82" stroke="#FFFFFF" strokeWidth="3" />
        <Circle cx="50" cy="50" r="35" fill="#009FE3" stroke="#FFFFFF" strokeWidth="2.5" />
        <SvgText x="50" y="64" textAnchor="middle" fontSize="42" fontWeight="900" fill="#FFFFFF">
          N
        </SvgText>
      </Svg>
    );
  }

  // 13) PARIS SAINT-GERMAIN
  if (clubId === "psg") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="44" fill="#004170" stroke="#FFFFFF" strokeWidth="3.5" />
        <Circle cx="50" cy="50" r="31" fill="#004170" stroke="#DA291C" strokeWidth="2" />
        <SvgText x="50" y="21" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#FFFFFF">
          PARIS
        </SvgText>
        {/* Iconic Red Eiffel Tower Silhouette */}
        <Path d="M50 26 L55 56 L66 74 L57 74 L53 64 L47 64 L43 74 L34 74 L45 56 Z" fill="#DA291C" />
        <Rect x="41" y="54" width="18" height="3.5" fill="#DA291C" />
        <Circle cx="50" cy="73" r="3.5" fill="#F5C451" />
        <SvgText x="50" y="88" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#FFFFFF">
          SAINT-GERMAIN
        </SvgText>
      </Svg>
    );
  }

  // 14) OLYMPIQUE DE MARSEILLE
  if (clubId === "marseille") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="54" r="38" fill="#0F172A" stroke="#2FAEE0" strokeWidth="3" />
        <Polygon points="50,6 53,14 61,14 55,19 57,27 50,22 43,27 45,19 39,14 47,14" fill="#F5C451" />
        <SvgText x="50" y="66" textAnchor="middle" fontSize="30" fontWeight="900" fill="#2FAEE0" stroke="#FFFFFF" strokeWidth="1.2">
          OM
        </SvgText>
      </Svg>
    );
  }

  // 15) AS MONACO
  if (clubId === "monaco") {
    const sh = "M22 24 L78 24 L78 55 C78 73 66 84 50 92 C34 84 22 73 22 55 Z";
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id="asmClip">
            <Path d={sh} />
          </ClipPath>
        </Defs>
        <Path d="M36 22 L40 12 L50 18 L60 12 L64 22 Z" fill="#F5C451" stroke="#78350F" strokeWidth="1.5" />
        <Path d={sh} fill="#FFFFFF" stroke="#F5C451" strokeWidth="3.5" />
        <G clipPath="url(#asmClip)">
          <Polygon points="20,24 80,24 20,86" fill="#E1000F" />
        </G>
        <SvgText x="50" y="62" textAnchor="middle" fontSize="15" fontWeight="900" fill="#111827" stroke="#FFFFFF" strokeWidth="1">
          ASM
        </SvgText>
      </Svg>
    );
  }

  // 16) BAYERN MUNICH
  if (clubId === "bayern") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id="bayClip">
            <Circle cx="50" cy="50" r="28" />
          </ClipPath>
        </Defs>
        <Circle cx="50" cy="50" r="44" fill="#DC052D" stroke="#FFFFFF" strokeWidth="3.5" />
        <Circle cx="50" cy="50" r="29" fill="#FFFFFF" stroke="#0066B2" strokeWidth="2.5" />
        <G clipPath="url(#bayClip)">
          <Polygon points="22,38 50,20 78,38 50,56" fill="#0066B2" />
          <Polygon points="22,62 50,44 78,62 50,80" fill="#0066B2" />
          <Polygon points="36,28 50,20 64,28 50,36" fill="#FFFFFF" />
          <Polygon points="36,52 50,44 64,52 50,60" fill="#FFFFFF" />
        </G>
        <SvgText x="50" y="19" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF">
          FC BAYERN
        </SvgText>
        <SvgText x="50" y="88" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF">
          MÜNCHEN
        </SvgText>
      </Svg>
    );
  }

  // 17) BORUSSIA DORTMUND
  if (clubId === "dortmund") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="44" fill="#FDE100" stroke="#111827" strokeWidth="5" />
        <Circle cx="50" cy="50" r="36" fill="#FDE100" stroke="#111827" strokeWidth="2.5" />
        <SvgText x="50" y="54" textAnchor="middle" fontSize="24" fontWeight="900" fill="#111827">
          BVB
        </SvgText>
        <SvgText x="50" y="74" textAnchor="middle" fontSize="14" fontWeight="900" fill="#111827">
          09
        </SvgText>
      </Svg>
    );
  }

  // 18) BAYER LEVERKUSEN
  if (clubId === "leverkusen") {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="43" fill="#111827" stroke="#E32221" strokeWidth="4" />
        <Circle cx="50" cy="50" r="32" fill="#E32221" stroke="#F5C451" strokeWidth="2.5" />
        <SvgText x="50" y="47" textAnchor="middle" fontSize="14" fontWeight="900" fill="#FFFFFF">
          BAYER
        </SvgText>
        <SvgText x="50" y="67" textAnchor="middle" fontSize="16" fontWeight="900" fill="#FDE68A">
          04
        </SvgText>
      </Svg>
    );
  }

  // 19) AL-HILAL SFC (Club World Cup)
  if (clubId === "al_hilal") {
    const sh = "M20 14 L80 14 L80 54 C80 73 67 84 50 92 C33 84 20 73 20 54 Z";
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={sh} fill="#0052A5" stroke="#FFFFFF" strokeWidth="3.5" />
        <Path d="M40 34 A18 18 0 1 0 64 62 A13 13 0 1 1 40 34 Z" fill="#FFFFFF" />
        <SvgText x="50" y="80" textAnchor="middle" fontSize="10" fontWeight="900" fill="#93C5FD">
          AL-HILAL
        </SvgText>
      </Svg>
    );
  }

  // 20) CR FLAMENGO (Club World Cup)
  if (clubId === "flamengo") {
    const sh = "M20 14 L80 14 L80 54 C80 73 67 84 50 92 C33 84 20 73 20 54 Z";
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id="flaClip">
            <Path d={sh} />
          </ClipPath>
        </Defs>
        <Path d={sh} fill="#111827" stroke="#FFFFFF" strokeWidth="3.5" />
        <G clipPath="url(#flaClip)">
          <Rect x="20" y="26" width="60" height="12" fill="#C52613" />
          <Rect x="20" y="50" width="60" height="12" fill="#C52613" />
          <Rect x="20" y="74" width="60" height="12" fill="#C52613" />
          <Rect x="20" y="14" width="30" height="30" fill="#C52613" />
        </G>
        <SvgText x="35" y="34" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FFFFFF">
          CRF
        </SvgText>
      </Svg>
    );
  }

  // GENERIC DISTINCTIVE SHIELD FOR ALL OTHER CLUBS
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
      <SvgText x="50" y="54" textAnchor="middle" fontSize="16" fontWeight="900" fill="#FFFFFF">
        {shortName}
      </SvgText>
    </Svg>
  );
}
