// Original del autor. Los saltos dobles separan párrafos, nunca páginas.
export const manuscrito = `# HISTORIA DEL MONSTRUO

*«Todo monstruo fue alguna vez algo distinto.»*

## CAPÍTULO I — El bosque olvidado

Mucho antes de que los caminos desaparecieran y la oscuridad reclamara estas tierras, existía un pequeño pueblo rodeado por un bosque aparentemente interminable.

Sus habitantes vivían de la madera, la caza y los frutos que recogían entre los árboles. Temían a la noche, pero respetaban cuanto habitaba en ella.

Los ancianos hablaban de una presencia anterior al propio bosque. Algo que dormía bajo sus raíces y cuyo nombre jamás debía pronunciarse.

Durante generaciones, aquellas advertencias fueron consideradas simples supersticiones.

Ojalá hubieran seguido siéndolo.

## CAPÍTULO II — El guardián

Entre los habitantes del pueblo vivía un hombre llamado Aldren, encargado de proteger a quienes se aventuraban en el bosque.

Vestía una capucha oscura y una bufanda carmesí que había pertenecido a su familia. Conocía cada sendero, cada refugio y cada rincón de aquellas tierras.

Cuando alguien desaparecía, Aldren salía a buscarlo. Cuando las criaturas se acercaban al pueblo, él permanecía vigilante hasta el amanecer.

Nunca pidió recompensa alguna.

Los niños lo llamaban el guardián. Los adultos confiaban en él más que en sus propias plegarias.

Ninguno imaginaba que algún día serían ellos quienes lo conducirían hacia la oscuridad.

## CAPÍTULO III — La enfermedad

Todo comenzó con la desaparición de los animales.

Después, los árboles comenzaron a marchitarse y una extraña sustancia oscura brotó de sus raíces. Los enfermos despertaban durante la noche pronunciando palabras que jamás habían aprendido.

Aldren se adentró en el bosque buscando respuestas. Allí descubrió un antiguo tótem, rodeado de piedras cubiertas por inscripciones.

Entre aquellos símbolos se repetía una palabra.

**MERGO.**

No era el nombre de un hombre ni de una criatura conocida.

Era el nombre que los antiguos habían dado a aquello que permanecía dormido bajo el bosque.

Y ahora estaba despertando.

## CAPÍTULO IV — El sacrificio

Desesperados por detener la enfermedad, los ancianos interpretaron las inscripciones del tótem.

La oscuridad exigía un huésped. Alguien capaz de soportar su presencia y mantenerla alejada del resto del pueblo.

Eligieron a Aldren.

Lo engañaron, asegurándole que habían encontrado una cura. Cuando llegó al santuario, lo encadenaron frente al tótem y comenzaron el ritual.

El guardián suplicó que lo liberaran.

Nadie respondió.

La campana del pueblo resonó entre los árboles. El suelo se abrió bajo sus pies y una oscuridad imposible lo envolvió.

Cuando las cadenas cayeron, Aldren había desaparecido.

Al amanecer, la enfermedad había cesado.

El pueblo celebró su salvación.

## CAPÍTULO V — [PÁGINA QUEMADA]

*…despertó en un lugar…*

*…no existía el cielo…*

*…cada poder tenía un precio…*

*…olvidó su propio nombre…*

*…la salida nunca fue una salida…*

## CAPÍTULO VI — Aquello que regresó

Transcurrieron cuarenta noches desde el sacrificio.

Una madrugada, una figura apareció en los límites del pueblo. Llevaba una capucha oscura y una vieja bufanda carmesí.

Pero su rostro había sido sustituido por una calavera. De su cabeza emergían astas retorcidas y sus ojos ardían con una luz rojiza.

Una mujer reconoció la bufanda y pronunció el nombre de Aldren.

La criatura se detuvo.

Durante un instante pareció comprenderla. Extendió una de sus manos esqueléticas, como si todavía recordara quién había sido.

Cuando la mujer lo tocó, cayó al suelo.

La oscuridad comenzó a extenderse por su cuerpo.

Aquella noche comprendimos nuestro error.

No habíamos destruido la enfermedad.

Le habíamos dado un cuerpo.

## CAPÍTULO VII — La infección

La maldición se propagó rápidamente entre los habitantes.

Quienes eran alcanzados por la criatura perdían poco a poco sus recuerdos, su voluntad y su apariencia humana.

Sus cuerpos comenzaban a adoptar los rasgos del guardián condenado. Después se levantaban y perseguían a quienes todavía conservaban su humanidad.

Cada nuevo infectado fortalecía la presencia de Mergo.

Los pocos que intentaron escapar descubrieron que los caminos habían cambiado. Los senderos regresaban al mismo lugar y las construcciones aparecían donde antes solo había árboles.

El bosque ya no obedecía las leyes de nuestro mundo.

Con el paso del tiempo, otros lugares comenzaron a desaparecer, arrastrados hacia el mismo territorio maldito.

Y la cacería nunca terminó.

## CAPÍTULO VIII — La cacería eterna

Todavía existen vestigios del antiguo ritual.

El sonido de la campana perturba a la criatura, como si despertara un recuerdo enterrado en lo más profundo de su existencia.

El tótem, por el contrario, alimenta la oscuridad que la mantiene con vida.

Algunos creemos que Aldren continúa atrapado dentro de Mergo. Que observa, impotente, cada atrocidad cometida por aquello que utiliza su cuerpo.

Otros aseguran que hace mucho tiempo que dejó de existir.

Solo sé que, en ocasiones, cuando la criatura escucha la campana, permanece inmóvil.

Y durante ese breve instante, sus ojos parecen transmitir algo distinto al odio.

Quizá dolor.

Quizá arrepentimiento.

Quizá una súplica.

Si alguna vez consigues escapar del bosque, no regreses.

Y si encuentras al guardián entre los árboles, recuerda que no siempre fue un monstruo.

**Nosotros lo convertimos en uno.**

---

*Que estas páginas sobrevivan a quienes las escribieron.*

*Que nadie vuelva a cometer nuestro error.*

**FIN**`;

const laminas=[
  ['aldea','El pueblo y sus tejados entre los pinos'],
  ['guardian','Aldren con la capucha y la bufanda carmesí'],
  ['totem','El tótem rodeado de piedras y raíces oscuras'],
  ['cadena','Cadenas vacías bajo la campana del santuario'],
  ['ceniza','Papel carbonizado y restos de tinta'],
  ['regreso','La calavera bajo la capucha y la bufanda de Aldren'],
  ['contagio','Siluetas que adquieren astas entre las sombras'],
  ['campana','Una campana de bronce entre ramas de asta']
];
const [portada,...partes]=manuscrito.split(/^## /m);
export const epigrafe=portada.trim().split('\n').pop().slice(1,-1);
export const capitulos=partes.map((parte,i)=>{
  const [nombre,...texto]=parte.trim().split('\n\n');
  const [numero,titulo]=nombre.split(' — ');
  const [ilustracion,descripcion]=laminas[i];
  return {numero,titulo,texto,ilustracion,descripcion,quemado:ilustracion==='ceniza'};
});
