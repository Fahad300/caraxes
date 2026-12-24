import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../components/Button';
import { ChangeCard } from '../../components/trainer/ChangeCard';
import { ConnectCard } from '../../components/trainer/ConnectCard';
import { FlameFace } from '../../components/trainer/FlameFace';
import { ListeningBar } from '../../components/trainer/ListeningBar';
import { SuggestionCard } from '../../components/trainer/SuggestionCard';
import { Thinking } from '../../components/trainer/Thinking';
import { tap } from '../../lib/haptics';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { spokenChanges } from '../../lib/trainer/commands';
import {
  useClearMessages,
  useMessages,
  useSendMessage,
  useTrainerConnected,
  useTrainerData,
  type Question,
} from '../../lib/trainer/trainer';
import { TrainerError } from '../../lib/trainer/provider';
import { useVoice } from '../../lib/trainer/useVoice';
import { useUnit } from '../../lib/useUnit';
import { localDateKey } from '../../lib/week';

const STARTERS = [
  'Add two eggs to breakfast',
  'Turn off my water reminders',
  'What should I eat to reach my protein today?',
  'How are my lifts going?',
  'Swap an exercise I don’t like',
];

const HEADER = 44; // the stack header above the screen, without the notch
const LONGEST = 600;

// A conversation with the trainer, typed or spoken. It sees your current logs
// on every question.
export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const connected = useTrainerConnected();
  const { data } = useTrainerData();
  const messages = useMessages().data;
  const send = useSendMessage();
  const clear = useClearMessages();
  const unit = useUnit();
  const [draft, setDraft] = useState('');

  const voice = useVoice((audio) => put({ audio }));
  const talk = useLocalSearchParams<{ talk?: string }>().talk === '1';
  const opened = useRef(false);

  function put(question: Question) {
    if (!data || !messages || send.isPending) return;
    send.mutate(
      { question, data },
      {
        onSuccess: ({ reply, changes, opens }) => {
          if (opens) router.push({ pathname: '/workout-session', params: { dayId: opens } });
          // What was asked out loud is answered out loud.
          else if ('audio' in question) voice.say(changes ? `${reply} ${spokenChanges(changes, localDateKey(new Date()), unit)}` : reply);
        },
        // A question that failed goes back in the box, unless you've typed on.
        onError: () => 'text' in question && setDraft((now) => now || question.text),
      }
    );
  }

  function submit(typed: string) {
    const text = typed.trim();
    if (!text || !data || !messages || send.isPending) return;
    tap();
    voice.hush();
    setDraft('');
    put({ text });
  }

  // Opened with a microphone button: listen straight away, once.
  const canTalk = talk && !!connected.data && !!data && !!messages;
  const { start } = voice;
  useEffect(() => {
    if (!canTalk || opened.current) return;
    opened.current = true;
    start();
  }, [canTalk, start]);

  function confirmClear() {
    Alert.alert('Clear this chat?', 'What you confirmed stays saved.', [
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

  const listening = voice.state === 'starting' || voice.state === 'listening';
  const canStart = !!data && !send.isPending;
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
            <Text style={styles.intro}>The Flame can see your workouts, meals, water, sleep and weight, and change things in the app for you. Try one of these, or tap the
              microphone and talk.</Text>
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
              {m.changes ? <ChangeCard set={m.changes} messageId={m.id} busy={send.isPending} /> : null}
              {m.suggestions.map((s) => (
                <SuggestionCard key={s.id} suggestion={s} home={{ message: m.id }} />
              ))}
            </View>
          )
        )}

        {send.isPending ? (
          <>
            <Bubble text={'text' in send.variables.question ? send.variables.question.text : 'Voice message'} />
            <Thinking label="Checking your logs" />
          </>
        ) : null}
        {send.isError ? (
          <View style={styles.failed}>
            <Text style={styles.trouble} accessibilityLiveRegion="polite">
              {send.error.message}
            </Text>
            {'audio' in send.variables.question && !(send.error instanceof TrainerError && send.error.kind === 'unheard') ? (
              <Button label="Send it again" variant="secondary" onPress={() => put(send.variables.question)} />
            ) : null}
          </View>
        ) : null}
        {voice.quiet && !send.isPending ? (
          <Text style={styles.trouble} accessibilityLiveRegion="polite">
            I didn’t hear anything. Tap the microphone and try again.
          </Text>
        ) : null}
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        {listening ? (
          <ListeningBar ready={voice.state === 'listening'} levels={voice.levels} onCancel={voice.cancel} onSend={voice.send} />
        ) : (
          <>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask or tell The Flame"
              placeholderTextColor={functional.textFaint}
              selectionColor={accent.ember}
              accessibilityLabel="Your message"
              multiline
              maxLength={LONGEST}
              style={styles.input}
            />
            {voice.state === 'speaking' ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Stop talking" onPress={voice.hush} style={({ pressed }) => [styles.send, styles.sendOff, pressed && styles.pressed]}>
                <Ionicons name="volume-mute-outline" size={22} color={functional.text} />
              </Pressable>
            ) : null}
            {draft.trim() ? (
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
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Talk to The Flame"
                accessibilityState={{ disabled: !canStart }}
                disabled={!canStart}
                onPress={voice.start}
                style={({ pressed }) => [styles.send, !canStart && styles.sendOff, pressed && styles.pressed]}
              >
                <Ionicons name="mic" size={23} color={canStart ? accent.onEmber : functional.textFaint} />
              </Pressable>
            )}
          </>
        )}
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
  failed: { gap: spacing.md },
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
