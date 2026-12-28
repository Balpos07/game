import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ServerChoiceRound } from '@/components/games/ServerChoiceRound';

export default function BibleOrBluffScreen() {
  const params = useLocalSearchParams<{ challengeId?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  return (
    <ServerChoiceRound
      key={challengeId}
      challengeId={challengeId}
      gameId="bible-or-bluff"
      title="Bible or Bluff?"
      subtitle="A quick true-or-false scripture challenge."
      category="bible"
      eyebrow="BIBLE OR BLUFF"
      completeTitle="Round complete!"
    />
  );
}
