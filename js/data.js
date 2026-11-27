/* FilaPe · datos de demostración.
   Este archivo solo contiene datos: entidades, trámites, sedes, condiciones de
   atención preferente y la cola de ejemplo del panel de la sede.
   Todo es simulado: FilaPe es un prototipo académico y no está conectado a
   ninguna entidad. */
window.FILAPE_DATA = {
  /* Minutos de traslado que se usan para sugerir la hora de salida (HU-09 parcial). */
  trasladoMin: 15,
  /* Tolerancia real cuando llaman el turno; en la demostración se acelera. */
  toleranciaMin: 10,
  toleranciaDemoSeg: 60,
  intervaloColaSeg: 9,
  intervaloHoraSeg: 5,

  condiciones: [
    {
      id: 'adulto-mayor',
      nombre: 'Persona adulta mayor',
      detalle: '60 años o más.',
      documento: 'DNI. El personal verifica tu edad al llamarte.',
      icono: 'elderly',
      legal: true
    },
    {
      id: 'gestante',
      nombre: 'Gestante',
      detalle: 'En cualquier mes de gestación.',
      documento: 'Carné de control prenatal.',
      icono: 'pregnant_woman',
      legal: true
    },
    {
      id: 'discapacidad',
      nombre: 'Persona con discapacidad',
      detalle: 'Física, sensorial, intelectual o psicosocial.',
      documento: 'Carné CONADIS o certificado de discapacidad. Si no puedes acreditarlo en el momento, el personal evaluará tu caso.',
      icono: 'accessible',
      legal: true
    },
    {
      id: 'cronica',
      nombre: 'Condición crónica de salud',
      detalle: 'Solo en las entidades que la reconocen por su política de atención.',
      documento: 'Constancia o informe médico reciente.',
      icono: 'medical_services',
      legal: false
    }
  ],

  entidades: [
    {
      id: 'reniec',
      nombre: 'RENIEC',
      descripcion: 'DNI e identificación',
      tipo: 'Entidad pública',
      icono: 'badge',
      cronica: true,
      tramites: [
        { id: 'dni-renovacion', nombre: 'DNI – Renovación por caducidad', minPorModulo: 5.75, modulos: [1, 2, 3], preferente: true },
        { id: 'dni-duplicado', nombre: 'DNI – Duplicado por pérdida o robo', minPorModulo: 6, modulos: [1, 2, 3], preferente: true },
        { id: 'dni-menor', nombre: 'DNI – Inscripción de menor de edad', minPorModulo: 8, modulos: [4, 5], preferente: true }
      ],
      sedes: [
        {
          id: 'central', nombre: 'Sede Central – Lima', distrito: 'Cercado de Lima',
          modulosTotal: 6, modulosActivos: [1, 3, 4, 5], afluencia: 'Media', personasAntes: 8,
          ubicaciones: { 1: 'primer piso, a la izquierda', 2: 'primer piso, al centro', 3: 'primer piso, al fondo a la derecha', 4: 'segundo piso, a la izquierda', 5: 'segundo piso, al centro', 6: 'segundo piso, a la derecha' }
        },
        {
          id: 'los-olivos', nombre: 'Agencia Los Olivos', distrito: 'Los Olivos',
          modulosTotal: 4, modulosActivos: [1, 2, 4], afluencia: 'Alta', personasAntes: 14,
          ubicaciones: { 1: 'primer piso, ventanilla 1', 2: 'primer piso, ventanilla 2', 3: 'primer piso, ventanilla 3', 4: 'primer piso, ventanilla 4' }
        }
      ]
    },
    {
      id: 'municipalidad',
      nombre: 'Municipalidad',
      descripcion: 'Licencias, arbitrios y trámites locales',
      tipo: 'Gobierno local',
      icono: 'account_balance',
      cronica: true,
      tramites: [
        { id: 'licencia-funcionamiento', nombre: 'Licencia de funcionamiento', minPorModulo: 9, modulos: [1, 2], preferente: true },
        { id: 'arbitrios', nombre: 'Pago y consulta de arbitrios', minPorModulo: 4, modulos: [3, 4], preferente: true }
      ],
      sedes: [
        { id: 'cercado', nombre: 'Agencia Cercado de Lima', distrito: 'Cercado de Lima', modulosTotal: 4, modulosActivos: [1, 3, 4], afluencia: 'Media', personasAntes: 6, ubicaciones: { 1: 'primer piso, módulo 1', 2: 'primer piso, módulo 2', 3: 'primer piso, módulo 3', 4: 'primer piso, módulo 4' } },
        { id: 'centro-historico', nombre: 'Agencia Centro Histórico', distrito: 'Cercado de Lima', modulosTotal: 3, modulosActivos: [1, 3], afluencia: 'Baja', personasAntes: 3, ubicaciones: { 1: 'ventanilla 1', 2: 'ventanilla 2', 3: 'ventanilla 3' } }
      ]
    },
    {
      id: 'sunarp',
      nombre: 'SUNARP',
      descripcion: 'Registros públicos',
      tipo: 'Entidad pública',
      icono: 'description',
      cronica: false,
      tramites: [
        { id: 'certificado-literal', nombre: 'Certificado literal', minPorModulo: 4, modulos: [1, 2, 3], preferente: true },
        { id: 'transferencia-vehicular', nombre: 'Inscripción de transferencia vehicular', minPorModulo: 10, modulos: [4, 5], preferente: true }
      ],
      sedes: [
        { id: 'lima', nombre: 'Oficina Registral Lima', distrito: 'Cercado de Lima', modulosTotal: 5, modulosActivos: [1, 2, 4], afluencia: 'Alta', personasAntes: 11, ubicaciones: { 1: 'primer piso, módulo 1', 2: 'primer piso, módulo 2', 3: 'primer piso, módulo 3', 4: 'segundo piso, módulo 4', 5: 'segundo piso, módulo 5' } },
        { id: 'san-isidro', nombre: 'Oficina San Isidro', distrito: 'San Isidro', modulosTotal: 3, modulosActivos: [1, 2], afluencia: 'Baja', personasAntes: 2, ubicaciones: { 1: 'módulo 1', 2: 'módulo 2', 3: 'módulo 3' } }
      ]
    },
    {
      id: 'migraciones',
      nombre: 'Migraciones',
      descripcion: 'Pasaporte y extranjería',
      tipo: 'Entidad pública',
      icono: 'travel_explore',
      cronica: false,
      tramites: [
        { id: 'pasaporte', nombre: 'Pasaporte electrónico – Emisión', minPorModulo: 7, modulos: [1, 2, 3], preferente: true },
        { id: 'carne-extranjeria', nombre: 'Carné de extranjería – Renovación', minPorModulo: 9, modulos: [4, 5], preferente: true }
      ],
      sedes: [
        { id: 'brena', nombre: 'Sede Breña', distrito: 'Breña', modulosTotal: 5, modulosActivos: [1, 2, 4, 5], afluencia: 'Alta', personasAntes: 12, ubicaciones: { 1: 'primer piso, módulo 1', 2: 'primer piso, módulo 2', 3: 'primer piso, módulo 3', 4: 'segundo piso, módulo 4', 5: 'segundo piso, módulo 5' } },
        { id: 'lima-norte', nombre: 'Sede Lima Norte', distrito: 'Independencia', modulosTotal: 4, modulosActivos: [1, 3, 4], afluencia: 'Media', personasAntes: 5, ubicaciones: { 1: 'módulo 1', 2: 'módulo 2', 3: 'módulo 3', 4: 'módulo 4' } }
      ]
    },
    {
      id: 'sunat',
      nombre: 'SUNAT',
      descripcion: 'RUC y Clave SOL',
      tipo: 'Entidad pública',
      icono: 'receipt_long',
      cronica: false,
      tramites: [
        { id: 'clave-sol', nombre: 'Clave SOL', minPorModulo: 4, modulos: [1, 2], preferente: true },
        { id: 'ruc', nombre: 'RUC – Inscripción de persona natural', minPorModulo: 8, modulos: [2, 3], preferente: true }
      ],
      sedes: [
        { id: 'miraflores', nombre: 'Centro de Servicios Miraflores', distrito: 'Miraflores', modulosTotal: 3, modulosActivos: [1, 2, 3], afluencia: 'Media', personasAntes: 4, ubicaciones: { 1: 'módulo 1', 2: 'módulo 2', 3: 'módulo 3' } },
        { id: 'cercado-sunat', nombre: 'Centro de Servicios Cercado', distrito: 'Cercado de Lima', modulosTotal: 4, modulosActivos: [1, 2], afluencia: 'Alta', personasAntes: 10, ubicaciones: { 1: 'módulo 1', 2: 'módulo 2', 3: 'módulo 3', 4: 'módulo 4' } }
      ]
    },
    {
      id: 'mtc',
      nombre: 'MTC',
      descripcion: 'Licencias de conducir',
      tipo: 'Entidad pública',
      icono: 'directions_car',
      cronica: false,
      tramites: [
        { id: 'examen-manejo', nombre: 'Examen de manejo – Práctico', minPorModulo: 12, modulos: [1, 2], preferente: false,
          motivoNoPreferente: 'El examen práctico se rinde en el orden de inscripción del circuito, por seguridad de todas las personas que lo rinden. Si necesitas una adaptación, pídela en el módulo de orientación de la sede.' },
        { id: 'revalidacion', nombre: 'Licencia de conducir – Revalidación', minPorModulo: 6, modulos: [3, 4], preferente: true }
      ],
      sedes: [
        { id: 'lima-sur', nombre: 'Centro de evaluación Lima Sur', distrito: 'Villa El Salvador', modulosTotal: 4, modulosActivos: [1, 2, 3], afluencia: 'Alta', personasAntes: 9, ubicaciones: { 1: 'circuito 1', 2: 'circuito 2', 3: 'módulo 3', 4: 'módulo 4' } },
        { id: 'lima-norte-mtc', nombre: 'Centro de evaluación Lima Norte', distrito: 'Comas', modulosTotal: 4, modulosActivos: [2, 3, 4], afluencia: 'Media', personasAntes: 6, ubicaciones: { 1: 'circuito 1', 2: 'circuito 2', 3: 'módulo 3', 4: 'módulo 4' } }
      ]
    }
  ],

  /* Registro de demostración: simula la consulta del nombre a partir del DNI.
     Teresa es la titular de ejemplo; Andrés es el familiar que ella autoriza. */
  personasDemo: [
    { dni: '08451236', nombre: 'Teresa Rojas Quispe', celular: '987654321', correo: 'teresa.rojas@correo.pe' },
    { dni: '45879632', nombre: 'Andrés Espinoza', celular: '987654210', correo: 'andres.espinoza@correo.pe' }
  ],
  familiarEjemplo: { dni: '45879632', celular: '987654210', parentesco: 'Hijo' },
  codigoVinculacionDemo: '482915',

  /* Panel de la sede: credenciales de demostración y cola de ejemplo. */
  personalDemo: { usuario: 'modulo3.central', clave: 'FilaPe2026', entidad: 'reniec', sede: 'central', modulo: 3, moduloNombre: 'Módulo 3 – DNI y renovaciones', tramitesModulo: ['dni-renovacion', 'dni-duplicado'] },
  atendidosHoy: 112,
  enAtencionOtros: [ { numero: 'A-061', modulo: 1 }, { numero: 'A-062', modulo: 4 } ],
  colaSede: [
    { numero: 'A-063', titular: 'Rosa Huamán', dni: '41237788', tramite: 'dni-renovacion', registro: '09:41', codigo: 'FP-A063-2HX8' },
    { numero: 'A-064', titular: 'Luis Paredes', dni: '40981123', tramite: 'dni-renovacion', registro: '09:44', codigo: 'FP-A064-7KQ2' },
    { numero: 'A-065', titular: 'Milagros Quispe', dni: '72651904', tramite: 'dni-duplicado', registro: '09:47', codigo: 'FP-A065-M3TD' },
    { numero: 'A-066', titular: 'Jorge Salazar', dni: '10456732', tramite: 'dni-renovacion', registro: '09:50', codigo: 'FP-A066-9PLW' },
    { numero: 'P-015', titular: 'Karina Espinoza', dni: '44562210', tramite: 'dni-renovacion', registro: '09:53', codigo: 'FP-P015-C4NZ', condicion: 'discapacidad' },
    { numero: 'A-067', titular: 'Carlos Mendoza', dni: '45120987', tramite: 'dni-duplicado', registro: '09:55', codigo: 'FP-A067-R8VB' },
    { numero: 'A-068', titular: 'Ana Torres', dni: '70334561', tramite: 'dni-renovacion', registro: '09:58', codigo: 'FP-A068-H2XE' },
    { numero: 'P-016', titular: 'Lucía Ramos', dni: '73880214', tramite: 'dni-menor', registro: '10:00', codigo: 'FP-P016-5JTQ', condicion: 'gestante' },
    { numero: 'A-069', titular: 'Pedro Cárdenas', dni: '41875590', tramite: 'dni-menor', registro: '10:02', codigo: 'FP-A069-Q7MC' },
    { numero: 'A-070', titular: 'Elena Vargas', dni: '06782345', tramite: 'dni-duplicado', registro: '10:04', codigo: 'FP-A070-W1SK' },
    { numero: 'A-071', titular: 'Miguel Ángel Ríos', dni: '46239871', tramite: 'dni-menor', registro: '10:06', codigo: 'FP-A071-D6PU' }
  ]
};
