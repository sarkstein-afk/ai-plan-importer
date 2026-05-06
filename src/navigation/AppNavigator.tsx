import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { useEffect } from 'react';
import { ImportPlanScreen } from '../screens/ImportPlanScreen';
import { PlanPreviewScreen } from '../screens/PlanPreviewScreen';
import { TodayScreen } from '../screens/TodayScreen';
import { ReviewScreen } from '../screens/ReviewScreen';
import { CheckinScreen } from '../screens/CheckinScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { PlanDetailScreen } from '../screens/PlanDetailScreen';
import { useAuthStore } from '../stores/authStore';
import { usePlanStore } from '../stores/planStore';
import { colors } from '../theme';

const RootStack = createNativeStackNavigator();
const ImportStackNav = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const icons = {
  Today: 'sun',
  ImportFlow: 'plus-circle',
  Review: 'bar-chart-2',
  Checkin: 'check-circle',
  Settings: 'settings',
} as const;

function ImportStack() {
  return (
    <ImportStackNav.Navigator screenOptions={{ headerShown: false }}>
      <ImportStackNav.Screen name="Import" component={ImportPlanScreen} />
      <ImportStackNav.Screen name="Preview" component={PlanPreviewScreen} />
    </ImportStackNav.Navigator>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: '#94A3B8',
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
        tabBarStyle: {
          minHeight: 66,
          paddingBottom: 9,
          paddingTop: 8,
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
        },
        tabBarIcon: ({ color, size }) => <Feather name={icons[route.name as keyof typeof icons]} size={size} color={color} />,
      })}
    >
      <Tab.Screen name="Today" component={TodayScreen} options={{ title: '今日' }} />
      <Tab.Screen
        name="ImportFlow"
        component={ImportStack}
        options={{ title: '导入' }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            navigation.navigate('ImportFlow', { screen: 'Import' });
          },
        })}
      />
      <Tab.Screen name="Review" component={ReviewScreen} options={{ title: '复盘' }} />
      <Tab.Screen name="Checkin" component={CheckinScreen} options={{ title: '打卡' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: '设置' }} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const userId = useAuthStore((state) => state.session?.user.id ?? 'demo-user');
  const loadPlans = usePlanStore((state) => state.loadPlans);

  useEffect(() => {
    loadPlans(userId).catch(() => undefined);
  }, [loadPlans, userId]);

  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }}>
      <RootStack.Screen name="MainTabs" component={MainTabs} />
      <RootStack.Screen name="PlanDetail" component={PlanDetailScreen} />
    </RootStack.Navigator>
  );
}
