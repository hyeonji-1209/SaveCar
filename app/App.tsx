import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { SubscriptionProvider } from './src/contexts/SubscriptionContext';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import PrivacyPolicyScreen from './src/screens/PrivacyPolicyScreen';
import TermsScreen from './src/screens/TermsScreen';
import PaywallScreen from './src/screens/PaywallScreen';
import StickerOrderScreen from './src/screens/StickerOrderScreen';
import StickerOrdersScreen from './src/screens/StickerOrdersScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home';
          if (route.name === 'Home') iconName = 'qr-code';
          else if (route.name === 'History') iconName = 'call-outline';
          else if (route.name === 'Settings') iconName = 'settings-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#1a73e8',
        tabBarInactiveTintColor: '#bbb',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#f0f0f0',
          elevation: 0,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerStyle: {
          backgroundColor: '#fff',
          shadowOpacity: 0,
          elevation: 0,
          borderBottomWidth: 1,
          borderBottomColor: '#f0f0f0',
        },
        headerTitleStyle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a' },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'QR 코드', headerTitle: 'QRing' }} />
      <Tab.Screen name="History" component={HistoryScreen} options={{ title: '통화 이력', headerTitle: '통화 이력' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: '설정', headerTitle: '설정' }} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { token, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {token ? (
        <>
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen
            name="Paywall"
            component={PaywallScreen}
            options={{
              headerShown: true,
              title: '',
              headerStyle: { backgroundColor: '#fff' },
              headerShadowVisible: false,
              headerTintColor: '#1a1a1a',
              headerBackTitle: '',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="StickerOrder"
            component={StickerOrderScreen}
            options={{
              headerShown: true,
              title: '태그 주문',
              headerStyle: { backgroundColor: '#fff' },
              headerShadowVisible: false,
              headerTintColor: '#1a1a1a',
              headerTitleStyle: { fontSize: 17, fontWeight: '600' },
              headerBackTitle: '',
            }}
          />
          <Stack.Screen
            name="StickerOrders"
            component={StickerOrdersScreen}
            options={{
              headerShown: true,
              title: '주문 내역',
              headerStyle: { backgroundColor: '#fff' },
              headerShadowVisible: false,
              headerTintColor: '#1a1a1a',
              headerTitleStyle: { fontSize: 17, fontWeight: '600' },
              headerBackTitle: '',
            }}
          />
        </>
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
        options={{
          headerShown: true,
          title: '개인정보처리방침',
          headerStyle: { backgroundColor: '#fff' },
          headerShadowVisible: false,
          headerTintColor: '#1a1a1a',
          headerTitleStyle: { fontSize: 17, fontWeight: '600' },
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="Terms"
        component={TermsScreen}
        options={{
          headerShown: true,
          title: '이용약관',
          headerStyle: { backgroundColor: '#fff' },
          headerShadowVisible: false,
          headerTintColor: '#1a1a1a',
          headerTitleStyle: { fontSize: 17, fontWeight: '600' },
          headerBackTitle: '',
        }}
      />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <SubscriptionProvider>
          <NavigationContainer>
            <RootNavigator />
            <StatusBar style="auto" />
          </NavigationContainer>
        </SubscriptionProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
