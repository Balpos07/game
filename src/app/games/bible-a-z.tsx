import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ServerChoiceRound } from '@/components/games/ServerChoiceRound';

export default function BibleAZScreen() {
  const params = useLocalSearchParams<{ challengeId?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  return (
    <ServerChoiceRound
      key={challengeId}
      challengeId={challengeId}
      gameId="bible-a-z"
      title="Bible A–Z Challenge"
      subtitle="Name a biblical person, place or idea from the clue."
      category="bible"
      eyebrow="YOUR LETTER"
      completeTitle="Alphabet unlocked!"
    />
  );
}
