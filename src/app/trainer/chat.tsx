import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConnectCard } from '../../components/trainer/ConnectCard';
import { FlameFace } from '../../components/trainer/FlameFace';
import { SuggestionCard } from '../../components/trainer/SuggestionCard';
import { Thinking } from '../../components/trainer/Thinking';
import { tap } from '../../lib/haptics';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { useClearMessages, useMessages, useSendMessage, useTrainerConnected, useTrainerData } from '../../lib/trainer/trainer';

const STARTERS = [
  'What should I eat to reach my protein today?',
  'How are my lifts going?',
  'My shoulder is sore. What can I swap?',
  'What should I focus on this week?',
];

const HEADER = 44; // the stack header above the screen, without the notch
const LONGEST = 600;

// A conversation with the trainer. It sees your current logs on every question.
export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const connected = useTrainerConnected();
  const { data } = useTrainerData();
  const messages = useMessages().data;
  const send = useSendMessage();
  const clear = useClearMessages();
  const [draft, setDraft] = useState('');

  function submit(text: string) {
    const question = text.trim();
    if (!question || !data || !messages || send.isPending) return;
    tap();
    setDraft('');
    // A question that failed goes back in the box, unless you've typed on.
    send.mutate({ text: question, data }, { onError: () => setDraft((now) => now || question) });
  }

  function confirmClear() {
    Alert.alert('Clear this chat?', 'Changes you accepted stay in your plan.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => clear.mutate() },
    ]);
  }

  if (connected.isPending || !messages) return <View style={styles.screen} />;
  if (!connected.data) {
    return (
      <View style={[styles.screen, styles.content]}>
        <ConnectCard />
      </View>
    );
  }

  const ready = !!draft.trim() && !!data && !send.isPending;
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top + HEADER}
    >
      <Stack.Screen
        options={{
          headerRight: () =>
            messages.length > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear this chat" onPress={confirmClear} style={styles.clear}>
                <Ionicons name="trash-outline" size={21} color={functional.text} />
              </Pressable>
            ) : null,
        }}
      />
      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {messages.length === 0 && !send.isPending ? (
          <View style={styles.starters}>
            <View style={styles.face}>
              <FlameFace width={96} rig />
            </View>
            <Text style={styles.intro}>The Flame can see your workouts, meals, water, sleep and weight. Try one of these, or ask your own.</Text>
            {STARTERS.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                onPress={() => submit(s)}
                style={({ pressed }) => [styles.starter, pressed && styles.pressed]}
              >
                <Text style={styles.starterText}>{s}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {messages.map((m) =>
          m.role === 'user' ? (
            <Bubble key={m.id} text={m.text} />
          ) : (
            <View key={m.id} style={styles.answer}>
              <Text style={styles.answerText} selectable>
                {m.text}
              </Text>
              {m.suggestions.map((s) => (
                <SuggestionCard key={s.id} suggestion={s} home={{ message: m.id }} />
              ))}
            </View>
          )
        )}

        {send.isPending ? (
          <>
            <Bubble text={send.variables.text} />
            <Thinking label="Checking your logs" />
          </>
        ) : null}
        {send.isError ? (
          <Text style={styles.trouble} accessibilityLiveRegion="polite">
            {send.error.message}
          </Text>
        ) : null}
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Ask The Flame"
          placeholderTextColor={functional.textFaint}
          selectionColor={accent.ember}
          accessibilityLabel="Your question"
          multiline
          maxLength={LONGEST}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={() => submit(draft)}
          style={({ pressed }) => [styles.send, !ready && styles.sendOff, pressed && styles.pressed]}
        >
          <Ionicons name="arrow-up" size={24} color={ready ? accent.onEmber : functional.textFaint} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ text }: { text: string }) {
  return (
    <View style={styles.bubble}>
      <Text style={styles.bubbleText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  starters: { gap: spacing.sm },
  face: { alignItems: 'center', paddingTop: spacing.md, paddingBottom: spacing.xxl },
  intro: { color: functional.textDim, fontSize: 16, lineHeight: 23, marginBottom: spacing.sm },
  starter: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  starterText: { color: functional.text, fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.6 },
  bubble: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.xl,
    backgroundColor: accent.emberLine,
  },
  bubbleText: { color: functional.text, fontSize: 16, lineHeight: 22 },
  answer: { gap: spacing.md },
  answerText: { color: functional.text, fontSize: 16, lineHeight: 24 },
  trouble: { color: functional.textDim, fontSize: 15, lineHeight: 21 },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: functional.border,
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 132,
    paddingHorizontal: spacing.lg,
    paddingTop: 13,
    paddingBottom: 13,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
    color: functional.text,
    fontSize: 16,
  },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: accent.ember },
  sendOff: { backgroundColor: functional.raised },
});
