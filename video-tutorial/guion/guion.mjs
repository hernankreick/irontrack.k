// Guion definitivo PROPUESTO (etapa 2) del videotutorial del alumno. Fuente única para la captura (capture.mjs), la composición
// (compose/compose.py), los subtítulos (.srt) y la narración (voz/).
//  - `voz`: texto que se sintetiza (sin comillas tipográficas; los números en letras cuando así se pronuncian mejor).
//  - `sub`: subtítulo en pantalla (con cifras, como las ve el alumno en la app).
//  - `chip`: rótulo superior «Paso N · tema».
//  - `seg`: duración objetivo (s). La duración final de cada escena = max(seg, voz + 0,6 s).
export const ESCENAS = [
  { n: 0, id: "intro", chip: "IronTrack · Tutorial", seg: 6.5,
    voz: "Bienvenido a IronTrack. En dos minutos te enseño cómo registrar tus entrenamientos.",
    sub: "Bienvenido a IronTrack. En 2 minutos te enseño cómo registrar tus entrenamientos." },
  { n: 1, id: "acceso", chip: "Paso 1 · Entrar", seg: 5.5,
    voz: "Entrá con tu correo y la contraseña que te dio tu entrenador.",
    sub: "Entrá con tu email y la contraseña que te dio tu entrenador." },
  { n: 2, id: "semana", chip: "Paso 2 · Semana y día", seg: 6.8,
    voz: "Arriba, ves la semana activa, cuántos días completaste, y qué día te toca hoy.",
    sub: "Arriba: la semana activa, los días completados y el día de hoy." },
  { n: 3, id: "prescripcion", chip: "Paso 3 · Qué te pide tu entrenador", seg: 10,
    voz: "Tocá el día para ver los ejercicios. Cuatro por ocho son cuatro series de ocho repeticiones. Al lado, el peso y la pausa.",
    sub: "Tocá el día. 4×8 = 4 series de 8 repeticiones. Al lado, el peso y la pausa." },
  { n: 4, id: "notas", chip: "Paso 4 · Notas del entrenador", seg: 6.2,
    voz: "Leé las notas de tu entrenador: la general arriba, y la de cada ejercicio, debajo.",
    sub: "Leé las notas: la general arriba y la de cada ejercicio, debajo." },
  { n: 5, id: "video", chip: "Paso 5 · Video del ejercicio", seg: 4.6,
    voz: "Con este botón ves el video del ejercicio.",
    sub: "Con este botón ves el video del ejercicio." },
  { n: 6, id: "peso", chip: "Paso 6 · Lo que hiciste de verdad", seg: 12,
    voz: "Tocá el botón Empezar. En la parte de arriba, lo que te pidió tu entrenador. Abajo, el peso de tu última vez: si hoy usaste otro, ajustalo con más o menos, un kilo por toque.",
    sub: "Arriba: lo indicado. Abajo: tu último peso. ¿Hoy usaste otro? Ajustalo con + o −, 1 kg por toque." },
  { n: 7, id: "reps", chip: "Paso 7 · Repeticiones hechas", seg: 7,
    voz: "Después marcá las repeticiones que hiciste. Si te pedían ocho y llegaste a siete, elegí siete.",
    sub: "Marcá las repeticiones hechas: si eran 8 y llegaste a 7, elegí 7." },
  { n: 8, id: "confirmar", chip: "Paso 8 · Confirmar la serie", seg: 7,
    voz: "Tocá Registrar set, y esperá el aviso Serie guardada: confirma que quedó registrada.",
    sub: "Tocá «Registrar set» y esperá el aviso «Serie guardada ✓»." },
  { n: 9, id: "descanso", chip: "Paso 9 · Descanso", seg: 14,
    voz: "Descansá el tiempo que indicó tu entrenador: el descanso también es entrenamiento. Saltar descanso, solo si tu entrenador te lo indica. Después, tu serie queda en Sets de hoy, y pasás a la serie dos.",
    sub: "Descansá lo que indicó tu entrenador: el descanso también es entrenamiento. «Saltar descanso», solo si tu entrenador lo indica. Tu serie queda en «Sets de hoy» y pasás a la serie 2." },
  { n: 10, id: "completar", chip: "Paso 10 · Terminar", seg: 8,
    voz: "Repetí en cada serie. Al terminar, tocá Finalizar entrenamiento, y mirá tu resumen.",
    sub: "Repetí en cada serie. Al final, «Finalizar entrenamiento» y mirá tu resumen." },
  { n: 11, id: "progreso", chip: "Paso 11 · Tu progreso", seg: 8,
    voz: "El día queda completo y la semana suma tu avance. En cada ejercicio ves tu última marca y tu récord.",
    sub: "El día queda completo. En cada ejercicio ves tu última marca y tu récord." },
  { n: 12, id: "pdf", chip: "Paso 12 · Rutina en PDF", seg: 10,
    voz: "Tocá Descargar rutina: se abre para imprimir. En iPhone, compartila o guardala en Archivos; en Android, elegí Guardar como PDF.",
    sub: "«Descargar rutina» la abre para imprimir. iPhone: Compartir o Archivos. Android: «Guardar como PDF»." },
  { n: 13, id: "chat", chip: "Paso 13 · ¿Te equivocaste?", seg: 8.5,
    voz: "Una serie registrada no se puede editar. Si te equivocaste, avisale a tu entrenador por el chat.",
    sub: "Una serie registrada no se edita. Si te equivocaste, avisale a tu entrenador por el chat." },
];
// Cierre (placa con la identidad de IronTrack, sin captura de la app): lo agrega compose/compose.py al final del video.
export const CIERRE = { id: "cierre", seg: 2.5, voz: "Y ahora sí: ¡a entrenar!", sub: "" };
