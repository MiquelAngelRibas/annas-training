// Catálogo verificado de 23 vídeos reales de YouTube + 2 sesiones de carrera
// Clasificados por fase del Mesociclo (base, construccion, reto, descarga)
// Todos los vídeos protegen el codo derecho (sin planchas ni apoyos).

export const EQUIPMENT_OPTIONS = [
  { id: 'sin_material', label: 'Sin material', icon: '🧘‍♀️' },
  { id: 'gomas', label: 'Gomas', icon: '🎗️' },
  { id: 'pesas', label: 'Pesas', icon: '🏋️‍♀️' },
  { id: 'kettlebell', label: 'Kettlebell', icon: '🔔' }
];

export const DAYS_OF_WEEK = [
  { id: 1, short: 'L', name: 'Lunes', ics: 'MO' },
  { id: 2, short: 'M', name: 'Martes', ics: 'TU' },
  { id: 3, short: 'X', name: 'Miércoles', ics: 'WE' },
  { id: 4, short: 'J', name: 'Jueves', ics: 'TH' },
  { id: 5, short: 'V', name: 'Viernes', ics: 'FR' },
  { id: 6, short: 'S', name: 'Sábado', ics: 'SA' },
  { id: 0, short: 'D', name: 'Domingo', ics: 'SU' }
];

// --- MESOCICLO CIENTÍFICO DE 4 SEMANAS ---
export const MESOCYCLE_WEEKS = [
  {
    week: 1,
    key: 'base',
    shortLabel: 'S1',
    name: 'Base y Activación',
    icon: '🌱',
    description: 'Coger ritmo, activar glúteo y técnica limpia sin fatiga extrema.',
    preferredStrength: ['base', 'construccion'],
    preferredCardio: ['base', 'construccion'],
    preferredRun: 'run_12_progresivo',
    measureReminder: false
  },
  {
    week: 2,
    key: 'construccion',
    shortLabel: 'S2',
    name: 'Construcción',
    icon: '💪',
    description: 'Subimos volumen y carga en pierna y glúteo para ganar fuerza.',
    preferredStrength: ['construccion', 'reto'],
    preferredCardio: ['construccion', 'reto'],
    preferredRun: 'run_15_cambios',
    measureReminder: false
  },
  {
    week: 3,
    key: 'reto',
    shortLabel: 'S3',
    name: 'Semana Reto',
    icon: '🔥',
    description: 'Pico de intensidad del mes: los entrenos más potentes y dinámicos.',
    preferredStrength: ['reto', 'construccion'],
    preferredCardio: ['reto', 'construccion'],
    preferredRun: 'run_15_cambios',
    measureReminder: false
  },
  {
    week: 4,
    key: 'descarga',
    shortLabel: 'S4',
    name: 'Descarga y Medidas',
    icon: '🌿',
    description: 'Recuperación activa para que el músculo crezca + revisión de medidas.',
    preferredStrength: ['base', 'construccion'],
    preferredCardio: ['base'],
    preferredRun: 'run_12_progresivo',
    measureReminder: true
  }
];

