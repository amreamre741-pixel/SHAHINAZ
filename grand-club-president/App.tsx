import React, { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import * as Updates from "expo-updates";
import MainMenuScreen from "./src/screens/MainMenuScreen";
import ClubSelectScreen from "./src/screens/ClubSelectScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import SquadScreen from "./src/screens/SquadScreen";
import TransfersScreen from "./src/screens/TransfersScreen";
import FacilitiesScreen from "./src/screens/FacilitiesScreen";
import LeagueScreen from "./src/screens/LeagueScreen";
import {
  acceptJobOffer,
  advanceCareerDays,
  autoPickUserStartingXI,
  buyPlayerFromMarket,
  commitLiveMatchResult,
  createCustomClubCareer,
  createNewCareer,
  type CustomClubOptions,
  declineJobOffer,
  hireCoachFromMarket,
  holdTeamTalk,
  loadCareerFromStorage,
  loanOutPlayer,
  negotiateGlobalPlayer,
  praisePlayer,
  promoteYouthProspect,
  renameUserStadium,
  renewPlayerContract,
  resolvePresidentDecision,
  resolvePressConference,
  respondToIncomingOffer,
  saveCareerToStorage,
  sellPlayerFromSquad,
  sellYouthProspect,
  signFreeAgent,
  signSponsorOffer,
  startNextSeason,
  startScoutMission,
  swapStartingXIPlayer,
  updateClubTactics,
  upgradeFacility,
} from "./src/engine/gameEngine";
import type { LiveMatchResultPayload } from "./src/components/LiveMatchModal";
import OnlineWorldsModal from "./src/components/OnlineWorldsModal";
import DevCommandCenterModal from "./src/components/DevCommandCenterModal";
import CinematicIntro from "./src/components/CinematicIntro";
import { getStoredAuth, warmUpOnlineServer, type StoredAuth } from "./src/services/onlineApi";
import { getLocale, isEn, L, loadSavedLocale, setLocale, t, useLocale } from "./src/i18n";
import {
  isRealPhotosEnabled,
  loadPhotoPreferences,
  setRealPhotosEnabled,
} from "./src/utils/playerPhotos";
import type { CareerState, ClubTactics, FacilityLevels, LeagueId, MainTab, Player, PlayerRole, ScoutRegionId, SupportedLocale } from "./src/types/game";

type AppRoute = "menu" | "selectClub" | "game";

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const topInset =
    Platform.OS === "android"
      ? Math.max(insets.top, StatusBar.currentHeight ?? 0, 34)
      : insets.top;
  const bottomInset = Platform.OS === "android" ? Math.max(insets.bottom, 6) : insets.bottom;

  const [route, setRoute] = useState<AppRoute>("menu");
  const [introDone, setIntroDone] = useState(false);
  const [career, setCareer] = useState<CareerState | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>("dashboard");
  const [transferSubTab, setTransferSubTab] = useState<"global" | "players" | "free" | "coaches">("global");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [devCenterOpen, setDevCenterOpen] = useState(false);
  const [onlineAuth, setOnlineAuth] = useState<StoredAuth | null>(null);
  const locale = useLocale();
  const [, setLocaleState] = useState<SupportedLocale>(getLocale());
  const [realPhotosOn, setRealPhotosOn] = useState<boolean>(isRealPhotosEnabled());

  useEffect(() => {
    warmUpOnlineServer();
    loadSavedLocale().then((loc) => setLocaleState(loc));
    loadPhotoPreferences().then((enabled) => setRealPhotosOn(enabled));
    getStoredAuth().then((auth) => {
      if (auth) setOnlineAuth(auth);
    });
    loadCareerFromStorage().then((saved) => {
      if (saved) setCareer(saved);
    });

    if (!__DEV__ && Platform.OS !== "web") {
      (async () => {
        try {
          const check = await Updates.checkForUpdateAsync();
          if (check.isAvailable) {
            await Updates.fetchUpdateAsync();
            await Updates.reloadAsync();
          }
        } catch {}
      })();
    }
  }, []);

  const commitCareer = (next: CareerState) => {
    setCareer(next);
    saveCareerToStorage(next);
  };

  const handleSelectClub = (leagueId: LeagueId, clubId: string) => {
    const fresh = createNewCareer(leagueId, clubId);
    commitCareer(fresh);
    setActiveTab("dashboard");
    setRoute("game");
  };

  const handleAdvance = (days: number) => {
    if (!career) return;
    commitCareer(advanceCareerDays(career, days));
  };

  const handleNextSeason = () => {
    if (!career) return;
    commitCareer(startNextSeason(career));
  };

  const handleBuyPlayer = (playerId: string) => {
    if (!career) return;
    const res = buyPlayerFromMarket(career, playerId);
    if (res.error) Alert.alert("تنبيه", res.error);
    else commitCareer(res.state);
  };

  const handleSellPlayer = (playerId: string) => {
    if (!career) return;
    const res = sellPlayerFromSquad(career, playerId);
    if (res.error) Alert.alert("تنبيه", res.error);
    else commitCareer(res.state);
  };

  const handleHireCoach = (coachId: string) => {
    if (!career) return;
    const res = hireCoachFromMarket(career, coachId);
    if (res.error) Alert.alert("تنبيه", res.error);
    else commitCareer(res.state);
  };

  const handleUpgradeFacility = (key: keyof FacilityLevels) => {
    if (!career) return;
    const res = upgradeFacility(career, key);
    if (res.error) Alert.alert("تنبيه", res.error);
    else commitCareer(res.state);
  };

  const handleRespondOffer = (offerId: string, action: "accept" | "counter" | "reject") => {
    if (!career) return;
    const res = respondToIncomingOffer(career, offerId, action);
    commitCareer(res.state);
    if (res.message) Alert.alert("سوق الانتقالات", res.message);
  };

  const handleResolveDecision = (optionId: string) => {
    if (!career) return;
    const res = resolvePresidentDecision(career, optionId);
    commitCareer(res.state);
    if (res.message) Alert.alert("قرار رئاسي 👑", res.message);
  };

  const handleNegotiateGlobal = (player: Player, fromClubName: string, offerM: number) => {
    if (!career) return { status: "rejected" as const, message: "" };
    const res = negotiateGlobalPlayer(career, player, fromClubName, offerM);
    if (res.status === "accepted") commitCareer(res.state);
    return { status: res.status, counterM: res.counterM, message: res.message };
  };

  const handleStartScout = (regionId: ScoutRegionId, targetRole?: PlayerRole) => {
    if (!career) return;
    const res = startScoutMission(career, regionId, targetRole);
    if (res.error) Alert.alert("الكشافون 🔭", res.error);
    else commitCareer(res.state);
  };

  const handlePromoteYouth = (prospectId: string) => {
    if (!career) return;
    const res = promoteYouthProspect(career, prospectId);
    if (res.error) Alert.alert("الأكاديمية 🌱", res.error);
    else {
      commitCareer(res.state);
      if (res.message) Alert.alert("الأكاديمية 🌱", res.message);
    }
  };

  const handleSellYouth = (prospectId: string) => {
    if (!career) return;
    const res = sellYouthProspect(career, prospectId);
    if (res.error) Alert.alert("الأكاديمية 🌱", res.error);
    else {
      commitCareer(res.state);
      if (res.message) Alert.alert("الأكاديمية 💰", res.message);
    }
  };

  const handleCommitLiveMatch = (result: LiveMatchResultPayload) => {
    if (!career) return;
    commitCareer(commitLiveMatchResult(career, result));
  };

  const handleUpdateTactics = (tactics: ClubTactics) => {
    if (!career) return;
    commitCareer(updateClubTactics(career, tactics));
  };

  const handleSwapStarter = (outId: string, inId: string) => {
    if (!career) return;
    commitCareer(swapStartingXIPlayer(career, outId, inId));
  };

  const handleAutoPickXI = () => {
    if (!career) return;
    commitCareer(autoPickUserStartingXI(career));
  };

  const handleRenewContract = (playerId: string) => {
    if (!career) return;
    const res = renewPlayerContract(career, playerId);
    if (res.error) Alert.alert("تنبيه", res.error);
    else {
      commitCareer(res.state);
      if (res.message) Alert.alert("📝 تجديد العقد", res.message);
    }
  };

  const handleLoanPlayer = (playerId: string) => {
    if (!career) return;
    const res = loanOutPlayer(career, playerId);
    if (res.error) Alert.alert("تنبيه", res.error);
    else {
      commitCareer(res.state);
      if (res.message) Alert.alert("✈️ إعارة ناجحة", res.message);
    }
  };

  const handleSignFreeAgent = (playerId: string) => {
    if (!career) return;
    const res = signFreeAgent(career, playerId);
    if (res.error) Alert.alert("تنبيه", res.error);
    else {
      commitCareer(res.state);
      if (res.message) Alert.alert("🆓 صفقة مجانية", res.message);
    }
  };

  const handleResolvePress = (optionId: string) => {
    if (!career) return;
    const res = resolvePressConference(career, optionId);
    commitCareer(res.state);
    if (res.message) Alert.alert("🎙️ المؤتمر الصحفي", res.message);
  };

  const handleAcceptJobOffer = () => {
    if (!career) return;
    const res = acceptJobOffer(career);
    commitCareer(res.state);
    if (res.message) Alert.alert("👑 انتقال تاريخي!", res.message);
  };

  const handleDeclineJobOffer = () => {
    if (!career) return;
    const res = declineJobOffer(career);
    commitCareer(res.state);
    if (res.message) Alert.alert("❤️ وفاء النادي", res.message);
  };

  const handleTeamTalk = (style: "pep" | "bonus") => {
    if (!career) return;
    const res = holdTeamTalk(career, style);
    if (res.error) Alert.alert("تنبيه", res.error);
    else {
      commitCareer(res.state);
      if (res.message) Alert.alert("🔥 غرفة الملابس", res.message);
    }
  };

  const handlePraisePlayer = (playerId: string) => {
    if (!career) return;
    const res = praisePlayer(career, playerId);
    commitCareer(res.state);
    if (res.message) Alert.alert("💬 تحفيز اللاعب", res.message);
  };

  const handleCreateCustomClub = (opts: CustomClubOptions) => {
    const fresh = createCustomClubCareer(opts);
    commitCareer(fresh);
    setActiveTab("dashboard");
    setRoute("game");
  };

  const handleRenameStadium = (newName: string) => {
    if (!career) return;
    const res = renameUserStadium(career, newName);
    if (res.error) Alert.alert("تنبيه", res.error);
    else {
      commitCareer(res.state);
      if (res.message) Alert.alert("🏟️ الملعب", res.message);
    }
  };

  const handleSignSponsor = (offerId: string) => {
    if (!career) return;
    const res = signSponsorOffer(career, offerId);
    if (res.error) Alert.alert("تنبيه", res.error);
    else {
      commitCareer(res.state);
      if (res.message) Alert.alert("🤝 عقد رعاية", res.message);
    }
  };

  const handlePickLocale = (loc: SupportedLocale) => {
    setLocale(loc);
    setLocaleState(loc);
  };

  const TABS: { id: MainTab; emoji: string; label: string }[] = [
    { id: "dashboard", emoji: "🏛️", label: t.tabs.dashboard },
    { id: "squad", emoji: "👥", label: t.tabs.squad },
    { id: "transfers", emoji: "💼", label: t.tabs.transfers },
    { id: "facilities", emoji: "🏟️", label: t.tabs.facilities },
    { id: "league", emoji: "🏆", label: t.tabs.league },
  ];

  return (
    <View style={[styles.safe, { paddingTop: topInset, paddingBottom: bottomInset }]} key={locale}>
      <ExpoStatusBar style="light" backgroundColor="#070B14" />
      {route === "menu" && (
        <MainMenuScreen
          savedCareer={career}
          onContinue={() => setRoute("game")}
          onNewCareer={() => setRoute("selectClub")}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenOnline={() => setOnlineOpen(true)}
          onOpenDevCenter={() => setDevCenterOpen(true)}
          isDevLoggedIn={!!onlineAuth?.user?.isDev}
        />
      )}

      {route === "selectClub" && (
        <ClubSelectScreen
          onBack={() => setRoute("menu")}
          onSelectClub={handleSelectClub}
          onCreateCustomClub={handleCreateCustomClub}
        />
      )}

      {route === "game" && career && (
        <View style={styles.gameShell}>
          <View style={styles.screenArea}>
            {activeTab === "dashboard" && (
              <DashboardScreen
                career={career}
                onAdvance={handleAdvance}
                onStartNextSeason={handleNextSeason}
                onBackToMenu={() => setRoute("menu")}
                onOpenOnline={() => setOnlineOpen(true)}
                onOpenDevCenter={() => setDevCenterOpen(true)}
                isDevLoggedIn={!!onlineAuth?.user?.isDev}
                onRespondOffer={handleRespondOffer}
                onResolveDecision={handleResolveDecision}
                onCommitLiveMatch={handleCommitLiveMatch}
                onResolvePress={handleResolvePress}
                onAcceptJobOffer={handleAcceptJobOffer}
                onDeclineJobOffer={handleDeclineJobOffer}
                onTeamTalk={handleTeamTalk}
              />
            )}
            {activeTab === "squad" && (
              <SquadScreen
                career={career}
                onSellPlayer={handleSellPlayer}
                onGoToCoachMarket={() => {
                  setTransferSubTab("coaches");
                  setActiveTab("transfers");
                }}
                onStartScout={handleStartScout}
                onPromoteYouth={handlePromoteYouth}
                onSellYouth={handleSellYouth}
                onUpdateTactics={handleUpdateTactics}
                onSwapStarter={handleSwapStarter}
                onAutoPickXI={handleAutoPickXI}
                onRenewContract={handleRenewContract}
                onLoanPlayer={handleLoanPlayer}
                onPraisePlayer={handlePraisePlayer}
              />
            )}
            {activeTab === "transfers" && (
              <TransfersScreen
                career={career}
                initialSubTab={transferSubTab}
                onBuyPlayer={handleBuyPlayer}
                onSignFreeAgent={handleSignFreeAgent}
                onHireCoach={handleHireCoach}
                onNegotiateGlobal={handleNegotiateGlobal}
              />
            )}
            {activeTab === "facilities" && (
              <FacilitiesScreen
                career={career}
                onUpgrade={handleUpgradeFacility}
                onRenameStadium={handleRenameStadium}
                onSignSponsor={handleSignSponsor}
              />
            )}
            {activeTab === "league" && <LeagueScreen career={career} />}
          </View>

          {(() => {
            const uClub = career.clubs.find((c) => c.id === career.userClubId);
            const accent = uClub && uClub.primaryColor !== "#FFFFFF" ? uClub.primaryColor : "#F5C451";
            const officeAlerts =
              (career.pendingDecision ? 1 : 0) +
              (career.pendingPressConference ? 1 : 0) +
              (career.pendingJobOffer ? 1 : 0) +
              (career.incomingOffers || []).length;
            const squadAlerts = (uClub?.players || []).filter(
              (p) => !p.onLoanTo && (p.contractYears ?? 2) <= 1
            ).length;
            return (
              <View style={styles.tabBarWrap}>
                <View style={[styles.tabBar, isEn() && { flexDirection: "row" }, { borderColor: `${accent}66` }]}>
                  {TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    const badgeCount =
                      tab.id === "dashboard" ? officeAlerts : tab.id === "squad" ? squadAlerts : 0;
                    return (
                      <TouchableOpacity
                        key={tab.id}
                        activeOpacity={0.82}
                        onPress={() => {
                          if (tab.id === "transfers") setTransferSubTab("global");
                          setActiveTab(tab.id);
                        }}
                        style={[
                          styles.tabItem,
                          active && [styles.tabItemActive, { borderColor: `${accent}99` }],
                        ]}
                      >
                        <View style={{ position: "relative" }}>
                          <Text style={styles.tabEmoji}>{tab.emoji}</Text>
                          {badgeCount > 0 && (
                            <View style={styles.navBadge}>
                              <Text style={styles.navBadgeTxt}>
                                {badgeCount > 9 ? "9+" : badgeCount}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                          {tab.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })()}
        </View>
      )}

      {/* Live Multi-Language Settings Modal */}
      <Modal visible={settingsOpen} transparent animationType="fade" onRequestClose={() => setSettingsOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>⚙️ {t.mainMenu.settings}</Text>
            <View style={{ gap: 8 }}>
              {[
                { id: "en" as const, label: "🇬🇧 English (Default)" },
                { id: "ar" as const, label: "🇸🇦 العربية (Arabic)" },
                { id: "fr" as const, label: "🇫🇷 Français" },
              ].map((item) => {
                const active = locale === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handlePickLocale(item.id)}
                    style={[
                      {
                        paddingVertical: 11,
                        paddingHorizontal: 14,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: active ? "#F5C451" : "rgba(255,255,255,0.12)",
                        backgroundColor: active ? "rgba(245,196,81,0.18)" : "rgba(7,11,20,0.7)",
                      },
                    ]}
                  >
                    <Text style={{ color: active ? "#FDE68A" : "#CBD5E1", fontWeight: "900", textAlign: "center" }}>
                      {active ? "✅ " : ""}{item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              onPress={() => {
                const next = !realPhotosOn;
                setRealPhotosOn(next);
                setRealPhotosEnabled(next);
              }}
              style={{
                paddingVertical: 11,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: realPhotosOn ? "#34D399" : "rgba(255,255,255,0.14)",
                backgroundColor: realPhotosOn ? "rgba(52,211,153,0.16)" : "rgba(7,11,20,0.7)",
              }}
            >
              <Text
                style={{
                  color: realPhotosOn ? "#6EE7B7" : "#94A3B8",
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                {L("📸 صور اللاعبين الحقيقيين:", "📸 Real Player Photos:")}{" "}
                {realPhotosOn ? L("مفعّل ✅", "Enabled ✅") : L("وجوه اللعبة فقط", "Game Avatars Only")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setSettingsOpen(false)} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseText}>{L("إغلاق ✓", "Done ✓")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <OnlineWorldsModal
        visible={onlineOpen}
        career={career}
        onUpdateCareer={(next) => {
          commitCareer(next);
          if (route !== "game") {
            setActiveTab("dashboard");
            setRoute("game");
          }
        }}
        onAuthChange={(nextAuth) => setOnlineAuth(nextAuth)}
        onOpenDevCenter={() => setDevCenterOpen(true)}
        onClose={() => setOnlineOpen(false)}
      />

      <DevCommandCenterModal
        visible={devCenterOpen}
        auth={onlineAuth}
        career={career}
        onUpdateCareer={(next) => commitCareer(next)}
        onClose={() => setDevCenterOpen(false)}
      />

      {!introDone && <CinematicIntro onFinish={() => setIntroDone(true)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#070B14",
  },
  gameShell: { flex: 1, backgroundColor: "#070B14" },
  screenArea: { flex: 1, overflow: "hidden" },
  tabBarWrap: {
    paddingHorizontal: 10,
    paddingTop: 5,
    paddingBottom: 8,
    backgroundColor: "#070B14",
  },
  tabBar: {
    flexDirection: "row-reverse",
    backgroundColor: "rgba(15,23,42,0.96)",
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: "rgba(245,196,81,0.3)",
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 3,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
  },
  tabItemActive: {
    backgroundColor: "rgba(245,196,81,0.16)",
  },
  tabEmoji: { fontSize: 18 },
  tabLabel: { color: "#94A3B8", fontWeight: "800", fontSize: 10, marginTop: 2 },
  tabLabelActive: { color: "#FDE68A", fontWeight: "900" },
  navBadge: {
    position: "absolute",
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#F43F5E",
    borderWidth: 1.5,
    borderColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  navBadgeTxt: { color: "#FFFFFF", fontWeight: "900", fontSize: 8.5 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#0F172A",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    borderColor: "#F5C451",
    gap: 12,
  },
  modalTitle: { color: "#FDE68A", fontWeight: "900", fontSize: 17, textAlign: "center" },
  langRow: { gap: 8, alignItems: "flex-end" },
  langActive: { color: "#34D399", fontWeight: "900", fontSize: 13.5 },
  langSoon: { color: "#64748B", fontWeight: "700", fontSize: 12.5 },
  modalCloseBtn: {
    backgroundColor: "#F5C451",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  modalCloseText: { color: "#090B10", fontWeight: "900", fontSize: 14 },
});
