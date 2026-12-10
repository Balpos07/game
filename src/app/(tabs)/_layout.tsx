import React from 'react';
import { Tabs } from 'expo-router';
import { Home, LibraryBig, Trophy, Target, User } from 'lucide-react-native';
import { COLORS } from '@/constants/theme';
import { Platform } from 'react-native';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primaryDark,
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: {
          width: '100%',
          maxWidth: 760,
          alignSelf: 'center',
          backgroundColor: '#FFFFFF',
          borderTopColor: '#ECECEF',
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 88 : 68,
          paddingBottom: Platform.OS === 'ios' ? 28 : 12,
          paddingTop: 8,
          shadowColor: '#171A24',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.04,
          shadowRadius: 12,
          elevation: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
          fontFamily: 'SpaceGrotesk_700Bold',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size, focused }) => (
            <Home
              size={size}
              color={color}
              fill={focused ? COLORS.primary : 'none'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="games"
        options={{
          title: 'Games',
          tabBarIcon: ({ color, size }) => (
            <LibraryBig
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="compete"
        options={{
          title: 'Leaderboard',
          tabBarIcon: ({ color, size, focused }) => (
            <Trophy
              size={size}
              color={color}
              fill={focused ? COLORS.primaryLight : 'none'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="challenges"
        options={{
          title: 'Challenges',
          tabBarIcon: ({ color, size }) => (
            <Target
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <User
              size={size}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
