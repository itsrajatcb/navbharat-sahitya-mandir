import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform } from "react-native";

import { useTheme } from "@/src/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; title: string; icon: IconName; activeIcon: IconName }[] = [
  { name: "index", title: "Home", icon: "home-outline", activeIcon: "home" },
  { name: "categories", title: "Categories", icon: "grid-outline", activeIcon: "grid" },
  { name: "search", title: "Search", icon: "search-outline", activeIcon: "search" },
  { name: "my-books", title: "My Books", icon: "library-outline", activeIcon: "library" },
  { name: "account", title: "Account", icon: "person-circle-outline", activeIcon: "person-circle" },
];

export default function TabLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brandPrimary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, ...(Platform.OS === "web" ? { height: 60, paddingTop: 4, paddingBottom: 6 } : null) },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 15, minHeight: 15, flexShrink: 0, fontWeight: "600" },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarButtonTestID: `tab-${tab.name}`,
            tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? tab.activeIcon : tab.icon} size={size} color={String(color)} />,
          }}
        />
      ))}
    </Tabs>
  );
}
