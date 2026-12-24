import { deleteDatabaseAsync } from 'expo-sqlite';

// The web preview has no folder to move a file to.
export const setAside = (name: string) => deleteDatabaseAsync(name);
export function forgetAside() {}
