import { Ionicons } from '@expo/vector-icons';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { success } from '../lib/haptics';
import { keepPhoto, removePhotos } from '../lib/photoFiles';
import { pickPhotos, type PhotoSource } from '../lib/photoPicker';
import { useProfile, useUpdateProfile } from '../lib/profile';
import { accent, functional } from '../lib/theme';
import { Photo } from './journey/Photo';

const SIZE = 104;

// Your real picture. Tap it to choose, take, replace or remove one.
export function ProfilePhoto() {
  const profile = useProfile().data;
  const update = useUpdateProfile();
  const photo = profile?.photo ?? null;

  async function save(name: string | null) {
    try {
      await update.mutateAsync({ photo: name });
    } catch (e) {
      if (name) removePhotos([name]);
      throw e;
    }
    if (photo) removePhotos([photo]);
    success();
  }

  const attempt = (work: () => Promise<void>) => () => {
    work().catch((e: unknown) => Alert.alert('Couldn’t change your photo', e instanceof Error ? e.message : undefined));
  };

  const pick = (source: PhotoSource) =>
    attempt(async () => {
      const [picked] = await pickPhotos(source, { square: true });
      if (picked) await save(await keepPhoto(picked.uri));
    });

  function choose() {
    // The web preview has no alert with choices.
    if (Platform.OS === 'web') return pick('library')();
    Alert.alert('Profile photo', 'It stays on this phone.', [
      { text: 'Choose from library', onPress: pick('library') },
      { text: 'Take a photo', onPress: pick('camera') },
      ...(photo ? [{ text: 'Remove photo', style: 'destructive' as const, onPress: attempt(() => save(null)) }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={photo ? 'Change your profile photo' : 'Add your profile photo'}
      onPress={choose}
      disabled={update.isPending}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      {photo ? (
        <Photo name={photo} style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.empty]}>
          <Ionicons name="person" size={44} color={functional.textFaint} />
        </View>
      )}
      <View style={styles.badge}>
        <Ionicons name={photo ? 'pencil' : 'camera'} size={16} color={accent.onEmber} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: SIZE, height: SIZE },
  photo: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 2, borderColor: accent.ember },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: functional.raised, borderColor: functional.border },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: accent.ember,
    borderWidth: 2,
    borderColor: functional.background,
  },
  pressed: { opacity: 0.8 },
});
