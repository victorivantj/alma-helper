// ==UserScript==
// @name         ALMA Helper (TrakCare)
// @namespace    https://github.com/victorivantj/alma-helper
// @version      0.21.2
// @description  [BETA, en desarrollo] Atajos y mejoras para ALMA/TrakCare: evolucionar, notas por profesión, indicaciones frecuentes y medicamentos resaltados.
// @author       Victor Tapia
// @homepageURL  https://victorivantj.github.io/alma-helper/
// @updateURL    https://victorivantj.github.io/alma-helper/alma-helper.user.js
// @downloadURL  https://victorivantj.github.io/alma-helper/alma-helper.user.js
// @match        https://alma.trakcare.cl/sscq/*
// @match        https://almatrain.trakcare.cl/sscqtrain/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const VERSION = '0.21.2';
  const PAGINA_WEB = 'https://victorivantj.github.io/alma-helper/';
  // Aviso de novedades al entrar a ALMA. Se muestra solo si `version` es la instalada
  // (al subir la versión, cambiar o borrar el aviso) y al perfil indicado (sin perfil:
  // todos). Reglas en mostrarNovedades(). `html`: texto propio, no datos de ALMA.
  const NOVEDADES = {
    version: '0.21.2',
    perfil: 'medico',
    html: 'Ahora puedes solicitar <b>ecocardiograma</b> y <b>coronariografía</b> con el botón <b>🫀 Procedim.</b> de cada cama o desde el panel ⚡. El script llena el formulario de ALMA; tú eliges el diagnóstico, escribes los fundamentos y guardas.',
  };

  // ---------------------------------------------------------------------------
  // Configuración
  // ---------------------------------------------------------------------------
  const CONFIG = {
    // Filtros de notas por profesión (Registro Clínico → Búsqueda → Tipo de Profesional).
    //   texto: lo que se escribe en el lookup; tipos: nombres exactos a seleccionar.
    notas: {
      medicas: { titulo: 'Notas médicas', texto: 'Médico', tipos: ['Médico', 'Médico Cirujano', 'Médico Becado'] },
      enfermeria: { titulo: 'Notas de enfermería', texto: 'Enfermera', tipos: ['Enfermera (o)'] },
      kinesiologia: { titulo: 'Notas de kinesiología', texto: 'Kinesi', tipos: ['Kinesiólogo (a)'] },
      tens: { titulo: 'Notas TENS', texto: 'Técnico', tipos: ['Técnico Nivel Superior', 'Técnico Paramédico'] },
      fono: { titulo: 'Notas de fonoaudiología', texto: 'Fono', tipos: ['Fonoaudiólogo (a)'] },
      terapiaOcupacional: { titulo: 'Notas de terapia ocupacional', texto: 'Terapeuta', tipos: ['Terapeuta Ocupacional'] },
      // "1. Atención Médico Interconsultor": el filtro "Tipo de Entrada" de ALMA no ofrece ese
      // tipo, así que se busca con la palabra clave (en todas las notas, sin filtro de
      // profesión) y, por si aparece en el texto de otra nota, se dejan solo las de ese tipo
      interconsultores: {
        titulo: 'Notas de interconsultores', tipos: [], palabraClave: 'interconsultor', tipoEntrada: /interconsultor/i,
      },
    },
    // Perfil según el "Grupo de Seguridad" del usuario (menú de su nombre, arriba a la
    // derecha). Si contiene "Médico" se muestran las funciones médicas (evolucionar,
    // barra de indicaciones…); si no, las de notas por profesión.
    perfilMedico: /m[e\u00e9]dico/i,
    // Grupos de enfermería, p. ej. "CLXX.IP.Enfermería Hospitalizado", "… Cuidados Críticos"
    perfilEnfermeria: /enfermer/i,
    // Resultados de "Búsqueda de Indicaciones" que se ocultan. Se compara sin tildes
    // ni mayúsculas contra el nombre del ítem (expresiones regulares).
    // Cuidado con raíces muy cortas: p. ej. "pedia" también calza con "ortopedia".
    ocultarEnBusquedaIndicaciones: [
      // Ambulatorio / no hospitalizado
      /^consulta/,             // consultas de especialidad / abreviadas
      /teleconsulta/,
      /telerehabilitaci/,
      /ambulatori/,
      /domicili/,              // atenciones y visitas domiciliarias
      /hodom/,                 // hospitalización domiciliaria
      /^dia cama/,             // ítems administrativos de día cama
      // Rehabilitación / educación no indicada por el médico de UPC
      /ortesis/,               // órtesis y su confección/prueba/moldes
      /^educacion/,
      /^ejercicios/,
      /^evaluacion kinesiologica:/,
      /grupal|de grupo/,       // sesiones/educación/psicoterapia grupal
      /masoterapia|yogaterapia|acupuntura/,
      /audifono/,
      /ciclo vital/,
      /psicoterapia|psicodiagnostico/,
      /medicina integrativa/,
      /controles? de salud/,   // controles de salud ciclo vital, control de salud niño
      /evaluacion (de la voz|del habla|del lenguaje)|rehabilitacion del habla|organo fono ?articulatorio/,
      /protesis (mamaria|ocular)|sosten para protesis/,
      /fototerapia|fotodinamica|laserterapia|ondas mecanicas/,
      /ovulacion|fisurado|proetz|psicomotri/,
      /programa de rehabilitacion|\bgrupo\b/,          // programas grupales mensuales
      /invalidez|medico-legal|identidad (de )?genero/, // trámites médico-legales/administrativos
      /rehabilitacion educacional|actividades recreativas/,
      /sala de estimulacion|test del sudor|amniotico/, // pediatría/obstetricia
      /vacuna bcg|\bbcg\b|papiloma/,                   // vacunas de otra edad
      /dermatoscopia|lente optico|reconstruccion mamaria/,
      // Obstetricia / ginecología
      /gine/,                  // ginecología, gineco-obstetricia
      /obstetric/,
      /\(matrona\)/,
      /\bfetal/,               // materno fetal, RM fetal, monitoreo fetal
      /\bparto\b/,             // trabajo de parto, sala de parto
      /lactan/,                // lactancia materna, régimen lactante
      // Pediatría / neonatología
      /pediatr/,               // pediatría, pediátrico (no usar "pedia": ortopedia)
      /odontopediatr|odontolog/,
      /neonat/,
      /infantil/,
      /adolescen/,
      /\bninos?\b/,            // niño(s)
      /sala cuna|incubadora/,
      /escolar/,               // régimen escolar
      /para padres/,
    ],
    // Evolucionar: tipo de entrada a crear (columna "Nuevo") y tipo de entrada
    // previa desde la que se copia el texto (la más reciente de un día anterior).
    // Sirve para cualquier unidad: "2. Evolución Cuidados Críticos Adultos", "2. Evolución
    // Medicina Interna", "Evolución Médica"… (el número inicial es opcional)
    tipoEntradaEvolucion: /^(\d+\.\s*)?evoluci/i,
    tipoEvolucionACopiar: /evoluci|ingreso/i,  // "Evolución Medicina Interna", "Ingreso Cuidados Críticos…"
    profesionalACopiar: /\(M\u00e9dico/,       // "(Médico Cirujano)", "(Médico Becado)", "(Médico)"
    // Si hay varias notas (p. ej. nota nocturna y evolución, en la misma entrada o en
    // entradas distintas), se pregunta cuál copiar entre las más recientes de otros médicos
    evolucionesAOfrecer: 4,
    // Acción que abre el editor: "Notas de Evolución" (o variantes como "Notas de Evolución
    // Médica"); si no existe, cualquier acción que mencione "Evolución"
    accionNotasEvolucion: /^notas de evoluci/i,
    accionNotasEvolucionRespaldo: /evoluci/i,
    accionCuidadosEnfermeria: /^cuidados de enfermer/i, // acción de la entrada (perfil enfermería)
    // "📝 Evolución enf" (perfil enfermería): abre tu Evolución de Enfermería de hoy y pega
    // la plantilla (no copia evoluciones anteriores). tipoACopiar/profesional: filtro de notas.
    evolucionEnfermeria: {
      tipoEntrada: /^(\d+\.\s*)?evoluci[o\u00f3]n enfermer/i, // "2. Evolución Enfermería Adultos"
      tipoACopiar: /evoluci|ingreso/i,
      profesional: /\(Enfermer/,                                 // "(Enfermera (o))"
    },
    // Plantilla de la evolución de enfermería ('' = línea en blanco)
    plantillaEvolucionEnfermeria: [
      'ESTADO DEL PACIENTE: ', '',
      'IDENTIFICACIÓN DE NECESIDADES: ', '',
      'DELIRIUM/SEGURIDAD: ', '',
      'PLAN Y PENDIENTES: ', '',
      'OBJETIVOS DEL DIA: ',
    ],
    // Indicaciones frecuentes: un menú desplegable por grupo (nombres exactos de ALMA).
    // Se busca por el nombre completo; un clic solo AGREGA a la lista de pendientes.
    indicacionesRapidas: [
      { titulo: 'Reposo', opciones: ['REPOSO ABSOLUTO', 'REPOSO RELATIVO'] },
      // Régimen: en ALMA cada combinación es un ítem distinto; se agrupan en el menú.
      { titulo: 'Régimen', grupos: [
        { grupo: 'Normal', opciones: [
          'REGIMEN CERO', 'REGIMEN HIDRICO', 'REGIMEN LIQUIDO', 'REGIMEN PAPILLA', 'REGIMEN BLANDO',
          'REGIMEN BLANDO LIVIANO', 'REGIMEN LIVIANO', 'REGIMEN COMUN',
        ] },
        { grupo: 'Hiposódico', opciones: [
          'REGIMEN HIPOSODICO', 'REGIMEN LIVIANO HIPOSODICO', 'REGIMEN BLANDO LIVIANO HIPOSODICO',
          'REGIMEN PAPILLA HIPOSODICA', 'REGIMEN HIPOCALORICO HIPOSODICO', 'REGIMEN SIN SAL',
          'REGIMEN BLANDO LIVIANO SIN SAL + 2G SAL',
        ] },
        { grupo: 'Diabético', opciones: [
          'REGIMEN DIABETICO', 'REGIMEN DIABETICO LIVIANO', 'REGIMEN PAPILLA DIABETICO',
          'REGIMEN DIABETICO HIPERPROTEICO', 'REGIMEN DIABETICO HIPOPROTEICO',
        ] },
        { grupo: 'Hiposódico + diabético', opciones: ['REGIMEN HIPOGLUCIDICO S/SAL'] },
        { grupo: 'Otros', opciones: [
          'REGIMEN HIPERCALORICO- HIPERPROTEICO', 'REGIMEN HIPOPROTEICO', 'REGIMEN RENAL',
          'REGIMEN BLANDO LIVIANO BAJO EN FOSFORO Y BAJO EN POTASIO',
        ] },
      ] },
    ],
    // Botón "🧪 Lab 6 AM": hora a la que se programan los exámenes (si ya pasó hoy, mañana)
    horaExamenes: 6,
    // Botón "⏰ Receta 8 AM" (reposo, régimen y fármacos): las 08:00 del día; antes de las 06:00,
    // las 08:00 del día anterior (la receta del turno que sigue en curso)
    horaIndicaciones: 8,
    // ⚙️ Programar (Cuidados de Enfermería, bajo cada ítem por guardar): prioridad, frecuencia
    // (nombre en ALMA), duración "Por N Día(s)" y horas del Modelo Dosificación
    programarCuidados: {
      prioridad: 'Normal',
      dias: [1, 2, 3, 4, 5], // con inicio 08:00, ALMA deja la Fecha Fin a las 07:59 del último día
      unidadDias: 'Día(s)',
      opciones: [
        { titulo: '1 al día (06)', frecuencia: '1 AL DIA', horas: ['06:00'] },
        { titulo: 'Cada 12 h (18 y 06)', frecuencia: 'CADA 12 HORAS', horas: ['18:00', '06:00'] },
        { titulo: 'Cada 12 h (10 y 22)', frecuencia: 'CADA 12 HORAS', horas: ['10:00', '22:00'] },
        { titulo: 'Cada 8 h (14, 22 y 06)', frecuencia: 'CADA 8 HORAS', horas: ['14:00', '22:00', '06:00'] },
        { titulo: 'Cada 6 h (12, 18, 24 y 06)', frecuencia: 'CADA 6 HORAS', horas: ['12:00', '18:00', '00:00', '06:00'] },
        { titulo: 'Cada 4 h', frecuencia: 'CADA 4 HORAS', horas: ['08:00', '12:00', '16:00', '20:00', '00:00', '04:00'] },
        { titulo: 'Cada 2 h', frecuencia: 'CADA 2 HORAS',
          horas: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '00:00', '02:00', '04:00', '06:00'] },
      ],
    },
    corteIndicaciones: 6,
    // Mínimo entre dos búsquedas seguidas al agregar varios ítems (p. ej. IgA, IgG e IgM)
    pausaBusquedaIndicMs: 1500,
    // Ventana "Fármacos vigentes": nombres que se acortan (inicio del nombre, en mayúsculas)
    nombresFarmacos: [
      ['INSULINA HM ACCION INTERMEDIA-PROTAMINA', 'INSULINA NPH'],
      ['POLIETILENGLICOL', 'PEG'],
    ],
    // Ventana "Fármacos vigentes": sección de la portada del RCE (identificadores internos)
    farmacosVigentes: { chartBookId: '167', chart: '442', item: '9', vigenciaMin: 30 },
    // Ventana "Interconsultas": Evaluación Especialista - Atención Actual (identificadores internos)
    interconsultas: { chartBookId: '167', chartId: 'AkRWoAZB8E7cc90O5rGSNg', chart: '469', item: '0' },
    // Signos vitales sin abrir la pantalla (Parámetros Clínicos → Signos Vitales (v)):
    // identificadores internos de esa pantalla en ALMA (iguales entre sesiones).
    signosVitales: {
      chartBookId: '167',
      chartId: 'wZgJ17zHeXMe7_79KnTXFg',
      chart: '1061',
      vigenciaMin: 30, // no se vuelven a pedir si se consultaron hace menos
      mapaMin: 15,     // números internos de las camas: se reutilizan (validando el nombre)
      // Aviso si el último control completo es más antiguo que esto (minutos), según el
      // nivel de la cama: tipo de cama del mapa ("Cama Critica - UCI" / "Cama Crítica - UTI")
      // o, si no se conoce, el nombre de la unidad. Las salas no tienen aviso.
      atrasoMin: { uci: 120, uti: 240 },
      // Nombre sin tildes, minúsculas. Se revisa UTI primero (UTIP, intermedios).
      nivelUti: /\b(uti|utip)\b|intermedi/,
      nivelUci: /\b(uci|upc)\b|intensiv|critic/,
      nivelNinguno: /psiquiatr/,
    },
    // Menús de exámenes por grupo (uno por grupo, en la barra "Exámenes:"). Cada opción agrega
    // un ítem ({ titulo, buscar, nombre }) o varios ({ titulo, items: [...] }).
    //   buscar: texto que se escribe en "Búsqueda de Indicaciones" (¡distingue tildes!)
    //   nombre: nombre en ALMA (sin tildes ni mayúsculas: igual o el inicio del nombre)
    // Un clic solo AGREGA a la lista de pendientes; nunca guarda.
    examenesGrupos: [
      { titulo: 'Perfiles', items: [
        { titulo: 'Perfil bioquímico', buscar: 'perfil bioq', nombre: 'Perfil Bioquímico' },
        { titulo: 'Perfil hepático', buscar: 'perfil hep', nombre: 'Perfil Hepático' },
        { titulo: 'Perfil lipídico', buscar: 'perfil lip', nombre: 'Perfil lipídico' },
        { titulo: 'Perfil renal', buscar: 'perfil renal', nombre: 'PERFIL RENAL' },
        { titulo: 'PCR', buscar: 'Proteina C Reactiva', nombre: 'Proteina C Reactiva' },
      ] },
      { titulo: 'Cardiaco', items: [
        { titulo: 'Troponina', buscar: 'troponina', nombre: 'Troponina' },
        { titulo: 'CK total', buscar: 'creatinquinasa', nombre: 'Creatinquinasa CK - total' },
        { titulo: 'CK MB', buscar: 'creatinquinasa', nombre: 'Creatinquinasa CK - MB' },
        { titulo: 'NT-proBNP', buscar: 'probnp', nombre: 'NT- PROBNP' },
      ] },
      { titulo: 'Hemato', items: [
        { titulo: 'Hemograma', buscar: 'hemograma', nombre: 'Hemograma' },
        { titulo: 'VHS', buscar: 'vhs', nombre: 'Velocidad de eritrosedimentación' },
        { titulo: 'Cinética de hierro (cap. fijación + transferrina)', items: [
          { buscar: 'hierro,', nombre: 'CAPACIDAD FIJACIÓN DEL HIERRO' },
          { buscar: 'transferrina', nombre: 'Transferrina' },
        ] },
        { titulo: 'Ferritina', buscar: 'ferritina', nombre: 'FERRITINA' },
      ] },
      { titulo: 'Coagulación', items: [
        { titulo: 'TP/INR', buscar: 'protrombina', nombre: 'Tiempo de protrombina' },
        { titulo: 'TTPA', buscar: 'tromboplastina', nombre: 'Tromboplastina, tiempo parcial' },
        { titulo: 'Fibrinógeno', buscar: 'fibrinogeno', nombre: 'Fibrinogeno' },
        { titulo: 'Dímero-D', buscar: 'dímero', nombre: 'Dímero-D' },
      ] },
      { titulo: 'Endocrino', items: [
        { titulo: 'TSH', buscar: 'tsh', nombre: 'Tiroestimulante (TSH)' },
        { titulo: 'T4 libre', buscar: 'tiroxina', nombre: 'Tiroxina libre (T4L)' },
        { titulo: 'HbA1c', buscar: 'glicada', nombre: 'Hemoglobina glicada A1c' },
        { titulo: 'Cortisol', buscar: 'cortisol', nombre: 'CORTISOL' },
      ] },
      { titulo: 'Nefro/HE', items: [
        { titulo: 'Electrolitos', buscar: 'electrolitos', nombre: 'Electrolitos plasmáticos' },
        { titulo: 'Gases venosos', buscar: 'gases', nombre: 'GASES VENOSOS' },
        { titulo: 'Creatinina', buscar: 'creatinin', nombre: 'Creatinina, en sangre' },
        { titulo: 'BUN (urea)', buscar: 'urea', nombre: '(UREA) Nitrógeno ureico' },
        { titulo: 'Magnesio', buscar: 'magnesio', nombre: 'Magnesio' },
        { titulo: 'Fósforo', buscar: 'fosforo', nombre: 'Fosforo en sangre' },
        { titulo: 'Calcio', buscar: 'calcio', nombre: 'Calcio, en sangre' },
        { titulo: 'Calcio iónico', buscar: 'calcio', nombre: 'Calcio ionico' },
      ] },
      { titulo: 'UPC', items: [
        { titulo: 'Procalcitonina', buscar: 'procalcitonina', nombre: 'Procalcitonina' },
        { titulo: 'Gases arteriales (incluye lactato)', buscar: 'gases', nombre: 'Gases arteriales' },
      ] },
      { titulo: 'Hepático/páncreas', items: [
        { titulo: 'Amilasa', buscar: 'amilasa', nombre: 'Amilasa, en sangre' },
        { titulo: 'Lipasa', buscar: 'lipasa', nombre: 'Lipasa en sangre' },
        { titulo: 'Bilirrubina total y conjugada', buscar: 'bilirrubina', nombre: 'Bilirrubina total y conjugada' },
      ] },
      { titulo: 'Microbiológico', items: [
        { titulo: 'Hemocultivo periférico', buscar: 'hemocultivo', nombre: 'Hemocultivo periferico' },
        { titulo: 'Hemocultivo arrastre', buscar: 'hemocultivo', nombre: 'Hemocultivo arrastre' },
        { titulo: 'Baciloscopía expectoración', buscar: 'baciloscop', nombre: 'BACILOSCOPIA EN EXPECTORACIÓN' },
        { titulo: 'Cultivo aspirado traqueal', buscar: 'cultivo corriente', nombre: 'CULTIVO CORRIENTE/ASPIRADO TRAQUEAL' },
        { titulo: 'Cultivo líquido pleural', buscar: 'cultivo corriente/liquido p', nombre: 'CULTIVO CORRIENTE/LIQUIDO PLEURAL' },
        { titulo: 'Cultivo líquido peritoneal', buscar: 'cultivo corriente/liquido p', nombre: 'CULTIVO CORRIENTE/LIQUIDO PERITONEAL' },
        { titulo: 'Urocultivo (segundo chorro)', buscar: 'urocultivo', nombre: 'UROCULTIVO ORINA SEGUNDO CHORRO' },
        { titulo: 'Urocultivo (catéter permanente)', buscar: 'urocultivo', nombre: 'UROCULTIVO ORINA CATÉTER PERMANENTE' },
        { titulo: 'Urocultivo (sondeo)', buscar: 'urocultivo', nombre: 'UROCULTIVO ORINA POR SONDEO' },
        { titulo: 'CMV IgG e IgM', items: [
          { buscar: 'citomegalo', nombre: 'CITOMEGALOVIRUS (CMV) ANTICUERPOS IGG' },
          { buscar: 'citomegalo', nombre: 'CITOMEGALOVIRUS (CMV) ANTICUERPOS IGM' },
        ] },
        { titulo: 'Toma test rápido VIH', buscar: 'test rapido', nombre: 'Toma Test rapido VIH' },
        { titulo: 'VIH (anticuerpos y antígenos)', buscar: 'vih', nombre: 'VIH, anticuerpos y antígenos virales' },
        { titulo: 'Hepatitis B Ac. anti Ag. superficie', buscar: 'hepatitis b', nombre: 'HEPATITIS B. AC. ANTI AG. DE SUPERFICIE' },
      ] },
      { titulo: 'Autoinmune', items: [
        { titulo: 'ANA', buscar: 'antinuclear', nombre: 'ANTICUERPOS ANTINUCLEARES (ANA)' },
        { titulo: 'ENA (tamizaje)', buscar: 'ena ', nombre: '(ENA) Tamizaje de Anticuerpos' },
        { titulo: 'Factor reumatoideo', buscar: 'factor reum', nombre: 'Factor reumatoídeo' },
        { titulo: 'Anti-CCP', buscar: 'citrulin', nombre: '(anti-CCP' },
        { titulo: 'Anti-DNA', buscar: 'anti-dna', nombre: 'ANTICUERPOS ANTI-DNA' },
        { titulo: 'ANCA C y ANCA P', buscar: 'anca', nombre: 'ANCA C Y ANCA P' },
        { titulo: 'IgA, IgG e IgM', items: [
          { buscar: 'inmunoglobulina', nombre: 'Inmunoglobulina A' },
          { buscar: 'inmunoglobulina', nombre: 'Inmunoglobulina G' },
          { buscar: 'inmunoglobulina', nombre: 'INMUNOGLOBULINA M' },
        ] },
      ] },
    ],
    // Menú "Hemoglucotest ▾" (barra "Indicaciones:"): TP = técnico paramédico, EU = enfermera
    hemoglucotest: [
      { grupo: 'Por TENS (TP)', items: [
        ['Ahora', 'AHORA'], ['Cada 1 h', 'CADA 1 HORA'], ['Cada 2 h', 'CADA 2 HORAS'],
        ['Cada 4 h', 'CADA 4 HORAS'], ['Cada 6 h', 'CADA 6 HORAS'], ['Cada 12 h', 'CADA 12 HORAS'],
      ].map(([titulo, f]) => ({ titulo, buscar: 'hemoglucotest tp/', nombre: `Control de Hemoglucotest TP/${f}` })) },
      { grupo: 'Por enfermera (EU)', items: [['Ahora', 'ahora'], ['Cada 1 h', '1 hora'], ['Cada 6 h', '6 horas']]
        .map(([titulo, f]) => ({ titulo, buscar: 'toma hgt', nombre: `Toma HGT por EU/${f}` })) },
      { grupo: 'Sin especificar', items: [
        { titulo: 'Control de hemoglucotest', buscar: 'control de hemoglucotest', nombre: 'CONTROL DE HEMOGLUCOTEST' },
        ...[['Ahora', 'AHORA'], ['Cada 1 h', 'CADA 1 HORA'], ['Cada 2 h', 'CADA 2 HORAS']]
          .map(([titulo, f]) => ({ titulo, buscar: 'control de hemoglucotest', nombre: `Control de Hemoglucotest/${f}` })),
      ] },
    ],
    // Fármacos: menú "Fármacos ▾" agrupado. `producto` es la presentación exacta en ALMA
    // (columna 2 del buscador). Se agregan con los valores por defecto de ALMA (1 unidad,
    // UNA VEZ, por 1 día): ajustar dosis/frecuencia en la lista antes de guardar.
    farmacos: [
      { grupo: 'Antiagregantes', items: [
        { titulo: 'AAS 100 mg', buscar: 'acido acetil', producto: 'ACIDO ACETILSALICILICO COMPRIMIDO 100 MG' },
        { titulo: 'Clopidogrel 75 mg', buscar: 'clopidogrel', producto: 'CLOPIDOGREL COMPRIMIDO RECUBIERTO 75 MG' },
      ] },
      { grupo: 'Estatinas', items: [
        { titulo: 'Atorvastatina 20 mg', buscar: 'atorvastatina', producto: 'ATORVASTATINA COMPRIMIDO 20 MG' },
      ] },
      { grupo: 'Betabloqueadores', items: [
        { titulo: 'Bisoprolol 2,5 mg', buscar: 'bisoprolol', producto: 'BISOPROLOL FUMARATO CM RECUBIERTOS 2,5 MG' },
        { titulo: 'Carvedilol 6,25 mg', buscar: 'carvedilol', producto: 'CARVEDILOL 6.25 MG X COMP' },
      ] },
      { grupo: 'Anticoagulación', items: [
        { titulo: 'Enoxaparina 40 mg', buscar: 'enoxaparina', producto: 'ENOXAPARINA JERINGE PRE-LLENADA 40 MG/0.4 ML' },
        { titulo: 'Enoxaparina 60 mg', buscar: 'enoxaparina', producto: 'ENOXAPARINA JERINGA PRE-LLENADA 60 MG/0.6 ML' },
        { titulo: 'Enoxaparina 80 mg', buscar: 'enoxaparina', producto: 'ENOXAPARINA JERINGA PRE-LLENADA 80 MG/0.8 ML' },
        // `via`: para ítems sin "+" directo, la vía a elegir en el submenú (texto exacto)
        { titulo: 'Heparina 25.000 UI + SF 250 (BIC)', buscar: 'heparina',
          nombre: 'HEPARINA 25.000 UI + S. FISIOLOGICA 0,9% VT 250 ML - BSFP', via: 'INTRAVENOSA - Infusi\u00f3n Continua' },
      ] },
      { grupo: 'Analgesia', items: [
        { titulo: 'Paracetamol 500 mg', buscar: 'paracetamol', producto: 'PARACETAMOL COMPRIMIDO 500 MG' },
      ] },
    ],
    // 🫀 Procedimientos (solo médicos): cada uno abre su formulario de ALMA, llena lo fijo y
    // muestra una ventana con lo que decide el médico. Nunca guarda.
    //   formulario: 'ambulatorio' (••• → Solicitudes Clínicas → Sol. Proc. Amb → Nuevo)
    //               o 'pabellon' (••• → Solicitud Pabellón)
    //   Cada campo fijo: { buscar (lo que se escribe en el buscador de ALMA), nombre (texto
    //   exacto de la fila, sin distinguir tildes ni mayúsculas) }.
    //   diagnosticos: los frecuentes, por código CIE-10 (el nombre es solo para la ventana).
    procedimientos: [
      { titulo: 'Ecocardiograma', icono: '🫀', tecla: 'e', formulario: 'ambulatorio',
        especialidad: { buscar: 'ecocard', nombre: 'Sala de Ecocardiografía Hospitalizado HSJD' },
        prestacion: { buscar: 'ecocardiograma', nombre: 'Ecocardiograma bidimensional doppler color' },
        prioridades: ['P1', 'P2', 'P3'], prioridad: 'P2',
        // Aviso si ya hay una solicitud de esta especialidad que no esté egresada
        yaSolicitado: 'ecocardiograf',
        fundamentosObligatorio: true,
        // Definida con el usuario (2026-12-10); códigos comprobados en el CIE-10 de ALMA
        diagnosticos: [
          { codigo: 'I50.9', nombre: 'Insuficiencia cardíaca' },
          { codigo: 'I21.3', nombre: 'IAM transmural' },
          { codigo: 'I21.4', nombre: 'IAM subendocárdico (IAM sin SDST)' },
          { codigo: 'I21.9', nombre: 'IAM, sin otra especificación' },
          { codigo: 'I35.0', nombre: 'Estenosis aórtica' },
          { codigo: 'I34.0', nombre: 'Insuficiencia mitral' },
          { codigo: 'I42.0', nombre: 'Miocardiopatía dilatada' },
          { codigo: 'I48.9', nombre: 'Fibrilación auricular' },
          { codigo: 'I26.9', nombre: 'Embolia pulmonar' },
          { codigo: 'I33.0', nombre: 'Endocarditis infecciosa' },
          { codigo: 'I31.3', nombre: 'Derrame pericárdico' },
          { codigo: 'R57.0', nombre: 'Shock cardiogénico' },
          { codigo: 'I63.9', nombre: 'Infarto cerebral (fuente embólica)' },
        ] },
      { titulo: 'Coronariografía', icono: '🫀', tecla: 'c', formulario: 'pabellon',
        area: { buscar: 'hemodinamia', nombre: 'SALA DE PROCEDIMIENTOS DE HEMODINAMIA Y ELECTROFISIOLOGIA' },
        prioridades: ['Mediata', 'Inmediata'], prioridad: 'Mediata',
        // Hemodinamistas, en el orden de ALMA; el primero queda por defecto. ALMA lista a cada
        // uno una vez por especialidad: se elige la fila de `especialidad`.
        cirujanos: [
          { nombre: 'MARIN TORCAT', buscar: 'MARIN TORCAT', corto: 'Dr. Marín' },
          { nombre: 'FLEMING MEZA', buscar: 'FLEMING MEZA', corto: 'Dr. Fleming' },
          { nombre: 'DORON ROTHLEDER', buscar: 'DORON ROTHLEDER', corto: 'Dr. Doron' },
          { nombre: 'LARA BOADA', buscar: 'LARA BOADA', corto: 'Dr. Lara' },
        ],
        especialidadCirujano: 'Cardiologia',
        procedimiento: { buscar: '1701019', codigo: '1701019' }, // cinecoronariografía derecha y/o izquierda
        tiempoMin: '45',
        sitio: { buscar: 'coraz', nombre: 'Corazón' },
        fundamentosObligatorio: false,
        // Definida con el usuario (2026-12-10); códigos comprobados en el CIE-10 de ALMA
        diagnosticos: [
          { codigo: 'I21.0', nombre: 'IAM transmural de pared anterior' },
          { codigo: 'I21.1', nombre: 'IAM transmural de pared inferior' },
          { codigo: 'I21.3', nombre: 'IAM transmural' },
          { codigo: 'I21.4', nombre: 'IAM subendocárdico (IAM sin SDST)' },
          { codigo: 'I21.9', nombre: 'IAM, sin otra especificación' },
          { codigo: 'I20.0', nombre: 'Angina inestable' },
          { codigo: 'I20.9', nombre: 'Angina de pecho' },
          { codigo: 'I25.1', nombre: 'Enfermedad cardíaca aterosclerótica' },
          { codigo: 'I25.5', nombre: 'Miocardiopatía isquémica' },
          { codigo: 'I50.9', nombre: 'Insuficiencia cardíaca (estudio etiológico)' },
          { codigo: 'I35.0', nombre: 'Estenosis aórtica (estudio prequirúrgico)' },
          { codigo: 'I46.0', nombre: 'Paro cardíaco con resucitación exitosa' },
          { codigo: 'I47.2', nombre: 'Taquicardia ventricular' },
        ] },
    ],
    atajos: {
      notasMedicas: { alt: true, key: 'n' },
      notasInterconsultores: { alt: true, key: '4' },
      notasEnfermeria: { alt: true, key: '1' },
      notasKinesiologia: { alt: true, key: '2' },
      notasTens: { alt: true, key: '3' },
      notasOtros: { alt: true, key: '2' },
      cuidadosEnf: { alt: true, key: 'i' },
      evolucion: { alt: true, key: 'e' },
      cerrarEvolucion: { alt: true, key: 'b' },
      indicaciones: { alt: true, key: 'i' },
      medicamentos: { alt: true, key: 'm' },
      documentos: { alt: true, key: 'o' },
      interconsultas: { alt: true, key: 'c' },
      examenes: { alt: true, key: 'l' },
      signosVitales: { alt: true, key: 'v' },
      ocultarTerminados: { alt: true, key: 't' },
      togglePanel: { alt: true, key: 'a' },
    },
  };

  // ---------------------------------------------------------------------------
  // IDs / selectores de ALMA (TrakCare)
  // ---------------------------------------------------------------------------
  const SEL = {
    bed: 'div.floorplanBed',
    bedActionBtn: (bedId) => `#${bedId}-patient-header-actionButton`,
    bannerActionBtn: '#PAPerson_Banner-row-0-misc-actionButton',
    panelBusqueda: '#epr_UPR_Composite_0-item-FunctionsPanel-menu-system-find',
    findButton: '#MREncEntry_FindList_0-button-find1',
    tipoProfInput: '#MREncEntry_FindList_0-item-CareProviderTypeListbox',
    tipoProfPrefix: 'MREncEntry_FindList_0-item-CareProviderTypeListbox',
    opcionesBusquedaToggle: '#MREncEntry_FindList_0-section-0-toggle',
    panelRCE: '#epr_UPR_Composite_0-item-FunctionsPanel-menu-upr-chartbook',
    panelNuevo: '#epr_UPR_Composite_0-item-FunctionsPanel-menu-upr-entry-add',
    panelActual: '#epr_UPR_Composite_0-item-FunctionsPanel-menu-upr-entry-current',
    usuarioActual: '#tc_NavBar-misc-profileToggle', // nombre del usuario (respaldo)
    grupoSeguridad: '#tc_NavBar-profilePanel-securityGroup', // p. ej. "CLXX.IP.Médico Cuidados Críticos"
    episodioPaciente: '[id$="-item-BANNERPAADMADMNo"]', // N° de episodio del banner
    limpiarBusqueda: '#MREncEntry_FindList_0-button-ClearAllFields',
    fechaDesde: '#MREncEntry_FindList_0-item-DateFrom',
    fechaHasta: '#MREncEntry_FindList_0-item-DateTo',
    palabraClave: '#MREncEntry_FindList_0-item-EntrySearch',
    entradaExpandir: '[id$="-item-EntryComponent"]', // aria-expanded="true|false"
    entradaItems: 'tr[id^="MREncEntryItem_ListEncounter_"]',
    entradasProxima: '#MREncEntry_ListEncounter_0-misc-nextPage', // "Próximo >" (25 por página)
    // Lista de entradas (Búsqueda) y su contenido expandido
    entradaRow: 'tr[id^="MREncEntry_ListEncounter_0-row-"]',
    entradaTexto: '[id$="-item-TextRepresentation"]',
    entradaToggle: '[ng-click*="toggleNestedComponent"]',
    entradaCandado: '[id$="-item-lockUnlock-image"]', // md-svg-icon: system-unlock / system-lock
    notaHtml: '[id$="-item-HTMLTextRep-customItem"] > div.clsMREncEntryItemText > div.cssReset',
    // Columna "Nuevo": tipos de entrada y acciones
    tipoEntradaRow: 'tr[id^="MREncEntryType_List_0-row-"]',
    tipoEntradaNuevo: '[id$="-item-newEntry-link"]',
    accionLink: '[id^="MREncEntryActions_List_0-row-"][id$="-item-Desc-link"]',
    editorNotas: 'NOTNotesHTMLRichText', // instancia CKEditor
    chartMenuCaption: '[id^="tc_Chart-menu-"][id$="-caption"]',
    chartMenuSeleccionado: '.chartMenuItem.chartMenuSelected',
    chartSubSeleccionada: '.chartMenuSubItem.chartMenuSelected [id$="-caption"]',
    // Filas de las listas de indicaciones (Medicamentos - Atención Actual / Todas las Atenciones)
    ordenRow: 'tr[id^="OEOrdItem_ListEMR_"]',
    ordenTexto: '[id$="-item-TextRepresentation"]',
    ordenNombre: '[id$="-item-OrderName-link"]',
    ordenFecha: '[id$="-item-DateOrdered"]', // fecha y hora de solicitud
    ordenHora: '[id$="-item-TimeOrdered"]',
    ordenLinea: '[id$="-item-OrderLine-customItem"]', // dosis, vía y frecuencia
    ordenTabla: 'table[id^="tOEOrdItem_ListEMR_"]', // primera tabla de indicaciones
    ordenFarmacia: '[id$="-item-PharmacyStatus"]',
    // Resultados de "Búsqueda de Indicaciones"
    indicResultados: 'table[id^="tOEOrder_EntryPortal_ListLookup_"]',
    indicRow: 'tr[id^="OEOrder_EntryPortal_ListLookup_"][id*="-row-"]',
    indicNombre: '[id$="-item-desc1-customItem"]',
    indicBuscar: '#OEOrder_EntryPortal_Find_0-item-ItemSearch',
    indicAgregar: '[id$="-item-addItem-link"]',
    indicProducto: '[id$="-item-desc2-customItem"]', // fármacos: presentación exacta
    indicVias: '[id$="-item-drillSequential-link"]', // flecha › (elegir vía)
    pendienteRow: 'tr[id^="OEOrder_Entry_List_0-row-"]', // lista de indicaciones por guardar
    inicioFecha: '#OEOrder_Entry_0-item-OEORISttDat', // "Fecha de Inicio" para lo que se agregue
    inicioHora: '#OEOrder_Entry_0-item-OEORISttTim',
    // Detalles de un ítem (Entry.Details) y su Modelo Dosificación
    detalle: (campo) => `#OEOrder_RM_0-item-${campo}`,
    detalleGuardar: '#OEOrder_RM_0-button-Update',
    detalleDosis: '#OEOrder_RM_0-item-DoseModel-link',
    dosisHora: 'input[id^="OEOrder_DosingModelCycle_TabControl0_0-row-"][id$="-item-DoseTime"]',
    dosisActualizar: '#OEOrder_DosingModelCycle_TabControl0_0-button-update',
    // Imágenes y Documentos del Paciente: número de "Archivo Imagen" (abre "Detalles del
    // Documento") y, en esa página, "Ver documento" (muestra el PDF en el marco TRAK_main)
    docFila: 'tr[id^="MRPictures_ListEPR_"]',
    docLink: '[id$="-item-PIC_Path-link"]',
    docVer: '#MRPictures_Edit_0-item-ViewDocument-link',
    docMarco: 'TRAK_main',
    bannerNombre: '#PAPerson_Banner-row-0-item-BANNERName2',
    bedNombre: '[id$="-patient-dataHeader-0-dataItem-0"]', // nombre del paciente en la cama
    bedTipo: '[id$="-header-typeIcon"]', // ícono con title "Cama Critica - UCI" / "Cama Crítica - UTI"
    bannerUnidad: '#PAPerson_Banner-row-0-item-BANNERWARDDesc', // "UPC CORONARIA - HSJD"
    bannerCama: '[id^="PAPerson_Banner"][id$="-item-BANNERBEDCode"]', // igual al título de la cama en el mapa
    // 🫀 Procedimientos. Sol. Proc. Amb: lista de solicitudes del paciente y "Detalles de
    // Referencia" (Nuevo). Solicitud Pabellón: "Reserva Pabellón". Ids de campos: sufijos.
    procAmbNuevo: '#PAWaitingListInquiry_List_0-item-New-link',
    procAmbEspecialidadFila: '[id^="PAWaitingListInquiry_List_0-row-"][id$="-item-Department-link"]',
    procAmbCampo: (c) => `PAWaitingList_Edit_0-item-${c}`,
    procAmbGuardar: '#PAWaitingList_Edit_0-button-update1',
    pabellonCampo: (c) => `RBOperatingRoom_Edit_0-item-${c}`,
    pabellonGuardar: '#RBOperatingRoom_Edit_0-button-update1',
  };

  // Opciones del menú ••• del paciente (id = sufijo de tc_ActionMenu-menu-<id>)
  const MENU = {
    registroClinico: { id: 'CLXX.CF.EncRec', texto: 'Registro Clínico' },
    indicaciones: { id: 'CHILE.FDT.Order', texto: 'Indicaciones' },
    // padre: submenú que hay que desplegar antes (su flecha es <id del padre>-toggle)
    solProcAmb: { id: 'CLXX.OP.Sol.Proc.Ambulatorio', texto: 'Sol. Proc. Amb', padre: 'CLXX.WL.LE Menú Principal' },
    solPabellon: { id: 'CLXX.IP.Request', texto: 'Solicitud Pabellón' },
  };

  // ---------------------------------------------------------------------------
  // Utilidades
  // ---------------------------------------------------------------------------
  // Flujo en curso (ver run): uno a la vez. Al cancelarse (se agotó el tiempo), sus esperas
  // (sleep, waitFor) lanzan FlujoCancelado y el flujo deja de actuar sobre la página.
  let flujoActual = null; // { cancelado, pausar(), reanudar(), paciente }
  class FlujoCancelado extends Error {}
  const cortarSiCancelado = (f) => {
    if (f?.cancelado) throw new FlujoCancelado('la acción se canceló');
  };
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms)); // espera que no se corta
  const sleep = async (ms) => {
    const f = flujoActual;
    await pausa(ms);
    cortarSiCancelado(f);
  };

  function isVisible(el) {
    return !!el && el.getClientRects().length > 0;
  }

  async function waitFor(fn, { timeout = 8000, interval = 150 } = {}) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const v = typeof fn === 'string' ? document.querySelector(fn) : fn();
      if (v) return v;
      await sleep(interval);
    }
    return null;
  }

  function findByText(selector, text) {
    return [...document.querySelectorAll(selector)].find(
      (e) => isVisible(e) && e.textContent.trim() === text
    );
  }

  let toastTimer;
  function toast(msg, isError = false, ms = 3000) {
    let t = document.getElementById('almah-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'almah-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.toggle('almah-error', isError);
    t.classList.add('almah-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('almah-show'), ms);
  }

  // Evita ejecutar dos flujos a la vez (doble clic, atajo repetido)
  let busy = false;
  const TIEMPO_MAXIMO = 150000; // ms: si una acción se cuelga, se libera el script
  // ---------------------------------------------------------------------------
  // Medición de peticiones a ALMA (solo depuración: localStorage 'almah-debug' = '1')
  // ---------------------------------------------------------------------------
  // Cuenta cada petición al servidor de ALMA (no archivos estáticos) y la asigna a la acción
  // del script en curso; las de ALMA sin acción del script quedan aparte. Las direcciones se
  // guardan sin valores (salvo el nombre del componente o pantalla), nunca datos del paciente.
  // En la consola: almahMedicion() muestra el total por acción; almahMedicionReiniciar()
  // lo borra; almahEtiqueta('Notas a mano') etiqueta lo que hagas a mano, para comparar.
  const medicion = { activa: false, accion: null, registros: [], delScript: [] }; // delScript: URL pedidas por el script

  // El navegador guarda solo 250 recursos; lleno, deja de anotar (y de avisar a los
  // PerformanceObserver: 👁 Ver documento y esta medición). Se vacía al llenarse.
  try {
    performance.addEventListener('resourcetimingbufferfull', () => performance.clearResourceTimings());
    if (performance.getEntriesByType('resource').length >= 250) performance.clearResourceTimings();
  } catch (e) { /* navegador sin Resource Timing */ }
  try { medicion.activa = localStorage.getItem('almah-debug') === '1'; } catch (e) { /* sin storage */ }

  function rutaSegura(url) {
    const u = new URL(url, location.href);
    const claves = /^(TCOMPONENT|TCHART|TREQUESTTYPE|TFLOORPLAN|TLAYOUT|THASDATA|TCHARTITEM|TDATAONLYCALL|TUNLOCK|WARGC)$/;
    const q = [...u.searchParams.entries()].filter(([k]) => claves.test(k)).map(([k, v]) => `${k}=${v}`);
    return u.pathname.replace(/^\/sscq\/(csp\/)?/, '') + (q.length ? `?${q.join('&')}` : '');
  }

  const kb = (bytes) => Math.round(bytes / 102.4) / 10;
  // ¿La pidió el script (postRouter)? Cada URL anotada se usa una sola vez
  function tomarDelScript(url) {
    const i = medicion.delScript.findIndex((u) => url.endsWith(u));
    if (i < 0) return false;
    medicion.delScript.splice(i, 1);
    return true;
  }
  function resumenMedicion(registros) {
    const porRuta = {};
    registros.forEach((r) => {
      const k = `${r.quien}: ${r.ruta}`;
      porRuta[k] = porRuta[k] || { peticiones: 0, KB: 0 };
      porRuta[k].peticiones++;
      porRuta[k].KB = Math.round((porRuta[k].KB + r.kb) * 10) / 10;
    });
    return porRuta;
  }

  if (medicion.activa) {
    try {
      new PerformanceObserver((lista) => lista.getEntries().forEach((e) => {
        if (!e.name.startsWith(location.origin) || /\.(js|css|png|gif|svg|jpe?g|woff2?|ico)(\?|$)/.test(e.name)) return;
        medicion.registros.push({
          t: Date.now(), accion: medicion.accion || '(ALMA, sin acción del script)', ruta: rutaSegura(e.name),
          kb: kb(e.transferSize || 0), quien: tomarDelScript(e.name) ? 'script' : 'ALMA',
        });
      })).observe({ type: 'resource' });
    } catch (e) { /* sin PerformanceObserver */ }
    window.almahMedicion = () => {
      const porAccion = {};
      medicion.registros.forEach((r) => {
        porAccion[r.accion] = porAccion[r.accion] || { peticiones: 0, KB: 0, delScript: 0 };
        porAccion[r.accion].peticiones++;
        porAccion[r.accion].KB = Math.round((porAccion[r.accion].KB + r.kb) * 10) / 10;
        if (r.quien === 'script') porAccion[r.accion].delScript++;
      });
      console.table(porAccion);
      return porAccion;
    };
    window.almahMedicionDetalle = (accion) => {
      const t = resumenMedicion(medicion.registros.filter((r) => r.accion === accion));
      console.table(t);
      return t;
    };
    window.almahMedicionReiniciar = () => { medicion.registros = []; };
    window.almahEtiqueta = (nombre) => { medicion.accion = nombre || null; };
    console.info('[ALMA Helper] Medición de peticiones activa: almahMedicion(), almahMedicionDetalle(acción), almahEtiqueta(nombre)');
  }

  // Ejecuta fn atribuyéndole las peticiones que ocurran mientras dura (y 1,5 s después)
  async function medir(nombre, fn) {
    if (!medicion.activa) return fn();
    const previa = medicion.accion;
    medicion.accion = nombre;
    const desde = medicion.registros.length;
    try {
      return await fn();
    } finally {
      await pausa(1500);
      if (medicion.accion === nombre) medicion.accion = previa;
      const regs = medicion.registros.slice(desde).filter((r) => r.accion === nombre);
      const total = Math.round(regs.reduce((a, r) => a + r.kb, 0) * 10) / 10;
      console.groupCollapsed(`[ALMA Helper] ${nombre}: ${regs.length} peticiones · ${total} KB`);
      console.table(resumenMedicion(regs));
      console.groupEnd();
      toast(`📊 ${nombre}: ${regs.length} peticiones · ${total} KB`, false, 6000);
    }
  }

  // Paciente con que parte un flujo: el de la cama (botón del mapa: cama y nombre, que se
  // leen sin peticiones) o el de la ficha abierta (N° de episodio). null si no hay ninguno.
  function pacienteDeAccion(actionBtn) {
    const bed = actionBtn?.closest?.(SEL.bed);
    if (bed) {
      return {
        cama: bed.querySelector('[id$="-header-title"]')?.textContent.trim(),
        nombre: bed.querySelector(SEL.bedNombre)?.textContent.trim(),
      };
    }
    // Desde la ficha: N° de episodio y, para pantallas cuyo encabezado no lo muestra
    // (p. ej. Solicitud Pabellón abierta desde la ficha), nombre y cama
    const episodio = episodioActual();
    if (!episodio) return null;
    return {
      episodio,
      nombre: document.querySelector(SEL.bannerNombre)?.textContent.trim(),
      cama: document.querySelector(SEL.bannerCama)?.textContent.trim(),
    };
  }

  // Se llama justo antes de cada paso que escribe en ALMA (crear la entrada, pegar texto,
  // pulsar un candado, agregar o guardar un ítem): el flujo sigue vigente y la pantalla
  // muestra al mismo paciente con que partió. Si no, lanza un error y no se escribe nada.
  function comprobarPaciente() {
    const f = flujoActual;
    if (!f) return;
    cortarSiCancelado(f);
    const p = f.paciente;
    if (!p) return;
    const episodio = episodioActual();
    const nombre = document.querySelector(SEL.bannerNombre)?.textContent.trim();
    if (!episodio && !nombre) return; // pantalla sin encabezado de paciente: no hay con qué comparar
    if (episodio && p.episodio) {
      if (episodio === p.episodio) return;
    } else if (p.nombre) {
      // Sin N° de episodio en uno de los dos lados: nombre y, si ambos la muestran, cama
      const cama = document.querySelector(SEL.bannerCama)?.textContent.trim();
      if (nombre === p.nombre && (!cama || !p.cama || cama === p.cama)) {
        if (episodio) p.episodio = episodio; // desde aquí se compara por N° de episodio
        return;
      }
    }
    throw new Error('la pantalla ya no muestra al mismo paciente: no se escribió nada. Vuelve a intentarlo');
  }

  // Ejecuta un flujo, uno a la vez, con un tiempo máximo. El tiempo no corre mientras hay
  // un cuadro de elección abierto (preguntar lo pausa). Si se agota, el flujo se cancela:
  // sus esperas se cortan y el script sigue ocupado hasta que el flujo termina de verdad,
  // para que nunca haya dos actuando sobre la página.
  // `actionBtn`: botón ••• de la cama desde la que parte (mapa), para saber su paciente.
  async function run(name, fn, actionBtn) {
    if (busy) return;
    busy = true;
    const f = { cancelado: false, paciente: pacienteDeAccion(actionBtn) };
    flujoActual = f;
    let reloj;
    let restante = TIEMPO_MAXIMO;
    let desde = 0;
    let vencer;
    const limite = new Promise((_, rechazar) => {
      vencer = () => rechazar(new Error('se agotó el tiempo de espera; intente de nuevo'));
    });
    f.reanudar = () => {
      desde = Date.now();
      reloj = setTimeout(vencer, restante);
    };
    f.pausar = () => {
      clearTimeout(reloj);
      restante -= Date.now() - desde;
    };
    f.reanudar();
    const tarea = medir(name, fn);
    try {
      await Promise.race([tarea, limite]);
    } catch (e) {
      // FlujoCancelado: lo canceló el usuario en un cuadro, que ya avisó; no es un error
      if (!(e instanceof FlujoCancelado)) {
        console.error('[ALMA Helper]', name, e);
        toast(`${name}: ${e.message}`, true);
      }
    } finally {
      clearTimeout(reloj);
      f.cancelado = true;
      // Lo normal es que el flujo ya terminó o termine en su próxima espera; si quedó
      // detenido en algo que no se puede cortar, el script se libera igual a los 5 s
      await Promise.race([tarea.catch(() => {}), pausa(5000)]);
      flujoActual = null;
      busy = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Flujos
  // ---------------------------------------------------------------------------

  // Abre el menú ••• (de una cama del mapa, o del banner del paciente) y elige una opción
  async function abrirMenuPaciente(actionBtn, opcion) {
    actionBtn = actionBtn || document.querySelector(SEL.bannerActionBtn);
    if (!actionBtn) throw new Error('abra primero un paciente');
    actionBtn.click();
    if (opcion.padre) {
      const toggle = await waitFor(`[id="tc_ActionMenu-menu-${opcion.padre}-toggle"]`);
      if (!toggle) throw new Error(`no apareció el submenú de "${opcion.texto}"`);
      if (!isVisible(document.querySelector(`[id="tc_ActionMenu-menu-${opcion.id}"]`))) toggle.click();
    }
    const item = await waitFor(
      () =>
        document.querySelector(`[id="tc_ActionMenu-menu-${opcion.id}"]`) ||
        findByText('[id^="tc_ActionMenu-menu-"][id$="-label"]', opcion.texto)
    );
    if (!item) throw new Error(`no apareció "${opcion.texto}" en el menú`);
    item.click();
  }

  async function abrirRegistroClinico(actionBtn) {
    if (document.querySelector(SEL.panelBusqueda)) return; // ya estamos en Registro Clínico
    await abrirMenuPaciente(actionBtn, MENU.registroClinico);
    if (!(await waitFor(SEL.panelBusqueda, { timeout: 15000 })))
      throw new Error('no cargó Registro Clínico');
  }

  // Pantalla de Indicaciones (fármacos, reposo, régimen, evaluaciones, IC, exámenes)
  async function indicaciones(actionBtn) {
    if (location.hash.includes('OEOrder.EntryPortal')) return;
    await abrirMenuPaciente(actionBtn, MENU.indicaciones);
    if (!(await waitFor(() => location.hash.includes('OEOrder.EntryPortal'), { timeout: 15000 })))
      throw new Error('no cargó Indicaciones');
  }

  async function abrirBusqueda() {
    if (document.querySelector(SEL.findButton)) return;
    document.querySelector(SEL.panelBusqueda).click();
    if (!(await waitFor(SEL.findButton, { timeout: 10000 })))
      throw new Error('no cargó el panel Búsqueda');
  }

  function chipsTipoProf() {
    return [...document.querySelectorAll(`#${SEL.tipoProfPrefix}-chips md-chip`)].map((c) =>
      c.textContent.replace(/\s+/g, ' ').trim()
    );
  }

  // El lookup no busca mientras "Opciones de Búsqueda" está colapsado
  async function expandirOpcionesBusqueda() {
    const inp = document.querySelector(SEL.tipoProfInput);
    if (isVisible(inp)) return;
    document.querySelector(SEL.opcionesBusquedaToggle).click();
    if (!(await waitFor(() => isVisible(inp), { timeout: 3000 })))
      throw new Error('no se pudo abrir "Opciones de Búsqueda"');
  }

  // Quita chips de Tipo de Profesional que no son del filtro (p. ej. "M" autoseleccionado)
  async function quitarChipsAjenos(filtro) {
    for (let i = 0; i < 10; i++) {
      const chip = [...document.querySelectorAll(`#${SEL.tipoProfPrefix}-chips md-chip`)].find(
        (c) => !filtro.tipos.includes(c.textContent.replace(/\s+/g, ' ').trim())
      );
      if (!chip) return;
      const remove = chip.querySelector('button[id$="-remove"]');
      if (!remove) break;
      remove.click();
      await sleep(200);
    }
    throw new Error('no se pudieron quitar los filtros de Tipo de Profesional');
  }

  // Deja la Búsqueda sin filtros (tipos de profesional, fechas, palabra clave) y
  // vuelve a buscar, para revisar la lista completa del paciente.
  // Fechas o palabra clave escritas en la Búsqueda (pueden esconder registros)
  const hayFiltrosDeTexto = () => [SEL.fechaDesde, SEL.fechaHasta, SEL.palabraClave]
    .some((sel) => document.querySelector(sel)?.value?.trim());

  async function limpiarFiltrosBusqueda() {
    if (!chipsTipoProf().length && !hayFiltrosDeTexto()) return;
    ultimaBusqueda = null;
    toast('Quitando filtros de la Búsqueda…');
    document.querySelector(SEL.limpiarBusqueda)?.click();
    await waitFor(() => !chipsTipoProf().length, { timeout: 5000 });
    const primera = filasEntradas()[0];
    document.querySelector(SEL.findButton).click();
    await waitFor(() => filasEntradas()[0] !== primera, { timeout: 10000 });
    await sleep(800);
    if (!(await waitFor(() => filasEntradas().length, { timeout: 15000 })))
      throw new Error('no cargó la lista de registros');
  }

  // Escribe en el lookup y elige la fila "nombre". El lookup a veces ignora una
  // búsqueda hecha justo después de otra selección, así que se reintenta.
  async function agregarTipoProf(nombre, texto) {
    const inp = document.querySelector(SEL.tipoProfInput);
    for (let intento = 0; intento < 3; intento++) {
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(300);
      inp.focus();
      inp.value = texto;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      const row = await waitFor(
        () =>
          [...document.querySelectorAll(`[id^="${SEL.tipoProfPrefix}-lookupRow-"][id$="-value-Description"]`)]
            .find((s) => s.textContent.trim() === nombre)
            ?.closest('[role=option], tr'),
        { timeout: 2500 }
      );
      if (!row) continue;
      row.click();
      if (await waitFor(() => chipsTipoProf().includes(nombre), { timeout: 3000 })) {
        await sleep(400);
        return;
      }
    }
    throw new Error(`no se pudo seleccionar el tipo "${nombre}"`);
  }

  // Última búsqueda hecha por el script: { tuid (paciente/página), firma (tipos) }. Si se
  // pide el mismo filtro sobre la misma lista, no se vuelve a buscar (2 peticiones menos).
  let ultimaBusqueda = null;
  const firmaTipos = (tipos) => [...tipos].sort().join('|');

  // Palabras clave que pone el script (se quitan al pedir otro filtro; las del usuario no)
  const palabrasDelScript = () => Object.values(CONFIG.notas).map((f) => f.palabraClave).filter(Boolean);
  const palabraClaveActual = () => document.querySelector(SEL.palabraClave)?.value.trim() || '';

  async function aplicarFiltroProfesional(filtro) {
    const tuid = paramHash('TUID');
    const firma = firmaTipos(filtro.tipos) + (filtro.palabraClave ? `#${filtro.palabraClave}` : '');
    const firmaActual = () => firmaTipos(chipsTipoProf()) + (palabraClaveActual() ? `#${palabraClaveActual()}` : '');
    if (ultimaBusqueda?.tuid === tuid && ultimaBusqueda.firma === firma &&
      firmaActual() === firma && filasEntradas().length) return;
    await expandirOpcionesBusqueda();
    await quitarChipsAjenos(filtro);
    for (const tipo of filtro.tipos) {
      if (!chipsTipoProf().includes(tipo)) await agregarTipoProf(tipo, filtro.textos?.[tipo] || filtro.texto);
    }
    const clave = filtro.palabraClave || (palabrasDelScript().includes(palabraClaveActual()) ? '' : palabraClaveActual());
    const campoClave = document.querySelector(SEL.palabraClave);
    if (campoClave && campoClave.value.trim() !== clave) {
      fijarCampo(campoClave, clave);
      await sleep(300);
    }
    const primera = filasEntradas()[0];
    document.querySelector(SEL.findButton).click();
    // La lista cambia (o queda vacía si no hay notas de ese tipo: no es un error)
    await waitFor(() => filasEntradas()[0] !== primera, { timeout: 10000 });
    await sleep(800);
    await waitFor(() => filasEntradas().length, { timeout: 3000 });
    ultimaBusqueda = { tuid, firma: firmaActual() };
  }
  const aplicarFiltroMedico = () => aplicarFiltroProfesional(CONFIG.notas.medicas);

  // Registro Clínico → Búsqueda filtrada por profesión (CONFIG.notas.*)
  async function notasDe(clave, actionBtn) {
    const filtro = CONFIG.notas[clave];
    toast(`Abriendo ${filtro.titulo.toLowerCase()}…`);
    await abrirRegistroClinico(actionBtn);
    await abrirBusqueda();
    filtroTipoEntrada = null;
    aplicarFiltroTipoEntrada();
    await aplicarFiltroProfesional(filtro);
    if (filtro.tipoEntrada) {
      filtroTipoEntrada = { re: filtro.tipoEntrada, titulo: filtro.titulo, tuid: paramHash('TUID') };
      aplicarFiltroTipoEntrada();
    }
    const hay = filasEntradas().some((r) => !r.classList.contains('almah-oculto'));
    toast(hay ? `${filtro.titulo} filtradas ✔` : `No hay ${filtro.titulo.toLowerCase()} en ${filtro.tipoEntrada ? 'esta página' : 'este paciente'}`);
  }
  const notasMedicas = (actionBtn) => notasDe('medicas', actionBtn);

  // 👥 Notas otros (perfil enfermería): elegir la profesión y filtrar solo por ella
  async function notasOtros(actionBtn) {
    const clave = await preguntar('¿Qué notas quieres ver?', [
      { valor: 'tens', texto: '🧑‍⚕️ TENS', tecla: 't' },
      { valor: 'kinesiologia', texto: '🏃 Kinesiología', tecla: 'k' },
      { valor: 'fono', texto: '🗣️ Fonoaudiología', tecla: 'f' },
      { valor: 'terapiaOcupacional', texto: '🧩 Terapia ocupacional', tecla: 'o' },
      { valor: 'interconsultores', texto: '🩺 Interconsultores', tecla: 'i' },
    ]);
    if (clave) await notasDe(clave, actionBtn);
  }

  // ---------------------------------------------------------------------------
  // Perfil del usuario (Grupo de Seguridad): médico u otro profesional
  // ---------------------------------------------------------------------------
  // Datos del usuario: servicio interno de ALMA (GlobalService) o sessionData. Tras iniciar
  // sesión sin recargar (bloqueo por inactividad, cambio de usuario) sessionData puede quedar
  // vacío hasta recargar la página.
  function datosUsuario() {
    try {
      const ld = window.angular?.element(document.body).injector()?.get('GlobalService')?.logonData;
      if (ld?.groupDesc || ld?.userName) return ld;
    } catch (e) { /* sin Angular */ }
    return window.sessionData?.logonData || {};
  }
  // Primero el grupo que muestra el menú de perfil (si está abierto), luego los datos del usuario
  const grupoSeguridad = () =>
    document.querySelector(SEL.grupoSeguridad)?.textContent.trim() || datosUsuario().groupDesc || '';
  // 'medico' | 'enfermeria' | 'otro' | 'desconocido' (sin grupo: solo funciones comunes)
  // Se calcula una vez por tarea (una vuelta de decorarTodo lo pregunta muchas veces) y se
  // olvida al terminar la tarea, así que nunca queda un perfil viejo.
  let perfilEnTarea = null;
  function perfilActual() {
    if (perfilEnTarea) return perfilEnTarea;
    const grupo = grupoSeguridad();
    perfilEnTarea = !grupo ? 'desconocido' : CONFIG.perfilMedico.test(grupo) ? 'medico'
      : CONFIG.perfilEnfermeria.test(grupo) ? 'enfermeria' : 'otro';
    queueMicrotask(() => { perfilEnTarea = null; });
    return perfilEnTarea;
  }
  const esMedico = () => perfilActual() === 'medico';
  const esEnfermeria = () => perfilActual() === 'enfermeria';

  // Evolucionar (médicos) / Evolución enf (enfermería): qué entrada crear y qué notas copiar
  const configEvolucion = () => (esEnfermeria() ? {
    filtro: CONFIG.notas.enfermeria, ...CONFIG.evolucionEnfermeria,
  } : {
    filtro: CONFIG.notas.medicas, tipoEntrada: CONFIG.tipoEntradaEvolucion,
    tipoACopiar: CONFIG.tipoEvolucionACopiar, profesional: CONFIG.profesionalACopiar,
  });

  // Nombre del usuario conectado (en mayúsculas); error si no se puede leer
  function usuarioConectado() {
    const nombre = datosUsuario().userName || document.querySelector(SEL.usuarioActual)?.textContent;
    if (!nombre?.trim()) throw new Error('no se pudo identificar al usuario conectado');
    return nombre.trim().toUpperCase();
  }

  // N° de episodio del paciente abierto (null si no hay banner, p. ej. en el mapa)
  const episodioActual = () => document.querySelector(SEL.episodioPaciente)?.textContent.trim() || null;
  // Paciente de la ficha abierta, para los datos que se guardan en memoria: su N° de
  // episodio (dos pacientes pueden llamarse igual); el nombre solo si no hay episodio.
  const pacienteFicha = () => episodioActual() || document.querySelector(SEL.bannerNombre)?.textContent.trim() || null;

  // ---------------------------------------------------------------------------
  // Salto directo a una pestaña del RCE (sin menú, Registro Clínico ni portada del RCE)
  // ---------------------------------------------------------------------------
  // ALMA identifica cada pestaña con #/Chart/<libro>/<pestaña>?TUID=<llave del paciente>.
  // La llave de cada paciente se mantiene durante la sesión; libro y pestaña son iguales
  // para todos los pacientes pero cambian al iniciar sesión. Se aprenden al pasar por las
  // pantallas (sin peticiones extra): llaves solo en memoria; rutas en sessionStorage.
  // Solo se anota un par que se mantiene ≥ 1,5 s seguidos (no durante el cambio de pantalla).
  // El paciente se identifica por su N° de episodio, no por el nombre (puede haber
  // homónimos): en la ficha es el del encabezado; en el mapa viene en los datos del mapa.
  // Tras saltar se valida el paciente (N° de episodio del encabezado) y la pestaña; si
  // falla, se olvida lo aprendido y se usa el camino normal.
  const llavesPaciente = new Map(); // N° de episodio → TUID de sus pestañas del RCE
  if (medicion.activa) window.almahLlaves = llavesPaciente; // depuración
  let rutasRCE = {};
  try { rutasRCE = JSON.parse(sessionStorage.getItem('almah-rutas-rce') || '{}'); } catch (e) { /* sin storage */ }
  const guardarRutas = () => {
    try { sessionStorage.setItem('almah-rutas-rce', JSON.stringify(rutasRCE)); } catch (e) { /* sin storage */ }
  };
  const pendientesAprender = new Map(); // clave → { valor, t: primera vez, visto: última vez }
  let hashPendientes = '';

  // true si el par clave → valor se ha visto seguido durante `ms`. La cuenta parte de nuevo
  // si cambió la dirección de la página o si el par dejó de verse (más de 2,5 s sin
  // mirarlo: quien llama vuelve a mirar al menos cada 1,6 s mientras lo tiene a la vista).
  function confirmado(clave, valor, ms = 1500) {
    const ahora = Date.now();
    if (location.hash !== hashPendientes) {
      pendientesAprender.clear();
      hashPendientes = location.hash;
    }
    const p = pendientesAprender.get(clave);
    if (p && p.valor === valor && ahora - p.visto < 2500) {
      p.visto = ahora;
      return ahora - p.t >= ms;
    }
    pendientesAprender.set(clave, { valor, t: ahora, visto: ahora });
    return false;
  }

  // Pestañas abiertas del RCE (normalizadas): la subpestaña seleccionada y su pestaña
  // principal (al abrir "Medicamentos", ALMA selecciona "Medicamentos - Atención Actual")
  const pestanasAbiertas = () => [document.querySelector(SEL.chartSubSeleccionada),
    document.querySelector(`${SEL.chartMenuSeleccionado} > ${SEL.chartMenuCaption}`)]
    .map((c) => normalizar(c?.textContent || '')).filter(Boolean);

  let relojAprender = null;
  function aprenderRutasRCE() {
    const m = location.hash.match(/^#\/Chart\/([^/?]+)\/([^/?]+)\?/);
    const tuid = location.hash.match(/[?&]TUID=(\d+)/)?.[1]; // el primero (el segundo es TUID=0)
    if (!m || !tuid || tuid === '0') return;
    const [, libro, pestana] = m;
    const episodio = episodioActual();
    const ruta = `${libro}/${pestana}`;
    let falta = false;
    if (episodio && llavesPaciente.get(episodio) !== tuid) {
      if (confirmado(`llave|${episodio}`, tuid)) llavesPaciente.set(episodio, tuid); else falta = true;
    }
    pestanasAbiertas().forEach((tab) => {
      if (rutasRCE[tab] === ruta) return;
      if (confirmado(`ruta|${tab}`, ruta)) {
        rutasRCE[tab] = ruta;
        guardarRutas();
      } else falta = true;
    });
    // La página puede quedar quieta: se vuelve a mirar para confirmar
    if (falta && !relojAprender) {
      relojAprender = setTimeout(() => { relojAprender = null; if (activo) aprenderRutasRCE(); }, 1600);
    }
  }

  // N° de episodio del paciente de la acción: el de la cama (botón del mapa; sale de los
  // datos del mapa, que se piden si no están en memoria) o el del encabezado (ficha)
  async function episodioParaAccion(actionBtn) {
    const bed = actionBtn?.closest?.(SEL.bed);
    if (!bed) return episodioActual();
    return (await idsDeCama(bed).catch(() => null))?.episodio || null;
  }

  // true si llegó a `tab` del paciente correcto; false si no se conoce el camino (usar el
  // normal). Si el salto falla, vuelve a la pantalla de origen y lanza un error.
  async function saltarAPestanaRCE(tab, actionBtn) {
    const ruta = rutasRCE[normalizar(tab)];
    if (!ruta || !llavesPaciente.size) return false; // nada aprendido: ni se consulta el mapa
    const episodio = await episodioParaAccion(actionBtn);
    const tuid = episodio && llavesPaciente.get(episodio);
    if (!tuid) return false;
    const antes = location.hash;
    location.hash = `#/Chart/${ruta}?TUID=${tuid}&TUID=0&Dialog=2`;
    // 'ok' = pestaña y paciente correctos; 'otro' = cargó con otro paciente (se corrige al
    // tiro). El 'ok' también debe mantenerse (1 s): dentro de la ficha, el encabezado puede
    // seguir mostrando un momento al paciente anterior.
    const r = await waitFor(() => {
      if (location.hash === antes || !pestanasAbiertas().includes(normalizar(tab))) return null;
      const enBanner = episodioActual();
      if (!enBanner) return null;
      if (enBanner === episodio) return confirmado(`ok|${tab}`, enBanner, 1000) ? 'ok' : null;
      return confirmado(`otro|${tab}`, enBanner) ? 'otro' : null;
    }, { timeout: 12000 });
    if (r === 'ok') return true;
    // Falló (otro paciente o no cargó): se olvida lo aprendido y se vuelve a la pantalla de
    // origen. Nunca se sigue desde aquí: podría ser la ficha de otro paciente.
    llavesPaciente.delete(episodio);
    delete rutasRCE[normalizar(tab)];
    guardarRutas();
    location.hash = antes;
    await waitFor(() => location.hash === antes &&
      (!antes.startsWith('#/Floorplan') || document.querySelector(SEL.bed)), { timeout: 15000 });
    throw new Error(r === 'otro'
      ? 'el acceso directo abrió otro paciente; se volvió atrás. Vuelve a intentarlo (irá por el camino normal)'
      : 'el acceso directo no cargó; se volvió atrás. Vuelve a intentarlo (irá por el camino normal)');
  }

  // Registro Clínico → RCE → Medicamentos
  async function medicamentos(actionBtn) {
    const capMedicamentos = () =>
      [...document.querySelectorAll(SEL.chartMenuCaption)].find((c) => c.textContent.trim() === 'Medicamentos');
    if (!capMedicamentos() && (await saltarAPestanaRCE('Medicamentos', actionBtn))) return;
    if (!capMedicamentos()) {
      await abrirRegistroClinico(actionBtn);
      document.querySelector(SEL.panelRCE).click();
    }
    const cap = await waitFor(capMedicamentos, { timeout: 15000 });
    if (!cap) throw new Error('no apareció "Medicamentos" en el RCE');
    cap.parentElement.click();
  }

  // Registro Clínico → RCE → pestaña `sub` dentro del grupo `grupo` (p. ej. Laboratorio →
  // Resultados de Laboratorio - Atención Actual). Las subpestañas solo responden con su
  // grupo expandido: al pulsar el grupo, ALMA lo abre y selecciona su primera subpestaña.
  async function abrirSubpestanaRCE(grupo, sub, actionBtn) {
    const capGrupo = () => [...document.querySelectorAll(SEL.chartMenuCaption)]
      .find((c) => /^tc_Chart-menu-\d+-caption$/.test(c.id) && normalizar(c.textContent) === normalizar(grupo));
    if (!capGrupo() && (await saltarAPestanaRCE(sub, actionBtn))) return;
    if (!capGrupo()) {
      await abrirRegistroClinico(actionBtn);
      document.querySelector(SEL.panelRCE).click();
    }
    const g = await waitFor(capGrupo, { timeout: 15000 });
    if (!g) throw new Error(`no apareció "${grupo}" en el RCE`);
    const capSub = () => [...document.querySelectorAll(`[id^="${g.id.replace('-caption', '')}-item-"][id$="-caption"]`)]
      .find((c) => normalizar(c.textContent) === normalizar(sub));
    const abierta = () => capSub()?.parentElement.classList.contains('chartMenuSelected');
    if (abierta()) return;
    if (!capSub()) throw new Error(`no apareció "${sub}" en "${grupo}"`);
    if (!g.parentElement.classList.contains('chartMenuItemExpanded')) {
      g.parentElement.click();
      await waitFor(() => g.parentElement.classList.contains('chartMenuItemExpanded'), { timeout: 10000 });
    }
    if (!abierta()) capSub().parentElement.click();
    if (!(await waitFor(abierta, { timeout: 15000 }))) throw new Error(`no se abrió "${sub}"`);
  }

  const documentos = (actionBtn) =>
    abrirSubpestanaRCE('Documentos e Imágenes', 'Imágenes y Documentos del Paciente', actionBtn);
  const examenes = (actionBtn) =>
    abrirSubpestanaRCE('Laboratorio', 'Resultados de Laboratorio - Atencion Actual', actionBtn);
  // Interconsultas solicitadas
  // (ver también verInterconsultas: ventana flotante sin abrir la página)
  const interconsultas = (actionBtn) =>
    abrirSubpestanaRCE('Evaluación Especialista', 'Evaluación Especialista - Atención Actual', actionBtn);
  const signosVitales = (actionBtn) =>
    abrirSubpestanaRCE('Parámetros Clínicos', 'Signos Vitales (v)', actionBtn);

  // ---------------------------------------------------------------------------
  // Ver documento desde la lista de "Imágenes y Documentos del Paciente"
  // ---------------------------------------------------------------------------
  // ALMA no expone la dirección del archivo en la lista. Al abrir la página de detalle, el
  // servidor la entrega (websys.csp?TUID=…, sigue sirviendo después) y ALMA hace una
  // consulta liviana (solo encabezados) para saber el tipo de archivo; esa consulta queda en
  // el registro de recursos del navegador, de donde se lee sin pulsar "Ver documento".
  // El botón 👁 hace el recorrido tapado por un aviso, vuelve a la lista y muestra el
  // documento en una ventana flotante. Las direcciones se recuerdan solo en memoria.
  const direccionesDocs = new Map(); // número de "Archivo Imagen" → dirección del documento
  let ultimaConsultaDoc = null; // { url, t } de la última consulta de ALMA a websys.csp
  try {
    new PerformanceObserver((lista) => {
      lista.getEntries().forEach((e) => {
        if (/\/websys\.csp\?/.test(e.name) && /xmlhttprequest|fetch/.test(e.initiatorType)) {
          ultimaConsultaDoc = { url: e.name, t: performance.now() };
        }
      });
    }).observe({ type: 'resource' });
  } catch (e) { /* navegador sin PerformanceObserver: se usa "Ver documento" */ }

  function decorarDocumentos() {
    document.querySelectorAll(SEL.docFila).forEach((row) => {
      if (!/-row-\d+$/.test(row.id) || row.querySelector('.almah-ver-doc')) return;
      const link = row.querySelector(SEL.docLink);
      if (!link) return;
      const b = mkBtn('👁 Ver', 'Ver el documento aquí, sin abrir su página', () =>
        run('Ver documento', () => verDocumento(row.id)));
      b.classList.add('almah-ver-doc');
      link.after(b);
    });
  }

  const textoCelda = (row, item) => row.querySelector(`[id$="-item-${item}"]`)?.textContent.trim() || '';

  async function verDocumento(filaId) {
    let row = document.getElementById(filaId);
    const numero = row?.querySelector(SEL.docLink)?.textContent.trim();
    if (!numero) throw new Error('no se encontró el documento en la lista');
    const titulo = [textoCelda(row, 'PIC_Desc'), textoCelda(row, 'PICDocType'),
      `${textoCelda(row, 'PIC_DateCreated')} ${textoCelda(row, 'PIC_TimeCreated')}`.trim()].filter(Boolean).join(' · ');
    if (!direccionesDocs.has(numero)) {
      const cortina = document.createElement('div');
      cortina.id = 'almah-cortina';
      cortina.textContent = '📄 Abriendo documento…';
      document.body.appendChild(cortina);
      try {
        const marco = () => document.getElementById(SEL.docMarco)?.contentDocument;
        const anterior = marco()?.location.href;
        const desde = performance.now();
        row.querySelector(SEL.docLink).click();
        const ver = await waitFor(SEL.docVer, { timeout: 20000 });
        if (!ver) throw new Error('no se abrió la página del documento');
        // Dirección que ALMA consultó al abrir el detalle (sin descargar el documento)
        let url = (await waitFor(() => (ultimaConsultaDoc?.t > desde ? ultimaConsultaDoc.url : null), { timeout: 6000 })) || null;
        if (!url) {
          // Respaldo: pulsar "Ver documento" y tomar la dirección del marco de ALMA
          ver.click();
          url = await waitFor(() => {
            const d = marco();
            const href = d?.location.href;
            return href && /websys\.csp/.test(href) && href !== anterior && d.readyState !== 'loading' ? href : null;
          }, { timeout: 30000 });
        }
        if (!url) throw new Error('no se pudo obtener el documento');
        direccionesDocs.set(numero, url);
        // Vuelve a la lista (detalle → lista, o visor → detalle → lista con el respaldo)
        for (let i = 0; i < 3 && !document.querySelector(SEL.docLink); i++) {
          history.back();
          await waitFor(() => document.querySelector(SEL.docLink) || (i === 0 && document.querySelector(SEL.docVer)), { timeout: 15000 });
          await sleep(300);
        }
      } finally {
        cortina.remove();
      }
    }
    mostrarVisorDocumento(direccionesDocs.get(numero), titulo || `Documento ${numero}`);
  }

  function mostrarVisorDocumento(url, titulo) {
    document.getElementById('almah-visor')?.remove();
    const fondo = document.createElement('div');
    fondo.id = 'almah-visor';
    const caja = document.createElement('div');
    caja.className = 'almah-visor-caja';
    const barra = document.createElement('div');
    barra.className = 'almah-visor-barra';
    const t = document.createElement('span');
    t.textContent = `📄 ${titulo}`;
    const nueva = mkBtn('↗ Pestaña nueva', 'Abrir el documento en una pestaña nueva', () => window.open(url, '_blank', 'noopener'));
    const cerrarBtn = mkBtn('✕', 'Cerrar (Esc)', () => cerrar());
    barra.append(t, nueva, cerrarBtn);
    const marco = document.createElement('iframe');
    marco.src = url;
    caja.append(barra, marco);
    fondo.appendChild(caja);
    const teclas = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      cerrar();
    };
    const cerrar = () => {
      document.removeEventListener('keydown', teclas, true);
      fondo.remove();
    };
    document.addEventListener('keydown', teclas, true);
    fondo.addEventListener('click', (e) => e.target === fondo && cerrar());
    document.body.appendChild(fondo);
  }

  // ---------------------------------------------------------------------------
  // Evolucionar: copia la evolución más reciente de otro médico
  // ---------------------------------------------------------------------------
  const filasEntradas = () =>
    [...document.querySelectorAll(SEL.entradaRow)].filter((r) => /-row-\d+$/.test(r.id));

  // Filtro por tipo de entrada hecho en la página (ver CONFIG.notas.interconsultores): oculta
  // las filas de otro tipo; se mantiene hasta otra búsqueda del script o el clic en el aviso.
  let filtroTipoEntrada = null;
  const tipoDeEntrada = (row) => {
    const t = row.querySelector(SEL.entradaTexto)?.textContent.replace(/\s+/g, ' ').trim() || '';
    return t.includes(') -') ? t.split(') -').pop().trim() : '';
  };
  function aplicarFiltroTipoEntrada() {
    const filas = filasEntradas();
    let ocultas = 0;
    for (const r of filas) {
      const ocultar = !!filtroTipoEntrada && !filtroTipoEntrada.re.test(tipoDeEntrada(r));
      if (ocultar) ocultas++;
      if (r.classList.contains('almah-oculto') !== ocultar) r.classList.toggle('almah-oculto', ocultar);
    }
    const lista = filas[0]?.closest('table');
    let aviso = document.querySelector('.almah-aviso-tipo');
    if (!filtroTipoEntrada || !lista || !ocultas) { // sin nada oculto, el aviso sobra
      aviso?.remove();
      return;
    }
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.className = 'almah-aviso almah-aviso-tipo';
      aviso.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        filtroTipoEntrada = null;
        aplicarFiltroTipoEntrada();
      });
    }
    if (aviso.nextElementSibling !== lista) lista.before(aviso);
    const visibles = filas.length - ocultas;
    const txt = `${filtroTipoEntrada.titulo}: ${visibles} de ${filas.length} · ${ocultas} con la palabra en el texto, ocultas · clic para verlas`;
    if (aviso.textContent !== txt) aviso.textContent = txt;
  }

  // En la lista, las entradas de hoy muestran la hora ("17:52 …") y las de días
  // anteriores la fecha ("09/10/2026 …").
  // Primero busca en la lista tal como se abre (rápido). Si en esa página no hay una
  // evolución médica anterior, aplica el filtro de médicos y vuelve a buscar.
  // Devuelve { propiaHoy } si el usuario ya guardó su evolución de hoy (no hay que
  // copiar nada), o { previa } con la evolución médica a copiar.
  // Busca directamente en la lista filtrada por médicos: en la UPC la primera página sin
  // filtro suele estar llena de registros de enfermería/TENS (una sola búsqueda siempre).
  async function buscarEvolucionAnterior() {
    await abrirRegistroClinico();
    await abrirBusqueda();
    if (!(await waitFor(() => filasEntradas().length, { timeout: 15000 })))
      throw new Error('no cargó la lista de registros');
    if (hayFiltrosDeTexto()) await limpiarFiltrosBusqueda();
    await aplicarFiltroProfesional(configEvolucion().filtro);
    const res = await analizarListaEvoluciones();
    if (res.propiaHoy || res.candidatas.length) return res;
    throw new Error(`no se encontró una evolución ${esEnfermeria() ? 'de enfermería' : 'médica'} anterior`);
  }

  // Expande la fila (si hace falta) y devuelve el bloque con el texto de la nota
  // Si la entrada ya está expandida no se vuelve a hacer clic (la contraería). Si al
  // cargar solo trae ítems sin nota (p. ej. indicaciones), se devuelve null de inmediato.
  // Una entrada puede tener varias notas (evolución + notas agregadas): ver notasDeFila.
  async function notaDeFila(row) {
    const anidada = row.nextElementSibling;
    const expandida = row.querySelector(SEL.entradaExpandir)?.getAttribute('aria-expanded') === 'true';
    if (!expandida && !anidada?.querySelector(SEL.notaHtml)) row.querySelector(SEL.entradaToggle)?.click();
    const r = await waitFor(
      () => anidada?.querySelector(SEL.notaHtml) || (anidada?.querySelector(SEL.entradaItems) ? 'sin-nota' : null),
      { timeout: 8000 }
    );
    if (r === 'sin-nota') {
      await sleep(300); // por si la nota se dibuja justo después de las indicaciones
      const nota = anidada.querySelector(SEL.notaHtml);
      return nota && nota.textContent.trim() ? nota : null;
    }
    return r && r.textContent.trim() ? r : null;
  }

  // Todas las notas con texto de la entrada, en el orden en que ALMA las muestra
  async function notasDeFila(row) {
    if (!(await notaDeFila(row))) return [];
    return [...row.nextElementSibling.querySelectorAll(SEL.notaHtml)].filter((n) => n.textContent.trim());
  }

  // Devuelve { propiaHoy } si ya guardaste tu evolución de hoy, o { candidatas }: las
  // notas más recientes de otros médicos (la primera es la más nueva). También
  // `tipoHoy`: el tipo de tu entrada más reciente de hoy (de cualquier tipo), para saber
  // qué hay en el panel "Actual".
  async function analizarListaEvoluciones() {
    const yo = usuarioConectado();
    let tipoHoy = null;
    const candidatas = [];
    for (const row of filasEntradas()) {
      if (candidatas.length >= CONFIG.evolucionesAOfrecer) break; // se completa la entrada en curso
      const texto = row.querySelector(SEL.entradaTexto)?.textContent.replace(/\s+/g, ' ').trim() || '';
      const tipo = texto.split(') -').pop().trim();
      if (!tipoHoy && /^\d{2}:\d{2}\b/.test(texto) && texto.toUpperCase().includes(yo)) tipoHoy = tipo;
      if (!configEvolucion().profesional.test(texto) || !configEvolucion().tipoACopiar.test(tipo)) continue;
      const hora = texto.match(/^(\d{2}:\d{2})\b/)?.[1];
      const fecha = texto.match(/^(\d{2}\/\d{2}\/\d{4})/)?.[1];
      if (!hora && !fecha) continue;
      const propia = !!hora && texto.toUpperCase().includes(yo);
      const nota = await notaDeFila(row);
      if (propia) {
        // Evolución propia de hoy: si ya tiene nota guardada no se copia nada;
        // si está vacía se sigue buscando la de otro médico.
        if (nota) return { propiaHoy: { hora, nota }, tipoHoy, candidatas };
        continue;
      }
      // De otro médico, aunque sea de hoy (p. ej. turno de noche). Cada nota de la
      // entrada es una opción: la evolución y las notas agregadas (evento, nocturna).
      if (nota) {
        const notas = await notasDeFila(row);
        notas.forEach((n, i) => candidatas.push({
          html: n.innerHTML,
          fecha: hora ? `hoy ${hora}` : fecha,
          autor: texto.replace(hora || fecha, '').split('(')[0].trim(),
          extracto: n.textContent.replace(/\s+/g, ' ').trim().slice(0, 80),
          largo: n.textContent.trim().length,
          posicion: notas.length > 1 ? `nota ${i + 1} de ${notas.length}` : '',
        }));
      }
    }
    return { tipoHoy, candidatas };
  }

  const escaparHtml = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // Con una sola candidata la usa; con varias pregunta cuál copiar (null = cancelado)
  async function elegirEvolucion(candidatas) {
    if (candidatas.length === 1) return candidatas[0];
    const valor = await preguntar(`Hay varias notas ${esEnfermeria() ? 'de enfermería' : 'médicas'} recientes (la hora es la de la entrada). ¿Cuál copiar?`,
      candidatas.map((c, i) => ({
        valor: i,
        texto: `<b>${escaparHtml(c.fecha)}</b> · ${escaparHtml(c.autor)}` +
          `${c.posicion ? ` · ${c.posicion}` : ''} · ${c.largo.toLocaleString('es-CL')} caracteres` +
          `<br><small>${escaparHtml(c.extracto)}…</small>`,
        tecla: String(i + 1),
      })));
    return valor == null ? null : candidatas[valor];
  }

  // Si ya existe la entrada de hoy, el panel "Actual" está habilitado y muestra sus
  // acciones; si no, "Actual" está deshabilitado y hay que crearla desde "Nuevo".
  const hayEntradaActual = () =>
    document.querySelector(SEL.panelActual)?.getAttribute('aria-disabled') === 'false';

  // Abre tu entrada de hoy ("Actual") o crea la del tipo de configEvolucion() ("Nuevo")
  // y devuelve la acción que calza con `patrones` (la primera que exista).
  // Crear la entrada queda en ALMA: si el flujo partió desde una cama del mapa (donde un
  // clic puede caer en la cama vecina) se confirma antes, nombrando cama y paciente.
  // `confirmada`: quien llama ya preguntó (Cuidados enf).
  async function accionDeEntradaHoy({ nueva = false, patrones, nombre, confirmada = false }) {
    if (hayEntradaActual() && !nueva) {
      toast('Abriendo la evolución de hoy…', false, 30000);
      document.querySelector(SEL.panelActual).click();
    } else {
      const p = flujoActual?.paciente;
      if (!confirmada && p?.cama) {
        const r = await preguntar(`Se creará tu evolución de hoy en ${p.cama} · ${p.nombre}. ¿Continuar?`, [
          { valor: 'si', texto: '📝 Crear la evolución de hoy', tecla: 'c' },
        ]);
        if (r !== 'si') {
          toast('No se creó la evolución', false, 4000);
          throw new FlujoCancelado('cancelado por el usuario');
        }
      }
      toast('Creando la evolución nueva (puede tardar ~25 s)…', false, 30000);
      document.querySelector(SEL.panelNuevo).click();
      const tiposEvolucion = () => [...document.querySelectorAll(SEL.tipoEntradaRow)].filter(
        (r) => /-row-\d+$/.test(r.id) && configEvolucion().tipoEntrada.test(r.textContent.trim())
      );
      if (!(await waitFor(() => tiposEvolucion().length, { timeout: 10000 })))
        throw new Error('no apareció el tipo de entrada "Evolución" en Nuevo');
      await sleep(400); // la lista de tipos termina de dibujarse
      let fila = tiposEvolucion()[0];
      // Más de un tipo "Evolución" (depende del perfil y la unidad): se pregunta cuál
      if (tiposEvolucion().length > 1) {
        const nombres = tiposEvolucion().map((r) => r.textContent.replace(/\s+/g, ' ').trim());
        const elegido = await preguntar('Hay más de un tipo de evolución. ¿Cuál crear?',
          nombres.map((t, i) => ({ valor: t, texto: escaparHtml(t), tecla: String(i + 1) })));
        fila = elegido && tiposEvolucion().find((r) => r.textContent.replace(/\s+/g, ' ').trim() === elegido);
        if (!fila) {
          toast('No se creó la evolución', false, 4000);
          throw new FlujoCancelado('cancelado por el usuario');
        }
      }
      comprobarPaciente();
      fila.querySelector(SEL.tipoEntradaNuevo).click();
    }
    const accion = await waitFor(
      () => {
        const acciones = [...document.querySelectorAll(SEL.accionLink)].filter(isVisible);
        for (const re of patrones) {
          const a = acciones.find((x) => re.test(x.textContent.trim()));
          if (a) return a;
        }
        return null;
      },
      { timeout: 45000 } // crear la entrada tarda ~10 s
    );
    if (!accion) throw new Error(`no apareció la acción "${nombre}"`);
    return accion;
  }

  async function abrirNotaEvolucion({ nueva = false } = {}) {
    const accion = await accionDeEntradaHoy({
      nueva, nombre: 'Notas de Evolución',
      patrones: [CONFIG.accionNotasEvolucion, CONFIG.accionNotasEvolucionRespaldo],
    });
    const anterior = editorNotasVisible(); // puede quedar uno de una pantalla previa
    accion.click();
    const editor = await waitFor(() => {
      const e = editorNotasVisible();
      return e && e !== anterior ? e : null;
    }, { timeout: 45000 }); // el editor puede tardar ~15 s más
    if (!editor) throw new Error('no se abrió el editor de la nota');
    await sleep(1500); // ALMA carga su valor inicial en el editor (setEditorDataOnLoad)
    return editorNotasVisible() || editor;
  }

  // 🛏️ Cuidados enf: acción "Cuidados de Enfermería" de tu entrada de hoy. Si no hay entrada
  // de hoy, pregunta antes de crear la Evolución de Enfermería (crearla queda en ALMA).
  async function cuidadosEnfermeria(actionBtn) {
    await abrirRegistroClinico(actionBtn);
    if (!hayEntradaActual()) {
      const r = await preguntar('No tienes una entrada de hoy para este paciente. ¿Crear tu Evolución de Enfermería para registrar los cuidados?', [
        { valor: 'si', texto: '📝 Crear la evolución de hoy', tecla: 'c' },
      ]);
      if (r !== 'si') return;
    }
    const accion = await accionDeEntradaHoy({ nombre: 'Cuidados de Enfermería', patrones: [CONFIG.accionCuidadosEnfermeria], confirmada: true });
    accion.click();
  }

  // Instancia CKEditor de "Notas" lista y visible en pantalla
  function editorNotasVisible() {
    const insts = Object.values(window.CKEDITOR?.instances || {});
    return insts
      .filter((e) => e.status === 'ready' && isVisible(e.container?.$))
      .sort((a, b) => (a.name === SEL.editorNotas ? -1 : 0) - (b.name === SEL.editorNotas ? -1 : 0))[0] || null;
  }

  // El editor "vacío" de ALMA contiene '&#160;': se ignoran etiquetas y entidades.
  const textoEditor = (e) => e.getData().replace(/<[^>]*>|&[#a-z0-9]+;/gi, '').trim();

  // setData es asíncrono; además se avisa a ALMA del cambio ('change' + updateElement)
  // para que el texto quede en el modelo y se guarde.
  async function escribirEnEditor(html) {
    for (let intento = 0; intento < 3; intento++) {
      const editor = editorNotasVisible();
      if (!editor) throw new Error('el editor de la nota no está visible');
      comprobarPaciente();
      await new Promise((resolve) => editor.setData(html, { callback: resolve }));
      editor.fire('change');
      editor.updateElement();
      editor.element?.$?.dispatchEvent(new Event('input', { bubbles: true }));
      editor.element?.$?.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(1200);
      const actual = editorNotasVisible();
      if (actual && textoEditor(actual).length > 20) {
        actual.focus();
        return;
      }
    }
    throw new Error('no se pudo pegar el texto en el editor');
  }

  // En Búsqueda, un clic sobre el texto de una nota guardada la abre para editar
  async function editarEvolucionGuardada(nota) {
    const anterior = editorNotasVisible();
    toast('Abriendo tu evolución de hoy para editar…', false, 30000);
    nota.click();
    const editor = await waitFor(() => {
      const e = editorNotasVisible();
      return e && e !== anterior && textoEditor(e) ? e : null;
    }, { timeout: 45000 });
    if (!editor) throw new Error('no se abrió la evolución para editar');
    editor.focus();
    toast('Evolución de hoy abierta para editar.', false, 4000);
  }

  // Cuadro de elección sobre la página. Devuelve el `valor` elegido, o null (Esc/Cancelar).
  // `detalle`: lista opcional de líneas (texto) que se muestra bajo la pregunta
  function preguntar(mensaje, opciones, detalle = []) {
    const flujo = flujoActual;
    flujo?.pausar(); // el tiempo que tardas en responder no cuenta para el tiempo máximo
    return new Promise((resolve) => {
      const fondo = document.createElement('div');
      fondo.id = 'almah-dialogo';
      const caja = document.createElement('div');
      caja.className = 'almah-dialogo-caja';
      const p = document.createElement('p');
      p.textContent = mensaje;
      caja.appendChild(p);
      if (detalle.length) {
        const ul = document.createElement('ul');
        ul.className = 'almah-detalle';
        detalle.forEach((linea) => {
          const li = document.createElement('li');
          li.textContent = linea;
          ul.appendChild(li);
        });
        caja.appendChild(ul);
      }
      const cerrar = (valor) => {
        document.removeEventListener('keydown', teclas, true);
        fondo.remove();
        if (flujo && !flujo.cancelado) flujo.reanudar();
        resolve(valor);
      };
      opciones.forEach((o) => {
        const b = mkBtn('', '', () => cerrar(o.valor));
        b.innerHTML = `<span>${o.texto}</span><kbd>${o.tecla.toUpperCase()}</kbd>`;
        caja.appendChild(b);
      });
      const cancelar = mkBtn('Cancelar', '', () => cerrar(null));
      cancelar.classList.add('almah-cancelar');
      caja.appendChild(cancelar);
      const teclas = (e) => {
        const o = opciones.find((x) => e.key.toLowerCase() === x.tecla && !e.altKey && !e.ctrlKey);
        if (e.key === 'Escape' || o) {
          e.preventDefault();
          e.stopPropagation();
          cerrar(o ? o.valor : null);
        }
      };
      document.addEventListener('keydown', teclas, true);
      fondo.addEventListener('click', (e) => e.target === fondo && cerrar(null));
      fondo.appendChild(caja);
      document.body.appendChild(fondo);
      caja.querySelector('button')?.focus();
    });
  }

  // Busca la evolución anterior, abre la evolución de hoy (o la crea) y pega el texto.
  // Nunca guarda: el médico revisa, actualiza y guarda.
  async function evolucionDelDia(actionBtn) {
    if (esEnfermeria()) return evolucionEnfermeria(actionBtn);
    if (actionBtn) await abrirRegistroClinico(actionBtn);
    toast('Buscando la evolución anterior…');
    const { propiaHoy, candidatas, tipoHoy } = await buscarEvolucionAnterior();
    if (propiaHoy) {
      const opcion = await preguntar(`Ya guardaste tu evolución de hoy (${propiaHoy.hora}). ¿Qué quieres hacer?`, [
        { valor: 'editar', texto: `✏️ Editar mi evolución de las ${propiaHoy.hora}`, tecla: 'e' },
        { valor: 'agregar', texto: '➕ Agregar una nota (evento / nota nocturna)', tecla: 'a' },
      ]);
      if (opcion === 'editar') await editarEvolucionGuardada(propiaHoy.nota);
      else if (opcion === 'agregar') (await abrirNotaEvolucion()).focus();
      return;
    }
    const previa = await elegirEvolucion(candidatas);
    if (!previa) return;
    // "Actual" es tu entrada de hoy: si no es una Evolución (Ingreso, Evaluación,
    // Acciones adicionales…) se pregunta antes de pegar ahí.
    let nueva = false;
    if (hayEntradaActual() && tipoHoy && !configEvolucion().tipoEntrada.test(tipoHoy)) {
      const opcion = await preguntar(`Tu entrada de hoy es "${tipoHoy}". ¿Dónde pego la evolución?`, [
        { valor: 'nueva', texto: '🩺 Crear una Evolución nueva', tecla: 'n' },
        { valor: 'actual', texto: `📄 En "${tipoHoy}"`, tecla: 'a' },
      ]);
      if (!opcion) return;
      nueva = opcion === 'nueva';
    }
    const editor = await abrirNotaEvolucion({ nueva });
    if (textoEditor(editor)) {
      toast('La evolución de hoy ya tiene texto: se abrió sin reemplazarlo', false, 6000);
      return;
    }
    await escribirEnEditor(previa.html);
    toast(`Copiada la evolución del ${previa.fecha} (${previa.autor}). Revísala y actualízala antes de guardar.`, false, 8000);
  }

  // 📝 Evolución enf: abre (o crea) tu Evolución de Enfermería de hoy y pega la plantilla.
  // Sin buscar notas anteriores; si la nota ya tiene texto, no la reemplaza.
  async function evolucionEnfermeria(actionBtn) {
    await abrirRegistroClinico(actionBtn);
    toast('Abriendo tu evolución de enfermería…');
    const editor = await abrirNotaEvolucion();
    if (textoEditor(editor)) {
      toast('La evolución de hoy ya tiene texto: se abrió sin reemplazarlo', false, 6000);
      return;
    }
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    await escribirEnEditor(CONFIG.plantillaEvolucionEnfermeria.map((l) => `<p>${esc(l) || '&nbsp;'}</p>`).join(''));
    toast('Plantilla pegada. Complétala y guarda tú.', false, 6000);
  }

  // Bloquea (candado de Búsqueda) los registros propios de hoy y de ayer que siguen abiertos.
  // Pide confirmación antes; solo toca entradas del usuario conectado.
  const candadoAbierto = (row) =>
    row.querySelector(SEL.entradaCandado)?.getAttribute('md-svg-icon') === 'system-unlock';

  // Registros propios de hoy y de ayer, de cualquier tipo (evolución, nota, atención TP,
  // valoración…) y profesión. En la lista, los de hoy empiezan con la hora ("17:52 …") y
  // los de días anteriores con la fecha ("09/10/2026 …").
  const textoEntrada = (row) => row.querySelector(SEL.entradaTexto)?.textContent.replace(/\s+/g, ' ').trim() || '';
  function evolucionesPropias() {
    const yo = normalizar(usuarioConectado()); // para comparar con el autor de cada fila
    const ayer = new Date();
    ayer.setHours(0, 0, 0, 0);
    ayer.setDate(ayer.getDate() - 1);
    return filasEntradas()
      .map((row) => {
        const texto = textoEntrada(row);
        // "17:52 AUTOR (cargo) - tipo": el autor completo debe ser el usuario (que el texto
        // contenga su nombre no basta: también calza con un colega cuyo nombre lo incluye).
        // Sin distinguir tildes, mayúsculas ni espacios repetidos.
        const autor = texto.match(/^(?:\d{2}:\d{2}|\d{2}\/\d{2}\/\d{4})\s+(.*?)\s*\(/)?.[1];
        if (!autor || normalizar(autor) !== yo) return null;
        const tipo = texto.includes(') -') ? texto.split(') -').pop().trim() : '';
        const hora = texto.match(/^(\d{2}:\d{2})\b/)?.[1];
        if (hora) return { row, id: row.id, texto, dia: 'hoy', etiqueta: hora, tipo };
        const fecha = texto.match(/^(\d{2}\/\d{2})\/\d{4}/);
        if (fecha && parseFecha(texto)?.getTime() === ayer.getTime()) return { row, id: row.id, texto, dia: 'ayer', etiqueta: fecha[1], tipo };
        return null;
      })
      .filter(Boolean);
  }

  async function cerrarEvolucion(actionBtn) {
    await abrirRegistroClinico(actionBtn);
    await abrirBusqueda();
    if (!(await waitFor(() => filasEntradas().length, { timeout: 15000 })))
      throw new Error('no cargó la lista de registros');
    await limpiarFiltrosBusqueda();
    let propias = evolucionesPropias();
    // Sin registros tuyos en la página: revisa las siguientes (la lista va de lo más nuevo a
    // lo más antiguo) hasta encontrarlos o llegar a registros anteriores a ayer
    const inicioAyer = new Date();
    inicioAyer.setHours(0, 0, 0, 0);
    inicioAyer.setDate(inicioAyer.getDate() - 1);
    const anteriorAAyer = (row) => (parseFecha(row?.querySelector(SEL.entradaTexto)?.textContent) || inicioAyer) < inicioAyer;
    for (let pagina = 2; !propias.length && pagina <= 5; pagina++) {
      const filas = filasEntradas();
      const proxima = document.querySelector(SEL.entradasProxima);
      if (!proxima || anteriorAAyer(filas[filas.length - 1])) break;
      toast(`Buscando tus registros en la página ${pagina}…`);
      proxima.click();
      if (!(await waitFor(() => filasEntradas()[0] && filasEntradas()[0] !== filas[0], { timeout: 15000 }))) break;
      await sleep(800);
      propias = evolucionesPropias();
    }
    const abiertas = propias.filter((e) => candadoAbierto(e.row));
    if (!abiertas.length) {
      toast(propias.length ? 'Tus registros de hoy y de ayer ya están bloqueados 🔒' : 'No hay registros tuyos de hoy ni de ayer', false, 5000);
      return;
    }
    const describir = (lista) => ['hoy', 'ayer']
      .map((dia) => {
        const del = lista.filter((e) => e.dia === dia);
        return del.length ? `${dia} (${dia === 'hoy' ? del.map((e) => e.etiqueta).join(', ') : `${del.length} el ${del[0].etiqueta}`})` : null;
      })
      .filter(Boolean)
      .join(' y ');
    const hoy = abiertas.filter((e) => e.dia === 'hoy');
    const ayer = abiertas.filter((e) => e.dia === 'ayer');
    const opciones = [{ valor: 'todas', texto: `🔒 Bloquear ${describir(abiertas)}`, tecla: 'b' }];
    if (hoy.length && ayer.length) {
      opciones.push({ valor: 'hoy', texto: `Solo hoy (${hoy.map((e) => e.etiqueta).join(', ')})`, tecla: 'h' });
      opciones.push({ valor: 'ayer', texto: `Solo ayer (${ayer.length} el ${ayer[0].etiqueta})`, tecla: 'a' });
    }
    const resp = await preguntar(
      abiertas.length > 1
        ? `¿Bloquear tus ${abiertas.length} registros abiertos? Después no podrás editarlos.`
        : '¿Bloquear tu registro abierto? Después no podrás editarlo.',
      opciones,
      abiertas.map((e) => `${e.dia} ${e.etiqueta} · ${e.tipo || 'registro'}`)
    );
    if (!resp) return;
    const elegidas = resp === 'todas' ? abiertas : abiertas.filter((e) => e.dia === resp);
    // La fila se identifica por su texto (hora o fecha, autor y tipo), no por su posición:
    // la lista puede haber cambiado desde la confirmación (otro registro nuevo, recarga tras
    // un bloqueo). Si no está en su lugar se busca por el texto; debe haber exactamente una.
    const filaDe = (e) => {
      const enSuLugar = document.getElementById(e.id);
      if (enSuLugar && textoEntrada(enSuLugar) === e.texto) return enSuLugar;
      const iguales = filasEntradas().filter((r) => textoEntrada(r) === e.texto);
      return iguales.length === 1 ? iguales[0] : null;
    };
    for (const e of elegidas) {
      comprobarPaciente();
      const fila = filaDe(e);
      if (!fila || !candadoAbierto(fila)) {
        toast(`La lista de registros cambió y no pude ubicar con certeza el de ${e.dia} (${e.etiqueta}): no se bloqueó. Repite 🔒 Cerrar notas`, true, 9000);
        return;
      }
      fila.querySelector(SEL.entradaCandado)?.click();
      const cerrado = await waitFor(() => {
        const row = fila.isConnected ? fila : filaDe(e); // la lista puede redibujarse al bloquear
        return row && !candadoAbierto(row);
      }, { timeout: 20000 });
      if (!cerrado) {
        toast(`No se confirmó el bloqueo de ${e.dia} (${e.etiqueta}): revisa si ALMA pide confirmación`, true, 8000);
        return;
      }
    }
    toast(`${elegidas.length > 1 ? 'Registros bloqueados' : 'Registro bloqueado'} 🔒 (${describir(elegidas)})`, false, 5000);
  }

  // ---------------------------------------------------------------------------
  // Resaltado de indicaciones según el turno en que se solicitaron
  // ---------------------------------------------------------------------------
  const ESTADOS_MED = {
    vigente: 'Vigente',
    renovar: 'Por renovar',
    terminado: 'Terminado',
    suspendido: 'Suspendido',
  };

  function parseFecha(s) {
    const m = s && s.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
  }

  // Los turnos cambian a las 8:00 de lunes a viernes y a las 9:00 sábado y domingo
  // (sin feriados). Devuelve el inicio del turno que contiene `d`.
  function inicioTurno(d) {
    const cambio = (dia) => (dia.getDay() === 0 || dia.getDay() === 6 ? 9 : 8);
    const t = new Date(d);
    t.setHours(cambio(t), 0, 0, 0);
    if (t > d) {
      t.setDate(t.getDate() - 1);
      t.setHours(cambio(t), 0, 0, 0);
    }
    return t;
  }

  function fechaSolicitud(row) {
    const fecha = parseFecha(row.querySelector(SEL.ordenFecha)?.textContent);
    const hora = row.querySelector(SEL.ordenHora)?.textContent.match(/(\d{1,2}):(\d{2})/);
    if (fecha && hora) fecha.setHours(+hora[1], +hora[2]);
    return fecha;
  }

  const nombreOrden = (row) => row.querySelector(SEL.ordenNombre)?.textContent.replace(/\s+/g, ' ').trim() || '';

  // Aunque ALMA las deje 24 h, la receta se renueva cada mañana y lo agregado en el
  // turno es para ese turno:
  //  vigente     solicitada en el turno actual
  //  renovar     del turno anterior y aún sin una indicación más nueva del mismo fármaco
  //  terminado   reemplazada por una más nueva, "UNA VEZ" de un turno pasado, o más antigua
  // `ultimas`: nombre → fecha de solicitud más reciente en la misma tabla, sin contar las
  // suspendidas ni las "UNA VEZ": una dosis extra o una indicación anulada no reemplazan a
  // la indicación con horario del turno anterior, que sigue "por renovar".
  const ordenSuspendida = (row) =>
    /Estado:\s*(Suspendido|Descontinuado|Anulado|Cancelado)|Descontinuado el:\s*\d/i.test(row.querySelector(SEL.ordenTexto)?.textContent || '');
  const ordenUnaVez = (row) => /\bUNA VEZ\b/i.test(row.querySelector(SEL.ordenLinea)?.textContent || '');
  // Lo que se lee de cada fila (una sola vez por vuelta)
  const datosOrden = (row) => ({
    fecha: fechaSolicitud(row), suspendida: ordenSuspendida(row), unaVez: ordenUnaVez(row), nombre: nombreOrden(row),
  });
  // Inicio del turno actual y del anterior
  function turnosActuales() {
    const actual = inicioTurno(new Date());
    return { actual, anterior: inicioTurno(new Date(actual.getTime() - 1)) };
  }

  function clasificarOrden(row, ultimas, d = datosOrden(row), turnos = turnosActuales()) {
    if (d.suspendida) return 'suspendido';
    const { fecha } = d;
    if (!fecha) return null;
    if (fecha >= turnos.actual) return 'vigente';
    if (fecha < turnos.anterior || d.unaVez) return 'terminado';
    return ultimas?.get(d.nombre) > fecha ? 'terminado' : 'renovar';
  }

  let ocultarTerminados = false;
  try { ocultarTerminados = localStorage.getItem('almah-ocultar-terminados') === '1'; } catch (e) { /* sin storage */ }

  // Interruptor sobre la tabla: apaga el resaltado (colores, insignias y "Ocultar
  // terminados"). La clasificación se sigue calculando para la ventana de prescripción.
  let filtroMeds = true;
  try { filtroMeds = localStorage.getItem('almah-filtro-meds') !== '0'; } catch (e) { /* sin storage */ }

  function aplicarFiltroMeds() {
    document.documentElement.classList.toggle('almah-sin-filtro-meds', !filtroMeds);
    const tabla = document.querySelector(SEL.ordenTabla);
    if (!tabla || tabla.previousElementSibling?.classList.contains('almah-filtro-meds')) return;
    document.querySelectorAll('.almah-filtro-meds').forEach((e) => e.remove());
    const barra = document.createElement('label');
    barra.className = 'almah-filtro-meds';
    barra.title = 'Resalta cada indicación según el turno en que se solicitó (Asistente ALMA)';
    barra.innerHTML = '<input type="checkbox"><span class="almah-switch"></span><span>Resaltado ⚡: <b>Vigente</b> · <b>Por renovar</b> · <b>Terminado</b> · <b>Suspendido</b></span><span class="almah-ocultas" hidden title="Mostrar las indicaciones terminadas y suspendidas"></span>';
    barra.querySelector('.almah-ocultas').addEventListener('click', (ev) => {
      ev.preventDefault(); // no cambia el interruptor del resaltado
      toggleTerminados();
    });
    const chk = barra.querySelector('input');
    chk.checked = filtroMeds;
    chk.addEventListener('change', () => {
      filtroMeds = chk.checked;
      try { localStorage.setItem('almah-filtro-meds', filtroMeds ? '1' : '0'); } catch (e) { /* sin storage */ }
      aplicarFiltroMeds();
      resaltarMedicamentos();
      actualizarPanelContextual();
      toast(filtroMeds ? 'Resaltado de medicamentos activado' : 'Resaltado de medicamentos desactivado');
    });
    tabla.before(barra);
  }

  function resaltarMedicamentos() {
    const filas = [...document.querySelectorAll(SEL.ordenRow)].filter((row) => /-row-\d+$/.test(row.id));
    const ultimasPorTabla = new Map(); // id de la tabla → (nombre → fecha más reciente)
    const tablaDe = (row) => row.id.replace(/-row-\d+$/, '');
    const datos = new Map(filas.map((row) => [row, datosOrden(row)]));
    const turnos = turnosActuales();
    filas.forEach((row) => {
      const { fecha, suspendida, unaVez, nombre } = datos.get(row);
      if (!fecha || suspendida || unaVez) return;
      if (!ultimasPorTabla.has(tablaDe(row))) ultimasPorTabla.set(tablaDe(row), new Map());
      const ultimas = ultimasPorTabla.get(tablaDe(row));
      if (!(ultimas.get(nombre) >= fecha)) ultimas.set(nombre, fecha);
    });
    filas.forEach((row) => {
      const estado = clasificarOrden(row, ultimasPorTabla.get(tablaDe(row)), datos.get(row), turnos);
      if (row.dataset.almahMed !== (estado || '')) {
        row.dataset.almahMed = estado || '';
        row.querySelector('.almah-badge')?.remove();
        if (estado) {
          const badge = document.createElement('span');
          badge.className = `almah-badge almah-badge-${estado}`;
          badge.textContent = ESTADOS_MED[estado];
          row.querySelector(SEL.ordenNombre)?.before(badge);
        }
      }
      row.classList.toggle(
        'almah-oculto',
        filtroMeds && ocultarTerminados && (estado === 'terminado' || estado === 'suspendido')
      );
    });
    // Aviso de cuántas indicaciones están ocultas (clic: volver a mostrarlas)
    const ocultas = filas.filter((row) => row.classList.contains('almah-oculto')).length;
    const aviso = document.querySelector('.almah-filtro-meds .almah-ocultas');
    if (aviso) {
      aviso.hidden = !ocultas;
      aviso.textContent = `${ocultas} ${ocultas === 1 ? 'indicaci\u00f3n oculta' : 'indicaciones ocultas'} \u00b7 clic para verlas`;
    }
  }

  function toggleTerminados() {
    ocultarTerminados = !ocultarTerminados;
    try { localStorage.setItem('almah-ocultar-terminados', ocultarTerminados ? '1' : '0'); } catch (e) { /* sin storage */ }
    resaltarMedicamentos();
    actualizarPanelContextual();
    toast(ocultarTerminados ? 'Ocultando terminados y suspendidos' : 'Mostrando todas las indicaciones');
  }

  // ---------------------------------------------------------------------------
  // Filtro de resultados en "Búsqueda de Indicaciones"
  // ---------------------------------------------------------------------------
  const sinTildes = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  let mostrarIndicOcultas = false;

  // Interruptor del filtro (se recuerda por perfil): activo por defecto solo para médicos
  const claveFiltroIndic = () => `almah-filtro-indic-${perfilActual()}`;
  function filtroIndicActivo() {
    try {
      const v = localStorage.getItem(claveFiltroIndic());
      if (v !== null) return v === '1';
    } catch (e) { /* sin storage */ }
    return esMedico();
  }

  function decorarFiltroIndicaciones() {
    const fila = document.querySelector(SEL.indicBuscar)?.closest('.componentRow');
    if (!fila) return;
    let barra = fila.parentElement.querySelector(':scope > .almah-filtro-indic');
    if (!barra) {
      barra = document.createElement('label');
      barra.className = 'almah-filtro-meds almah-filtro-indic';
      barra.title = 'Oculta en la búsqueda ítems poco usados (ortesis, domiciliarios, pediatría…) (Asistente ALMA)';
      barra.innerHTML = '<input type="checkbox"><span class="almah-switch"></span><span>Ocultar ítems poco usados en la búsqueda</span>';
      const chk = barra.querySelector('input');
      chk.addEventListener('change', () => {
        try { localStorage.setItem(claveFiltroIndic(), chk.checked ? '1' : '0'); } catch (e) { /* sin storage */ }
        mostrarIndicOcultas = false;
        filtrarBusquedaIndicaciones();
        toast(chk.checked ? 'Filtro de búsqueda activado' : 'Filtro de búsqueda desactivado: se muestran todos los resultados');
      });
    }
    const destino = fila.parentElement.querySelector(':scope > .almah-examenes') || fila;
    if (destino.nextElementSibling !== barra) destino.after(barra);
    const chk = barra.querySelector('input');
    if (chk.checked !== filtroIndicActivo()) chk.checked = filtroIndicActivo();
  }

  function filtrarBusquedaIndicaciones() {
    document.querySelectorAll(SEL.indicResultados).forEach(filtrarTablaIndicaciones);
  }

  function filtrarTablaIndicaciones(tabla) {
    const cont = tabla.parentElement;
    if (!cont) return;
    const activo = filtroIndicActivo();
    let ocultas = 0;
    tabla.querySelectorAll(SEL.indicRow).forEach((row) => {
      if (!/-row-\d+$/.test(row.id)) return;
      const nombre = sinTildes(row.querySelector(SEL.indicNombre)?.textContent || '');
      const ocultar = activo && CONFIG.ocultarEnBusquedaIndicaciones.some((re) => re.test(nombre));
      if (ocultar) ocultas++;
      row.classList.toggle('almah-oculto', ocultar && !mostrarIndicOcultas);
      row.classList.toggle('almah-filtrada', ocultar && mostrarIndicOcultas);
    });

    let aviso = cont.querySelector(':scope > .almah-aviso');
    if (!ocultas) {
      aviso?.remove();
      return;
    }
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.className = 'almah-aviso';
      aviso.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        mostrarIndicOcultas = !mostrarIndicOcultas;
        filtrarBusquedaIndicaciones();
      });
      tabla.before(aviso);
    }
    const txt = mostrarIndicOcultas
      ? `Mostrando ${ocultas} resultado(s) filtrado(s) · clic para ocultarlos`
      : `${ocultas} resultado(s) oculto(s) por filtro · clic para mostrarlos`;
    if (aviso.textContent !== txt) aviso.textContent = txt;
  }

  // ---------------------------------------------------------------------------
  // Exámenes frecuentes: barra bajo "Búsqueda de Indicaciones"
  // ---------------------------------------------------------------------------
  const normalizar = (s) => sinTildes(s).replace(/\s+/g, ' ');
  // En la lista de pendientes ALMA omite prefijos como "(UREA) " o "(CKMB) "
  const clave = (s) => normalizar(s).replace(/^\([^)]*\)\s*/, '');
  const pendientes = () =>
    [...document.querySelectorAll(SEL.pendienteRow)].filter((r) => /-row-\d+$/.test(r.id) && isVisible(r));

  // Menú desplegable agrupado. Cada opción es un ítem { titulo, buscar, nombre|producto, via? }
  // `modo`: modo programado (🧪 Lab 6 AM / ⏰ Receta 8 AM) que se respeta al agregar
  function crearMenu(titulo, grupos, { modo = null } = {}) {
    const sel = document.createElement('select');
    sel.className = 'almah-select';
    sel.title = `Agregar a la lista: ${titulo.toLowerCase()}`;
    sel.appendChild(new Option(`${titulo} ▾`, ''));
    const items = [];
    grupos.forEach((g) => {
      const destino = g.grupo ? document.createElement('optgroup') : sel;
      if (g.grupo) destino.label = g.grupo;
      g.items.forEach((it) => {
        items.push(it);
        destino.appendChild(new Option(it.titulo, String(items.length - 1)));
      });
      if (g.grupo) sel.appendChild(destino);
    });
    sel.addEventListener('click', (e) => e.stopPropagation());
    sel.addEventListener('change', () => {
      const it = items[+sel.value];
      sel.value = '';
      if (!it) return;
      const { titulo: t, items: varios, ...item } = it;
      const set = { titulo: t, items: varios || [item] }; // opción con uno o varios ítems
      run(t, () => (modo ? modo.agregar((nota) => agregarExamenes(set, nota)) : agregarExamenes(set)));
    });
    return sel;
  }

  // ---- ⚙️ Programar un cuidado de enfermería ya agregado (sin guardar la indicación) ----
  // Abre el ítem, pone prioridad, frecuencia, duración "Por N Día(s)", las horas del
  // Modelo Dosificación y presiona Guardar del detalle, que solo lo
  // deja listo en la lista: la enfermera revisa y guarda con su contraseña.
  // Texto de la fila sin los controles del script (sin copiar la fila: corre en cada vuelta)
  const textoPendiente = (row) => {
    if (!row.querySelector('.almah-prog-fila')) return row.textContent.replace(/\s+/g, ' ').trim();
    const recorrido = document.createTreeWalker(row, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeType === 1 && n.classList.contains('almah-prog-fila') ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT),
    });
    let texto = '';
    for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) if (n.nodeType === 3) texto += n.data;
    return texto.replace(/\s+/g, ' ').trim();
  };

  // Un ítem con horario personalizado (ALMA agrega "(Variable)") ya está programado: ALMA no
  // deja cambiarle la frecuencia, así que se marca y se quitan las opciones.
  function decorarPendientesCuidados() {
    for (const row of pendientes()) {
      const programado = textoPendiente(row).includes('(Variable)');
      row.classList.toggle('almah-programado', programado);
      const actual = row.querySelector('.almah-prog-fila');
      if (actual && actual.classList.contains('almah-prog-ok') === programado) continue;
      actual?.remove();
      const celda = [...row.querySelectorAll('td')].find((td) => td.textContent.includes('\u2014')) || row.lastElementChild;
      if (programado) {
        const ok = Object.assign(document.createElement('div'), {
          className: 'almah-prog-fila almah-prog-ok',
          textContent: '✔ Programado',
          title: 'Ya tiene horario (Modelo Dosificación). Para programarlo distinto, elimínalo y agrégalo de nuevo.',
        });
        celda.appendChild(ok);
        continue;
      }
      const dias = document.createElement('select');
      dias.className = 'almah-select';
      dias.title = 'Duración (Por N días)';
      CONFIG.programarCuidados.dias.forEach((n) => dias.appendChild(new Option(`${n} día${n > 1 ? 's' : ''}`, String(n))));
      const sel = document.createElement('select');
      sel.className = 'almah-select almah-prog-item';
      sel.title = 'Frecuencia (entre paréntesis, las horas del Modelo Dosificación)';
      sel.appendChild(new Option('Frecuencia ▾', ''));
      CONFIG.programarCuidados.opciones.forEach((o, i) => sel.appendChild(new Option(o.titulo, String(i))));
      // Solo el botón inicia la automatización (elegir en las listas no hace nada)
      const btn = mkBtn('⚙️ Programar', 'Prioridad normal, frecuencia, duración y horario (no guarda la indicación)', () => {
        const op = CONFIG.programarCuidados.opciones[+sel.value];
        if (!sel.value || !op) {
          toast('Elige primero la frecuencia', true);
          return;
        }
        run('Programar', () => programarCuidado(textoPendiente(row), op, +dias.value));
      });
      for (const el of [sel, dias, btn]) for (const ev of ['click', 'mousedown', 'mouseup']) el.addEventListener(ev, (e) => e.stopPropagation());
      celda.appendChild(Object.assign(document.createElement('div'), { className: 'almah-prog-fila' })).append(dias, sel, btn);
    }
  }

  // Campo de búsqueda (lookup) de ALMA: escribe y elige la opción cuyo texto empieza igual
  async function elegirLookup(campo, texto) {
    const id = SEL.detalle(campo).slice(1);
    const inp = document.getElementById(id);
    if (!inp) throw new Error(`no está el campo ${campo}`);
    if (normalizar(inp.value) === normalizar(texto)) return;
    inp.focus();
    inp.value = texto;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    const fila = await waitFor(() => [...document.querySelectorAll(`tr[id^="${id}-lookupRow-"]`)]
      .find((r) => normalizar(r.querySelector('td')?.textContent || '').trim() === normalizar(texto)), { timeout: 8000 });
    if (!fila) throw new Error(`no encontré "${texto}" en ${campo}`);
    fila.click();
    // ALMA puede deshacer el cambio (p. ej. frecuencia con horario personalizado): se revisa después
    await sleep(1500);
    if (normalizar(inp.value) !== normalizar(texto))
      throw new Error(`ALMA no aceptó "${texto}" en ${campo} (quedó "${inp.value}"). Si el ítem ya tiene un horario personalizado, elimínalo y agrégalo de nuevo`);
  }

  function escribirDetalle(campo, valor) {
    const el = document.querySelector(SEL.detalle(campo));
    if (!el) throw new Error(`no está el campo ${campo}`);
    if (el.value !== valor) fijarCampo(el, valor);
  }

  async function programarCuidado(texto, op, dias = 1) {
    const row = pendientes().find((r) => textoPendiente(r) === texto);
    if (!row) throw new Error('el ítem ya no está en la lista');
    comprobarPaciente();
    const celda = [...row.querySelectorAll('td')].find((td) => td.textContent.includes('\u2014')) || row;
    const blanco = [...celda.querySelectorAll('span, a, div')].find((e) => e.children.length === 0 && e.textContent.trim()) || celda;
    blanco.click();
    if (!(await waitFor(SEL.detalle('OECPRDesc'), { timeout: 15000 }))) throw new Error('no se abrió el detalle del ítem');
    await sleep(800);
    toast(`Programando: ${op.titulo}…`);
    await elegirLookup('OECPRDesc', CONFIG.programarCuidados.prioridad);
    await elegirLookup('RMFrequency', op.frecuencia);
    await elegirLookup('ITM2DurationType', 'Por');
    escribirDetalle('ITM2DurationValue', String(dias));
    await sleep(500);
    await elegirLookup('ITM2DurationUnit', CONFIG.programarCuidados.unidadDias);
    await sleep(1200);
    const fin = `${document.querySelector(SEL.detalle('OEORIEndDate'))?.value} ${document.querySelector(SEL.detalle('OEORIEndTime'))?.value}`;
    // Modelo Dosificación: una fila por hora
    document.querySelector(SEL.detalleDosis)?.click();
    const horas = await waitFor(() => {
      const h = [...document.querySelectorAll(SEL.dosisHora)].filter(isVisible);
      return h.length ? h : null;
    }, { timeout: 15000 });
    if (!horas) throw new Error('no se abrió el Modelo Dosificación');
    if (horas.length !== op.horas.length)
      throw new Error(`el Modelo Dosificación tiene ${horas.length} horas y se esperaban ${op.horas.length}: revísalo a mano`);
    for (const [i, el] of horas.entries()) {
      if (el.value !== op.horas[i]) fijarCampo(el, op.horas[i]);
      await sleep(300);
    }
    document.querySelector(SEL.dosisActualizar)?.click();
    if (!(await waitFor(() => isVisible(document.querySelector(SEL.detalle('OECPRDesc'))) && !document.querySelector(SEL.dosisHora), { timeout: 15000 })))
      throw new Error('no volvió al detalle después del Modelo Dosificación');
    await sleep(800);
    comprobarPaciente();
    document.querySelector(SEL.detalleGuardar)?.click();
    if (!(await waitFor(() => pendientes().length, { timeout: 15000 }))) throw new Error('no volvió a la lista');
    await waitFor(() => pendientes().some((r) => textoPendiente(r).includes(op.frecuencia)), { timeout: 8000 });
    decorarPendientesCuidados();
    toast(`Programado: ${op.titulo}, por ${dias} día${dias > 1 ? 's' : ''} (hasta ${fin}). Revisa y guarda con tu contraseña.`, false, 7000);
  }

  // Reposo/Régimen: opciones con el nombre exacto de ALMA ("REGIMEN CERO" → "CERO")
  const gruposDeNombres = (grupo) =>
    (grupo.grupos || [{ opciones: grupo.opciones }]).map((g) => ({
      grupo: g.grupo,
      items: g.opciones.map((o) => ({ titulo: o.replace(/^(REGIMEN|REPOSO) /, ''), buscar: o, nombre: o })),
    }));

  function filaBarra(etiqueta, ...controles) {
    const fila = document.createElement('div');
    fila.className = 'almah-fila';
    fila.appendChild(Object.assign(document.createElement('span'), {
      className: 'almah-examenes-titulo', textContent: etiqueta,
    }));
    fila.append(...controles);
    return fila;
  }

  function decorarIndicaciones() {
    const enfermeria = esEnfermeria();
    if (!esMedico() && !enfermeria) return;
    const inp = document.querySelector(SEL.indicBuscar);
    const fila = inp?.closest('.componentRow');
    if (!fila || fila.parentElement.querySelector('.almah-examenes')) return;
    const bar = document.createElement('div');
    bar.className = 'almah-examenes';
    // Cuidados de Enfermería (misma pantalla de órdenes): solo el inicio a las 8 AM
    if (enfermeria) bar.append(filaBarra('Cuidados:', modoCuidados.boton()));
    else bar.append(
      filaBarra('Indicaciones:',
        ...CONFIG.indicacionesRapidas.map((g) => crearMenu(g.titulo, gruposDeNombres(g), { modo: modoIndicaciones })),
        crearMenu('Fármacos', CONFIG.farmacos, { modo: modoIndicaciones }),
        crearMenu('Hemoglucotest', CONFIG.hemoglucotest, { modo: modoIndicaciones }),
        modoIndicaciones.boton()),
      filaBarra('Exámenes:',
        ...CONFIG.examenesGrupos.map((g) => crearMenu(g.titulo, [{ items: g.items }], { modo: modoExamenes })),
        modoExamenes.boton()),
    );
    fila.after(bar);
  }

  // ---- Programar a una hora fija: 🧪 Lab 6 AM (exámenes) y ⏰ Receta 8 AM (reposo, régimen, fármacos) ----
  // Los campos "Fecha de Inicio"/"Hora Inicio" de la cabecera se aplican a lo que se
  // agregue DESPUÉS (no cambian lo que ya está en la lista): se fijan, se agrega y se
  // restauran. Cada modo se mantiene mientras sigas en el mismo paciente (N° de episodio);
  // al abrir otro paciente se apaga solo. En el mapa (sin banner) conserva el estado.
  const dosDigitos = (n) => String(n).padStart(2, '0');
  const fechaHora = (d, h) => ({
    fecha: `${dosDigitos(d.getDate())}/${dosDigitos(d.getMonth() + 1)}/${d.getFullYear()}`,
    hora: `${dosDigitos(h)}:00`,
  });

  // Próximas 06:00: antes de medianoche → mañana; entre 00:00 y 06:00 → hoy
  function proximaHoraExamenes() {
    const d = new Date();
    if (d.getHours() >= CONFIG.horaExamenes) d.setDate(d.getDate() + 1);
    return fechaHora(d, CONFIG.horaExamenes);
  }

  // 08:00 del día; entre 00:00 y 06:00, las 08:00 del día anterior
  function horaIndicacionesDelTurno() {
    const d = new Date();
    if (d.getHours() < CONFIG.corteIndicaciones) d.setDate(d.getDate() - 1);
    return fechaHora(d, CONFIG.horaIndicaciones);
  }

  function fijarCampo(el, valor) {
    el.focus();
    el.value = valor;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.blur();
  }

  // Fecha y hora actuales en el formato de la cabecera
  const ahoraCabecera = () => {
    const d = new Date();
    return { fecha: fechaHora(d, 0).fecha, hora: `${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}` };
  };

  // Escribe { fecha, hora } en "Fecha de Inicio"/"Hora Inicio" de la cabecera
  // Fecha y hora van siempre juntas: estas esperas no se cortan al cancelarse un flujo
  // (también se llama fuera de los flujos), para no dejar la fecha cambiada y la hora no.
  async function fijarCabecera(obj) {
    const fd = document.querySelector(SEL.inicioFecha);
    const ft = document.querySelector(SEL.inicioHora);
    if (!fd || !ft) return false;
    if (fd.value !== obj.fecha) {
      fijarCampo(fd, obj.fecha);
      await pausa(300);
    }
    if (ft.value !== obj.hora) {
      fijarCampo(ft, obj.hora);
      await pausa(300);
    }
    return true;
  }

  // Botones ⏰ Receta 8 AM / 🧪 Lab 6 AM: solo uno activo a la vez. Activo, la cabecera
  // queda en su hora, así todo lo que se agregue (menús del script o buscador de ALMA) toma
  // esa hora; al desactivarlo vuelve a la fecha y hora actuales. Se mantiene mientras sigas
  // en el mismo paciente (al volver a Indicaciones se reaplica); con otro paciente se apaga.
  // clave: identifica el modo; titulo: para avisos; etiqueta: texto del botón (activo agrega "✓ 16/10")
  const modosProgramados = [];
  function crearModoProgramado({ clave, etiqueta, titulo, calcular }) {
    // Solo en memoria: el modo guarda el N° de episodio del paciente, que no debe quedar en
    // el almacenamiento del navegador. Al recargar la página el modo se apaga.
    const m = { activo: false, episodio: null, campo: null };
    try { sessionStorage.removeItem(clave); } catch (e) { /* sin storage */ } // lo que dejó una versión anterior
    const actualizar = (b) => {
      const { fecha, hora } = calcular();
      b.classList.toggle('almah-activo', m.activo);
      b.setAttribute('aria-pressed', String(m.activo));
      b.textContent = m.activo ? `${etiqueta} ✓ ${fecha.slice(0, 5)}` : etiqueta;
      b.title = m.activo
        ? `Activo (solo para este paciente): la cabecera quedó en ${fecha} ${hora}; todo lo que agregues (menús o buscador) queda a esa hora. Clic para volver a la hora actual.`
        : `Clic para dejar la cabecera en ${fecha} ${hora}: ${titulo.toLowerCase()} y todo lo que agregues quedará a esa hora.`;
    };
    const redibujar = () => document.querySelectorAll('[data-almah-modo]').forEach((b) =>
      modosProgramados.find((o) => o.clave === b.dataset.almahModo)?.actualizar(b));
    Object.assign(m, { clave, etiqueta, actualizar });
    m.activar = async () => {
      // Sin N° de episodio en pantalla no hay a qué paciente atar el modo
      const episodio = episodioActual();
      if (!episodio) throw new Error('la pantalla aún no muestra el N° de episodio del paciente: no se activó. Espera a que termine de cargar y repite');
      for (const o of modosProgramados) if (o !== m && o.activo) await o.desactivar({ restaurar: false, aviso: false });
      Object.assign(m, { activo: true, episodio });
      redibujar();
      const obj = calcular();
      await fijarCabecera(obj);
      m.campo = document.querySelector(SEL.inicioFecha);
      toast(`${etiqueta}: la cabecera quedó en ${obj.fecha} ${obj.hora}; lo que agregues queda a esa hora`, false, 5000);
    };
    m.desactivar = async ({ restaurar = true, aviso = true } = {}) => {
      Object.assign(m, { activo: false, episodio: null, campo: null });
      redibujar();
      if (restaurar) await fijarCabecera(ahoraCabecera());
      if (aviso) toast(`${etiqueta} desactivado: la cabecera vuelve a la fecha y hora actuales`);
    };
    // Apaga el modo si cambió el paciente (la cabecera de la otra ficha no se toca)
    m.revisar = () => {
      const ep = episodioActual();
      if (!m.activo || !ep || ep === m.episodio) return false;
      m.desactivar({ restaurar: false, aviso: false });
      toast(`${etiqueta} desactivado: cambiaste de paciente`);
      return true;
    };
    // Al (re)abrir Indicaciones con el modo activo, la cabecera nueva se ajusta una vez.
    // Solo si el encabezado ya muestra al paciente del modo: mientras no lo muestre (o
    // muestre a otro), la cabecera no se toca.
    m.aplicarSiHaceFalta = () => {
      const fd = document.querySelector(SEL.inicioFecha);
      if (!m.activo || !fd || fd === m.campo || episodioActual() !== m.episodio) return;
      m.campo = fd;
      fijarCabecera(calcular()).catch((e) => console.error('[ALMA Helper]', etiqueta, e));
    };
    m.boton = () => {
      const b = mkBtn('', '', () => {
        m.revisar();
        run(etiqueta, () => (m.activo ? m.desactivar() : m.activar()));
      });
      b.classList.add('almah-programar');
      b.dataset.almahModo = clave;
      actualizar(b);
      return b;
    };
    // agregar(nota): con el modo activo se asegura la cabecera antes de agregar
    m.agregar = async (agregar) => {
      m.revisar();
      if (!m.activo) return agregar('');
      if (episodioActual() !== m.episodio)
        throw new Error(`${etiqueta} está activo, pero la pantalla aún no muestra el N° de episodio del paciente: no se agregó nada. Espera a que termine de cargar y repite`);
      const obj = calcular();
      await fijarCabecera(obj);
      return agregar(`programados para ${obj.fecha} ${obj.hora}`);
    };
    modosProgramados.push(m);
    return m;
  }

  const modoExamenes = crearModoProgramado({
    clave: 'almah-6am', etiqueta: '🧪 Lab 6 AM', titulo: 'Exámenes', calcular: proximaHoraExamenes,
  });
  const modoIndicaciones = crearModoProgramado({
    clave: 'almah-8am', etiqueta: '⏰ Receta 8 AM', titulo: 'Reposo, régimen y fármacos', calcular: horaIndicacionesDelTurno,
  });
  // Cuidados de Enfermería (perfil enfermería): misma hora que la receta
  const modoCuidados = crearModoProgramado({
    clave: 'almah-8am-enf', etiqueta: '⏰ Inicio 8 AM', titulo: 'Los cuidados', calcular: horaIndicacionesDelTurno,
  });
  // Al apagar el script con el interruptor: ningún modo queda activo sin un botón que lo
  // muestre. Si la cabecera en pantalla es la del paciente del modo, vuelve a la fecha y
  // hora actuales (y se avisa); la de otra pantalla no se toca.
  function apagarModosProgramados() {
    modosProgramados.filter((m) => m.activo).forEach((m) => {
      const restaurar = !!document.querySelector(SEL.inicioFecha) && episodioActual() === m.episodio;
      m.desactivar({ restaurar, aviso: false }).then(() => toast(restaurar
        ? `Asistente ALMA desactivado. ${m.etiqueta} se apagó y la cabecera volvió a la fecha y hora actuales`
        : `Asistente ALMA desactivado. ${m.etiqueta} se apagó; revisa la fecha de la cabecera de Indicaciones`, false, 7000))
        .catch((e) => {
          console.error('[ALMA Helper]', m.etiqueta, e);
          toast(`Asistente ALMA desactivado. ${m.etiqueta} se apagó; revisa la fecha de la cabecera de Indicaciones`, true, 7000);
        });
    });
  }

  // Si quedaron los dos activos (versión anterior), se deja solo la receta
  if (modoExamenes.activo && modoIndicaciones.activo) modoExamenes.desactivar({ restaurar: false, aviso: false });


  // Busca cada ítem (examen, indicación o fármaco) y presiona su "+" (ver agregarExamenes).
  // Nombre "específico" de un resultado: el producto (desc2, p. ej. "ENOXAPARINA JERINGA
  // PRE-LLENADA 40 MG/0.4 ML") si existe; si no, el nombre (desc1, p. ej. "Hemograma (…)").
  const nombresResultado = (r) => {
    const d1 = r.querySelector(SEL.indicNombre)?.textContent || '';
    const d2 = r.querySelector(SEL.indicProducto)?.textContent || '';
    return { d1: normalizar(d1), d2: normalizar(d2), especifico: d2.trim() ? d2 : d1 };
  };

  // Busca cada ítem (examen, indicación o fármaco) y presiona su "+": solo lo agrega a
  // la lista de pendientes. Ítem: { buscar, nombre } o, para fármacos, { buscar, producto }.
  let ultimaBusquedaIndic = 0;
  async function agregarExamenes(set, nota = '') {
    const inp = document.querySelector(SEL.indicBuscar);
    if (!inp) throw new Error('abra la página de Indicaciones');
    // Cada pendiente es "A — B — C…" (p. ej. "REPOSO ABSOLUTO — UNA VEZ" o
    // "ACIDO ACETILSALICILICO — ACIDO ACETILSALICILICO COMPRIMIDO 100 MG — …")
    const segmentos = () => pendientes().flatMap((r) => r.textContent.split('\u2014').slice(0, 2).map(clave));
    const agregados = [];
    const omitidos = [];
    const fallidos = [];
    for (const [i, item] of set.items.entries()) {
      const etiqueta = item.nombre || item.producto;
      const objetivo = normalizar(etiqueta);
      // Mezclas (con `via`): en pendientes el nombre lleva un sufijo ("… Solución Inyectable")
      const yaEsta = (nombre) => segmentos().some((g) => g === clave(nombre) || (item.via && g.startsWith(clave(nombre))));
      if (yaEsta(etiqueta)) { omitidos.push(etiqueta); continue; }
      toast(`${set.titulo}: agregando ${etiqueta} (${i + 1}/${set.items.length})…`, false, 20000);
      // Pausa mínima entre búsquedas: ALMA deja de responder si se buscan muchas seguidas
      const espera = ultimaBusquedaIndic + CONFIG.pausaBusquedaIndicMs - Date.now();
      if (espera > 0) await sleep(espera);
      ultimaBusquedaIndic = Date.now();
      inp.focus();
      inp.value = item.buscar;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      ['keydown', 'keypress', 'keyup'].forEach((t) =>
        inp.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', keyCode: 13, which: 13, bubbles: true }))
      );
      // Preferir coincidencia exacta ("Magnesio") sobre prefijo ("Magnesio en orina")
      const fila = await waitFor(() => {
        const filas = [...document.querySelectorAll(SEL.indicRow)]
          .filter((r) => /-row-\d+$/.test(r.id))
          .map((r) => ({ r, ...nombresResultado(r) }));
        const campo = item.producto ? 'd2' : 'd1';
        return (filas.find((f) => f[campo] === objetivo) || filas.find((f) => f[campo].startsWith(objetivo)))?.r;
      }, { timeout: 15000 });
      if (!fila) { fallidos.push(etiqueta); continue; }
      // Con el nombre completo del resultado ("Hemograma (incluye …)") se evita duplicar
      if (yaEsta(nombresResultado(fila).especifico)) { omitidos.push(etiqueta); continue; }
      // Algunos fármacos (p. ej. heparina) no tienen "+": la flecha › abre la elección
      // de vía ("INTRAVENOSA - Infusión Continua"…) y ahí está el "+".
      let agregar = fila.querySelector(SEL.indicAgregar);
      if (!agregar && item.via) {
        fila.querySelector(SEL.indicVias)?.click();
        const via = normalizar(item.via);
        const filaVia = await waitFor(() =>
          [...document.querySelectorAll(SEL.indicRow)].find(
            (r) => /-row-\d+$/.test(r.id) && nombresResultado(r).d1 === via
          ), { timeout: 15000 });
        agregar = filaVia?.querySelector(SEL.indicAgregar);
      }
      if (!agregar) { fallidos.push(`${etiqueta} (requiere elegir vía)`); continue; }
      const antes = pendientes().length;
      comprobarPaciente();
      agregar.click();
      if (await waitFor(() => pendientes().length > antes, { timeout: 15000 })) agregados.push(etiqueta);
      else fallidos.push(etiqueta);
      await sleep(1000); // no saturar el buscador de ALMA
    }
    inp.value = ''; // dejar el buscador limpio
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    const partes = [];
    if (agregados.length) partes.push(`agregados: ${agregados.join(', ')}`);
    if (omitidos.length) partes.push(`ya estaban: ${omitidos.join(', ')}`);
    if (fallidos.length) partes.push(`NO encontrados: ${fallidos.join(', ')}`);
    if (nota && agregados.length) partes.push(nota);
    toast(`${set.titulo} → ${partes.join(' · ')}. Revisa y guarda la lista.`, fallidos.length > 0, 9000);
  }

  // ---------------------------------------------------------------------------
  // 🫀 Procedimientos: ecocardiograma (Sol. Proc. Amb) y coronariografía (Solicitud
  // Pabellón), según CONFIG.procedimientos. Abre el formulario de ALMA del paciente, llena
  // lo fijo y muestra una ventana con lo que decide el médico (prioridad, diagnóstico,
  // fundamentos, hemodinamista). "Aceptar" lo pasa al formulario y deja Guardar resaltado:
  // NUNCA guarda. "Completar en ALMA" deja el formulario para seguir a mano.
  // ---------------------------------------------------------------------------

  // Filas de un buscador (lookup) de ALMA, con el texto de cada columna normalizado
  const filasBuscador = (id) => [...document.querySelectorAll(`tr[id^="${id}-lookupRow-"]`)]
    .map((fila) => ({ fila, celdas: [...fila.querySelectorAll('td')].map((td) => normalizar(td.textContent)) }));

  // Escribe `buscar` en el buscador `id` y presiona la fila en que calza(celdas); si hay
  // varias, la que cumple preferir(celdas).
  async function elegirEnBuscador(id, buscar, calza, nombre, preferir = null) {
    const inp = document.getElementById(id);
    if (!inp) throw new Error(`no está el campo ${nombre}`);
    comprobarPaciente();
    // El buscador de ALMA a veces ignora una escritura: se reintenta (vaciar y escribir)
    let fila = null;
    for (let intento = 0; intento < 3 && !fila; intento++) {
      inp.focus();
      if (intento) {
        inp.value = '';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(300);
      }
      inp.value = buscar;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      fila = await waitFor(() => {
        const filas = filasBuscador(id).filter((f) => calza(f.celdas));
        return ((preferir && filas.find((f) => preferir(f.celdas))) || filas[0])?.fila;
      }, { timeout: 5000 });
    }
    if (!fila) throw new Error(`no encontré "${nombre}" en el buscador de ALMA`);
    fila.click();
    if (!(await waitFor(() => inp.value.trim(), { timeout: 5000 })))
      throw new Error(`ALMA no aceptó "${nombre}"`);
    await sleep(700);
  }

  // Vacía un buscador que se usó para consultar (y cierra su lista)
  function vaciarBuscador(id) {
    const inp = document.getElementById(id);
    if (!inp || !inp.value) return;
    inp.value = '';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
  }

  const ESTADO_TERMINADO = /egreso|anulad|cancelad|rechazad|cerrad/;

  // ••• → Solicitudes Clínicas → Sol. Proc. Amb → (aviso si ya hay una) → Nuevo
  async function abrirSolProcAmb(actionBtn, proc) {
    if (!document.querySelector(SEL.procAmbNuevo)) {
      await abrirMenuPaciente(actionBtn, MENU.solProcAmb);
      if (!(await waitFor(SEL.procAmbNuevo, { timeout: 15000 }))) throw new Error('no cargó Sol. Proc. Amb');
      await sleep(1000);
    }
    const previas = [...document.querySelectorAll(SEL.procAmbEspecialidadFila)]
      .filter((a) => normalizar(a.textContent).includes(proc.yaSolicitado))
      .map((a) => {
        const fila = a.id.replace(/-item-Department-link$/, '');
        const estado = document.getElementById(`${fila}-item-Status-link`)?.textContent.trim() || '';
        const fecha = document.getElementById(`${fila}-item-ApptDate-link`)?.textContent.trim() || '';
        return { estado, fecha };
      })
      .filter((p) => !ESTADO_TERMINADO.test(normalizar(p.estado)));
    if (previas.length) {
      const otra = await preguntar(
        `Este paciente ya tiene ${previas.length === 1 ? 'una solicitud' : `${previas.length} solicitudes`} de ${proc.titulo.toLowerCase()} sin egresar:`,
        [{ valor: true, texto: '➕ Crear otra de todas formas', tecla: 'o' }],
        previas.map((p) => `${p.estado || 'Sin estado'}${p.fecha ? ` · cita ${p.fecha}` : ''}`));
      if (!otra) return false;
    }
    comprobarPaciente();
    document.querySelector(SEL.procAmbNuevo).click();
    if (!(await waitFor(() => document.getElementById(SEL.procAmbCampo('CTLOCDesc')), { timeout: 15000 })))
      throw new Error('no se abrió la solicitud nueva');
    await sleep(1200);
    return true;
  }

  // ••• → Solicitud Pabellón
  async function abrirPabellon(actionBtn) {
    await abrirMenuPaciente(actionBtn, MENU.solPabellon);
    if (!(await waitFor(() => document.getElementById(SEL.pabellonCampo('RESCTLOCDR')), { timeout: 15000 })))
      throw new Error('no cargó Solicitud Pabellón');
    await sleep(1200);
    return true;
  }

  async function ponerCirujano(proc, cirujano) {
    const id = SEL.pabellonCampo('RBOPSurgeonDR');
    const esp = normalizar(proc.especialidadCirujano || '');
    const actual = normalizar(document.getElementById(id)?.value || '');
    const espActual = normalizar(document.getElementById(SEL.pabellonCampo('RBOPOperDepartmentDR'))?.value || '');
    if (actual === normalizar(cirujano.nombre) && (!esp || espActual === esp)) return;
    await elegirEnBuscador(id, cirujano.buscar, (c) => c[0] === normalizar(cirujano.nombre), cirujano.nombre,
      esp ? (c) => c.includes(esp) : null);
  }

  // Cómo se llena cada formulario: lo fijo y lo que viene de la ventana
  const FORMULARIOS = {
    ambulatorio: {
      nombre: 'Sol. Proc. Amb',
      campo: SEL.procAmbCampo,
      diagnostico: 'MRCIDDesc',
      fundamentos: 'WLSpecialRequirements',
      prioridad: 'WLPDesc',
      guardar: SEL.procAmbGuardar,
      abrir: abrirSolProcAmb,
      async llenarFijo(proc) {
        const c = SEL.procAmbCampo;
        await elegirEnBuscador(c('CTLOCDesc'), proc.especialidad.buscar,
          (x) => x.includes(normalizar(proc.especialidad.nombre)), proc.especialidad.nombre);
        await elegirEnBuscador(c('SERDesc'), proc.prestacion.buscar,
          (x) => x.includes(normalizar(proc.prestacion.nombre)), proc.prestacion.nombre);
      },
    },
    pabellon: {
      nombre: 'Solicitud Pabellón',
      campo: SEL.pabellonCampo,
      diagnostico: 'RBOPPreopDiagnDR',
      fundamentos: 'RBOPPreOpDiagnosis',
      prioridad: 'RBPDesc',
      guardar: SEL.pabellonGuardar,
      abrir: abrirPabellon,
      async llenarFijo(proc) {
        const c = SEL.pabellonCampo;
        await elegirEnBuscador(c('RESCTLOCDR'), proc.area.buscar,
          (x) => x.includes(normalizar(proc.area.nombre)), proc.area.nombre);
        await ponerCirujano(proc, proc.cirujanos[0]);
        // El código va en la 2ª columna; la búsqueda también trae p. ej. "1701019-1"
        await elegirEnBuscador(c('RBOPOperationDR'), proc.procedimiento.buscar,
          (x) => x[1] === normalizar(proc.procedimiento.codigo), `procedimiento ${proc.procedimiento.codigo}`);
        const tiempo = document.getElementById(c('RBOPEstimatedTime'));
        if (!tiempo) throw new Error('no está el campo Tiempo Estimado');
        comprobarPaciente();
        fijarCampo(tiempo, proc.tiempoMin);
        await sleep(500);
        await elegirEnBuscador(c('BODSDesc'), proc.sitio.buscar,
          (x) => x[0] === normalizar(proc.sitio.nombre), proc.sitio.nombre);
      },
    },
  };

  async function ponerPrioridad(form, valor) {
    const id = form.campo(form.prioridad);
    if (normalizar(document.getElementById(id)?.value || '') === normalizar(valor)) return;
    await elegirEnBuscador(id, valor, (c) => c[0] === normalizar(valor), `prioridad ${valor}`);
  }

  function resaltar(...els) {
    els.filter(Boolean).forEach((el) => el.classList.add('almah-resaltar'));
  }

  // Menú del botón: qué procedimiento, luego su formulario y la ventana
  async function solicitarProcedimiento(actionBtn) {
    const proc = await preguntar('¿Qué quieres solicitar?',
      CONFIG.procedimientos.map((p) => ({ valor: p, texto: `${p.icono} ${p.titulo}`, tecla: p.tecla })));
    if (!proc) return;
    const form = FORMULARIOS[proc.formulario];
    toast(`${proc.titulo}: abriendo ${form.nombre}…`, false, 15000);
    if (!(await form.abrir(actionBtn, proc))) return;
    toast(`${proc.titulo}: llenando los datos fijos…`, false, 30000);
    await form.llenarFijo(proc);
    await ponerPrioridad(form, proc.prioridad);
    toast(`${proc.titulo}: completa la ventana`, false, 2000);
    const r = await ventanaProcedimiento(proc, form);
    const diag = document.getElementById(form.campo(form.diagnostico));
    const fund = document.getElementById(form.campo(form.fundamentos));
    vaciarBuscador(form.campo(form.diagnostico)); // lo que quedó de buscar en la ventana
    await sleep(500);
    if (!r) {
      toast(`${proc.titulo}: el formulario quedó abierto sin guardar. Para descartarlo, sal con «Volver a:».`, false, 8000);
      return;
    }
    if (r.accion === 'alma') {
      resaltar(diag, fund);
      diag?.focus();
      toast(`${proc.titulo}: completa lo resaltado, revisa y presiona Guardar.`, false, 8000);
      return;
    }
    toast(`${proc.titulo}: completando el formulario…`, false, 30000);
    await ponerPrioridad(form, r.prioridad);
    if (r.cirujano) await ponerCirujano(proc, r.cirujano);
    await elegirEnBuscador(form.campo(form.diagnostico), r.diagnostico.codigo,
      (c) => c[0] === normalizar(r.diagnostico.codigo), `diagnóstico ${r.diagnostico.codigo}`);
    if (r.fundamentos) {
      if (!fund) throw new Error('no está el campo de fundamentos');
      comprobarPaciente();
      fijarCampo(fund, r.fundamentos);
    }
    const guardar = document.querySelector(form.guardar);
    resaltar(guardar);
    guardar?.scrollIntoView({ block: 'center' });
    toast(`${proc.titulo}: formulario completo. Revisa y guarda.`, false, 4000);
    mostrarGuardarSolicitud(proc, form, r);
  }

  // Tarjeta al medio de la pantalla con el resumen y un botón grande que presiona el
  // Guardar de ALMA. Lo presiona el médico: el script no guarda por su cuenta. Antes de
  // presionarlo comprueba que siga el mismo formulario del mismo paciente.
  function mostrarGuardarSolicitud(proc, form, r) {
    document.getElementById('almah-guardar-sol')?.remove();
    const episodio = episodioActual();
    const ruta = location.hash;
    const tarjeta = document.createElement('div');
    tarjeta.id = 'almah-guardar-sol';
    const titulo = document.createElement('h3');
    titulo.textContent = `${proc.icono} ${proc.titulo}: formulario completo`;
    const ul = document.createElement('ul');
    [
      `Prioridad: ${r.prioridad}`,
      r.cirujano && `Hemodinamista: ${r.cirujano.corto}`,
      `Diagnóstico: ${r.diagnostico.codigo} · ${r.diagnostico.nombre}`,
      r.fundamentos && `Fundamentos: ${r.fundamentos.length > 140 ? `${r.fundamentos.slice(0, 140)}…` : r.fundamentos}`,
    ].filter(Boolean).forEach((t) => ul.appendChild(Object.assign(document.createElement('li'), { textContent: t })));
    const cerrar = () => {
      document.removeEventListener('keydown', teclas, true);
      window.removeEventListener('hashchange', cerrar);
      tarjeta.remove();
    };
    const teclas = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      cerrar();
    };
    const grande = mkBtn('💾 Guardar solicitud', 'Presiona el Guardar de ALMA (resaltado en naranjo)', async () => {
      const boton = document.querySelector(form.guardar);
      if (location.hash !== ruta || !boton || (episodio && episodioActual() !== episodio)) {
        cerrar();
        toast('La pantalla cambió: no se guardó nada. Revisa el formulario y usa el Guardar de ALMA.', true, 8000);
        return;
      }
      grande.disabled = true;
      grande.textContent = 'Guardando…';
      boton.click();
      // Si ALMA guarda, sale del formulario; si se queda, hay algo que corregir
      const fin = Date.now() + 15000;
      while (Date.now() < fin && document.querySelector(form.guardar)) await pausa(300);
      cerrar();
      if (document.querySelector(form.guardar))
        toast(`${proc.titulo}: ALMA no salió del formulario. Revisa sus mensajes y guarda desde ahí.`, true, 10000);
      else toast(`${proc.titulo}: solicitud guardada.`, false, 6000);
    });
    grande.className = 'almah-btn almah-guardar-grande';
    const revisar = mkBtn('Ocultar para revisar el formulario', 'Cierra esta tarjeta (Esc); el Guardar de ALMA queda resaltado', cerrar);
    revisar.className = 'almah-btn almah-cancelar';
    const nota = document.createElement('small');
    nota.textContent = 'Revisa lo que quedó en el formulario antes de guardar.';
    tarjeta.append(titulo, ul, grande, revisar, nota);
    document.addEventListener('keydown', teclas, true);
    window.addEventListener('hashchange', cerrar);
    document.body.appendChild(tarjeta);
  }

  // Ventana del procedimiento. Devuelve { accion: 'aceptar', prioridad, cirujano,
  // diagnostico: { codigo, nombre }, fundamentos }, { accion: 'alma' } o null (Cancelar/Esc).
  // El buscador de diagnósticos usa el del formulario de ALMA (mismo CIE-10): escribe ahí
  // y muestra sus filas.
  function ventanaProcedimiento(proc, form) {
    const flujo = flujoActual;
    flujo?.pausar(); // el tiempo que tardas en completar no cuenta para el tiempo máximo
    const idDiag = form.campo(form.diagnostico);
    return new Promise((resolve) => {
      const fondo = document.createElement('div');
      fondo.id = 'almah-proc';
      const caja = document.createElement('div');
      caja.className = 'almah-proc-caja';
      fondo.appendChild(caja);
      const el = (tag, props = {}, ...hijos) => {
        const e = Object.assign(document.createElement(tag), props);
        e.append(...hijos);
        return e;
      };
      caja.append(el('h3', { textContent: `${proc.icono} ${proc.titulo}` }));

      // Prioridad
      let prioridad = proc.prioridad;
      const prios = el('div', { className: 'almah-proc-opciones' });
      proc.prioridades.forEach((p) => {
        const b = el('button', { type: 'button', className: 'almah-btn', textContent: p });
        b.classList.toggle('almah-activo', p === prioridad);
        b.addEventListener('click', () => {
          prioridad = p;
          prios.querySelectorAll('button').forEach((x) => x.classList.toggle('almah-activo', x === b));
        });
        prios.append(b);
      });
      caja.append(el('label', { textContent: 'Prioridad' }), prios);

      // Hemodinamista (coronariografía)
      let selCirujano = null;
      if (proc.cirujanos) {
        selCirujano = el('select', { className: 'almah-select' });
        proc.cirujanos.forEach((c, i) => selCirujano.append(new Option(`${c.corto} (${c.nombre})`, String(i))));
        caja.append(el('label', { textContent: 'Hemodinamista' }), selCirujano);
      }

      // Diagnóstico: frecuentes + buscador CIE-10 de ALMA
      let diagnostico = null;
      const elegido = el('div', { className: 'almah-proc-elegido', textContent: 'Ninguno elegido' });
      const marcar = (d) => {
        diagnostico = d;
        elegido.textContent = `✔ ${d.codigo} · ${d.nombre}`;
        elegido.classList.add('almah-ok');
        caja.querySelectorAll('.almah-proc-diag').forEach((b) => b.classList.toggle('almah-activo', b.dataset.codigo === d.codigo));
      };
      const botonDiag = (d) => {
        const b = el('button', { type: 'button', className: 'almah-btn almah-proc-diag', textContent: `${d.codigo} · ${d.nombre}` });
        b.dataset.codigo = d.codigo;
        b.addEventListener('click', () => marcar(d));
        return b;
      };
      const frecuentes = el('div', { className: 'almah-proc-frecuentes' }, ...proc.diagnosticos.map(botonDiag));
      const buscador = el('input', { type: 'text', className: 'almah-proc-buscar', placeholder: 'Buscar en CIE-10: nombre con tildes o código (mín. 3 caracteres)…' });
      const resultados = el('div', { className: 'almah-proc-lista' });
      let espera = null;
      let consulta = 0;
      const buscar = async () => {
        const q = buscador.value.trim();
        const yo = ++consulta;
        if (q.length < 3) { resultados.replaceChildren(); return; }
        const inp = document.getElementById(idDiag);
        if (!inp) { resultados.textContent = 'No encontré el campo de diagnóstico en ALMA.'; return; }
        const antes = filasBuscador(idDiag).map((f) => f.celdas.join('|')).join('/');
        const pos = buscador.selectionStart;
        resultados.textContent = 'Buscando…';
        // El buscador de ALMA solo busca mientras su campo tiene el foco: se le deja hasta
        // que llegan las filas y después vuelve a esta ventana
        inp.focus();
        inp.value = q;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const fin = Date.now() + 6000;
        let filas = [];
        while (Date.now() < fin) {
          await pausa(300);
          if (yo !== consulta || !fondo.isConnected) return;
          filas = filasBuscador(idDiag);
          if (filas.length && filas.map((f) => f.celdas.join('|')).join('/') !== antes) break;
        }
        await pausa(300);
        if (yo !== consulta || !fondo.isConnected) return;
        buscador.focus();
        buscador.setSelectionRange(pos, pos);
        filas = [...document.querySelectorAll(`tr[id^="${idDiag}-lookupRow-"]`)]
          .map((f) => [...f.querySelectorAll('td')].map((td) => td.textContent.trim()))
          .filter((c) => c[0]);
        resultados.replaceChildren(...(filas.length
          ? filas.slice(0, 15).map((c) => botonDiag({ codigo: c[0], nombre: c[1] || '' }))
          : [el('small', { textContent: 'Sin resultados. El buscador de ALMA distingue tildes (p. ej. «aórtica»).' })]));
      };
      buscador.addEventListener('input', () => {
        clearTimeout(espera);
        espera = setTimeout(buscar, 700);
      });
      caja.append(el('label', { textContent: 'Hipótesis diagnóstica (CIE-10)' }), frecuentes, buscador, resultados, elegido);

      // Fundamentos
      const fundamentos = el('textarea', { rows: 3, placeholder: proc.fundamentosObligatorio
        ? 'Breve fundamento de la solicitud' : 'Opcional: información del caso para el hemodinamista' });
      caja.append(el('label', { textContent: `Fundamentos${proc.fundamentosObligatorio ? '' : ' (opcional)'}` }), fundamentos);

      const aviso = el('div', { className: 'almah-proc-aviso' });
      const cerrar = (valor) => {
        clearTimeout(espera);
        consulta++;
        document.removeEventListener('keydown', teclas, true);
        fondo.remove();
        if (flujo && !flujo.cancelado) flujo.reanudar();
        resolve(valor);
      };
      const aceptar = mkBtn('✔ Aceptar', 'Pasa todo al formulario de ALMA y deja Guardar resaltado (no guarda)', () => {
        const texto = fundamentos.value.trim();
        if (!diagnostico) { aviso.textContent = 'Elige un diagnóstico.'; return; }
        if (proc.fundamentosObligatorio && !texto) { aviso.textContent = 'Escribe los fundamentos.'; fundamentos.focus(); return; }
        cerrar({ accion: 'aceptar', prioridad, diagnostico, fundamentos: texto,
          cirujano: selCirujano ? proc.cirujanos[+selCirujano.value] : null });
      });
      aceptar.classList.add('almah-proc-aceptar');
      const alma = mkBtn('✏️ Completar en ALMA', 'Cierra esta ventana y deja el formulario de ALMA (ya con lo fijo) para llenarlo a mano', () =>
        cerrar({ accion: 'alma' }));
      const cancelar = mkBtn('Cancelar', 'Cierra esta ventana (Esc). El formulario queda abierto, sin guardar', () => cerrar(null));
      cancelar.classList.add('almah-cancelar');
      caja.append(aviso, el('div', { className: 'almah-proc-botones' }, aceptar, alma, cancelar),
        el('small', { textContent: 'Nada se guarda hasta que tú presiones Guardar en ALMA.' }));
      const teclas = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cerrar(null);
        }
      };
      document.addEventListener('keydown', teclas, true);
      document.body.appendChild(fondo);
      (proc.diagnosticos.length ? frecuentes.querySelector('button') : buscador)?.focus();
    });
  }

  // ---------------------------------------------------------------------------
  // Botones en cada cama del mapa de piso
  // ---------------------------------------------------------------------------
  function decorarCamas() {
    document.querySelectorAll(SEL.bed).forEach((bed) => {
      const actionBtn = bed.querySelector(SEL.bedActionBtn(bed.id));
      if (!actionBtn || bed.querySelector('.almah-bedbar')) return;
      const bar = document.createElement('div');
      bar.className = 'almah-bedbar';
      if (esMedico()) {
        bar.append(
          mkBtn('🩺 Evolucionar', 'Evolucionar (copia la evolución anterior)', () =>
            run('Evolucionar', () => evolucionDelDia(actionBtn), actionBtn)
          ),
          mkBtn('🫀 Procedim.', 'Solicitar un procedimiento (ecocardiograma, coronariografía…)', () =>
            run('Procedimientos', () => solicitarProcedimiento(actionBtn), actionBtn)
          )
        );
      }
      if (esEnfermeria()) {
        bar.append(
          mkBtn('📝 Evolución enf', 'Escribir mi evolución de enfermería (con la plantilla)', () =>
            run('Evolución enf', () => evolucionDelDia(actionBtn), actionBtn)),
          mkBtn('🛏️ Cuidados enf', 'Cuidados de Enfermería de este paciente (en tu entrada de hoy)', () =>
            run('Cuidados enf', () => cuidadosEnfermeria(actionBtn), actionBtn))
        );
      }
      bar.append(
        mkBtn('🔒 Cerrar', 'Bloquear mis evoluciones y notas de hoy y de ayer', () =>
          run('Cerrar notas', () => cerrarEvolucion(actionBtn), actionBtn)
        ),
        mkBtn('📝 Notas MD', 'Notas médicas de este paciente', () =>
          run('Notas médicas', () => notasMedicas(actionBtn))
        ),
        ...(esEnfermeria() ? [] : [mkBtn('✍️ Indic.', 'Indicaciones de este paciente', () =>
          run('Indicaciones', () => indicaciones(actionBtn))
        )]),
        mkBtn('💊 Medicam.', 'Medicamentos de este paciente', () =>
          run('Medicamentos', () => medicamentos(actionBtn))
        ),
        mkBtn('🧪 Laboratorios', 'Resultados de laboratorio de la atención actual', () =>
          run('Laboratorios', () => examenes(actionBtn))
        ),
        mkBtn('📄 Docs', 'Imágenes y documentos del paciente', () =>
          run('Documentos', () => documentos(actionBtn))
        ),
        mkBtn('📨 IC', 'Interconsultas en una ventana (Evaluación Especialista - Atención Actual)', () =>
          run('Interconsultas', () => verInterconsultas({ actionBtn, bed }))
        ),
        mkBtn('📈 SV', 'Cargar aquí los últimos signos vitales (sin abrir la ficha)', () =>
          cargarSignosCama(bed))
      );
      if (esEnfermeria()) {
        bar.append(
          mkBtn('🩹 Notas Enf.', 'Ver las notas de enfermería de este paciente', () =>
            run('Notas de enfermería', () => notasDe('enfermeria', actionBtn))),
          mkBtn('👥 Notas otros', 'Notas de TENS, kinesiología, fonoaudiología, terapia ocupacional o interconsultores', () =>
            run('Notas otros', () => notasOtros(actionBtn)))
        );
      } else if (!esMedico()) {
        bar.append(
          mkBtn('🩹 Notas Enf.', 'Notas de enfermería de este paciente', () =>
            run('Notas de enfermería', () => notasDe('enfermeria', actionBtn))),
          mkBtn('🏃 Notas Kine', 'Notas de kinesiología de este paciente', () =>
            run('Notas de kinesiología', () => notasDe('kinesiologia', actionBtn))),
          mkBtn('🧑‍⚕️ Notas TENS', 'Notas TENS de este paciente', () =>
            run('Notas TENS', () => notasDe('tens', actionBtn)))
        );
      }
      (bed.querySelector(`#${bed.id}-patient`) || bed).appendChild(bar);
    });
  }

  function mkBtn(label, title, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'almah-btn';
    b.textContent = label;
    b.title = title;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  // ---------------------------------------------------------------------------
  // Panel flotante
  // ---------------------------------------------------------------------------
  function fmtAtajo(a) {
    if (!a) return ''; // acción sin atajo
    return `${a.alt ? 'Alt+' : ''}${a.ctrl ? 'Ctrl+' : ''}${a.shift ? 'Shift+' : ''}${a.key.toUpperCase()}`;
  }

  // perfil: 'medico' | 'enfermeria' | 'otro' o una lista (sin perfil: para todos). Ver perfilActual().
  const TODAS_LAS_ACCIONES = [
    { id: 'evolucion', label: '🩺 Evolucionar', fn: () => evolucionDelDia(), perfil: 'medico' },
    { id: 'evolucion', label: '📝 Evolución enf', fn: () => evolucionDelDia(), perfil: 'enfermeria' },
    { id: 'cerrarEvolucion', label: '🔒 Cerrar notas', fn: () => cerrarEvolucion() },
    { id: 'notasMedicas', label: '📝 Notas médicas', fn: () => notasMedicas() },
    { id: 'notasOtros', label: '👥 Notas otros', fn: () => notasOtros(), perfil: 'enfermeria' },
    { id: 'notasInterconsultores', label: '🩺 Notas interconsultores', fn: () => notasDe('interconsultores') },
    { id: 'notasEnfermeria', label: '🩹 Notas de enfermería', fn: () => notasDe('enfermeria'), perfil: ['otro', 'enfermeria'] },
    { id: 'notasKinesiologia', label: '🏃 Notas de kinesiología', fn: () => notasDe('kinesiologia'), perfil: 'otro' },
    { id: 'notasTens', label: '🧑‍⚕️ Notas TENS', fn: () => notasDe('tens'), perfil: 'otro' },
    { id: 'indicaciones', label: '✍️ Indicaciones', fn: () => indicaciones(), perfil: ['medico', 'otro', 'desconocido'] },
    { id: 'cuidadosEnf', label: '🛏️ Cuidados enf', fn: () => cuidadosEnfermeria(), perfil: 'enfermeria' },
    { id: 'medicamentos', label: '💊 Medicamentos', fn: () => medicamentos() },
    { id: 'examenes', label: '🧪 Laboratorios', fn: () => examenes() },
    { id: 'documentos', label: '📄 Documentos', fn: () => documentos() },
    { id: 'procedimientos', label: '🫀 Procedimientos', fn: () => solicitarProcedimiento(), perfil: 'medico' },
    { id: 'interconsultas', label: '📨 Interconsultas', fn: () => verInterconsultas() },
    { id: 'signosVitales', label: '📈 Signos vitales', fn: () => signosVitales() },
    // soloEn: el botón aparece (resaltado) solo cuando la función devuelve true
    { id: 'ocultarTerminados', label: '👁️ Ocultar terminados', fn: async () => toggleTerminados(),
      soloEn: () => filtroMeds && !!document.querySelector(SEL.ordenRow) },
  ];
  let ACCIONES = [];
  let perfilConstruido = null;

  // Construye (o reconstruye, si cambió el perfil tras iniciar sesión) panel, botones
  // de las camas y barra de indicaciones.
  function aplicarPerfil() {
    const perfil = perfilActual();
    if (perfil === perfilConstruido) return;
    perfilConstruido = perfil;
    ACCIONES = TODAS_LAS_ACCIONES.filter((a) => !a.perfil || [].concat(a.perfil).includes(perfil));
    document.getElementById('almah-panel')?.remove();
    document.querySelectorAll('.almah-bedbar, .almah-examenes').forEach((e) => e.remove());
    crearPanel();
    mostrarNovedades(perfil);
  }

  // Aviso de novedades (computadores compartidos): aparece la primera vez que la versión
  // se usa en este navegador; «Entendido» lo oculta 12 h y después aparece una vez más.
  // Si nadie lo cierra, deja de aparecer a las 24 h; la segunda vez, solo hasta 3 días
  // después de la primera. En localStorage solo versión, horas y n° de cierres.
  function mostrarNovedades(perfil) {
    const n = NOVEDADES;
    if (!n || n.version !== VERSION || !activo || document.getElementById('almah-novedades')) return;
    if (n.perfil && ![].concat(n.perfil).includes(perfil)) return;
    const HORA = 3600000;
    const ahora = Date.now();
    let e;
    try {
      e = JSON.parse(localStorage.getItem('almah-novedades') || 'null');
      if (!e || e.version !== n.version) {
        e = { version: n.version, primera: ahora, cierres: 0 };
        localStorage.setItem('almah-novedades', JSON.stringify(e));
      }
    } catch (err) { return; } // sin storage: no se muestra (no se podría cerrar)
    const visible = e.cierres === 0
      ? ahora - e.primera < 24 * HORA
      : e.cierres === 1 && ahora - e.ultimoCierre >= 12 * HORA && ahora - e.primera < 72 * HORA;
    if (!visible) return;
    const aviso = document.createElement('div');
    aviso.id = 'almah-novedades';
    aviso.innerHTML = `<b class="almah-novedades-titulo">🆕 Novedades del Asistente ALMA (v${VERSION})</b><p>${n.html}</p>`;
    const ok = mkBtn('Entendido', 'Ocultar este aviso', () => {
      e.cierres += 1;
      e.ultimoCierre = Date.now();
      try { localStorage.setItem('almah-novedades', JSON.stringify(e)); } catch (err) { /* sin storage */ }
      aviso.remove();
    });
    aviso.appendChild(ok);
    document.body.appendChild(aviso);
  }

  // ---------------------------------------------------------------------------
  // Fármacos vigentes: ventana flotante en la ficha con la sección "Fármacos Vigentes" de
  // ALMA (portada del RCE), pedida sola, sin abrir ninguna pantalla. Se carga al abrir la
  // ficha (no si la ventana está plegada) y no se vuelve a pedir antes de vigenciaMin (🔄).
  // Primero los de la atención actual; los de otras atenciones, aparte y en gris. Los "En
  // Espera" llevan etiqueta. Se guardan solo en memoria.
  // ---------------------------------------------------------------------------
  const farmacos = new Map(); // paciente (pacienteFicha) → { actuales, otras, consultado, error, cargando }

  // Nombre corto: la presentación se cambia por la vía de administración (de la línea de la
  // indicación), p. ej. "CLOPIDOGREL COMPRIMIDO RECUBIERTO 75 MG" → "CLOPIDOGREL VO 75 MG",
  // "LORAZEPAM AMPOLLA 4 MG/2 ML" (intramuscular) → "LORAZEPAM IM 4 MG/2 ML".
  const VIAS = [[/^ORAL/, 'VO'], [/^INTRAVENOSA/, 'EV'], [/^SUBCUTANEA/, 'SC'], [/^INTRAMUSCULAR/, 'IM']];
  const PRESENTACION = /\b(FRASCO AMPOLLA|AMPOLLA|COMPRIMIDO|CM|JERING[AE] PRE-LLENADA|JERING[AE]|MATRAZ)\b/;
  function nombreCorto(nombre, linea) {
    const abrev = CONFIG.nombresFarmacos.find(([largo]) => nombre.toUpperCase().startsWith(largo));
    if (abrev) nombre = abrev[1] + nombre.slice(abrev[0].length); // p. ej. POLIETILENGLICOL → PEG
    const partes = String(linea || '').split('—').map((p) => sinTildes(p).toUpperCase());
    const via = partes.map((p) => VIAS.find(([re]) => re.test(p))?.[1]).find(Boolean);
    if (!via) return nombre;
    return nombre.replace(PRESENTACION, via).replace(/\s*\bRECUBIERTO\b/, '').replace(/\s+/g, ' ').trim();
  }

  function farmacosDeRespuesta(cd, episodio) {
    const v = (f, k) => textoHtml(f[k]?.value ?? f[k]);
    const filas = (cd?.listRows || []).map((f) => ({
      texto: nombreCorto(v(f, 'OrderName'), v(f, 'OrderLine')),
      espera: v(f, 'StatusCode') === 'H' || /espera/i.test(v(f, 'Status')),
      actual: !episodio || v(f, 'PAADMEpisNo') === episodio,
    })).filter((f) => f.texto);
    return { actuales: filas.filter((f) => f.actual), otras: filas.filter((f) => !f.actual) };
  }

  const frescoFarmacos = (e) => e && Date.now() - Math.max(e.consultado, e.intento || 0) < CONFIG.farmacosVigentes.vigenciaMin * 60000;

  async function cargarFarmacos(pac, { forzar = false } = {}) {
    const previo = farmacos.get(pac);
    if (previo?.cargando) return previo.cargando;
    if (!forzar && frescoFarmacos(previo)) return previo;
    const cfg = CONFIG.farmacosVigentes;
    const episodio = episodioActual();
    const cargando = postRouter(`system.Router.cls?TDATAONLYCALL=1&TCHARTITEM=${cfg.item}&TCHART=${cfg.chart}&TREQUESTTYPE=itemData`,
      [['TUID', paramHash('TUID')], ['TUID', '0'], ['Dialog', '0'], ['chartBookId', cfg.chartBookId]])
      .then((j) => {
        if (!/farmacos vigentes/.test(sinTildes(j.title || ''))) throw new Error('la sección "Fármacos Vigentes" cambió en ALMA');
        return { ...farmacosDeRespuesta(j.componentData, episodio), consultado: Date.now() };
      })
      .catch((e) => ({ actuales: previo?.actuales || [], otras: previo?.otras || [], consultado: previo?.consultado || 0, intento: Date.now(), error: e.message }))
      .then((e) => {
        farmacos.set(pac, e);
        redibujar();
        return e;
      });
    farmacos.set(pac, { ...(previo || { actuales: [], otras: [], consultado: 0 }), cargando });
    redibujar();
    return cargando;
  }

  let medsPlegado = false;
  let otrasAbiertas = false; // "Otras atenciones" plegada por defecto
  try {
    medsPlegado = localStorage.getItem('almah-meds-plegado') === '1';
    otrasAbiertas = localStorage.getItem('almah-otras-abiertas') === '1';
  } catch (e) { /* sin storage */ }

  // Ventana flotante (abajo a la izquierda por defecto, arrastrable, se pliega con un clic)
  function actualizarMedsFlotante() {
    const pac = pacienteFicha();
    let win = document.getElementById('almah-meds-flot');
    if (!pac) {
      if (win) win.hidden = true;
      return;
    }
    let e = farmacos.get(pac);
    if (!medsPlegado && (!e || (!e.cargando && !frescoFarmacos(e)))) {
      medir('Fármacos vigentes (ficha, automático)', () => cargarFarmacos(pac));
      e = farmacos.get(pac);
    }
    e = e || { actuales: [], otras: [], consultado: 0, sinCargar: true };
    if (!win) {
      win = document.createElement('div');
      win.id = 'almah-meds-flot';
      const head = document.createElement('div');
      head.className = 'almah-meds-head';
      head.title = 'Mostrar/ocultar · arrastrar para mover';
      hacerArrastrable(win, head, () => {
        medsPlegado = win.classList.toggle('almah-collapsed');
        try { localStorage.setItem('almah-meds-plegado', medsPlegado ? '1' : '0'); } catch (err) { /* sin storage */ }
        posicionMeds(win);
        if (!medsPlegado) actualizarMedsFlotante(); // al abrirla se cargan, si hace falta
      }, (w) => {
        const r = w.getBoundingClientRect();
        try { localStorage.setItem('almah-meds-pos', JSON.stringify({ top: r.top, left: r.left })); } catch (err) { /* sin storage */ }
        posicionMeds(w);
      });
      const cuerpo = document.createElement('div');
      cuerpo.className = 'almah-meds-cuerpo';
      win.append(head, cuerpo);
      document.body.appendChild(win);
      window.addEventListener('resize', () => posicionMeds(win));
    }
    const clave = `${pac}|${e.cargando ? 'c' : ''}|${e.consultado}|${e.intento || ''}|${e.error || ''}|${e.sinCargar ? 's' : ''}|` +
      Math.floor((Date.now() - e.consultado) / 60000);
    win.hidden = false;
    win.classList.toggle('almah-collapsed', medsPlegado);
    if (win.dataset.clave !== clave) {
      win.dataset.clave = clave;
      const head = win.querySelector('.almah-meds-head');
      head.replaceChildren();
      const titulo = document.createElement('span');
      titulo.textContent = '💊 Fármacos vigentes';
      const info = document.createElement('small');
      info.textContent = e.cargando ? 'cargando…' : e.sinCargar ? 'sin cargar (ábrela)' : '';
      const flecha = document.createElement('span');
      flecha.className = 'almah-meds-flecha';
      head.append(titulo, info, flecha);
      const cuerpo = win.querySelector('.almah-meds-cuerpo');
      cuerpo.replaceChildren();
      const item = (texto, clase) => {
        const li = document.createElement('li');
        li.textContent = texto;
        if (clase) li.className = clase;
        return li;
      };
      const lista = document.createElement('ul');
      if (e.cargando && !e.actuales.length && !e.otras.length) lista.append(item('Cargando…'));
      else if (e.sinCargar) lista.append(item('Sin cargar'));
      else if (e.error && !e.actuales.length && !e.otras.length) lista.append(item(`No se pudieron cargar (${e.error})`));
      else {
        e.actuales.forEach((f) => lista.append(item(f.texto, f.espera ? 'almah-espera' : '')));
        if (!e.actuales.length) lista.append(item('Sin fármacos vigentes en esta atención'));
        if (e.otras.length) {
          // Plegada por defecto; un clic la abre o cierra (se recuerda)
          const sep = item('', 'almah-sep');
          const rotular = () => { sep.textContent = `${otrasAbiertas ? '▾' : '▸'} Otras atenciones (${e.otras.length})`; };
          rotular();
          sep.title = 'Mostrar u ocultar los fármacos de otras atenciones';
          sep.addEventListener('click', (ev) => {
            ev.stopPropagation();
            otrasAbiertas = !otrasAbiertas;
            try { localStorage.setItem('almah-otras-abiertas', otrasAbiertas ? '1' : '0'); } catch (err) { /* sin storage */ }
            lista.classList.toggle('almah-otras-cerradas', !otrasAbiertas);
            rotular();
          });
          lista.classList.toggle('almah-otras-cerradas', !otrasAbiertas);
          lista.append(sep);
          e.otras.forEach((f) => lista.append(item(f.texto, `almah-otra${f.espera ? ' almah-espera' : ''}`)));
        }
      }
      cuerpo.appendChild(lista);
      if (!e.cargando && !e.sinCargar) {
        const pie = document.createElement('div');
        pie.className = 'almah-sv-pie';
        pie.append(pieConsulta(e),
          mkBtn('🔄', 'Volver a consultar', () => cargarFarmacos(pac, { forzar: true })),
          mkBtn('↗ Ver en ALMA', 'Abrir RCE PRINCIPAL → Fármacos Vigentes', () =>
            run('Fármacos vigentes', () => abrirSubpestanaRCE('RCE PRINCIPAL', 'Fármacos Vigentes'))));
        cuerpo.appendChild(pie);
      }
    }
    posicionMeds(win);
  }

  // ---------------------------------------------------------------------------
  // 📨 Interconsultas: ventana flotante con "Evaluación Especialista - Atención Actual",
  // pedida sola al presionar el botón (~150 KB). Desde el mapa usa los datos de la cama.
  // Primero las solicitadas (pendientes), luego el resto, de la más nueva a la más antigua.
  // ---------------------------------------------------------------------------
  const nombreIC = (n) => n.replace(/^evaluaci[o\u00f3]n especialista( en jornada)?:\s*/i, '').replace(/^evaluaci[o\u00f3]n\s+/i, '');

  function interconsultasDeRespuesta(cd) {
    const v = (f, k) => textoHtml(f[k]?.value ?? f[k]);
    const filas = (cd?.listRows || []).map((f) => ({
      texto: nombreIC(v(f, 'OrderName')),
      estado: v(f, 'Status'),
      pendiente: v(f, 'StatusCode') === 'V',
      fecha: v(f, 'StartDate').slice(0, 5),
      local: v(f, 'ReceivLoc'),
      enlace: f.OrderName?.linkUrl || '', // "Consultation Details" de esa interconsulta
    })).filter((f) => f.texto);
    return [...filas.filter((f) => f.pendiente), ...filas.filter((f) => !f.pendiente)];
  }

  async function verInterconsultas({ actionBtn = null, bed = null } = {}) {
    let campos = [];
    let titulo = '';
    if (bed) {
      const nombre = bed.querySelector(SEL.bedNombre)?.textContent.trim();
      const cama = bed.querySelector('[id$="-header-title"]')?.textContent.trim();
      const ids = await idsDeCama(bed);
      campos = [['EpisodeID', ids.episodeId], ['PatientID', ids.id], ['mradm', ids.mradm]];
      titulo = `${cama} \u00b7 ${nombre}`;
      icOrigen = { cama, nombre };
    } else {
      const nombre = document.querySelector(SEL.bannerNombre)?.textContent.trim();
      if (!nombre) throw new Error('abra primero un paciente');
      titulo = nombre;
      icOrigen = { tuid: paramHash('TUID'), nombre, episodio: episodioActual() };
    }
    const origen = icOrigen;
    const win = ventanaIC();
    const cuerpo = win.querySelector('.almah-ic-cuerpo');
    win.querySelector('.almah-ic-titulo').textContent = `📨 Interconsultas${titulo ? ` · ${titulo}` : ''}`;
    win.hidden = false;
    cuerpo.replaceChildren(Object.assign(document.createElement('div'), { className: 'almah-ic-vacio', textContent: 'Cargando…' }));
    const cfg = CONFIG.interconsultas;
    const j = await postRouter(`system.Router.cls?TDATAONLYCALL=1&TCHARTITEM=${cfg.item}&TCHART=${cfg.chart}&TREQUESTTYPE=itemData`,
      [['TUID', paramHash('TUID')], ['TUID', '0'], ['Dialog', '0'], ['chartBookId', cfg.chartBookId], ['chartId', cfg.chartId], ...campos]);
    if (!/evaluacion especialista/.test(sinTildes(j.title || ''))) throw new Error('la sección "Evaluación Especialista" cambió en ALMA');
    // Si mientras se consultaba cambió el paciente o se pidió otra, no se muestra esta respuesta
    if (icOrigen !== origen) return;
    if (!icVigente()) {
      cerrarVentanaIC();
      return;
    }
    const filas = interconsultasDeRespuesta(j.componentData);
    cuerpo.replaceChildren();
    if (!filas.length) {
      cuerpo.append(Object.assign(document.createElement('div'), { className: 'almah-ic-vacio', textContent: 'Sin interconsultas en esta atención' }));
    } else {
      const ul = document.createElement('ul');
      for (const f of filas) {
        const li = document.createElement('li');
        if (f.pendiente) li.className = 'almah-ic-pend';
        li.title = f.local;
        const nombre = Object.assign(document.createElement(f.enlace ? 'a' : 'span'), { className: 'almah-ic-nombre', textContent: f.texto });
        if (f.enlace) {
          nombre.href = '#';
          nombre.title = 'Ver el detalle de esta interconsulta';
          nombre.addEventListener('click', (e) => {
            e.preventDefault();
            win.hidden = true;
            location.hash = `#${f.enlace.replace(/^#/, '')}&Dialog=3`;
          });
        }
        li.append(Object.assign(document.createElement('span'), { className: 'almah-ic-fecha', textContent: f.fecha }),
          nombre,
          Object.assign(document.createElement('span'), { className: 'almah-ic-estado', textContent: f.estado }));
        ul.append(li);
      }
      cuerpo.append(ul);
    }
    const pie = document.createElement('div');
    pie.className = 'almah-sv-pie';
    pie.append(`consultado ${new Date().toTimeString().slice(0, 5)} `,
      mkBtn('🔄', 'Volver a consultar', () => run('Interconsultas', () => verInterconsultas({ actionBtn, bed }))),
      mkBtn('↗ Ver en ALMA', 'Abrir Evaluación Especialista - Atención Actual', () => {
        win.hidden = true;
        run('Interconsultas', () => interconsultas(actionBtn));
      }),
      mkBtn('🩺 Ver notas de interconsultores', 'Registro Clínico → Búsqueda con las notas de los interconsultores', () => {
        win.hidden = true;
        run('Notas de interconsultores', () => notasDe('interconsultores', actionBtn));
      }));
    cuerpo.append(pie);
  }

  // Paciente con que se abrió la ventana (solo en memoria): desde el mapa, cama y nombre;
  // desde la ficha, el N° de episodio, la llave de la dirección y el nombre. La ventana se cierra sola cuando
  // deja de corresponder a lo que hay en pantalla, para no mostrar datos de otro paciente.
  let icOrigen = null;
  function icVigente() {
    if (!icOrigen) return false;
    if (icOrigen.cama) {
      if (!location.hash.startsWith('#/Floorplan')) return false;
      const camas = [...document.querySelectorAll(SEL.bed)];
      if (!camas.length) return true; // el mapa se está redibujando
      const bed = camas.find((b) => b.querySelector('[id$="-header-title"]')?.textContent.trim() === icOrigen.cama);
      return bed?.querySelector(SEL.bedNombre)?.textContent.trim() === icOrigen.nombre;
    }
    // Desde la ficha: por N° de episodio (dos pacientes pueden llamarse igual); el nombre
    // solo si al abrirla o ahora el encabezado no muestra el episodio
    const episodio = episodioActual();
    if (icOrigen.episodio && episodio) return episodio === icOrigen.episodio;
    const enBanner = document.querySelector(SEL.bannerNombre)?.textContent.trim();
    if (enBanner) return enBanner === icOrigen.nombre;
    return paramHash('TUID') === icOrigen.tuid; // sin encabezado: solo si sigue la misma página
  }
  function cerrarVentanaIC() {
    icOrigen = null;
    const win = document.getElementById('almah-ic-flot');
    if (win) win.hidden = true;
  }
  function revisarVentanaIC() {
    const win = document.getElementById('almah-ic-flot');
    if (win && !win.hidden && !icVigente()) cerrarVentanaIC();
  }

  function ventanaIC() {
    let win = document.getElementById('almah-ic-flot');
    if (win) return win;
    win = document.createElement('div');
    win.id = 'almah-ic-flot';
    const head = document.createElement('div');
    head.className = 'almah-ic-head';
    head.title = 'Arrastrar para mover';
    const titulo = Object.assign(document.createElement('span'), { className: 'almah-ic-titulo' });
    const cerrar = mkBtn('✕', 'Cerrar', cerrarVentanaIC);
    cerrar.addEventListener('mousedown', (e) => e.stopPropagation());
    head.append(titulo, cerrar);
    hacerArrastrable(win, head, () => {}, () => {});
    win.append(head, Object.assign(document.createElement('div'), { className: 'almah-ic-cuerpo' }));
    document.body.appendChild(win);
    return win;
  }

  // Posición guardada { top, left } tras arrastrar; si no, pegada abajo a la izquierda
  function posicionMeds(win) {
    let pos = null;
    try { pos = JSON.parse(localStorage.getItem('almah-meds-pos') || 'null'); } catch (e) { /* sin storage */ }
    const r = win.getBoundingClientRect();
    if (!pos) {
      Object.assign(win.style, { left: '16px', top: 'auto', bottom: '0' });
      return;
    }
    Object.assign(win.style, {
      left: `${Math.max(0, Math.min(pos.left, window.innerWidth - r.width))}px`,
      top: `${Math.max(0, Math.min(pos.top, window.innerHeight - r.height))}px`,
      bottom: 'auto',
    });
  }

  // ---------------------------------------------------------------------------
  // Signos vitales sin abrir Parámetros Clínicos
  // ---------------------------------------------------------------------------
  // Se piden al servidor igual que lo hace la pantalla Signos Vitales (misma petición,
  // con la sesión del usuario). En la ficha basta la llave de la página (TUID); en el mapa
  // se agregan los números internos de cada cama, que el mapa recibe de ALMA.
  // Solo a pedido (botón 📈 SV de cada cama) o al abrir una ficha; no se vuelven a
  // pedir si se consultaron hace < vigenciaMin (🔄 fuerza). Se guardan solo en memoria.
  const SV = [
    { c: 'FC', re: /^frecuencia cardiaca/ },
    { c: 'PA', re: /sistolica/, f: (v) => v.replace(/\s*\/\s*/, '/') },
    { c: 'PAM', re: /presion arterial media/, f: (v) => String(Math.round(parseFloat(v))) },
    { c: 'FR', re: /frecuencia respiratoria/ },
    { c: 'Sat', re: /saturacion/, suf: '%' },
    { c: 'FiO2', re: /^fio2/, suf: '%' },
    { c: 'T°', re: /temperatura/, f: (v) => v.replace('.', ',') },
    { c: 'HGT', re: /hemoglucotest/ },
  ];
  const signos = new Map(); // paciente (N° de episodio; ver pacienteFicha) → { tomas, consultado, error, cargando }

  const tokenXsrf = () => decodeURIComponent((document.cookie.match(/XSRF-TOKEN=([^;]+)/) || [])[1] || '');
  const paramHash = (k) => (location.hash.match(new RegExp(`[?&]${k}=([^&]+)`)) || [])[1];
  const textoHtml = (h) => new DOMParser().parseFromString(String(h ?? ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

  async function postRouter(url, campos) {
    if (medicion.activa) medicion.delScript.push(url);
    const fd = new FormData();
    campos.forEach(([k, v]) => fd.append(k, v));
    const r = await fetch(url, {
      method: 'POST', credentials: 'include', body: fd,
      headers: { Accept: 'application/json, text/plain, */*', 'X-XSRF-TOKEN': tokenXsrf() },
    });
    if (!r.ok) throw new Error(`ALMA respondió ${r.status}`);
    return r.json();
  }

  // Números internos de las camas del mapa ("Cama 198" → { id, episodeId, mradm, nombre,
  // episodio }).
  // Se reutilizan mapaMin minutos; al usarlos se compara el nombre con el de la tarjeta (si
  // cambió el paciente de la cama, se vuelven a pedir). La respuesta pesa ~35–135 KB.
  let camasMapa = { contexto: null, t: 0, porCama: new Map(), pidiendo: null };
  // Algunos mapas (p. ej. abiertos desde otro perfil) no llevan CONTEXT en la dirección
  const contextoMapa = () => paramHash('CONTEXT') || location.hash.split('?')[0];
  function datosCamasMapa({ forzar = false } = {}) {
    const ctx = contextoMapa();
    if (!forzar && camasMapa.contexto === ctx && Date.now() - camasMapa.t < CONFIG.signosVitales.mapaMin * 60000) {
      return Promise.resolve(camasMapa.porCama);
    }
    if (camasMapa.pidiendo && camasMapa.pidiendo.ctx === ctx) return camasMapa.pidiendo.promesa; // una sola petición a la vez
    const promesa = postRouter('system.Router.cls?TFLOORPLAN=1',
      [['TUID', paramHash('TUID')], ['TUID', '0'], ...(paramHash('CONTEXT') ? [['CONTEXT', paramHash('CONTEXT')]] : []),
        ['Dialog', paramHash('Dialog') || '0']])
      .then((j) => {
        const porCama = new Map();
        (j.beds || []).forEach((b) => b.patient && porCama.set(String(b.description).trim(), {
          id: b.patient.id, episodeId: b.patient.episodeId, mradm: b.patient.mradm,
          nombre: textoHtml(b.patient.dataHeaders?.[0]?.value),
          // N° de episodio: el mismo que muestra el encabezado de la ficha
          episodio: textoHtml(b.patient.actionMenuDataItems?.find((i) => i.name === 'FloorplanData.AdmNoFull')?.value),
        }));
        camasMapa = { contexto: ctx, t: Date.now(), porCama, pidiendo: null };
        return porCama;
      })
      .finally(() => { if (camasMapa.pidiendo?.promesa === promesa) camasMapa.pidiendo = null; });
    camasMapa.pidiendo = { ctx, promesa };
    return promesa;
  }

  // Números internos del paciente de una cama del mapa, comprobando que sigue siendo el mismo
  async function idsDeCama(bed) {
    const nombre = bed.querySelector(SEL.bedNombre)?.textContent.trim();
    const cama = bed.querySelector('[id$="-header-title"]')?.textContent.trim();
    let ids = (await datosCamasMapa()).get(cama);
    if (ids?.nombre !== nombre) ids = (await datosCamasMapa({ forzar: true })).get(cama); // cambió el paciente
    if (!ids || ids.nombre !== nombre) throw new Error('los datos del mapa no coinciden con la cama; recarga el mapa');
    return ids;
  }

  // Tomas (más nueva primero): [{ t: Date, v: { FC: '82', PA: '120/70', … } }]
  // Se usa ObsDataWithLatest: igual a ObsData pero con la toma más reciente al inicio (ObsData
  // puede no incluirla aún; p. ej. termina a las 19:00 cuando ya hay un registro de las 20:48).
  function tomasDeRespuesta(cd) {
    const filas = (cd?.listRows || []).filter((f) => !f.ObsItem?.hiddenItem);
    const dyn = cd?.listDynColumnSettings || {};
    const campo = dyn.ObsDataWithLatest?.captions?.length ? 'ObsDataWithLatest' : 'ObsData';
    const captions = dyn[campo]?.captions || [];
    const porParam = SV.map((p) => ({ p, fila: filas.find((f) => p.re.test(sinTildes(textoHtml(f.ObsItem?.value)))) }));
    return captions.map((cap, i) => {
      const m = textoHtml(cap).match(/(\d{2})\/(\d{2})\/(\d{4})\D+(\d{1,2}):(\d{2})/);
      const v = {};
      porParam.forEach(({ p, fila }) => {
        const val = fila && textoHtml(fila[campo]?.[i]?.value);
        if (val) v[p.c] = p.f ? p.f(val) : val;
      });
      return m && Object.keys(v).length ? { t: new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]), v } : null;
    }).filter(Boolean).sort((a, b) => b.t - a.t);
  }

  const completa = (toma) => toma.v.FC && toma.v.PA;
  // Texto del pie de las ventanas: cuándo se consultó o, si la última consulta falló, el
  // aviso y de cuándo son los datos que se siguen mostrando.
  function pieConsulta(e) {
    if (!e.error) return `consultado ${haceMin(e.consultado)} `;
    if (!e.consultado) return ''; // sin datos previos: el error ya se muestra en el cuerpo
    const aviso = Object.assign(document.createElement('span'), { className: 'almah-error-consulta' });
    aviso.textContent = `\u26a0 No se pudo actualizar (${e.error}) \u00b7 datos de ${haceMin(e.consultado)} `;
    return aviso;
  }
  const redibujar = () => setTimeout(() => activo && decorarTodo(), 0);
  const fresco = (e) => e && Date.now() - Math.max(e.consultado, e.intento || 0) < CONFIG.signosVitales.vigenciaMin * 60000;

  async function cargarSignos(pac, campos, { forzar = false } = {}) {
    const previo = signos.get(pac);
    if (previo?.cargando) return previo.cargando;
    if (!forzar && fresco(previo)) return previo;
    const cfg = CONFIG.signosVitales;
    const cargando = postRouter(`system.Router.cls?TDATAONLYCALL=1&TCHARTITEM=0&TCHART=${cfg.chart}&TREQUESTTYPE=itemData`,
      [['TUID', paramHash('TUID')], ['TUID', '0'], ['Dialog', '0'], ['chartBookId', cfg.chartBookId], ['chartId', cfg.chartId], ...campos])
      .then((j) => ({ tomas: tomasDeRespuesta(j.componentData), consultado: Date.now() }))
      .catch((e) => ({ tomas: previo?.tomas || [], consultado: previo?.consultado || 0, intento: Date.now(), error: e.message }))
      .then((e) => {
        signos.set(pac, e);
        redibujar();
        return e;
      });
    signos.set(pac, { ...(previo || { tomas: [], consultado: 0 }), cargando });
    redibujar();
    return cargando;
  }

  // 'uci' | 'uti' | null (sala) a partir de un texto: tipo de cama o nombre de la unidad
  function nivelCritico(texto) {
    const t = sinTildes(texto || '');
    const cfg = CONFIG.signosVitales;
    if (!t || cfg.nivelNinguno.test(t)) return null;
    if (cfg.nivelUti.test(t)) return 'uti';
    return cfg.nivelUci.test(t) ? 'uci' : null;
  }
  // Tipo de cama visto en el mapa, por "cama|nombre" (para usarlo luego en su ficha, cuyo
  // encabezado muestra los dos; no necesita los datos del mapa)
  const nivelPorPaciente = new Map();
  const nivelDeCama = (bed) => nivelCritico(bed.querySelector(SEL.bedTipo)?.getAttribute('title')) ||
    nivelCritico(unidadVisible());
  // Unidad del paciente (encabezado de la ficha); en el mapa, la del mapa
  const unidadVisible = () => document.querySelector(SEL.bannerUnidad)?.textContent.trim() ||
    (location.hash.startsWith('#/Floorplan') ? document.title.split(':')[0] : window.sessionData?.logonData?.locDesc) || '';

  const horaCorta = (t) => {
    const hoy = new Date();
    const hh = `${dosDigitos(t.getHours())}:${dosDigitos(t.getMinutes())}`;
    return t.toDateString() === hoy.toDateString() ? hh : `${dosDigitos(t.getDate())}/${dosDigitos(t.getMonth() + 1)} ${hh}`;
  };
  const haceMin = (ms) => {
    const m = Math.floor((Date.now() - ms) / 60000);
    return m < 1 ? 'recién' : m < 60 ? `hace ${m} min` : `hace ${Math.floor(m / 60)} h ${m % 60} min`;
  };
  const textoToma = (toma) => SV.filter((p) => p.c !== 'PAM' && toma.v[p.c]).map((p) => {
    const val = `${toma.v[p.c]}${p.suf || ''}`;
    return p.c === 'PA' && toma.v.PAM ? `PA ${val} (${toma.v.PAM})` : `${p.c} ${val}`;
  }).join(' · ');

  // Última toma y, si le falta FC o PA (registro parcial, p. ej. por un evento), el control
  // completo anterior. `atrasada`: en cama UCI/UTI, el último control completo tiene > atrasoMin.
  function resumenSignos(e, nivel) {
    const ultima = e.tomas[0];
    if (!ultima) return { lineas: [], atrasada: false };
    const lineas = [ultima];
    if (!completa(ultima)) {
      const previa = e.tomas.find(completa);
      if (previa) lineas.push(previa);
    }
    const ref = e.tomas.find(completa) || ultima;
    const limite = nivel && CONFIG.signosVitales.atrasoMin[nivel];
    return { lineas, atrasada: !!limite && Date.now() - ref.t > limite * 60000, limite };
  }

  function lineaToma(toma, atrasada, parcial, limite) {
    const div = document.createElement('div');
    div.className = 'almah-sv-linea';
    const h = document.createElement('b');
    h.textContent = horaCorta(toma.t);
    if (atrasada) {
      h.classList.add('almah-sv-atrasada');
      h.title = `Último control completo hace más de ${limite / 60} h`;
    }
    div.append(h, ` ${textoToma(toma)}${parcial ? ' (parcial)' : ''}`);
    return div;
  }

  // ---- Mapa de camas ----
  const cargarSignosCama = (bed, opciones) => medir('Signos vitales (cama)', () => cargarSignosCama_(bed, opciones));
  async function cargarSignosCama_(bed, { forzar = false } = {}) {
    const nombre = bed.querySelector(SEL.bedNombre)?.textContent.trim();
    const cama = bed.querySelector('[id$="-header-title"]')?.textContent.trim();
    if (!nombre || !cama) return;
    try {
      const ids = await idsDeCama(bed);
      await cargarSignos(ids.episodio || nombre, [['EpisodeID', ids.episodeId], ['PatientID', ids.id], ['mradm', ids.mradm]], { forzar });
    } catch (e) {
      toast(`Signos vitales (${cama}): ${e.message}`, true);
    }
  }

  function decorarSignosCamas() {
    document.querySelectorAll(SEL.bed).forEach((bed) => {
      const nombre = bed.querySelector(SEL.bedNombre)?.textContent.trim();
      const cama = bed.querySelector('[id$="-header-title"]')?.textContent.trim();
      const nivel = nombre ? nivelDeCama(bed) : null;
      if (nombre) nivelPorPaciente.set(`${cama}|${nombre}`, nivel);
      // Los signos se guardan por N° de episodio, que sale de los datos del mapa en memoria
      // (están desde que se pidieron los signos de la cama); sin ellos no hay nada que mostrar
      const ids = camasMapa.contexto === contextoMapa() ? camasMapa.porCama.get(cama) : null;
      const e = nombre && ids?.nombre === nombre ? signos.get(ids.episodio || nombre) : null;
      let caja = bed.querySelector('.almah-sv');
      if (!e) {
        caja?.remove();
        return;
      }
      const clave = `${e.cargando ? 'c' : ''}|${e.consultado}|${e.intento || ''}|${e.error || ''}|${Math.floor((Date.now() - e.consultado) / 60000)}`;
      if (caja && caja.dataset.clave === clave) return;
      if (!caja) {
        caja = document.createElement('div');
        caja.className = 'almah-sv';
        (bed.querySelector('.almah-bedbar') || bed.querySelector(`#${bed.id}-patient`) || bed).after(caja);
        caja.addEventListener('click', (ev) => ev.stopPropagation());
      }
      caja.dataset.clave = clave;
      caja.replaceChildren();
      if (e.cargando) caja.append('📈 Cargando…');
      else if (e.error && !e.tomas.length) caja.append(`📈 No se pudieron cargar (${e.error})`);
      else if (!e.tomas.length) caja.append('📈 Sin signos vitales registrados');
      else {
        const { lineas, atrasada, limite } = resumenSignos(e, nivel);
        lineas.forEach((t, i) => caja.append(lineaToma(t, atrasada && i === lineas.length - 1, !completa(t), limite)));
      }
      if (!e.cargando) {
        const pie = document.createElement('div');
        pie.className = 'almah-sv-pie';
        pie.append(pieConsulta(e),
          mkBtn('🔄', 'Volver a consultar', () => cargarSignosCama(bed, { forzar: true })));
        caja.appendChild(pie);
      }
    });
  }

  // ---- Ventana flotante en la ficha ----
  let svPlegado = false;
  try { svPlegado = localStorage.getItem('almah-sv-plegado') === '1'; } catch (e) { /* sin storage */ }

  function actualizarSignosFlotante() {
    const pac = pacienteFicha();
    let win = document.getElementById('almah-sv-flot');
    if (!pac) {
      if (win) win.hidden = true;
      return;
    }
    let e = signos.get(pac);
    // Plegada: no se pide nada hasta que la abras
    if (!svPlegado && (!e || (!e.cargando && !fresco(e)))) {
      medir('Signos vitales (ficha, automático)', () => cargarSignos(pac, [])); // llave de la página
      e = signos.get(pac);
    }
    e = e || { tomas: [], consultado: 0, sinCargar: true };
    if (!win) {
      win = document.createElement('div');
      win.id = 'almah-sv-flot';
      const head = document.createElement('div');
      head.className = 'almah-sv-head';
      head.title = 'Mostrar/ocultar · arrastrar para mover';
      hacerArrastrable(win, head, () => {
        svPlegado = win.classList.toggle('almah-collapsed');
        try { localStorage.setItem('almah-sv-plegado', svPlegado ? '1' : '0'); } catch (err) { /* sin storage */ }
        posicionSV(win);
        if (!svPlegado) actualizarSignosFlotante(); // al abrirla se cargan, si hace falta
      }, (w) => {
        const r = w.getBoundingClientRect();
        try { localStorage.setItem('almah-sv-pos', JSON.stringify({ top: r.top, left: r.left })); } catch (err) { /* sin storage */ }
        posicionSV(w);
      });
      const cuerpo = document.createElement('div');
      cuerpo.className = 'almah-sv-cuerpo';
      win.append(head, cuerpo);
      document.body.appendChild(win);
      window.addEventListener('resize', () => posicionSV(win));
    }
    const enCama = `${document.querySelector(SEL.bannerCama)?.textContent.trim()}|${document.querySelector(SEL.bannerNombre)?.textContent.trim()}`;
    const nivel = nivelPorPaciente.has(enCama) ? nivelPorPaciente.get(enCama) : nivelCritico(unidadVisible());
    const clave = `${pac}|${e.cargando ? 'c' : ''}|${e.consultado}|${e.intento || ''}|${e.error || ''}|${nivel}|${Math.floor((Date.now() - e.consultado) / 60000)}`;
    win.hidden = false;
    win.classList.toggle('almah-collapsed', svPlegado);
    if (win.dataset.clave !== clave) {
      win.dataset.clave = clave;
      const head = win.querySelector('.almah-sv-head');
      const cuerpo = win.querySelector('.almah-sv-cuerpo');
      const { lineas, atrasada, limite } = resumenSignos(e, nivel);
      head.replaceChildren();
      const titulo = document.createElement('span');
      titulo.textContent = '📈 Signos vitales';
      const info = document.createElement('small');
      info.textContent = e.cargando ? 'cargando…' : e.sinCargar ? 'sin cargar (ábrela)' :
        lineas[0] ? `última toma ${horaCorta(lineas[0].t)}` : '';
      if (atrasada) {
        info.classList.add('almah-sv-atrasada');
        info.title = `Último control completo hace más de ${limite / 60} h (cama ${nivel.toUpperCase()})`;
      }
      const flecha = document.createElement('span');
      flecha.className = 'almah-meds-flecha';
      head.append(titulo, info, flecha);
      cuerpo.replaceChildren();
      if (e.cargando) cuerpo.append('Cargando…');
      else if (e.sinCargar) cuerpo.append('Sin cargar');
      else if (e.error && !e.tomas.length) cuerpo.append(`No se pudieron cargar (${e.error})`);
      else if (!e.tomas.length) cuerpo.append('Sin signos vitales registrados');
      else cuerpo.appendChild(tablaSignos(e.tomas.slice(0, 6), atrasada));
      if (!e.cargando && !e.sinCargar) {
        const pie = document.createElement('div');
        pie.className = 'almah-sv-pie';
        pie.append(pieConsulta(e),
          mkBtn('🔄', 'Volver a consultar', () => cargarSignos(pac, [], { forzar: true })),
          mkBtn('↗ Ver todo', 'Abrir Parámetros Clínicos → Signos Vitales', () => run('Signos vitales', () => signosVitales())));
        cuerpo.appendChild(pie);
      }
    }
    posicionSV(win);
  }

  // Tabla hora × parámetro (solo columnas con algún dato); las filas parciales quedan con huecos
  function tablaSignos(tomas, atrasada) {
    const cols = SV.filter((p) => p.c !== 'PAM' && tomas.some((t) => t.v[p.c]));
    const tabla = document.createElement('table');
    const fila = (celdas, tag) => {
      const tr = document.createElement('tr');
      celdas.forEach((c) => {
        const td = document.createElement(tag);
        if (c instanceof Node) td.appendChild(c); else td.textContent = c;
        tr.appendChild(td);
      });
      return tr;
    };
    tabla.appendChild(fila(['Hora', ...cols.map((p) => p.c + (p.suf ? ` ${p.suf}` : ''))], 'th'));
    const ref = tomas.find(completa);
    tomas.forEach((t) => {
      const hora = document.createElement('span');
      hora.textContent = horaCorta(t.t);
      if (atrasada && t === ref) hora.className = 'almah-sv-atrasada';
      const tr = fila([hora, ...cols.map((p) => (p.c === 'PA' && t.v.PA && t.v.PAM ? `${t.v.PA} (${t.v.PAM})` : t.v[p.c] || ''))], 'td');
      if (!completa(t)) tr.className = 'almah-sv-parcial';
      tabla.appendChild(tr);
    });
    return tabla;
  }

  // Posición guardada { top, left } tras arrastrar; si no, abajo, a la derecha de la de prescripción
  function posicionSV(win) {
    let pos = null;
    try { pos = JSON.parse(localStorage.getItem('almah-sv-pos') || 'null'); } catch (e) { /* sin storage */ }
    const r = win.getBoundingClientRect();
    if (!pos) {
      Object.assign(win.style, { left: `${Math.max(0, Math.min(450, window.innerWidth - r.width - 16))}px`, top: 'auto', bottom: '0' });
      return;
    }
    Object.assign(win.style, {
      left: `${Math.max(0, Math.min(pos.left, window.innerWidth - r.width))}px`,
      top: `${Math.max(0, Math.min(pos.top, window.innerHeight - r.height))}px`,
      bottom: 'auto',
    });
  }

  // ---------------------------------------------------------------------------
  // Interruptor general: desactiva todas las funciones sin desinstalar el script
  // ---------------------------------------------------------------------------
  let activo = true;
  try { activo = localStorage.getItem('almah-activo') !== '0'; } catch (e) { /* sin storage */ }

  // Cada función trabaja solo en su pantalla, para no recorrer todo en cada cambio
  function decorarTodo() {
    const h = location.hash;
    revisarVentanaIC();
    if (filtroTipoEntrada && filtroTipoEntrada.tuid !== paramHash('TUID')) filtroTipoEntrada = null; // otra página/paciente
    if (filtroTipoEntrada || document.querySelector('.almah-aviso-tipo')) aplicarFiltroTipoEntrada();
    if (h.startsWith('#/Floorplan')) {
      decorarCamas();
      decorarSignosCamas();
    }
    if (document.querySelector(SEL.docLink)) decorarDocumentos();
    if (document.querySelector(SEL.ordenRow)) {
      aplicarFiltroMeds();
      resaltarMedicamentos();
    }
    if (h.includes('OEOrder.EntryPortal')) {
      modosProgramados.forEach((m) => m.revisar());
      modosProgramados.forEach((m) => m.aplicarSiHaceFalta());
      decorarIndicaciones();
      decorarFiltroIndicaciones();
      filtrarBusquedaIndicaciones();
      if (!esMedico()) decorarPendientesCuidados();
    }
    actualizarPanelContextual();
    actualizarMedsFlotante();
    actualizarSignosFlotante();
    if (h.startsWith('#/Chart/')) aprenderRutasRCE();
  }

  // Deja ALMA como sin el script: quita botones, barras, resaltados y filtros
  function limpiarTodo() {
    document.querySelectorAll('.almah-bedbar, .almah-examenes, .almah-aviso, .almah-filtro-indic, .almah-badge, .almah-filtro-meds, .almah-ver-doc').forEach((e) => e.remove());
    document.querySelectorAll('.almah-oculto, .almah-filtrada, .almah-resaltar').forEach((e) => e.classList.remove('almah-oculto', 'almah-filtrada', 'almah-resaltar'));
    document.querySelectorAll('[data-almah-med]').forEach((e) => e.removeAttribute('data-almah-med'));
    document.documentElement.classList.remove('almah-sin-filtro-meds');
    document.getElementById('almah-panel')?.classList.remove('almah-hay-contexto');
    const flot = document.getElementById('almah-meds-flot');
    if (flot) flot.hidden = true;
    document.querySelectorAll('.almah-sv').forEach((e) => e.remove());
    const sv = document.getElementById('almah-sv-flot');
    if (sv) sv.hidden = true;
    cerrarVentanaIC();
    document.getElementById('almah-guardar-sol')?.remove();
    document.getElementById('almah-novedades')?.remove();
  }

  function setActivo(valor) {
    activo = valor;
    try { localStorage.setItem('almah-activo', valor ? '1' : '0'); } catch (e) { /* sin storage */ }
    const panel = document.getElementById('almah-panel');
    panel?.classList.toggle('almah-off', !valor);
    const chk = panel?.querySelector('.almah-interruptor input');
    if (chk) chk.checked = valor;
    toast(valor ? 'Asistente ALMA activado' : 'Asistente ALMA desactivado (ALMA queda como sin el script)');
    if (valor) decorarTodo();
    else {
      apagarModosProgramados(); // antes de quitar los botones; su aviso reemplaza al de arriba
      limpiarTodo();
    }
  }

  // ---------------------------------------------------------------------------
  // Ayuda
  // ---------------------------------------------------------------------------
  function mostrarAyuda() {
    if (document.getElementById('almah-dialogo')) return;
    const t = (id) => fmtAtajo(CONFIG.atajos[id]);
    const medico = esMedico();
    const perfil = perfilActual();
    const secciones = [
      ['Panel y pestaña', `<p>La pestaña <b>⚡ Asistente ALMA</b> (borde derecho) abre este panel con un clic o con <kbd>${t('togglePanel')}</kbd>. Se puede arrastrar; si se suelta cerca del borde, queda pegada. El interruptor <b>Funciones</b> apaga todo el script sin desinstalarlo. Antes de cada paso que escribe en ALMA (crear la entrada, pegar texto, bloquear, agregar un ítem), el script comprueba que la pantalla siga en el mismo paciente: si cambió, se detiene y avisa sin escribir nada.</p>`],
      ['Botones en cada cama (mapa de piso)', `<p>Accesos directos a las funciones del paciente sin pasar por el menú <b>•••</b>.</p>`],
      ['💊 Fármacos vigentes', '<p>Dentro de la ficha, una <b>ventana flotante</b> abajo a la izquierda muestra la sección <b>Fármacos Vigentes</b> de ALMA, sin abrir ninguna pantalla: primero los de esta atención y aparte, en gris, los de otras atenciones; los <b>en espera</b> llevan etiqueta. Los nombres se abrevian por vía (VO, EV, SC, IM). No se vuelve a consultar antes de 30 min (🔄 para actualizar) ni si la ventana está plegada. Un clic en su título la pliega o despliega, y se puede arrastrar.</p>'],
      medico && ['🩺 Evolucionar', `<p><kbd>${t('evolucion')}</kbd> Crea (o abre) tu evolución de hoy y copia el texto de la evolución más reciente de <b>otro médico</b>. Si hay varias notas médicas recientes (p. ej. una nota nocturna y la evolución del día), pregunta cuál copiar mostrando la hora de la entrada, el autor, el largo y el comienzo de cada nota (también cuando están en la misma entrada). Si ya guardaste la tuya, pregunta si quieres <b>editarla</b> o <b>agregar una nota</b>. Desde una cama del mapa, antes de <b>crear</b> la entrada confirma con la cama y el paciente. <b>Nunca guarda</b>: revisa y guarda tú.</p>`],
      medico && ['🫀 Procedimientos', '<p>En cada cama (<b>🫀 Procedim.</b>) y en el panel dentro de la ficha. Elige <b>Ecocardiograma</b> (abre ••• → Solicitudes Clínicas → Sol. Proc. Amb → Nuevo; si el paciente ya tiene una solicitud de ecocardiograma sin egresar, pregunta antes) o <b>Coronariografía</b> (abre ••• → Solicitud Pabellón). El script llena lo fijo (especialidad y prestación; o área de hemodinamia, procedimiento 1701019, 45 min y sitio Corazón) y abre una ventana con lo que decides tú: prioridad (P2 o Mediata por defecto), hemodinamista (Dr. Marín por defecto), hipótesis diagnóstica (frecuentes o buscador del CIE-10 de ALMA) y fundamentos. <b>Aceptar</b> lo pasa al formulario, deja <b>Guardar</b> de ALMA resaltado en naranjo y muestra al medio un resumen con un botón grande <b>💾 Guardar solicitud</b> (hace lo mismo que el Guardar de ALMA; «Ocultar» para revisar el formulario antes). <b>Completar en ALMA</b> deja el formulario para llenarlo a mano. El script no guarda por su cuenta: la solicitud se guarda solo cuando tú presionas un Guardar.</p>'],
      ['🔒 Cerrar notas', `<p><kbd>${t('cerrarEvolucion')}</kbd> Bloquea (candado) tus registros de hoy y de ayer que sigan abiertos (evoluciones, notas, atenciones, valoraciones…), para cualquier profesional. Muestra la lista antes de confirmar; si hay de ambos días, puedes elegir bloquear todos o solo los de un día. Antes de cada candado comprueba que la fila siga siendo ese registro; si la lista cambió y no lo ubica con certeza, no bloquea y avisa. Luego ALMA pide su propia confirmación.</p>`],
      perfil === 'enfermeria' && ['📝 Evolución enf y 🛏️ Cuidados enf', `<p><kbd>${t('evolucion')}</kbd> <b>Evolución enf</b> crea (o abre) tu "Evolución Enfermería" de hoy y pega la plantilla de evolución (si la nota ya tiene texto, no la toca); desde una cama del mapa, antes de crearla confirma con la cama y el paciente. <b>Nunca guarda</b>: revisa y guarda tú. <kbd>${t('cuidadosEnf')}</kbd> <b>Cuidados enf</b> abre la acción «Cuidados de Enfermería» de tu entrada de hoy (si no la tienes, pregunta antes de crear tu Evolución de Enfermería). Reemplaza a Indicaciones en este perfil; ahí, <b>⏰ Inicio 8 AM</b> deja la fecha y hora de inicio de la cabecera a las 8:00 para todo lo que agregues (clic de nuevo para volver a la hora actual). Bajo cada ítem agregado, elige la duración (1 a 5 días) y la frecuencia, y presiona <b>⚙️ Programar</b>: pone prioridad Normal, la frecuencia, «Por N Día(s)» y las horas del Modelo Dosificación (p. ej. cada 12 h a las 18 y 06). No guarda: revisa y guarda con tu contraseña.</p>`],
      ['📝 Notas por profesión', `<p><kbd>${t('notasMedicas')}</kbd> Notas médicas` +
        (perfil === 'enfermeria' ? ` · <kbd>${t('notasEnfermeria')}</kbd> enfermería (ver) · <kbd>${t('notasOtros')}</kbd> <b>Notas otros</b>: elige TENS, kinesiología, fonoaudiología, terapia ocupacional o interconsultores`
          : perfil === 'otro' ? ` · <kbd>${t('notasEnfermeria')}</kbd> enfermería · <kbd>${t('notasKinesiologia')}</kbd> kinesiología · <kbd>${t('notasTens')}</kbd> TENS` : '') +
        ': abre Registro Clínico → Búsqueda filtrada por tipo de profesional.' +
        ` <kbd>${t('notasInterconsultores')}</kbd> <b>Notas de interconsultores</b> busca con la palabra clave «interconsultor» y deja solo las «Atención Médico Interconsultor».</p>`],
      perfil !== 'enfermeria' && ['✍️ Indicaciones', `<p><kbd>${t('indicaciones')}</kbd> Abre la página de indicaciones.` +
        (medico ? ' Bajo el buscador aparece una barra con <b>Reposo ▾</b>, <b>Régimen ▾</b>, <b>Fármacos ▾</b>, <b>Hemoglucotest ▾</b> y, en exámenes, los menús <b>Perfiles</b>, <b>Cardiaco</b>, <b>Hemato</b>, <b>Coagulación</b>, <b>Endocrino</b>, <b>Nefro/HE</b>, <b>UPC</b>, <b>Hepático/páncreas</b>, <b>Microbiológico</b> y <b>Autoinmune</b>: solo <b>agregan a la lista</b> (sin duplicar), nunca guardan. <b>⏰ Receta 8 AM</b> (junto a Fármacos) deja la cabecera en las 08:00 del día (entre las 00:00 y las 06:00, del día anterior) y <b>🧪 Lab 6 AM</b> en las próximas 06:00: todo lo que agregues, con los menús o con el buscador de ALMA, queda a esa hora. Solo uno puede estar activo; al desactivarlo la cabecera vuelve a la fecha y hora actuales. Se apagan al cambiar de paciente, al recargar la página y al apagar el script (la cabecera vuelve a la hora actual). Los fármacos se agregan con valores por defecto: ajusta dosis y frecuencia.' : '') +
        ' En la búsqueda se ocultan ítems poco usados (órtesis, domiciliarios, pediatría…); el aviso gris permite verlos, y el interruptor «Ocultar ítems poco usados» apaga el filtro (activo por defecto para médicos, apagado para otros perfiles; se recuerda).</p>'],
      ['💊 Medicamentos', `<p><kbd>${t('medicamentos')}</kbd> Abre Medicamentos y resalta cada indicación: <span class="almah-badge almah-badge-vigente">Vigente</span> solicitada en este turno · <span class="almah-badge almah-badge-renovar">Por renovar</span> del turno anterior y aún no indicada de nuevo · <span class="almah-badge almah-badge-terminado">Terminado</span> ya reemplazada, "UNA VEZ" de un turno pasado o más antigua · <span class="almah-badge almah-badge-suspendido">Suspendido</span>. Los turnos cambian a las 8:00 de lunes a viernes y a las 9:00 sábado y domingo. Una dosis "UNA VEZ" o una indicación suspendida no reemplazan a la del turno anterior, que sigue "Por renovar". "Ocultar terminados" nunca oculta los "Por renovar" y la barra muestra cuántas indicaciones están ocultas (clic para verlas). El interruptor <b>Resaltado</b> sobre la tabla lo apaga o enciende (se recuerda). <b>👁️ Ocultar terminados</b> (<kbd>${t('ocultarTerminados')}</kbd>) aparece solo en esa pantalla.</p>`],
      ['🧪 Laboratorios, 📄 Documentos y 📨 Interconsultas', `<p><kbd>${t('examenes')}</kbd> Abre Laboratorio → Resultados de Laboratorio - Atención Actual · <kbd>${t('documentos')}</kbd> abre Documentos e Imágenes → Imágenes y Documentos del Paciente · <kbd>${t('interconsultas')}</kbd> muestra las interconsultas (Evaluación Especialista - Atención Actual) en una ventana flotante, sin abrir la página: primero las solicitadas, con etiqueta naranja; ↗ Ver en ALMA abre la página completa. La ventana dice de quién es y se cierra sola al cambiar de paciente. En la cama, 📨 IC. En esa lista, el botón <b>👁 Ver</b> junto a cada número de "Archivo Imagen" muestra el documento en una ventana flotante sin salir de la lista (Esc la cierra; ↗ lo abre en una pestaña nueva).</p>`],
      ['📈 Signos vitales', `<p><kbd>${t('signosVitales')}</kbd> Abre Parámetros Clínicos → Signos Vitales (v). Sin abrir esa pantalla: <b>📈 SV</b> en cada cama muestra la última toma; si es parcial (sin FC o PA), también el control completo anterior. Al abrir una ficha aparece una ventana con las últimas tomas. No se vuelven a consultar antes de 30 min (🔄 para actualizar); si una consulta falla, se avisa en rojo y se indica de cuándo son los datos que se muestran. La hora se marca en naranjo si el último control completo tiene más de 2 h en camas UCI o 4 h en UTI.</p>`],
    ].filter(Boolean);

    const fondo = document.createElement('div');
    fondo.id = 'almah-dialogo';
    const caja = document.createElement('div');
    caja.className = 'almah-dialogo-caja almah-ayuda';
    const nombrePerfil = { medico: 'médico', enfermeria: 'enfermería', otro: 'otros profesionales', desconocido: 'no detectado (recarga la página con F5)' }[perfil];
    caja.innerHTML = `<p>⚡ Asistente ALMA v${VERSION} · perfil ${nombrePerfil}</p>` +
      '<small class="almah-grupo"></small>' +
      secciones.map(([titulo, html]) => `<h4>${titulo}</h4>${html}`).join('') +
      '<small>El script no guarda nada por ti: toda indicación o nota se revisa y se guarda en ALMA como siempre.</small>' +
      `<p class="almah-ayuda-web">🌐 Instalación, novedades y más información: <a href="${PAGINA_WEB}" target="_blank" rel="noopener">${PAGINA_WEB.replace(/^https:\/\//, '')}</a></p>`;
    caja.querySelector('.almah-grupo').textContent = `Grupo de seguridad: ${grupoSeguridad() || '(no detectado)'}`;
    const cerrar = () => {
      document.removeEventListener('keydown', teclas, true);
      fondo.remove();
    };
    const teclas = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cerrar();
      }
    };
    const ok = mkBtn('Cerrar', 'Cerrar la ayuda (Esc)', cerrar);
    ok.classList.add('almah-cancelar');
    caja.appendChild(ok);
    document.addEventListener('keydown', teclas, true);
    fondo.addEventListener('click', (e) => e.target === fondo && cerrar());
    fondo.appendChild(caja);
    document.body.appendChild(fondo);
    ok.focus();
  }

  // Panel pegado al borde derecho a media altura (los botones de ALMA están abajo a
  // la derecha). Plegado por defecto; se puede arrastrar desde el encabezado y
  // recuerda la posición.
  function crearPanel() {
    if (document.getElementById('almah-panel')) return;
    const panel = document.createElement('div');
    panel.id = 'almah-panel';
    let collapsed = true;
    try { collapsed = localStorage.getItem('almah-collapsed') !== '0'; } catch (e) { /* sin storage */ }
    panel.classList.toggle('almah-collapsed', collapsed);

    const head = document.createElement('div');
    head.className = 'almah-head';
    head.innerHTML = `<span class="almah-rayo">⚡</span><span class="almah-titulo">Asistente ALMA</span><span class="almah-estado"> (apagado)</span><span class="almah-version">v${VERSION} beta</span><span class="almah-punto" title="Hay una opción para esta pantalla"></span>`;
    head.title = `Mostrar/ocultar (${fmtAtajo(CONFIG.atajos.togglePanel)}) · arrastrar para mover`;
    hacerArrastrable(panel, head, togglePanel);
    panel.appendChild(head);

    const body = document.createElement('div');
    body.className = 'almah-body';
    const interruptor = document.createElement('label');
    interruptor.className = 'almah-interruptor';
    interruptor.title = 'Activa o desactiva todas las funciones del script (sin entrar a la extensión)';
    interruptor.innerHTML = '<span>Funciones</span><input type="checkbox"><span class="almah-switch"></span><span class="almah-switch-txt"></span>';
    const chk = interruptor.querySelector('input');
    chk.checked = activo;
    chk.addEventListener('change', () => setActivo(chk.checked));
    interruptor.addEventListener('click', (e) => e.stopPropagation());
    body.appendChild(interruptor);
    ACCIONES.forEach((a) => {
      const btn = mkBtn('', '', () => {
        plegarPanel();
        run(a.label, a.fn);
      });
      const atajo = fmtAtajo(CONFIG.atajos[a.id]);
      btn.innerHTML = `<span>${a.label}</span>${atajo ? `<kbd>${atajo}</kbd>` : ''}`;
      btn.dataset.accion = a.id;
      if (a.soloEn) btn.hidden = true;
      body.appendChild(btn);
    });
    const ayuda = mkBtn('', 'Qué hace cada función del Asistente ALMA', () => {
      plegarPanel();
      mostrarAyuda();
    });
    ayuda.className = 'almah-ayuda-btn';
    ayuda.textContent = '❓ Ayuda';
    body.appendChild(ayuda);
    panel.appendChild(body);
    panel.classList.toggle('almah-off', !activo);
    document.body.appendChild(panel);
    aplicarPosicion(panel);
    window.addEventListener('resize', () => aplicarPosicion(panel));
  }

  // Muestra los botones contextuales (p. ej. "Ocultar terminados" solo en Medicamentos).
  // Al aparecer, el botón pulsa y la pestaña plegada muestra un punto naranjo.
  function actualizarPanelContextual() {
    const panel = document.getElementById('almah-panel');
    if (!panel) return;
    let alguno = false;
    ACCIONES.filter((a) => a.soloEn).forEach((a) => {
      const btn = panel.querySelector(`[data-accion="${a.id}"]`);
      const visible = !!a.soloEn();
      alguno = alguno || visible;
      if (btn.hidden === !visible) return;
      btn.hidden = !visible;
      if (visible) {
        btn.classList.add('almah-nuevo');
        setTimeout(() => btn.classList.remove('almah-nuevo'), 4000);
      }
    });
    panel.classList.toggle('almah-hay-contexto', alguno);
    const t = panel.querySelector('[data-accion="ocultarTerminados"] span');
    const txt = ocultarTerminados ? '👁️ Mostrar terminados' : '👁️ Ocultar terminados';
    if (t && t.textContent !== txt) t.textContent = txt;
  }

  function togglePanel() {
    const p = document.getElementById('almah-panel');
    const c = p.classList.toggle('almah-collapsed');
    try { localStorage.setItem('almah-collapsed', c ? '1' : '0'); } catch (e) { /* sin storage */ }
    aplicarPosicion(p);
  }

  function plegarPanel() {
    const p = document.getElementById('almah-panel');
    if (p && !p.classList.contains('almah-collapsed')) togglePanel();
  }

  // Posición guardada { top } (borde derecho) o { top, left } tras arrastrar,
  // siempre dentro de la ventana.
  function aplicarPosicion(panel) {
    let pos = null;
    try { pos = JSON.parse(localStorage.getItem('almah-pos') || 'null'); } catch (e) { /* sin storage */ }
    const r = panel.getBoundingClientRect();
    const top = pos ? pos.top : (window.innerHeight - r.height) / 2;
    panel.style.top = `${Math.max(0, Math.min(top, window.innerHeight - r.height))}px`;
    if (pos && pos.left != null) {
      panel.style.left = `${Math.max(0, Math.min(pos.left, window.innerWidth - r.width))}px`;
      panel.style.right = 'auto';
    } else {
      panel.style.left = 'auto';
      panel.style.right = '0';
    }
  }

  // Panel soltado cerca del borde derecho: queda pegado al borde (solo se guarda la altura)
  function guardarPosicionPanel(panel) {
    const nr = panel.getBoundingClientRect();
    const pegado = window.innerWidth - nr.right < 80;
    const pos = pegado ? { top: nr.top } : { top: nr.top, left: nr.left };
    try { localStorage.setItem('almah-pos', JSON.stringify(pos)); } catch (err) { /* sin storage */ }
    aplicarPosicion(panel);
  }

  // Arrastrar desde `asa`; un clic sin movimiento ejecuta `alClic` y al soltar tras
  // moverlo se llama `alSoltar` (guarda la posición).
  function hacerArrastrable(panel, asa, alClic, alSoltar = guardarPosicionPanel) {
    asa.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const r = panel.getBoundingClientRect();
      const dx = e.clientX - r.left;
      const dy = e.clientY - r.top;
      let movido = false;
      const mover = (ev) => {
        if (!movido && Math.abs(ev.clientX - e.clientX) + Math.abs(ev.clientY - e.clientY) < 5) return;
        movido = true;
        panel.style.left = `${ev.clientX - dx}px`;
        panel.style.top = `${ev.clientY - dy}px`;
        panel.style.right = 'auto';
        panel.style.bottom = 'auto';
      };
      const soltar = () => {
        document.removeEventListener('mousemove', mover);
        document.removeEventListener('mouseup', soltar);
        if (!movido) return alClic();
        alSoltar(panel);
      };
      document.addEventListener('mousemove', mover);
      document.addEventListener('mouseup', soltar);
    });
  }

  // ---------------------------------------------------------------------------
  // Atajos de teclado
  // ---------------------------------------------------------------------------
  function coincide(e, a) {
    return (
      !!a &&
      e.key.toLowerCase() === a.key &&
      !!e.altKey === !!a.alt &&
      !!e.ctrlKey === !!a.ctrl &&
      !!e.shiftKey === !!a.shift
    );
  }

  document.addEventListener(
    'keydown',
    (e) => {
      if (coincide(e, CONFIG.atajos.togglePanel)) {
        e.preventDefault();
        return togglePanel();
      }
      if (!activo) return; // desactivado: solo Alt+A (abrir el panel para reactivar)
      const a = ACCIONES.find((x) => coincide(e, CONFIG.atajos[x.id]));
      if (a) {
        e.preventDefault();
        e.stopPropagation();
        run(a.label, a.fn);
      }
    },
    true
  );

  // ---------------------------------------------------------------------------
  // Estilos
  // ---------------------------------------------------------------------------
  const css = `
    #almah-panel { position: fixed; right: 0; top: 40%; z-index: 99999;
      font: 13px/1.3 system-ui, sans-serif; background: #fff; border: 1px solid #007067;
      border-radius: 8px 0 0 8px; box-shadow: 0 4px 16px rgba(0,0,0,.2); overflow: hidden; min-width: 200px; }
    #almah-panel .almah-head { background: #007067; color: #fff; padding: 6px 10px; cursor: move;
      font-weight: 700; user-select: none; display: flex; gap: 6px; align-items: center; }
    #almah-panel.almah-collapsed { min-width: 0; opacity: .85; }
    #almah-panel.almah-collapsed:hover { opacity: 1; }
    #almah-panel .almah-version { font-weight: 400; font-size: 11px; opacity: .8; margin-left: auto; }
    /* Plegado: pestaña con texto vertical pegada al borde (se lee de abajo hacia arriba) */
    #almah-panel.almah-collapsed .almah-head { writing-mode: vertical-rl; transform: rotate(180deg);
      padding: 10px 6px; cursor: pointer; letter-spacing: .5px; }
    #almah-panel.almah-collapsed .almah-rayo { transform: rotate(180deg); }
    #almah-panel.almah-collapsed .almah-version { display: none; }
    /* Botones contextuales (solo en ciertas pantallas): naranjo y con pulso al aparecer */
    #almah-panel .almah-btn[hidden] { display: none !important; }
    /* Interruptor general */
    #almah-panel .almah-interruptor { display: flex; align-items: center; gap: 6px; padding: 2px 4px 6px;
      border-bottom: 1px solid #e0e0e0; margin-bottom: 2px; cursor: pointer; font-size: 12px; color: #333; user-select: none; }
    #almah-panel .almah-interruptor > span:first-child { flex: 1; font-weight: 600; }
    #almah-panel .almah-interruptor input { display: none; }
    #almah-panel .almah-switch { width: 30px; height: 16px; border-radius: 8px; background: #9aa0a6; position: relative; transition: background .2s; }
    #almah-panel .almah-switch::after { content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px;
      border-radius: 50%; background: #fff; transition: left .2s; }
    #almah-panel .almah-interruptor input:checked + .almah-switch { background: #1e8e3e; }
    #almah-panel .almah-interruptor input:checked + .almah-switch::after { left: 16px; }
    #almah-panel .almah-switch-txt::after { content: 'Apagado'; color: #80868b; font-size: 11px; }
    #almah-panel .almah-interruptor input:checked ~ .almah-switch-txt::after { content: 'Activo'; color: #1e8e3e; }
    #almah-panel .almah-estado { display: none; font-weight: 400; }
    #almah-panel.almah-off .almah-estado { display: inline; }
    #almah-panel.almah-off .almah-head { background: #80868b; }
    #almah-panel.almah-off { border-color: #80868b; }
    #almah-panel.almah-off .almah-body .almah-btn { display: none; }
    #almah-panel.almah-off .almah-punto { display: none !important; }
    #almah-panel .almah-ayuda-btn { cursor: pointer; border: none; background: none; color: #00554e;
      font-size: 12px; padding: 4px 2px 0; text-align: left; text-decoration: underline; }
    #almah-panel.almah-off .almah-ayuda-btn { display: block; }
    #almah-dialogo .almah-ayuda { max-width: 520px; max-height: 80vh; overflow-y: auto; gap: 2px; font-size: 13px; }
    #almah-dialogo .almah-ayuda h4 { margin: 8px 0 0; font-size: 13px; color: #007067; }
    #almah-dialogo .almah-ayuda p { font-weight: 400; margin: 2px 0; color: #333; }
    #almah-dialogo .almah-ayuda > p:first-child { font-weight: 700; }
    #almah-dialogo .almah-ayuda .almah-grupo { margin: 0; }
    #almah-dialogo .almah-ayuda small { color: #5f6368; margin: 8px 0 4px; }
    #almah-dialogo .almah-ayuda .almah-ayuda-web { font-size: 12.5px; margin: 0 0 6px; }
    #almah-dialogo .almah-ayuda a { color: #007067; font-weight: 600; }
    #almah-dialogo kbd { font: 11px monospace; color: #555; background: #f2f2f2; border: 1px solid #ccc; border-radius: 3px; padding: 0 4px; }
    .almah-examenes { display: flex; flex-direction: column; gap: 4px; padding: 4px 6px;
      margin: 4px 0; background: #f4faf9; border-left: 3px solid #007067; }
    .almah-fila { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
    .almah-prog-fila { margin-top: 4px; }
    .almah-prog-ok { display: inline-block; font: 600 11px system-ui, sans-serif; color: #fff; background: #1e8e3e;
      border-radius: 3px; padding: 1px 6px; }
    tr.almah-programado > td { background: #e6f4ea !important; }
    .almah-select { font: 11px system-ui, sans-serif; color: #00554e; background: #e8f4f3;
      border: 1px solid #007067; border-radius: 4px; padding: 1px 2px; max-width: 160px; cursor: pointer; }
    .almah-examenes-titulo { font: 600 11px system-ui, sans-serif; color: #00554e; margin-right: 2px; }
    .almah-examenes .almah-programar.almah-activo { background: #e37400; border-color: #e37400; color: #fff; font-weight: 700; }
    #almah-panel .almah-btn[data-accion="ocultarTerminados"] { background: #fff4e0; border-color: #e37400; color: #8a4500; }
    #almah-panel .almah-btn[data-accion="ocultarTerminados"]:hover { background: #e37400; color: #fff; }
    #almah-panel .almah-nuevo { animation: almah-pulso 1s ease-out 4; }
    @keyframes almah-pulso { 0% { box-shadow: 0 0 0 0 rgba(227,116,0,.8); } 100% { box-shadow: 0 0 0 10px rgba(227,116,0,0); } }
    #almah-panel .almah-punto { display: none; width: 9px; height: 9px; border-radius: 50%; background: #ff9f1c;
      animation: almah-pulso 1.2s ease-out infinite; flex: none; }
    #almah-panel.almah-collapsed.almah-hay-contexto .almah-punto { display: inline-block; }
    #almah-panel.almah-collapsed .almah-body { display: none; }
    #almah-panel .almah-body { display: flex; flex-direction: column; padding: 6px; gap: 4px; }
    #almah-panel .almah-body .almah-btn { display: flex; justify-content: space-between; gap: 12px;
      padding: 6px 8px; font-size: 13px; }
    #almah-panel kbd { font: 11px monospace; color: #555; background: #f2f2f2; border: 1px solid #ccc;
      border-radius: 3px; padding: 0 4px; }
    .almah-btn { cursor: pointer; border: 1px solid #007067; background: #e8f4f3; color: #00554e;
      border-radius: 4px; padding: 2px 6px; font-size: 11px; }
    .almah-btn:hover { background: #007067; color: #fff; }
    #almah-ic-flot { position: fixed; top: 110px; right: 70px; z-index: 99999; width: 380px; max-width: calc(100vw - 32px);
      font: 12px/1.35 system-ui, sans-serif; background: #fff; border: 1px solid #007067; border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0,0,0,.25); overflow: hidden; }
    #almah-ic-flot[hidden] { display: none; }
    .almah-error-consulta { color: #c5221f; font-weight: 600; }
    #almah-ic-flot .almah-ic-head { background: #007067; color: #fff; padding: 4px 6px 4px 10px; cursor: move;
      user-select: none; display: flex; align-items: center; font-weight: 700; }
    #almah-ic-flot .almah-ic-head .almah-btn { margin-left: auto; padding: 0 6px; }
    #almah-ic-flot ul { list-style: none; margin: 0; padding: 4px 0; max-height: 50vh; overflow-y: auto; color: #222; }
    #almah-ic-flot li { display: flex; gap: 8px; align-items: baseline; padding: 3px 10px; border-bottom: 1px solid #f1f3f4; }
    #almah-ic-flot .almah-ic-fecha { color: #80868b; font-size: 11px; flex: none; }
    #almah-ic-flot .almah-ic-nombre { flex: 1; color: inherit; }
    #almah-ic-flot a.almah-ic-nombre { color: #00554e; text-decoration: none; cursor: pointer; }
    #almah-ic-flot a.almah-ic-nombre:hover { text-decoration: underline; }
    #almah-ic-flot .almah-ic-estado { flex: none; font-size: 10.5px; color: #5f6368; }
    #almah-ic-flot li.almah-ic-pend .almah-ic-estado { color: #fff; background: #e37400; border-radius: 3px; padding: 0 4px; font-weight: 700; }
    #almah-ic-flot li:not(.almah-ic-pend) { color: #5f6368; }
    #almah-ic-flot .almah-ic-vacio { padding: 10px; color: #5f6368; }
    #almah-ic-flot .almah-sv-pie { padding: 4px 10px 6px; color: #80868b; font-size: 10px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    #almah-ic-flot .almah-sv-pie .almah-btn { padding: 0 4px; font-size: 10px; }
    #almah-meds-flot { position: fixed; left: 16px; bottom: 0; z-index: 99998; max-width: 420px; min-width: 220px;
      font: 12px/1.35 system-ui, sans-serif; background: #fff; border: 1px solid #007067; border-radius: 8px 8px 0 0;
      box-shadow: 0 4px 16px rgba(0,0,0,.2); overflow: hidden; }
    #almah-meds-flot[hidden] { display: none; }
    #almah-meds-flot .almah-meds-head { background: #007067; color: #fff; padding: 5px 10px; cursor: move;
      user-select: none; display: flex; gap: 8px; align-items: baseline; font-weight: 700; }
    #almah-meds-flot .almah-meds-head small { font-weight: 400; opacity: .8; font-size: 10.5px; margin-left: auto; }
    #almah-meds-flot .almah-meds-flecha::after { content: '\\25BE'; }
    #almah-meds-flot.almah-collapsed .almah-meds-flecha::after { content: '\\25B4'; }
    #almah-meds-flot ul { margin: 0; padding: 6px 10px 4px 26px; max-height: 40vh; overflow-y: auto; color: #222; }
    #almah-meds-flot .almah-sv-pie { padding: 0 10px 6px; color: #80868b; font-size: 10px; display: flex; gap: 6px; align-items: center; }
    #almah-meds-flot .almah-sv-pie .almah-btn { padding: 0 4px; font-size: 10px; }
    #almah-meds-flot.almah-collapsed .almah-meds-cuerpo { display: none; }
    #almah-meds-flot li.almah-sep { list-style: none; margin: 6px 0 2px -16px; font-weight: 600; color: #5f6368; font-size: 11px;
      cursor: pointer; user-select: none; }
    #almah-meds-flot li.almah-sep:hover { color: #007067; }
    #almah-meds-flot ul.almah-otras-cerradas li.almah-otra { display: none; }
    #almah-meds-flot li.almah-otra { color: #80868b; }
    #almah-meds-flot li.almah-espera::after { content: 'en espera'; font: 700 9.5px/1.6 system-ui, sans-serif;
      color: #fff; background: #e37400; border-radius: 3px; padding: 0 4px; margin-left: 6px; vertical-align: middle; }
    #almah-meds-flot li { margin: 1px 0; }
    #almah-meds-flot.almah-collapsed ul { display: none; }
    #almah-meds-flot.almah-collapsed { opacity: .9; }
    .almah-sv { font: 10.5px/1.35 system-ui, sans-serif; color: #333; padding: 2px 4px 3px; overflow-wrap: anywhere; }
    .almah-sv-linea b { color: #00554e; margin-right: 2px; }
    .almah-sv .almah-sv-pie, #almah-sv-flot .almah-sv-pie { color: #80868b; font-size: 10px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .almah-sv .almah-btn, #almah-sv-flot .almah-sv-pie .almah-btn { padding: 0 4px; font-size: 10px; }
    .almah-sv-atrasada { color: #fff !important; background: #e37400; border-radius: 3px; padding: 0 3px; }
    #almah-sv-flot { position: fixed; left: 450px; bottom: 0; z-index: 99998; max-width: 560px; min-width: 240px;
      font: 12px/1.35 system-ui, sans-serif; background: #fff; border: 1px solid #007067; border-radius: 8px 8px 0 0;
      box-shadow: 0 4px 16px rgba(0,0,0,.2); overflow: hidden; }
    #almah-sv-flot[hidden] { display: none; }
    #almah-sv-flot .almah-sv-head { background: #007067; color: #fff; padding: 5px 10px; cursor: move;
      user-select: none; display: flex; gap: 8px; align-items: baseline; font-weight: 700; }
    #almah-sv-flot .almah-sv-head small { font-weight: 400; font-size: 10.5px; margin-left: auto; }
    #almah-sv-flot .almah-meds-flecha::after { content: '\\25BE'; }
    #almah-sv-flot.almah-collapsed .almah-meds-flecha::after { content: '\\25B4'; }
    #almah-sv-flot.almah-collapsed .almah-sv-cuerpo { display: none; }
    #almah-sv-flot .almah-sv-cuerpo { padding: 6px 8px 8px; max-height: 45vh; overflow: auto; color: #222; }
    #almah-sv-flot table { border-collapse: collapse; font-size: 11.5px; margin-bottom: 4px; }
    #almah-sv-flot th, #almah-sv-flot td { padding: 1px 6px; text-align: right; white-space: nowrap; border-bottom: 1px solid #eef2f1; }
    #almah-sv-flot th { color: #00554e; font-weight: 600; }
    #almah-sv-flot td:first-child, #almah-sv-flot th:first-child { text-align: left; }
    #almah-sv-flot tr.almah-sv-parcial td { color: #80868b; font-style: italic; }
    .almah-bedbar { display: flex; flex-wrap: wrap; gap: 4px; padding: 3px 4px; }
    #almah-toast { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%);
      background: #007067; color: #fff; padding: 8px 14px; border-radius: 6px; z-index: 100000;
      font: 13px system-ui, sans-serif; opacity: 0; transition: opacity .2s; pointer-events: none; }
    #almah-toast.almah-show { opacity: 1; }
    #almah-toast.almah-error { background: #b3261e; }
    #almah-novedades { position: fixed; left: 50%; top: 70px; transform: translateX(-50%); z-index: 100000;
      width: min(440px, 92vw); background: #fff; border: 2px solid #007067; border-radius: 8px; padding: 12px 14px;
      font: 14px/1.45 system-ui, sans-serif; color: #333; box-shadow: 0 6px 24px rgba(0,0,0,.25);
      display: flex; flex-direction: column; gap: 6px; }
    #almah-novedades .almah-novedades-titulo { color: #00554e; font-size: 15px; }
    #almah-novedades p { margin: 0; }
    #almah-novedades .almah-btn { align-self: flex-end; font-size: 13px; padding: 4px 14px; }
    html:not(.almah-sin-filtro-meds) tr[data-almah-med="vigente"] { background: #e6f4ea !important; box-shadow: inset 4px 0 #1e8e3e; }
    html:not(.almah-sin-filtro-meds) tr[data-almah-med="renovar"] { background: #fff4e0 !important; box-shadow: inset 4px 0 #e37400; }
    html:not(.almah-sin-filtro-meds) tr[data-almah-med="terminado"] { opacity: .5; box-shadow: inset 4px 0 #9aa0a6; }
    html:not(.almah-sin-filtro-meds) tr[data-almah-med="suspendido"] { opacity: .5; box-shadow: inset 4px 0 #b3261e; }
    html:not(.almah-sin-filtro-meds) tr[data-almah-med="suspendido"] [id$="-item-OrderName-link"] { text-decoration: line-through; }
    tr.almah-oculto { display: none !important; }
    html.almah-sin-filtro-meds tr .almah-badge { display: none; }
    .almah-filtro-meds { display: flex; align-items: center; gap: 8px; margin: 4px 0 6px; padding: 4px 8px;
      font: 12px system-ui, sans-serif; color: #00554e; background: #f4faf9; border-left: 3px solid #007067;
      cursor: pointer; user-select: none; width: fit-content; }
    .almah-filtro-meds input { display: none; }
    .almah-filtro-meds .almah-ocultas { margin-left: auto; color: #8a4500; background: #fff4e0; border: 1px solid #e37400; border-radius: 3px; padding: 0 6px; font-weight: 600; cursor: pointer; }
    .almah-filtro-meds .almah-ocultas[hidden] { display: none; }
    .almah-filtro-meds .almah-switch { width: 30px; height: 16px; border-radius: 8px; background: #9aa0a6;
      position: relative; transition: background .2s; flex: none; }
    .almah-filtro-meds .almah-switch::after { content: ''; position: absolute; top: 2px; left: 2px; width: 12px;
      height: 12px; border-radius: 50%; background: #fff; transition: left .2s; }
    .almah-filtro-meds input:checked + .almah-switch { background: #1e8e3e; }
    .almah-filtro-meds input:checked + .almah-switch::after { left: 16px; }
    .almah-filtro-meds input:not(:checked) ~ span { opacity: .6; }
    .almah-badge { display: inline-block; font: 700 10px/1.6 system-ui, sans-serif; padding: 0 5px;
      border-radius: 3px; margin-right: 4px; color: #fff; vertical-align: middle; }
    .almah-badge-vigente { background: #1e8e3e; }
    .almah-badge-renovar { background: #e37400; }
    .almah-badge-terminado { background: #80868b; }
    .almah-badge-suspendido { background: #b3261e; }
    .almah-aviso { cursor: pointer; font: 12px system-ui, sans-serif; color: #5f6368; background: #f1f3f4;
      border-left: 4px solid #9aa0a6; padding: 4px 8px; margin: 2px 0; user-select: none; }
    .almah-aviso:hover { background: #e8eaed; }
    tr.almah-filtrada { opacity: .45; }
    #almah-dialogo { position: fixed; inset: 0; z-index: 100001; background: rgba(0,0,0,.35);
      display: flex; align-items: center; justify-content: center; }
    #almah-dialogo .almah-dialogo-caja { background: #fff; border-radius: 8px; padding: 16px;
      max-width: 420px; display: flex; flex-direction: column; gap: 8px;
      font: 14px/1.4 system-ui, sans-serif; box-shadow: 0 8px 32px rgba(0,0,0,.3); }
    #almah-dialogo p { margin: 0 0 4px; font-weight: 600; color: #333; }
    #almah-dialogo .almah-btn { display: flex; justify-content: space-between; gap: 12px;
      padding: 8px 10px; font-size: 14px; text-align: left; }
    #almah-dialogo .almah-btn small { display: block; font-weight: 400; color: #5f6368; margin-top: 2px; }
    #almah-dialogo .almah-btn:hover small { color: #e8f4f3; }
    .almah-ver-doc { margin-left: 6px; }
    #almah-cortina { position: fixed; inset: 0; z-index: 100002; background: rgba(255,255,255,.92);
      display: flex; align-items: center; justify-content: center; font: 600 18px system-ui, sans-serif; color: #00554e; }
    #almah-visor { position: fixed; inset: 0; z-index: 100001; background: rgba(0,0,0,.45);
      display: flex; align-items: center; justify-content: center; }
    #almah-visor .almah-visor-caja { width: min(1100px, 94vw); height: 92vh; background: #fff; border-radius: 8px;
      display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 8px 32px rgba(0,0,0,.3); }
    #almah-visor .almah-visor-barra { display: flex; align-items: center; gap: 8px; padding: 6px 10px;
      background: #007067; color: #fff; font: 600 13px system-ui, sans-serif; }
    #almah-visor .almah-visor-barra span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #almah-visor .almah-visor-barra .almah-btn { background: #fff; }
    #almah-visor iframe { flex: 1; border: 0; width: 100%; }
    #almah-dialogo .almah-detalle { margin: 0 0 4px; padding-left: 20px; font-size: 13px; color: #333; max-height: 30vh; overflow-y: auto; }
    #almah-dialogo .almah-cancelar { justify-content: center; background: #f1f3f4; border-color: #9aa0a6; color: #333; }
    .almah-resaltar { outline: 3px solid #e37400 !important; outline-offset: 2px; }
    #almah-proc { position: fixed; inset: 0; z-index: 100001; background: rgba(0,0,0,.35);
      display: flex; align-items: center; justify-content: center; }
    #almah-proc .almah-proc-caja { background: #fff; border-radius: 8px; padding: 16px; width: min(560px, 94vw);
      max-height: 90vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;
      font: 14px/1.4 system-ui, sans-serif; color: #333; box-shadow: 0 8px 32px rgba(0,0,0,.3); }
    #almah-proc h3 { margin: 0 0 4px; font-size: 16px; color: #00554e; }
    /* Si la pantalla es baja, la ventana se desplaza: sus partes no se achican */
    #almah-proc .almah-proc-caja > * { flex-shrink: 0; }
    #almah-proc textarea { min-height: 72px; resize: vertical; }
    #almah-proc label { font-weight: 600; margin-top: 6px; }
    #almah-proc .almah-proc-opciones, #almah-proc .almah-proc-botones { display: flex; flex-wrap: wrap; gap: 6px; }
    #almah-proc .almah-proc-lista { display: flex; flex-direction: column; gap: 4px; max-height: 26vh; overflow-y: auto; }
    #almah-proc .almah-proc-lista .almah-btn { text-align: left; font-size: 13px; }
    #almah-proc .almah-proc-frecuentes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
    #almah-proc .almah-proc-frecuentes .almah-btn { text-align: left; font-size: 12px; padding: 3px 6px; }
    #almah-proc .almah-btn.almah-activo { background: #007067; color: #fff; }
    #almah-proc .almah-proc-buscar, #almah-proc textarea, #almah-proc select { font: 14px system-ui, sans-serif;
      padding: 6px 8px; border: 1px solid #9aa0a6; border-radius: 4px; width: 100%; box-sizing: border-box; }
    #almah-proc .almah-proc-elegido { font-size: 13px; color: #b3261e; }
    #almah-proc .almah-proc-elegido.almah-ok { color: #00554e; font-weight: 600; }
    #almah-proc .almah-proc-aviso { color: #b3261e; font-weight: 600; min-height: 1em; }
    #almah-proc .almah-proc-botones .almah-btn { padding: 8px 12px; font-size: 14px; }
    #almah-proc .almah-proc-aceptar { background: #007067; color: #fff; }
    #almah-proc .almah-cancelar { background: #f1f3f4; border-color: #9aa0a6; color: #333; }
    #almah-proc small { color: #5f6368; }
    #almah-guardar-sol { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 100001;
      width: min(460px, 92vw); background: #fff; border: 2px solid #e37400; border-radius: 10px; padding: 16px;
      display: flex; flex-direction: column; gap: 8px; font: 14px/1.4 system-ui, sans-serif; color: #333;
      box-shadow: 0 8px 32px rgba(0,0,0,.35); }
    #almah-guardar-sol h3 { margin: 0; font-size: 17px; color: #00554e; }
    #almah-guardar-sol ul { margin: 0; padding-left: 20px; font-size: 15px; line-height: 1.5; }
    #almah-guardar-sol .almah-guardar-grande { font: 700 16px system-ui, sans-serif; padding: 10px; background: #e37400;
      border-color: #e37400; color: #fff; justify-content: center; }
    #almah-guardar-sol .almah-guardar-grande:disabled { opacity: .7; cursor: wait; }
    #almah-guardar-sol .almah-cancelar { justify-content: center; background: #f1f3f4; border-color: #9aa0a6; color: #333; }
    #almah-guardar-sol small { color: #5f6368; }
  `;
  const style = document.createElement('style');
  style.id = 'almah-style';
  style.textContent = css;
  document.head.appendChild(style);

  // ---------------------------------------------------------------------------
  // Arranque: ALMA es una SPA, así que observamos cambios del DOM
  // ---------------------------------------------------------------------------
  console.info(`[ALMA Helper] v${VERSION} cargado`);
  aplicarPerfil();
  if (activo) decorarTodo();
  // Mientras ALMA dibuja (p. ej. una tabla larga) cambia la página muchas veces seguidas:
  // la primera vuelta corre en el siguiente cuadro y las demás, a lo más una cada
  // ESPERA_ENTRE_VUELTAS ms, siempre con una última vuelta al terminar los cambios.
  const ESPERA_ENTRE_VUELTAS = 150;
  let pending = false;
  let ultimaVuelta = 0;
  const vuelta = () => {
    pending = false;
    ultimaVuelta = performance.now();
    aplicarPerfil();
    if (activo) decorarTodo();
  };
  // ¿El cambio es solo del propio script (botones, avisos, insignias)? Entonces se ignora.
  // También todo lo que ocurre dentro de sus ventanas y cajas (al redibujarlas agregan
  // elementos sin "almah" en el nombre); quien carga datos en ellas llama a redibujar().
  // No se usa la clase "almah-" de cualquier ancestro: el script también la pone en <html>
  // y en filas de ALMA (almah-oculto), cuyos cambios sí hay que mirar.
  const esPropio = (n) => n.nodeType !== 1 || /almah/.test(`${n.id} ${n.className}`);
  const DENTRO_PROPIO = '[id^="almah-"], .almah-sv, .almah-bedbar, .almah-examenes, .almah-prog-fila';
  const cambioPropio = (c) => {
    if (c.target.nodeType === 1 && c.target.closest(DENTRO_PROPIO)) return true;
    for (const n of c.addedNodes) if (!esPropio(n)) return false;
    for (const n of c.removedNodes) if (!esPropio(n)) return false;
    return true;
  };
  new MutationObserver((cambios) => {
    if (cambios.every(cambioPropio)) return;
    if (pending) return;
    pending = true;
    const falta = ESPERA_ENTRE_VUELTAS - (performance.now() - ultimaVuelta);
    if (falta > 0) setTimeout(() => requestAnimationFrame(vuelta), falta);
    else requestAnimationFrame(vuelta);
  }).observe(document.body, { childList: true, subtree: true });
})();
