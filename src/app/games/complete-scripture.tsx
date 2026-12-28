import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ServerChoiceRound } from '@/components/games/ServerChoiceRound';

export default function CompleteScriptureScreen() {
  const params = useLocalSearchParams<{ challengeId?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  return (
    <ServerChoiceRound
      key={challengeId}
      challengeId={challengeId}
      gameId="complete-scripture"
      title="Complete the Scripture"
      subtitle="Recall a missing word, then see the verse and its context."
      category="bible"
      eyebrow="FILL IN THE MISSING WORD"
      completeTitle="Scripture complete!"
    />
  );
}
