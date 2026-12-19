// UI strings. Spanish is the reference language; English is the second language (F8).
// Character/stage/skin names are proper names and stay in Spanish in both languages.
export type Lang = 'es' | 'en';

const ES = {
  pressStart: 'PULSA CUALQUIER BOTÓN', tagline: 'AL BORDE DEL ABISMO',
  fight: 'Combate', fightSub: 'Hasta 4 jugadores en local, contra amigos o bots',
  online: 'En línea', onlineSub: 'Salas privadas y emparejamiento con rollback',
  modes: 'Modos', modesSub: 'Entrenamiento, Torneo, Supervivencia y Misiones',
  capsules: 'Cápsulas', capsulesSub: 'Consigue skins con las monedas que ganas jugando',
  collection: 'Colección', collectionSub: 'Tus luchadores, skins y fragmentos',
  replays: 'Repeticiones', replaysSub: 'Vuelve a ver tus mejores combates',
  settings: 'Ajustes', settingsSub: 'Idioma, gráficos, audio, accesibilidad y controles',
  tutorial: 'Tutorial', tutorialSub: 'Aprende lo básico en dos minutos',
  back: 'Atrás', confirm: 'Aceptar', start: 'Empezar', random: 'Aleatorio', ready: '¡LISTOS!',
  chooseFighter: 'Elige luchador', chooseStage: 'Elige escenario', rules: 'Reglas',
  player: 'Jugador', cpu: 'CPU', human: 'Jugador', off: 'Vacío', level: 'Nivel', skin: 'Skin', team: 'Equipo',
  pressToJoin: 'Pulsa Ataque para unirte', addCpu: 'Añadir CPU',
  stocks: 'Vidas', time: 'Tiempo', items: 'Objetos', events: 'Eventos', teams: 'Equipos', ff: 'Fuego amigo',
  none: 'No', low: 'Pocos', mid: 'Normal', high: 'Muchos', on: 'Sí', offv: 'No', infinite: '∞', minutes: 'min',
  platforms: 'plataformas', tournament: 'Versión Torneo', tournamentSub: 'Plano, sin plataformas ni eventos',
  loading: 'Cargando', tip: 'Consejo',
  go: '¡YA!', game: '¡FIN!', timeUp: '¡TIEMPO!', suddenDeath: 'MUERTE SÚBITA',
  pause: 'Pausa', resume: 'Continuar', restart: 'Reiniciar', quit: 'Salir al menú', controls: 'Controles',
  results: 'Resultados', winner: 'GANA', draw: 'EMPATE', rematch: 'Revancha', charSelect: 'Selección', mainMenu: 'Menú principal',
  kos: 'KOs', falls: 'Caídas', dealt: 'Daño hecho', taken: 'Daño recibido', hits: 'Golpes', parries: 'Parrys', coinsWon: 'Monedas',
  language: 'Idioma', quality: 'Calidad gráfica', auto: 'Automática', qLow: 'Baja', qMid: 'Media', qHigh: 'Alta', qUltra: 'Ultra',
  master: 'Volumen general', music: 'Música', sfx: 'Efectos', voice: 'Voces',
  shake: 'Temblor de cámara', flashes: 'Destellos', reduce: 'Reducidos', normal: 'Normales',
  contrast: 'HUD de alto contraste', colorblind: 'Colores para daltonismo', bigText: 'Texto grande', tapJump: 'Saltar con arriba',
  touch: 'Controles táctiles', showFps: 'Mostrar FPS',
  graphics: 'Gráficos', audio: 'Audio', access: 'Accesibilidad', gameplay: 'Juego',
  training: 'Entrenamiento', trainingSub: 'Practica sin límites, con cajas de golpe y velocidad',
  tourney: 'Torneo', tourneySub: 'Escalera de 6 combates contra bots cada vez más duros',
  survival: 'Supervivencia', survivalSub: 'Una vida, oleadas infinitas',
  missions: 'Misiones diarias', missionsSub: 'Retos que se renuevan cada día',
  comingOnline: 'Requiere el servidor en línea',
  tut: [
    ['Muévete', 'Usa ← → (o A/D) para caminar. Toca dos veces para correr.'],
    ['Salta', 'Pulsa Saltar. En el aire puedes saltar otra vez.'],
    ['Ataca', 'Pulsa Ataque. Con una dirección harás ataques distintos.'],
    ['Ataque fuerte', 'Pulsa Fuerte (o dirección + Ataque a la vez) para un golpe potente.'],
    ['Especial', 'Pulsa Especial. Cada luchador tiene 4 especiales: neutral, lateral, arriba y abajo.'],
    ['Escudo', 'Mantén Escudo para bloquear. Suéltalo justo antes del golpe para hacer un parry.'],
    ['Agarre', 'Pulsa Agarrar cerca del rival y elige una dirección para lanzarlo.'],
    ['Recupérate', 'Si caes fuera, usa tu salto y Arriba + Especial para volver al borde.'],
    ['Saca del escenario', 'Cuanto más % tenga el rival, más lejos sale volando. ¡Sácalo por los límites!'],
  ] as [string, string][],
  tutDone: '¡Tutorial completado!',
  rarity: { comun: 'Común', raro: 'Raro', epico: 'Épico', legendario: 'Legendario', mitico: 'Mítico' } as Record<string, string>,
  tips: [
    'Suelta el escudo justo antes del impacto para hacer un parry y contraatacar.',
    'Al recibir un golpe, inclina el stick hacia el escenario para sobrevivir más.',
    'Pulsa Escudo al tocar el suelo tras un golpe para levantarte al instante.',
    'La barra súper se llena al golpear y al recibir daño: úsala con Súper.',
    'Los ataques repetidos pierden fuerza. ¡Varía tu repertorio!',
    'En el borde tienes invencibilidad unos instantes: elige bien cómo subir.',
    'Los eventos de escenario se anuncian 3 segundos antes. ¡Mira el cartel!',
    'Las skins son solo estéticas: no cambian las estadísticas.',
  ],
};
type Dict = typeof ES;

