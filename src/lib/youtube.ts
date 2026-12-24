// Exercises the clip pack doesn't have: short technique videos in YouTube's own
// player. Each was looked at in stills and may be shown outside YouTube
// (December 2026). Tested in scripts/clips.test.mjs.
export interface YouTubeVideo {
  id: string;
  by: string;
}

const video = (id: string, by: string): YouTubeVideo => ({ id, by });

const OPEX = 'OPEX Fitness';
const RP = 'Renaissance Periodization';
const PUREGYM = 'PureGym';

// Catalog id (without "catalog:") -> video.
export const YOUTUBE: Record<string, YouTubeVideo> = {
  Arm_Circles: video('140RTNMciH8', 'FitnessBlender'),
  Barbell_Glute_Bridge: video('DQv1IMQDbE4', PUREGYM),
  Cable_Rope_Overhead_Triceps_Extension: video('kqidUIf1eJE', RP),
  'EZ-Bar_Curl': video('-gSM-kqNlUw', OPEX),
  Hanging_Leg_Raise: video('7FwGZ8qY5OU', RP),
  Pallof_Press: video('syYBcVbEAFk', OPEX),
  Plie_Dumbbell_Squat: video('vBA3vyOxJv0', OPEX),
  Romanian_Deadlift: video('zU-f6DMCdAI', PUREGYM),
  'Triceps_Pushdown_-_Rope_Attachment': video('-xa-6cQaZKY', RP),
};

export const SMITH_RDL = video('G6saqfkdBFQ', OPEX);
export const WALL_SLIDE = video('HXZQzLVyn5Q', 'Dr Matt Fontaine');
export const SIDE_LYING_ABDUCTION = video('xbevSVAVyKc', 'Endurance Physio');

export const stillOf = (v: YouTubeVideo) => `https://i.ytimg.com/vi/${v.id}/hq720.jpg`;
export const searchUrl = (name: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise technique`)}`;

// YouTube asks an app to say who it is, with its own id as the address.
export const PLAYER_ORIGIN = 'https://com.fahad300.caraxes';

// The page the player lives in: silent and over and over, like the other clips,
// with YouTube's own controls. Tells the app "ready" or "failed".
export function playerPage(id: string, autoplay: boolean): string {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;height:100%;background:#15151B;overflow:hidden}#p,iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style>
</head><body><div id="p"></div><script>
var tell=function(m){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m)};
function onYouTubeIframeAPIReady(){
  new YT.Player('p',{host:'https://www.youtube-nocookie.com',videoId:'${id}',
    playerVars:{playsinline:1,rel:0,mute:1,autoplay:${autoplay ? 1 : 0},origin:location.origin},
    events:{
      onReady:function(e){e.target.mute();${autoplay ? 'e.target.playVideo();' : ''}tell('ready')},
      onStateChange:function(e){if(e.data===0){e.target.seekTo(0,true);e.target.playVideo()}},
      onError:function(){tell('failed')}
    }});
}
var s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=function(){tell('failed')};document.body.appendChild(s);
</script></body></html>`;
}
