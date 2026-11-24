'use strict';
// GUÍA DE SÍNTOMAS FRECUENTES
// ESTADO: BORRADOR pendiente de aprobación de la médica. Es información general de apoyo, no una indicación individual.
// La médica puede editar libremente los textos de este archivo (explica / hacer / consulta). Al reiniciar el servidor,
// los pacientes ven los textos nuevos. No cambies los "id": se guardan en los registros de los pacientes.

// Cuando la médica apruebe los textos de abajo, cambia esto a true (quita el aviso que sale al arrancar el servidor).
const APROBADA = false;

const GENERAL = 'Esta información es general y no reemplaza la valoración de tu médica. No suspendas ni cambies tu dosis sin hablar antes con ella.';
const URGENCIAS = 'Acude directamente a urgencias o llama a la línea de emergencias de tu zona.';

const SINT = [
  {
    id: 'cabeza', nombre: 'Dolor de cabeza',
    explica: 'Puede aparecer cuando comes o tomas menos líquido de lo habitual, por los cambios en el apetito o por dormir menos. Suele mejorar al hidratarte y comer a tus horas.',
    hacer: ['Toma agua o líquidos en sorbos durante todo el día.', 'No te saltes comidas: haz porciones pequeñas y frecuentes.', 'Descansa en un lugar tranquilo y con poca luz.', 'Evita el alcohol y el exceso de cafeína mientras dure.'],
    consulta: ['El dolor es muy intenso, aparece de golpe o es distinto a los que ya has tenido.', 'Viene con fiebre, rigidez de cuello, confusión, visión borrosa o dificultad para hablar: acude a urgencias.', 'Dura más de 2 días a pesar de seguir estas recomendaciones.'],
  },
  {
    id: 'nauseas', nombre: 'Náuseas',
    explica: 'Son frecuentes, sobre todo al empezar el tratamiento o cuando sube la dosis, porque el medicamento hace que el estómago se vacíe más despacio. Casi siempre mejoran con los días.',
    hacer: ['Come porciones pequeñas y despacio; deja de comer cuando sientas saciedad.', 'Evita comidas muy grasosas, fritas, picantes o muy dulces.', 'Toma líquidos en sorbos pequeños, fríos o a temperatura ambiente.', 'No te acuestes justo después de comer; espera al menos 2 horas.'],
    consulta: ['Tienes vómito repetido o no toleras líquidos: es una señal de alarma, acude a urgencias.', 'Las náuseas duran más de 2 a 3 días a pesar de las recomendaciones.', 'Notas deshidratación: orina muy oscura, boca seca, mucha sed o debilidad.'],
  },
  {
    id: 'mareo', nombre: 'Mareo',
    explica: 'Puede deberse a que estás comiendo o tomando menos líquido de lo normal, o a que la presión baja un poco al perder peso o al levantarte rápido.',
    hacer: ['Hidrátate bien durante el día.', 'Levántate despacio, sobre todo al salir de la cama o de una silla.', 'No dejes pasar muchas horas sin comer; haz comidas pequeñas con proteína.', 'Si te mareas, siéntate o acuéstate hasta que pase.'],
    consulta: ['Te desmayas o casi te desmayas, o sientes dolor en el pecho o palpitaciones fuertes: acude a urgencias.', 'El mareo es frecuente o te impide hacer tus actividades.', 'Dura más de 2 días a pesar de seguir estas recomendaciones.'],
  },
  {
    id: 'estrenimiento', nombre: 'Estreñimiento',
    explica: 'El medicamento hace más lento el movimiento del intestino y además comes menos; por eso es común sentir el vientre pesado o ir menos al baño.',
    hacer: ['Toma suficiente agua durante el día.', 'Aumenta la fibra poco a poco: frutas, verduras, avena, legumbres y semillas.', 'Camina o haz actividad física todos los días.', 'Intenta ir al baño a la misma hora, sin apurarte.'],
    consulta: ['Pasas 3 días o más sin evacuar a pesar de las recomendaciones.', 'Tienes dolor o hinchazón fuerte del abdomen, o vómito junto con el estreñimiento: acude a urgencias.', 'Ves sangre en las heces.'],
  },
  {
    id: 'diarrea', nombre: 'Diarrea',
    explica: 'Puede aparecer al empezar o subir la dosis, o con comidas muy grasosas. Lo principal es no deshidratarte.',
    hacer: ['Toma líquidos en abundancia; puedes usar suero oral.', 'Come alimentos blandos y en poca cantidad: arroz, pollo cocido, banano, tostadas.', 'Evita grasas, lácteos, alcohol, cafeína y comidas muy condimentadas.', 'Lávate bien las manos y cuida lo que comes y bebes.'],
    consulta: ['Dura más de 2 días a pesar de las recomendaciones.', 'Hay sangre o moco en las heces, o fiebre.', 'Notas deshidratación: mucha sed, orina muy oscura o escasa, mareo o debilidad.'],
  },
  {
    id: 'apetito', nombre: 'Poco apetito',
    explica: 'El medicamento reduce el hambre, es un efecto esperado. El riesgo es comer muy poco y perder fuerza o masa muscular.',
    hacer: ['Come a tus horas aunque no tengas hambre, en porciones pequeñas.', 'Prioriza la proteína (huevo, pollo, pescado, lácteos, legumbres) en cada comida.', 'Toma líquidos entre comidas, no en gran cantidad con ellas.', 'Mantén tu actividad física según tu plan.'],
    consulta: ['No logras comer ni tomar líquidos durante un día completo.', 'Te sientes muy débil, sin energía o con mareos.', 'Bajas de peso muy rápido sin proponértelo.'],
  },
  { id: 'otros', nombre: 'Otros', libre: true }, // el paciente escribe lo que siente; la médica lo revisa
];

const byId = Object.fromEntries(SINT.map(s => [s.id, s]));
module.exports = { SINT, byId, GENERAL, URGENCIAS, APROBADA };
