'use strict';
// GUÍA DE SÍNTOMAS FRECUENTES
// ESTADO: APROBADA. Contenido tomado del documento de la doctora «Tu medicamento GLP-1: molestias frecuentes y cómo manejarlas» (1 dic 2026). Es información general de apoyo, no una indicación individual.
// La médica puede editar libremente los textos de este archivo (explica / hacer / consulta). Al reiniciar el servidor,
// los pacientes ven los textos nuevos. No cambies los "id": se guardan en los registros de los pacientes.

// La médica aprobó estos textos (true = sin aviso al arrancar el servidor).
const APROBADA = true;

const GENERAL = 'Esta información es general y no reemplaza la valoración de tu médica. No suspendas ni cambies tu dosis sin hablar antes con ella.';
const URGENCIAS = 'Acude directamente a urgencias o llama a la línea de emergencias de tu zona.';

const SINT = [
  { id: 'nauseas', nombre: 'Náuseas',
    explica: 'La comida se queda más tiempo en el estómago y el cerebro recibe la señal de «lleno» muy fuerte. Son normales, casi siempre leves y suelen mejorar en 4 a 8 semanas; aparecen más al empezar y cada vez que te suben la dosis.',
    hacer: ['Come poquito y despacio. Para apenas te sientas satisfecho.', 'Evita fritos y comidas grasosas.'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Vómito o diarrea que no paran, orinas muy poco o te sientes muy débil o mareado: no te pongas la siguiente dosis y ve a urgencias.'] },
  { id: 'vomito', nombre: 'Vómito',
    explica: 'Pasa cuando comes más de lo que tu estómago alcanza a vaciar.',
    hacer: ['Come porciones pequeñas.', 'Toma líquidos a sorbos.'],
    consulta: ['Si vomitas varias veces en un día, consulta.', 'Vómito o diarrea que no paran, orinas muy poco o te sientes muy débil o mareado: no te pongas la siguiente dosis y ve a urgencias.'] },
  { id: 'diarrea', nombre: 'Diarrea',
    explica: 'El medicamento cambia la forma en que se mueve tu intestino.',
    hacer: ['Toma mucha agua o suero oral.', 'Evita grasas, lácteos si te caen mal y dulces «sin azúcar».'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Vómito o diarrea que no paran, orinas muy poco o te sientes muy débil o mareado: no te pongas la siguiente dosis y ve a urgencias.'] },
  { id: 'estrenimiento', nombre: 'Estreñimiento',
    explica: 'El intestino va más lento y comes y tomas menos que antes.',
    hacer: ['Toma 6 a 8 vasos de agua al día.', 'Come frutas, verduras y avena.', 'Camina todos los días.'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Barriga muy inflamada y no puedes hacer popó ni expulsar gases: no te pongas la siguiente dosis y ve a urgencias.'] },
  { id: 'agriera', nombre: 'Agriera, llenura o eructos',
    explica: 'El estómago pasa lleno más tiempo.',
    hacer: ['No te acuestes hasta 2 o 3 horas después de comer.', 'Cena temprano y liviano.', 'Evita gaseosas y alcohol.'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Dolor fuerte en la boca del estómago que se va hacia la espalda, con o sin vómito: no te pongas la siguiente dosis y ve a urgencias.'] },
  { id: 'cabeza', nombre: 'Dolor de cabeza',
    explica: 'Estás comiendo y tomando menos líquido de lo que tu cuerpo necesita.',
    hacer: ['No te saltes comidas aunque no tengas hambre.', 'Toma agua durante todo el día.'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Visión borrosa o cambios en la vista (sobre todo si tienes diabetes): pide cita pronto con tu médico.'] },
  { id: 'mareo', nombre: 'Mareo',
    explica: 'Estás comiendo y tomando menos líquido de lo que tu cuerpo necesita.',
    hacer: ['No te saltes comidas aunque no tengas hambre.', 'Toma agua durante todo el día.'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Temblor, sudor frío o confusión si también usas insulina o pastillas como glibenclamida: puede ser azúcar baja. Come o toma algo dulce y avisa a tu médico.'] },
  { id: 'cansancio', nombre: 'Cansancio',
    explica: 'Estás comiendo y tomando menos líquido de lo que tu cuerpo necesita.',
    hacer: ['No te saltes comidas aunque no tengas hambre.', 'Toma agua durante todo el día.'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Vómito o diarrea que no paran, orinas muy poco o te sientes muy débil o mareado: no te pongas la siguiente dosis y ve a urgencias.'] },
  { id: 'piel', nombre: 'Enrojecimiento o picazón donde te inyectas',
    explica: 'Es una reacción de la piel al medicamento.',
    hacer: ['Cambia el sitio cada semana (barriga, muslo, brazo).', 'Saca la pluma de la nevera 15 a 30 minutos antes.'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Hinchazón de la cara, la lengua o la garganta, o dificultad para respirar: no te pongas la siguiente dosis y ve a urgencias.'] },
  { id: 'cabello', nombre: 'Caída del cabello',
    explica: 'Pasa cuando bajas de peso rápido y comes poca proteína. No es por el medicamento en sí.',
    hacer: ['Come proteína en cada comida. Es pasajera.'],
    consulta: ['Si te preocupa o notas que es mucha, cuéntaselo a tu médico.'] },
  { id: 'apetito', nombre: 'Poco apetito',
    explica: 'Con este medicamento tienes menos hambre: le dice a tu cerebro que ya estás lleno. Aun así tu cuerpo necesita comer y tomar líquido.',
    hacer: ['No te saltes comidas aunque no tengas hambre. Si no te provoca, come algo pequeño.', 'Empieza por la proteína: huevo, pollo, pescado, carne, fríjol, lenteja, queso o yogur.', 'Toma el agua entre comidas, no con la comida.'],
    consulta: ['Si la molestia no te deja hacer tu vida normal, habla con tu médico. No dejes el medicamento por tu cuenta: muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.', 'Vómito o diarrea que no paran, orinas muy poco o te sientes muy débil o mareado: no te pongas la siguiente dosis y ve a urgencias.'] },
  { id: 'otros', nombre: 'Otros', libre: true }, // el paciente escribe lo que siente; la médica lo revisa
];

// Guía completa del documento de la doctora (se muestra en Síntomas, aparte del triaje por síntoma)
const GUIA = [
  { id: 'que_hace', t: '¿Qué hace tu medicamento?', intro: 'Tu medicamento imita una hormona que tu cuerpo produce después de comer. Hace tres cosas:', items: [
      'Le dice a tu cerebro que ya estás lleno, así que te da menos hambre.',
      'Hace que la comida se quede más tiempo en el estómago.',
      'Ayuda a controlar el azúcar en la sangre.'], cierre: 'Esas mismas acciones son las que causan las molestias. La buena noticia: son normales, casi siempre leves y suelen mejorar en 4 a 8 semanas, a medida que tu cuerpo se acostumbra. Aparecen más al empezar y cada vez que te suben la dosis. Si alguna molestia no te deja hacer tu vida normal, no dejes el medicamento por tu cuenta: habla con tu médico. Muchas veces basta con esperar más tiempo antes de subir la dosis, o te pueden formular algo para aliviarla.' },
  { id: 'comer', t: 'Consejos para comer', items: [
      'Come despacio y en platos pequeños. Deja los cubiertos entre bocado y bocado.',
      'Para cuando te sientas satisfecho, no cuando estés lleno. Con este medicamento, comer de más es lo que más produce náusea y vómito.',
      'Empieza por la proteína: huevo, pollo, pescado, carne, fríjol, lenteja, queso o yogur.',
      'Evita fritos, comidas grasosas y muy condimentadas, sobre todo en las primeras semanas.',
      'Toma el agua entre comidas, no con la comida. Busca 6 a 8 vasos al día.',
      'No te saltes comidas aunque no tengas hambre. Si no te provoca, come algo pequeño.',
      'Modera el alcohol y las gaseosas.'] },
  { id: 'musculos', t: 'Cuida tus músculos', intro: 'Cuando bajas de peso, además de grasa también puedes perder músculo. Para evitarlo:', items: [
      'Come proteína en cada comida.',
      'Haz ejercicios de fuerza 2 o 3 veces por semana: sentadillas, subir escaleras, bandas elásticas o pesas livianas.',
      'Camina todos los días.'] },
  { id: 'urgencias', t: 'Cuándo ir a urgencias', intro: 'No te pongas la siguiente dosis y ve a urgencias si tienes:', items: [
      'Dolor fuerte en la boca del estómago que se va hacia la espalda, con o sin vómito.',
      'Dolor fuerte debajo de las costillas del lado derecho, fiebre o color amarillo en la piel o los ojos.',
      'Vómito o diarrea que no paran, orinas muy poco o te sientes muy débil o mareado.',
      'Barriga muy inflamada y no puedes hacer popó ni expulsar gases.',
      'Hinchazón de la cara, la lengua o la garganta, o dificultad para respirar.'], alarma: true },
  { id: 'cita', t: 'Pide cita pronto con tu médico si notas', items: [
      'Visión borrosa o cambios en la vista (sobre todo si tienes diabetes).',
      'Una bolita en el cuello, dificultad para tragar o ronquera que no se quita.',
      'Temblor, sudor frío o confusión, si también usas insulina o pastillas como glibenclamida: puede ser azúcar baja. Come o toma algo dulce y avisa a tu médico.'] },
  { id: 'medico', t: 'Cuéntale a tu médico si…', items: [
      'Estás embarazada, quieres quedar embarazada o estás lactando. El medicamento se debe suspender con tiempo.',
      'Planificas con pastillas y usas análogos del GLP-1. Las pastillas pueden funcionar menos al empezar y cada vez que te suben la dosis; usa también condón durante esas 4 semanas.',
      'Te van a hacer una cirugía, una endoscopia o cualquier procedimiento con anestesia. Como el estómago se vacía más lento, te pueden dar indicaciones especiales antes.',
      'Tienes o tuviste pancreatitis, cálculos en la vesícula o problemas de tiroides, o alguien de tu familia tuvo cáncer de tiroides.',
      'Empiezas cualquier otro medicamento, incluso naturales.'], cierre: 'Nunca te subas la dosis por tu cuenta ni la cambies porque a otra persona le funcionó. Cada aumento debe ser indicado por tu médico.' },
];

const byId = Object.fromEntries(SINT.map(s => [s.id, s]));
module.exports = { SINT, GUIA, byId, GENERAL, URGENCIAS, APROBADA };
