import * as ImagePicker from 'expo-image-picker';

import { photoDay } from './journey';

export type PhotoSource = 'library' | 'camera';
export interface PickedPhoto {
  uri: string; // temporary, until keepPhoto() copies it
  day: string | null; // the day it was taken, when the photo knows
}

interface Options {
  square?: boolean; // crop to a square first, for the profile photo
  limit?: number;
}

// Opens the photo library or the camera. Empty when the person backs out.
export async function pickPhotos(source: PhotoSource, { square = false, limit = 1 }: Options = {}): Promise<PickedPhoto[]> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 1, exif: true };
  if (square) Object.assign(options, { allowsEditing: true, aspect: [1, 1] });

  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw new Error('Caraxes can’t use the camera. You can allow it in the iPhone’s Settings.');
    result = await ImagePicker.launchCameraAsync({
      ...options,
      cameraType: square ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
    });
  } else {
    // The iPhone's own picker: the app only ever sees the photos you choose.
    result = await ImagePicker.launchImageLibraryAsync({
      ...options,
      allowsMultipleSelection: !square && limit > 1,
      selectionLimit: limit,
    });
  }
  if (result.canceled) return [];
  return result.assets.slice(0, limit).map((a) => ({ uri: a.uri, day: photoDay(a.exif) }));
}