const EN: Dict = {
  pressStart: 'PRESS ANY BUTTON', tagline: 'ON THE EDGE OF THE ABYSS',
  fight: 'Fight', fightSub: 'Up to 4 local players, against friends or bots',
  online: 'Online', onlineSub: 'Private rooms and rollback matchmaking',
  modes: 'Modes', modesSub: 'Training, Tournament, Survival and Missions',
  capsules: 'Capsules', capsulesSub: 'Unlock skins with coins earned by playing',
  collection: 'Collection', collectionSub: 'Your fighters, skins and shards',
  replays: 'Replays', replaysSub: 'Watch your best fights again',
  settings: 'Settings', settingsSub: 'Language, graphics, audio, accessibility and controls',
  tutorial: 'Tutorial', tutorialSub: 'Learn the basics in two minutes',
  back: 'Back', confirm: 'Confirm', start: 'Start', random: 'Random', ready: 'READY!',
  chooseFighter: 'Choose your fighter', chooseStage: 'Choose a stage', rules: 'Rules',
  player: 'Player', cpu: 'CPU', human: 'Player', off: 'Empty', level: 'Level', skin: 'Skin', team: 'Team',
  pressToJoin: 'Press Attack to join', addCpu: 'Add CPU',
  stocks: 'Stocks', time: 'Time', items: 'Items', events: 'Events', teams: 'Teams', ff: 'Friendly fire',
  none: 'None', low: 'Low', mid: 'Normal', high: 'High', on: 'On', offv: 'Off', infinite: '∞', minutes: 'min',
  platforms: 'platforms', tournament: 'Tournament version', tournamentSub: 'Flat, no platforms or events',
  loading: 'Loading', tip: 'Tip',
  go: 'GO!', game: 'GAME!', timeUp: 'TIME!', suddenDeath: 'SUDDEN DEATH',
  pause: 'Paused', resume: 'Resume', restart: 'Restart', quit: 'Quit to menu', controls: 'Controls',
  results: 'Results', winner: 'WINS', draw: 'DRAW', rematch: 'Rematch', charSelect: 'Character select', mainMenu: 'Main menu',
  kos: 'KOs', falls: 'Falls', dealt: 'Damage dealt', taken: 'Damage taken', hits: 'Hits', parries: 'Parries', coinsWon: 'Coins',
  language: 'Language', quality: 'Graphics quality', auto: 'Automatic', qLow: 'Low', qMid: 'Medium', qHigh: 'High', qUltra: 'Ultra',
  master: 'Master volume', music: 'Music', sfx: 'Effects', voice: 'Voices',
  shake: 'Camera shake', flashes: 'Flashes', reduce: 'Reduced', normal: 'Normal',
  contrast: 'High-contrast HUD', colorblind: 'Colour-blind palette', bigText: 'Large text', tapJump: 'Tap up to jump',
  touch: 'Touch controls', showFps: 'Show FPS',
  graphics: 'Graphics', audio: 'Audio', access: 'Accessibility', gameplay: 'Gameplay',
  training: 'Training', trainingSub: 'Practice freely with hitboxes and speed control',
  tourney: 'Tournament', tourneySub: 'A ladder of 6 fights against ever tougher bots',
  survival: 'Survival', survivalSub: 'One life, endless waves',
  missions: 'Daily missions', missionsSub: 'Challenges that refresh every day',
  comingOnline: 'Needs the online server',
  tut: [
    ['Move', 'Use ← → (or A/D) to walk. Double-tap to run.'],
    ['Jump', 'Press Jump. You can jump again in the air.'],
    ['Attack', 'Press Attack. Add a direction for different attacks.'],
    ['Strong attack', 'Press Strong (or direction + Attack together) for a heavy blow.'],
    ['Special', 'Press Special. Every fighter has 4 specials: neutral, side, up and down.'],
    ['Shield', 'Hold Shield to block. Release it just before a hit to parry.'],
    ['Grab', 'Press Grab near a foe, then pick a direction to throw.'],
    ['Recover', 'If you fall off, use your jump and Up + Special to reach the ledge.'],
    ['Knock them out', 'The higher a foe’s %, the farther they fly. Launch them past the edges!'],
  ],
  tutDone: 'Tutorial complete!',
  rarity: { comun: 'Common', raro: 'Rare', epico: 'Epic', legendario: 'Legendary', mitico: 'Mythic' },
  tips: [
    'Release your shield right before a hit to parry and counter.',
    'When hit, tilt the stick toward the stage to survive longer.',
    'Press Shield as you hit the ground after a blow to tech instantly.',
    'The super meter fills when you deal and take damage: unleash it with Super.',
    'Repeated attacks get weaker. Mix up your moves!',
    'You are briefly invincible on the ledge: choose your getup wisely.',
    'Stage events are announced 3 seconds ahead. Watch the banner!',
    'Skins are purely cosmetic: they never change stats.',
  ],
};

let lang: Lang = ((): Lang => {
  try { const s = JSON.parse(localStorage.getItem('bf.settings') ?? '{}'); if (s.lang === 'en' || s.lang === 'es') return s.lang; } catch { /* ignore */ }
  return navigator.language?.startsWith('es') ? 'es' : navigator.language ? 'en' : 'es';
})();
const qp = new URLSearchParams(location.search).get('lang');
if (qp === 'en' || qp === 'es') lang = qp;

export function setLang(l: Lang) { lang = l; document.documentElement.lang = l; }
export function getLang() { return lang; }
/** the whole dictionary of the current language */
export function L(): Dict { return lang === 'en' ? EN : ES; }
export function t(k: keyof Dict): string { const v = L()[k]; return typeof v === 'string' ? v : String(k); }
