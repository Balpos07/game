import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ServerChoiceRound } from '@/components/games/ServerChoiceRound';

export default function IsItBiblicalScreen() {
  const params = useLocalSearchParams<{ challengeId?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  return (
    <ServerChoiceRound
      key={challengeId}
      challengeId={challengeId}
      gameId="is-it-biblical"
      title="Is It Biblical?"
      subtitle="Check the text. Consider the context."
      category="bible"
      eyebrow="WHAT DOES THE TEXT SAY?"
      timed={false}
      completeTitle="Round complete!"
    />
  );
}