// --- BLOQUE 1: FUERZA / ESTÁTICO (13 vídeos verificados) ---
export const STRENGTH_VIDEOS = [
  // Glúteo y Pierna — BASE
  {
    id: 'igg_i3m7xmE',
    title: 'Glúteo y Pierna en Casa (Sin repetir)',
    creator: 'MadFit',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'base',
    equipment: ['sin_material'],
    elbowNote: 'En suelo apóyate en espalda o antebrazo izquierdo, sin cargar el codo derecho.',
    tags: ['Base', 'Sin repetir', 'Sin material']
  },
  {
    id: 'pcGQHBorhag',
    title: 'Glúteo Explosivo con Goma Elástica',
    creator: 'Heather Robertson',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'base',
    equipment: ['gomas'],
    elbowNote: '100% seguro para el codo derecho: todo el trabajo se centra en la goma y las piernas.',
    tags: ['Base', 'Gomas', 'Glúteo']
  },
  {
    id: '19OLi8rjoDM',
    title: 'Piernas Fuertes con Gomas (Follow-Along)',
    creator: 'Rutina con Gomas',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'base',
    equipment: ['gomas'],
    elbowNote: 'Cero carga en brazos ni codos. Ideal para ganar potencia de pierna.',
    tags: ['Base', 'Gomas', 'Pierna']
  },

  // Glúteo y Pierna — CONSTRUCCIÓN
  {
    id: '6BQx4HcvPtE',
    title: 'Glúteo Build & Tone (Construcción)',
    creator: 'MadFit',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'construccion',
    equipment: ['sin_material', 'gomas'],
    elbowNote: 'En ejercicios en colchoneta evita apoyar peso sobre el codo derecho.',
    tags: ['Construcción', 'Glúteo', 'Dinámico']
  },
  {
    id: '-hIBmCM3jPA',
    title: 'Glúteo y Femoral con Peso (Sin impacto)',
    creator: 'Pamela Reif',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'construccion',
    equipment: ['pesas', 'kettlebell'],
    elbowNote: 'Sin saltos ni apoyos en suelo. Usa peso ligero o mano izquierda si el codo molesta.',
    tags: ['Construcción', 'Sin charla', 'Peso']
  },
  {
    id: 'BFRYY12wQtc',
    title: 'Pierna, Glúteo y Muslo con Mancuernas',
    creator: 'MadFit',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'construccion',
    equipment: ['pesas'],
    elbowNote: 'Si sujetar pesa con la mano derecha molesta, hazlo con una sola pesa en el centro o con goma.',
    tags: ['Construcción', 'Pesas', 'Pierna completa']
  },

  // Glúteo y Pierna — RETO
  {
    id: 'ZsthLQrpY6g',
    title: 'Glúteo Intenso con Material (Sin charla)',
    creator: 'Pamela Reif',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'reto',
    equipment: ['pesas', 'gomas'],
    elbowNote: 'Sin apoyos en codo. Sostén el peso pegado a la cadera o con la mano izquierda si lo prefieres.',
    tags: ['Reto 🔥', 'Con música', 'Glúteo']
  },
  {
    id: 'hpmbRsK-dUo',
    title: 'Pierna y Glúteo con Mancuerna + Goma (40/20)',
    creator: 'Rutina 40/20',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'reto',
    equipment: ['pesas', 'gomas'],
    elbowNote: 'Intervalos de 40s. Si notas tensión en el brazo derecho, hazlo solo con goma.',
    tags: ['Reto 🔥', '40s trabajo', 'Combinado']
  },
  {
    id: 'NZjsyOYaS1g',
    title: 'Pierna y Glúteo de Pie con Kettlebell',
    creator: 'Follow-Along 40/20',
    durationMin: 15,
    category: 'gluteo_pierna',
    intensity: 'reto',
    equipment: ['kettlebell'],
    elbowNote: 'Todo de pie, sin apoyos. Sujeta la kettlebell pegada al pecho o en el lado izquierdo.',
    tags: ['Reto 🔥', 'Todo de pie', 'Kettlebell']
  },

  // Core y Postura (Codo protegido — 100% de pie, sin planchas)
  {
    id: 'mEq49IuMKto',
    title: 'Abdomen y Postura de Pie (10 min)',
    creator: 'MadFit',
    durationMin: 10,
    category: 'core_postura',
    intensity: 'base',
    equipment: ['sin_material'],
    elbowNote: '100% de pie sin carga en codos ni muñecas.',
    tags: ['Base', 'Todo de pie', 'Core']
  },
  {
    id: 'Qia2ZXEzyLw',
    title: 'Core Dinámico de Pie (Sin charla)',
    creator: 'Heather Robertson',
    durationMin: 10,
    category: 'core_postura',
    intensity: 'base',
    equipment: ['sin_material'],
    elbowNote: 'Sin apoyos en el suelo. Perfecto para recuperar piernas entre días fuertes.',
    tags: ['Base', 'Sin charla', 'De pie']
  },
  {
    id: 'd414NbIkDPE',
    title: 'Core y Abdomen de Pie (15 min sin planchas)',
    creator: 'Heather Robertson',
    durationMin: 15,
    category: 'core_postura',
    intensity: 'construccion',
    equipment: ['sin_material'],
    elbowNote: 'Todo de pie, cero planchas ni flexiones. Protege al 100% el codo derecho.',
    tags: ['Construcción', '15 min', 'Codo protegido']
  },
  {
    id: '_y7AJMZ07nE',
    title: 'Brazos Suave y Core de Pie (Sin planchas)',
    creator: 'MadFit',
    durationMin: 15,
    category: 'core_postura',
    intensity: 'reto',
    equipment: ['sin_material', 'pesas'],
    elbowNote: 'Sin apoyos en suelo. Haz los movimientos del brazo derecho sin peso y sin dolor.',
    tags: ['Reto 🔥', 'Sin planchas', 'Postura']
  }
];

