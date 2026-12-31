export type Lang = 'en' | 'fil' | 'ceb';
export const LANGS: readonly { id: Lang; label: string }[] = [{ id: 'fil', label: 'Filipino' }, { id: 'ceb', label: 'Bisaya' }, { id: 'en', label: 'English' }];

/** [English, Filipino, Bisaya]. Written per language, not translated word for word. */
const T = {
  light: ['LIGHT IT UP!', 'SINDIHAN NA!', 'SINDIHI NA!'],
  warn: ['Contains bright, flickering lights.', 'May maliwanag at kumikislap na ilaw.', 'Naay hayag ug nagkidlap-kidlap nga suga.'],
  gentler: ['Use gentler lights', 'Bawasan ang kislap', 'Hinaya ang kidlap'],
  loading: ['Setting up the sky…', 'Inihahanda ang langit…', 'Giandam ang langit…'],
  finale: ['Grand Finale', 'Grand Finale', 'Grand Finale'],
  finaleSub: ['45 seconds. Sound on.', '45 segundo. Lakasan ang tunog.', '45 segundos. Kusga ang tingog.'],
  tour: ['World Tour', 'World Tour', 'World Tour'],
  tourSub: ['16 cities, 16 performances, one passport', '16 na lungsod, 16 na palabas, isang pasaporte', '16 ka siyudad, 16 ka pasundayag, usa ka pasaporte'],
  skip: ['Skip', 'Laktawan', 'Laktawi'],
  replay: ['Watch again', 'Ulitin', 'Usba'],
  hint: ['Tap the sky. Drag to aim. Hold for rapid fire.', 'I-tap ang langit. I-drag para umasinta. Pindutin nang matagal para sunod-sunod.', 'I-tap ang langit. I-drag para mopunting. Dugaya og pislit para sunod-sunod.'],
  menu: ['Menu', 'Menu', 'Menu'], close: ['Close', 'Isara', 'Sirad-i'], back: ['Back', 'Bumalik', 'Balik'],
  collection: ['Collection', 'Koleksyon', 'Koleksyon'],
  collectionSub: ['Everything in the store', 'Lahat ng paninda', 'Tanang baligya'],
  lab: ['Fireworks Lab', 'Fireworks Lab', 'Fireworks Lab'],
  labSub: ['Make your own', 'Gumawa ng sarili mo', 'Himo og imoha'],
  composer: ['Show Composer', 'Show Composer', 'Show Composer'],
  composerSub: ['Arrange a 12-second show', 'Ayusin ang 12-segundong palabas', 'Han-aya ang 12 ka segundo nga pasundayag'],
  countdown: ['Countdown', 'Countdown', 'Countdown'],
  countdownSub: ['Ten seconds, then the finale', 'Sampung segundo, tapos finale', 'Napulo ka segundo, dayon finale'],
  greeting: ['Send a greeting', 'Magpadala ng bati', 'Padala og timbaya'],
  greetingSub: ['A card and a link', 'Kard at link', 'Kard ug link'],
  relax: ['Relax', 'Pahinga', 'Pahulay'],
  relaxSub: ['Slow, soft, no noise', 'Mabagal, malambot, walang ingay', 'Hinay, humok, walay saba'],
  awards: ['Achievements', 'Mga parangal', 'Mga pasidungog'],
  settings: ['Settings', 'Settings', 'Settings'],
  auto: ['Auto', 'Auto', 'Auto'], slow: ['Slow-mo', 'Slow-mo', 'Slow-mo'], shuffle: ['Surprise me', 'Bahala na', 'Bahala na'],
  sound: ['Sound', 'Tunog', 'Tingog'], pause: ['Pause', 'I-pause', 'I-pause'], resume: ['Resume', 'Ituloy', 'Ipadayon'], paused: ['Paused', 'Naka-pause', 'Naka-pause'],
  photo: ['Take a photo', 'Kumuha ng litrato', 'Kuha og litrato'], fullscreen: ['Fullscreen', 'Fullscreen', 'Fullscreen'],
  legend: ['Legends', 'Alamat', 'Alamat'], pinoy: ['Pinoy', 'Pinoy', 'Pinoy'], dev: ['Dev', 'Dev', 'Dev'], world: ['World', 'Mundo', 'Kalibotan'], secret: ['Secret', 'Lihim', 'Tinago'],
  r_alamat: ['Legendary', 'Alamat', 'Alamat'], r_bigatin: ['Big-time', 'Bigatin', 'Bigatin'], r_pangmasa: ['For the people', 'Pangmasa', 'Pangmasa'], r_lihim: ['Secret', 'Lihim', 'Tinago'],
  launch: ['Launch', 'Paputukin', 'Pabuthi'], locked: ['Not found yet', 'Hindi pa nahahanap', 'Wala pa makit-i'],
  secretHint: ['Six are hidden. The moon knows one. So does your keyboard.', 'Anim ang nakatago. May alam ang buwan. Pati ang keyboard mo.', 'Unom ang gitago. Naay nahibaw-an ang bulan. Apil imong keyboard.'],
  name: ['Name', 'Pangalan', 'Ngalan'], c1: ['Main colour', 'Pangunahing kulay', 'Unang kolor'], c2: ['Second colour', 'Pangalawang kulay', 'Ikaduhang kolor'],
  pattern: ['Pattern', 'Hugis ng putok', 'Porma sa buto'], shape: ['Spark shape', 'Hugis ng kislap', 'Porma sa aligato'], density: ['Sparks', 'Dami', 'Kadaghanon'], trail: ['Trail', 'Buntot', 'Ikog'], glow: ['Glow', 'Liwanag', 'Kahayag'], secs: ['Duration', 'Tagal', 'Kadugayon'], boom: ['Sound', 'Tunog', 'Tingog'],
  test: ['Test launch', 'Subukan', 'Sulayi'], save: ['Save', 'I-save', 'I-save'], share: ['Share', 'I-share', 'I-share'], saved: ['Saved on this device', 'Naka-save sa device na ito', 'Na-save ani nga device'], remove: ['Remove', 'Tanggalin', 'Tangtanga'], random: ['Randomise', 'Balasahin', 'Sagola'],
  play: ['Play show', 'Patugtugin', 'Patukara'], clear: ['Clear', 'Burahin lahat', 'Papasa tanan'], composerHelp: ['Pick a firework below, then tap the grid. Left to right is time; up and down is where in the sky.', 'Pumili sa ibaba, tapos i-tap ang grid. Pakanan ang oras; pataas-pababa ang puwesto sa langit.', 'Pagpili sa ubos, dayon i-tap ang grid. Patuo ang oras; pataas-paubos ang puwesto sa langit.'],
  ph: ['Philippine time', 'Oras sa Pilipinas', 'Oras sa Pilipinas'], local: ['Your time', 'Oras mo', 'Imong oras'], untilNY: ['until 2027', 'bago mag-2027', 'para mag-2027'], hny: ['Happy New Year 2027!', 'Manigong Bagong Taon 2027!', 'Bulahang Bag-ong Tuig 2027!'], start10: ['Start 10-second countdown', 'Simulan ang 10 segundo', 'Sugdi ang 10 segundos'],
  to: ['To', 'Para kay', 'Para kang'], from: ['From', 'Mula kay', 'Gikan kang'], message: ['Message', 'Mensahe', 'Mensahe'],
  defaultMsg: ['May your builds pass, your bugs disappear, and your tokens never run out.', 'Nawa’y pumasa ang builds, mawala ang bugs, at huwag maubos ang tokens.', 'Hinaot mopasar ang builds, mahanaw ang bugs, ug dili mahurot ang tokens.'],
  mgaDev: ['mga ka-dev', 'mga ka-dev', 'mga ka-dev'], download: ['Download card', 'I-download ang kard', 'I-download ang kard'], copyLink: ['Share link', 'I-share ang link', 'I-share ang link'], copied: ['Link copied', 'Nakopya ang link', 'Nakopya ang link'], copyFail: ['Copy this link:', 'Kopyahin ang link:', 'Kopyaha ang link:'],
  forYou: ['Someone sent you a greeting', 'May bati para sa iyo', 'Naay timbaya para nimo'], sharedLab: ['Someone made you a firework', 'May gumawa ng paputok para sa iyo', 'Naay naghimo og pabuto para nimo'], sharedShow: ['Someone made you a show', 'May gumawa ng palabas para sa iyo', 'Naay naghimo og pasundayag para nimo'],
  language: ['Language', 'Wika', 'Pinulongan'], volume: ['Overall volume', 'Kabuuang lakas', 'Kinatibuk-ang kakusog'], music: ['Music', 'Musika', 'Musika'], sfx: ['Fireworks', 'Paputok', 'Pabuto'],
  quality: ['Graphics', 'Graphics', 'Graphics'], q_auto: ['Auto', 'Auto', 'Auto'], q_low: ['Light', 'Magaan', 'Gaan'], q_medium: ['Balanced', 'Sakto', 'Sakto'], q_high: ['Full', 'Todo', 'Todo'],
  reduceFlash: ['Gentler flashes', 'Bawas-kislap', 'Hinay nga kidlap'], reduceMotion: ['Less motion', 'Bawas-galaw', 'Gamay nga lihok'], shake: ['Camera shake', 'Yanig ng camera', 'Uyog sa camera'], bloom: ['Glow effect', 'Glow effect', 'Glow effect'], amount: ['Particle amount', 'Dami ng kislap', 'Kadaghanon sa aligato'],
  won: ['Achievement', 'Parangal', 'Pasidungog'], finaleEnd: ['That was for you.', 'Para sa ’yo ’yon.', 'Para nimo to.'], keepPlaying: ['Keep playing', 'Maglaro pa', 'Dula pa'],
  lite: ['Your browser has no WebGL, so this is the light version.', 'Walang WebGL ang browser mo, kaya magaan na bersyon ito.', 'Walay WebGL imong browser, busa gaan nga bersyon ni.'], photoSaved: ['Photo saved', 'Na-save ang litrato', 'Na-save ang litrato'], exitRelax: ['Tap anywhere to return', 'I-tap para bumalik', 'I-tap para mobalik'],
  festival: ['Festival', 'Festival', 'Festival'], express: ['Express', 'Express', 'Express'], complete: ['Complete', 'Kumpleto', 'Kompleto'],
  expressSub: ['Signature shells only', 'Mga pambato lang', 'Mga pambato lang'], festivalSub: ['Five cities', 'Limang lungsod', 'Lima ka siyudad'], completeSub: ['All 16, then One Sky', 'Lahat ng 16, tapos One Sky', 'Tanang 16, dayon One Sky'],
  oneskySub: ['The ultimate finale.', 'Ang pinakahuling finale.', 'Ang kinatumyang finale.'],
  where: ['Where to watch', 'Saan manonood', 'Asa motan-aw'], abroad: ['Travel there', 'Lumipad doon', 'Molupad didto'], overCebu: ['Over Cebu', 'Sa langit ng Cebu', 'Sa langit sa Cebu'],
  passport: ['Passport', 'Pasaporte', 'Pasaporte'], passportHelp: ['Watch a performance to the end to get its stamp.', 'Tapusin ang palabas para matatakan.', 'Humana ang pasundayag aron matatakan.'],
  watch: ['Watch the show', 'Panoorin', 'Tan-awa'], justOne: ['Just the firework', 'Isang putok lang', 'Usa ra ka buto'], addShow: ['Add to my show', 'Idagdag sa show ko', 'Idugang sa akong show'], showFull: ['Your show is full', 'Puno na ang show mo', 'Puno na imong show'],
  fave: ['Favourite', 'Paborito', 'Paborito'], museum: ['Museum', 'Museo', 'Museyo'], museumHelp: ['The show above is our own invention. These are facts about the real event:', 'Gawa-gawa namin ang palabas sa itaas. Ito ang totoo tungkol sa tunay na okasyon:', 'Binuhat ra namo ang pasundayag sa ibabaw. Kini ang tinuod bahin sa tinuod nga okasyon:'],
  source: ['Source', 'Pinagkunan', 'Gigikanan'], inspired: ['Inspired by', 'Hango sa', 'Gikan sa'], nextPlace: ['Next destination', 'Susunod na lugar', 'Sunod nga lugar'],
  fusion: ['Fusion', 'Fusion', 'Fusion'], fusionHelp: ['Two places, one new firework.', 'Dalawang lugar, isang bagong paputok.', 'Duha ka lugar, usa ka bag-ong pabuto.'],
  nextStop: ['Next', 'Susunod', 'Sunod'], endTrip: ['Go home', 'Uwi na', 'Pauli na'], explore: ['Pick another place', 'Pumili ng ibang lugar', 'Pagpili og laing lugar'], offline: ['Could not load this part. Connect once and try again.', 'Hindi ma-load ito. Kumonekta muna, tapos subukan ulit.', 'Dili ma-load ni. Pagkonektar una, dayon sulayi pag-usab.'],
  studio: ['Photo Mode', 'Photo Mode', 'Photo Mode'], studioSub: ['Freeze, change the angle, long exposure', 'I-freeze, ibahin ang anggulo, long exposure', 'I-freeze, usba ang anggulo, long exposure'], freeze: ['Freeze', 'I-freeze', 'I-freeze'], angle: ['Angle', 'Anggulo', 'Anggulo'], longExp: ['Long exposure', 'Long exposure', 'Long exposure'], hideUi: ['Hide buttons', 'Itago ang pindutan', 'Tagoi ang pislitanan'], done: ['Done', 'Tapos na', 'Human na'],
  quiet: ['Quiet celebration', 'Tahimik na selebrasyon', 'Hilom nga selebrasyon'], quietHelp: ['Softer sound, gentler light, no shaking. Good for babies, pets and tired hearts.', 'Mahinang tunog, banayad na ilaw, walang yanig. Para sa baby, sa alaga, at sa pagod na puso.', 'Hinay nga tingog, humok nga suga, walay uyog. Para sa bata, sa binuhi, ug sa kapoy nga kasingkasing.'],
  theme: ['Place', 'Lugar', 'Lugar'], tray: ['Show or hide the fireworks', 'Ipakita o itago ang mga paputok', 'Ipakita o tagoi ang mga pabuto'],
} as const satisfies Record<string, readonly [string, string, string]>;

export type Key = keyof typeof T;
export const KEYS = Object.keys(T) as Key[];
const IDX: Record<Lang, 0 | 1 | 2> = { en: 0, fil: 1, ceb: 2 };

let lang: Lang = 'fil';
export const setLang = (l: Lang): void => { lang = l; document.documentElement.lang = l; };
export const getLang = (): Lang => lang;
export const t = (k: Key, l: Lang = lang): string => T[k][IDX[l]];
