// The web preview always reads from the internet.
export const localMedia = (url: string) => url;
export async function keepMedia(_urls: string[]) {}
export function forgetMedia() {}