// --- BLOQUE 2: CARDIO INTENSO (5 vídeos HIIT de pie + 2 carreras guiadas) ---
export const CARDIO_VIDEOS = [
  {
    id: '6SYvCsbal2o',
    title: 'HIIT Cardio de Pie (Sin apoyos en codo)',
    creator: 'Fit by Mik',
    durationMin: 10,
    intensity: 'base',
    tags: ['Base', '10 min', 'Todo de pie']
  },
  {
    id: '60uWX731TS8',
    title: 'HIIT Todo de Pie Progresivo (15 min)',
    creator: 'Growingannanas',
    durationMin: 15,
    intensity: 'base',
    tags: ['Base', '15 min', 'Sin suelo']
  },
  {
    id: 'Nu3xltD2Rmg',
    title: 'Cardio HIIT Explosivo en Casa (10 min)',
    creator: 'Nourish Move Love',
    durationMin: 10,
    intensity: 'construccion',
    tags: ['Construcción', '10 min', 'Ritmo alto']
  },
  {
    id: 'HLTYHepZ1EA',
    title: 'HIIT Cardio + Core 100% de Pie (15 min)',
    creator: 'Pamela Reif',
    durationMin: 15,
    intensity: 'construccion',
    tags: ['Construcción', '15 min', 'Sin charla']
  },
  {
    id: 'JY5r-o_pVMI',
    title: 'HIIT Cardio Intenso de Pie (Sin repetir)',
    creator: 'The Tori Method',
    durationMin: 15,
    intensity: 'reto',
    tags: ['Reto 🔥', '15 min', 'Alta energía']
  }
];

export const RUN_SESSIONS = [
  {
    id: 'run_12_progresivo',
    title: 'Carrera Progresiva 12 min',
    durationMin: 12,
    subtitle: 'Empieza suave y acaba a ritmo fuerte',
    phases: [
      { label: 'Calentamiento suave', seconds: 180, pace: 'Ritmo cómodo (puedes hablar)' },
      { label: 'Ritmo vivo constante', seconds: 360, pace: 'Paso alegre y constante' },
      { label: 'Aceleración final', seconds: 120, pace: '¡Fuerte los últimos 2 minutos!' },
      { label: 'Caminar y soltar piernas', seconds: 60, pace: 'Respira hondo y baja pulsaciones' }
    ]
  },
  {
    id: 'run_15_cambios',
    title: 'Cambios de Ritmo 15 min',
    durationMin: 15,
    subtitle: 'Alterna 1 min rápido y 1 min suave',
    phases: [
      { label: 'Trote de activación', seconds: 180, pace: 'Suave para entrar en calor' },
      { label: 'Intervalo rápido #1', seconds: 60, pace: 'Ritmo alto (8/10)' },
      { label: 'Recuperación activa #1', seconds: 60, pace: 'Trote muy suave' },
      { label: 'Intervalo rápido #2', seconds: 60, pace: 'Ritmo alto (8/10)' },
      { label: 'Recuperación activa #2', seconds: 60, pace: 'Trote muy suave' },
      { label: 'Intervalo rápido #3', seconds: 60, pace: 'Ritmo alto (8/10)' },
      { label: 'Recuperación activa #3', seconds: 60, pace: 'Trote muy suave' },
      { label: 'Intervalo rápido #4', seconds: 60, pace: 'Ritmo alto (8/10)' },
      { label: 'Recuperación activa #4', seconds: 60, pace: 'Trote muy suave' },
      { label: 'Intervalo rápido #5', seconds: 60, pace: '¡Último sprint a tope!' },
      { label: 'Vuelta a la calma', seconds: 120, pace: 'Camina suave y estira piernas' }
    ]
  }
];

