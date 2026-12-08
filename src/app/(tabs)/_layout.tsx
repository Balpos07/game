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
        tabBarActiveTintColor: COLORS.dark,
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingBottom: Platform.OS === 'ios' ? 28 : 10,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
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
          tabBarIcon: ({ color, size, focused }) => (
            <LibraryBig
              size={size}
              color={focused ? COLORS.blue : color}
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
              color={focused ? '#FA7B17' : color}
              fill={focused ? '#FFE680' : 'none'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="challenges"
        options={{
          title: 'Challenges',
          tabBarIcon: ({ color, size, focused }) => (
            <Target
              size={size}
              color={focused ? COLORS.blue : color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <User
              size={size}
              color={focused ? COLORS.green : color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