// --- BLOQUE 3: MOVILIDAD Y ESTIRAMIENTOS (5 vídeos verificados de 5 min) ---
export const MOBILITY_VIDEOS = [
  {
    id: 'zpRoJ_V0r7w',
    title: 'Movilidad de Cadera, Pierna y Glúteo',
    creator: 'Pamela Reif',
    durationMin: 5,
    tags: ['5 min', 'Cadera y Glúteo', 'Descarga']
  },
  {
    id: 'WAVHaIXBhWQ',
    title: 'Estiramientos y Recuperación Total',
    creator: 'MadFit',
    durationMin: 5,
    tags: ['5 min', 'Flexibilidad', 'Vuelta a la calma']
  },
  {
    id: '_d14T-Bztx8',
    title: 'Movilidad Rápida Diaria (5 min)',
    creator: 'Pamela Reif',
    durationMin: 5,
    tags: ['5 min', 'Fluidez', 'Recuperación']
  },
  {
    id: 'rcpoUe9sAUk',
    title: 'Estiramientos de Pierna e Isquios',
    creator: 'MadFit',
    durationMin: 5,
    tags: ['5 min', 'Piernas', 'Elasticidad']
  },
  {
    id: 'lEbjKuSqY1o',
    title: 'Movilidad de Cadera y Espalda',
    creator: 'MadFit',
    durationMin: 5,
    tags: ['5 min', 'Cadera', 'Relax']
  }
];

// --- ESTRUCTURA SEMANAL DENTRO DE CADA MESOCICLO ---
export const WEEKLY_BLUEPRINT = [
  {
    code: 'A',
    name: 'Glúteo y Pierna (Fuerza)',
    category: 'gluteo_pierna',
    cardioType: 'hiit_video',
    summary: 'Fuerza de glúteo y pierna + Vídeo HIIT + Movilidad'
  },
  {
    code: 'B',
    name: 'Core y Postura + Carrera',
    category: 'core_postura',
    cardioType: 'run',
    summary: 'Core de pie (codo protegido) + Salir a correr + Estiramientos'
  },
  {
    code: 'C',
    name: 'Glúteo y Pierna (Potencia)',
    category: 'gluteo_pierna',
    cardioType: 'hiit_video',
    summary: 'Glúteo y pierna intenso + Vídeo HIIT + Movilidad'
  },
  {
    code: 'D',
    name: 'Glúteo y Pierna + Carrera',
    category: 'gluteo_pierna',
    cardioType: 'run',
    summary: 'Estímulo extra de pierna + Carrera guiada + Movilidad'
  },
  {
    code: 'E',
    name: 'Core Dinámico + HIIT',
    category: 'core_postura',
    cardioType: 'hiit_video',
    summary: 'Core de pie + Vídeo HIIT rápido + Estiramientos'
  }
];

// Configuración de medidas corporales (Silueta + Ruleta iOS)
export const BODY_METRICS_CONFIG = {
  peso_kg: { label: 'Peso corporal', unit: 'kg', minA: 35, maxA: 95, defaultA: 54, defaultB: 0, stepB: 1, maxB: 9, decimals: 1 },
  grasa_pct: { label: '% Grasa corporal', unit: '%', minA: 10, maxA: 45, defaultA: 22, defaultB: 0, stepB: 1, maxB: 9, decimals: 1 },
  cuello_cm: { label: 'Cuello', unit: 'cm', minA: 24, maxA: 45, defaultA: 32, defaultB: 0, stepB: 5, maxB: 5, decimals: 1 },
  pecho_cm: { label: 'Pecho', unit: 'cm', minA: 65, maxA: 115, defaultA: 84, defaultB: 0, stepB: 5, maxB: 5, decimals: 1 },
  cintura_cm: { label: 'Cintura', unit: 'cm', minA: 50, maxA: 100, defaultA: 64, defaultB: 0, stepB: 5, maxB: 5, decimals: 1 },
  cadera_cm: { label: 'Cadera / Glúteo', unit: 'cm', minA: 70, maxA: 125, defaultA: 92, defaultB: 0, stepB: 5, maxB: 5, decimals: 1 },
  muslo_cm: { label: 'Muslo', unit: 'cm', minA: 38, maxA: 75, defaultA: 52, defaultB: 0, stepB: 5, maxB: 5, decimals: 1 },
  brazo_cm: { label: 'Brazo', unit: 'cm', minA: 18, maxA: 40, defaultA: 25, defaultB: 0, stepB: 5, maxB: 5, decimals: 1 }
};
