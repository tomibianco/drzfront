import type { ActivityCategory, ProjectType } from "@/lib/types";

// ============================================
// CATEGORÍAS DE ACTIVIDADES
// ============================================
// Única fuente de verdad del frontend: qué categorías existen, qué
// sub-actividades tiene cada una y en qué unidad se mide cada sub-actividad.
// El backend tiene la copia espejo en `src/core/activity_catalog.py` y valida
// contra ella, así que las dos tienen que decir exactamente lo mismo.
//
// Reglas:
// - La sub-actividad es obligatoria, salvo en las categorías que no tienen
//   ninguna (`movilizacion`) y en la libre (`otras`).
// - `otras` es la única de descripción y unidad libres.
// - Algunas categorías abren un tercer selector, que viaja en el campo
//   `component`: Obra Eléctrica pide el tipo de cable y Estructuras Menores el
//   componente. Cada una trae sus opciones y su etiqueta.

/** Opciones del tercer selector de Obra Eléctrica. */
export const CABLE_TYPES = [
    "Cable BT/AC",
    "Cable BT/CC",
    "Cable MT",
    "Cable FO",
    "Cable PAT",
] as const;

/** Opciones del tercer selector de Estructuras Menores. */
export const STRUCTURE_COMPONENTS = [
    "NCU",
    "EMET",
    "Pararrayos",
    "Fundación Hinca",
] as const;

export type CableType = (typeof CABLE_TYPES)[number];
export type StructureComponent = (typeof STRUCTURE_COMPONENTS)[number];

export interface SubActivityConfig {
    label: string;
    /** Unidad en la que se reporta la cantidad de esta sub-actividad. */
    unit: string;
}

export interface ActivityCategoryConfig {
    id: ActivityCategory;
    label: string;
    subActivities?: SubActivityConfig[];
    /** Unidad fija, para las categorías sin sub-actividades. */
    unit?: string;
    /** Opciones del tercer selector, que viaja en el campo `component`. */
    components?: readonly string[];
    /** Cómo se llama ese selector en el formulario. */
    componentsLabel?: string;
    /**
     * Pares [sub-actividad, componente] que NO existen, aunque la categoría
     * tenga esa sub-actividad y ese componente. Por defecto se ofrece el
     * producto cartesiano; esto le saca lo que en obra no se da nunca.
     */
    excludedCombinations?: ReadonlyArray<readonly [string, string]>;
    /** Solo "Otras": el usuario escribe descripción y unidad. */
    isCustom?: boolean;
    /**
     * El tercer selector es obligatorio. Solo Montaje de Equipos (BESS): el
     * equipo ES el ítem del alcance; sin él, el avance no lo cuenta.
     */
    componentRequired?: boolean;
}

/** "Otras" es la misma en los dos tipos de proyecto: libre, sin alcance ni peso. */
const OTRAS: ActivityCategoryConfig = {
    id: "otras",
    label: "Otras",
    isCustom: true,
};

// ─── Catálogo Solar ──────────────────────────────────────────
export const SOLAR_ACTIVITY_CATEGORIES: Partial<
    Record<ActivityCategory, ActivityCategoryConfig>
> = {
    movilizacion: {
        id: "movilizacion",
        label: "Movilización",
        unit: "%",
    },
    cercoPerimetral: {
        id: "cercoPerimetral",
        label: "Cerco Perimetral",
        subActivities: [
            { label: "Colocación de Postes", unit: "ud" },
            { label: "Tendido de Malla", unit: "m" },
        ],
    },
    desconsolidacion: {
        id: "desconsolidacion",
        label: "Desconsolidación",
        subActivities: [
            { label: "Hincas", unit: "camión" },
            { label: "Trackers", unit: "camión" },
            { label: "Módulos", unit: "camión" },
            { label: "Inversores", unit: "camión" },
            { label: "Bobinas", unit: "camión" },
            { label: "CTs", unit: "camión" },
            { label: "Otros", unit: "camión" },
        ],
    },
    preparacionTerreno: {
        id: "preparacionTerreno",
        label: "Preparación de Terreno",
        subActivities: [
            { label: "Desbroce", unit: "ha" },
            { label: "Nivelación de Terreno", unit: "ha" },
        ],
    },
    caminos: {
        id: "caminos",
        label: "Caminos",
        subActivities: [
            { label: "Apertura de Traza", unit: "m" },
            { label: "Subbase", unit: "m" },
            { label: "Base", unit: "m" },
            { label: "Drenajes", unit: "m" },
        ],
    },
    hincado: {
        id: "hincado",
        label: "Hincado",
        subActivities: [
            { label: "Ponchado", unit: "ud" },
            { label: "Distribución", unit: "ud" },
            { label: "Hincado", unit: "ud" },
            { label: "Calidad de Hincado", unit: "ud" },
            { label: "POT", unit: "ud" },
            { label: "Mecanizados", unit: "ud" },
            { label: "Pre-Drilling", unit: "ud" },
            { label: "Micropilote", unit: "ud" },
        ],
    },
    trackers: {
        id: "trackers",
        label: "Trackers",
        subActivities: [
            { label: "Distribución de Tubos", unit: "trk" },
            { label: "Montaje", unit: "trk" },
            { label: "Torque de Estructura", unit: "trk" },
            { label: "Machinado", unit: "trk" },
        ],
    },
    modulos: {
        id: "modulos",
        label: "Módulos",
        subActivities: [
            { label: "Distribución", unit: "trk" },
            { label: "Montaje", unit: "trk" },
            { label: "Torque de Módulos", unit: "trk" },
            { label: "Seriado", unit: "trk" },
        ],
    },
    obraElectrica: {
        id: "obraElectrica",
        label: "Obra Eléctrica",
        subActivities: [
            { label: "Excavación", unit: "m" },
            { label: "Tendido", unit: "m" },
            { label: "Tapado", unit: "m" },
            { label: "Terminales", unit: "ud" },
        ],
        components: CABLE_TYPES,
        componentsLabel: "Tipo de Cable",
        // El BT/CC no se excava ni se tapa: va por bandeja, no enterrado.
        excludedCombinations: [
            ["Excavación", "Cable BT/CC"],
            ["Tapado", "Cable BT/CC"],
        ],
    },
    inversores: {
        id: "inversores",
        label: "Inversores",
        subActivities: [
            { label: "Hincado", unit: "ud" },
            { label: "Montaje", unit: "ud" },
            { label: "Conexionado", unit: "ud" },
        ],
    },
    ensayos: {
        id: "ensayos",
        label: "Ensayos",
        subActivities: [
            { label: "Resistencia del Aislamiento", unit: "inv" },
            { label: "VOC String", unit: "inv" },
            { label: "VOC TCU", unit: "inv" },
            { label: "VLF", unit: "fase" },
            { label: "PAT", unit: "inv" },
        ],
    },
    cts: {
        id: "cts",
        label: "CTs",
        subActivities: [
            { label: "Excavación", unit: "ud" },
            { label: "Armadura", unit: "ud" },
            { label: "Encofrado", unit: "ud" },
            { label: "Hormigonado/Montaje Premoldeados", unit: "ud" },
            { label: "Montaje", unit: "ud" },
            { label: "Conexionado BT/CA", unit: "ud" },
            { label: "Conexionado MT", unit: "ud" },
        ],
    },
    cctv: {
        id: "cctv",
        label: "CCTV",
        subActivities: [
            { label: "Fundaciones", unit: "ud" },
            { label: "Montaje", unit: "ud" },
            { label: "Tendido FO", unit: "m" },
            { label: "Tendido Potencia", unit: "m" },
            { label: "Conexionado", unit: "ud" },
        ],
    },
    estructurasMenores: {
        id: "estructurasMenores",
        label: "Estructuras Menores",
        components: STRUCTURE_COMPONENTS,
        componentsLabel: "Componentes",
        subActivities: [
            { label: "Excavación", unit: "ud" },
            { label: "Armadura", unit: "ud" },
            { label: "Encofrado", unit: "ud" },
            { label: "Hormigonado", unit: "ud" },
            { label: "Montaje", unit: "ud" },
            { label: "Conexionado", unit: "ud" },
        ],
    },
    cmm: {
        id: "cmm",
        label: "CMM",
        subActivities: [
            { label: "Excavación", unit: "ud" },
            { label: "Armadura", unit: "ud" },
            { label: "Encofrado", unit: "ud" },
            { label: "Hormigonado", unit: "ud" },
            { label: "Montaje/Construcción de Edificio", unit: "ud" },
            { label: "Montaje de Equipos/Tableros", unit: "ud" },
            { label: "Conexionado", unit: "ud" },
        ],
    },
    lamt: {
        id: "lamt",
        label: "LAMT",
        subActivities: [
            { label: "Fundaciones", unit: "ud" },
            { label: "Montaje de Postes", unit: "ud" },
            { label: "Tendido de Cable MT/CA", unit: "m" },
        ],
    },
    comisionado: {
        id: "comisionado",
        label: "Comisionado",
        subActivities: [
            { label: "Precomisionado Trackers", unit: "ud" },
            { label: "Precomisionado Inversores", unit: "ud" },
            { label: "Precomisionado Centros de Transformación", unit: "ud" },
            { label: "Precomisionado Sistema de 33 kV", unit: "gl" },
            { label: "Comisionado CMM", unit: "gl" },
        ],
    },
    otras: OTRAS,
};

// ─── Catálogo BESS ───────────────────────────────────────────
// Proyectos de almacenamiento en baterías. Espejo de BESS_CATALOG en
// `src/core/activity_catalog.py`. Los ids llevan el prefijo `bess` para no
// chocar con los de Solar.

/** Opciones del tercer selector de Montaje de Equipos y Conexionado. */
export const BESS_EQUIPMENT = [
    "MVS",
    "BESS",
    "Skid SSAA",
    "Grupo Electrógeno",
    "Tableros",
] as const;

export const BESS_ACTIVITY_CATEGORIES: Partial<
    Record<ActivityCategory, ActivityCategoryConfig>
> = {
    bessMovimientoSuelos: {
        id: "bessMovimientoSuelos",
        label: "Movimiento de Suelos",
        subActivities: [
            { label: "Camino de Acceso: Apertura de Traza", unit: "m" },
            { label: "Camino de Acceso: Compactación Subbase", unit: "m³" },
            { label: "Camino de Acceso: Base", unit: "m³" },
            { label: "Desbroce / Escarpe Capa Superficial", unit: "m²" },
            { label: "Tratamiento de la Subrasante", unit: "m²" },
            { label: "Terraplén: Capa de Suelo Mejorado", unit: "m³" },
            { label: "Terraplén: Capa de Material Seleccionado", unit: "m³" },
            { label: "Ejecución de Drenajes", unit: "m³" },
        ],
    },
    bessMuroPerimetral: {
        id: "bessMuroPerimetral",
        label: "Muro Perimetral",
        subActivities: [
            { label: "Replanteo y Zanjeo", unit: "m" },
            { label: "Posicionamiento de Postes", unit: "ud" },
            { label: "Hormigonado de Postes", unit: "m³" },
            { label: "Instalación de Placas", unit: "ud" },
            { label: "Armado e Instalación del Portón de Acceso", unit: "%" },
        ],
    },
    bessMallaPat: {
        id: "bessMallaPat",
        label: "Malla PAT",
        subActivities: [
            { label: "Zanjeo", unit: "m" },
            { label: "Tendido de Cobre", unit: "m" },
            { label: "Ejecución de Uniones", unit: "ud" },
            { label: "Tapado de Zanja", unit: "m" },
        ],
    },
    bessFundaciones: {
        id: "bessFundaciones",
        label: "Montaje de Fundaciones",
        subActivities: [
            { label: "BESS", unit: "ud" },
            { label: "MVS", unit: "ud" },
            { label: "Skid SSAA", unit: "ud" },
            { label: "Grupo Electrógeno", unit: "ud" },
            { label: "Edificio CMM", unit: "ud" },
            { label: "Bandejas Portacables", unit: "m" },
            { label: "Tableros SSAA e Iluminación", unit: "ud" },
        ],
    },
    bessTendidoCable: {
        id: "bessTendidoCable",
        label: "Tendido de Cable",
        subActivities: [
            { label: "Zanjeo MT", unit: "m" },
            { label: "Tendido de Cable MT", unit: "m" },
            { label: "Tendido de Tritubos", unit: "m" },
            { label: "Colocación de Cámaras de Inspección", unit: "ud" },
            { label: "Tapado de Zanja MT", unit: "m" },
            { label: "Tendido de FO", unit: "m" },
            { label: "Tendido de Cables de Comunicación", unit: "m" },
            { label: "Montaje de Bandejas Portacables", unit: "m" },
            { label: "Tendido de Cables BT CC", unit: "m" },
            { label: "Tendido de Cables BT CA", unit: "m" },
        ],
    },
    bessMontajeEquipos: {
        id: "bessMontajeEquipos",
        label: "Montaje de Equipos y Conexionado",
        subActivities: [
            { label: "Montaje", unit: "ud" },
            { label: "Conexionado", unit: "ud" },
        ],
        components: BESS_EQUIPMENT,
        componentsLabel: "Equipo",
        componentRequired: true,
    },
    bessTerminales: {
        id: "bessTerminales",
        label: "Ejecución de Terminales",
        subActivities: [
            { label: "Cables BT CC", unit: "ud" },
            { label: "Cables BT CA", unit: "ud" },
            { label: "Cables MT", unit: "ud" },
            { label: "FO", unit: "ud" },
            { label: "Cables de Comunicación", unit: "ud" },
            { label: "Cobre (Cu)", unit: "ud" },
        ],
    },
    bessEnsayos: {
        id: "bessEnsayos",
        label: "Ensayos Eléctricos",
        subActivities: [
            { label: "Cables BT CC", unit: "%" },
            { label: "Cables BT CA", unit: "%" },
            { label: "Cables MT", unit: "%" },
            { label: "Cables FO", unit: "%" },
            { label: "Cables de Comunicación", unit: "%" },
            { label: "PAT", unit: "%" },
        ],
    },
    otras: OTRAS,
};

/**
 * Todas las categorías de los dos catálogos, por id. Sirve para BUSCAR una
 * categoría (etiqueta, unidad, sub-actividades): los ids no se repiten entre
 * catálogos. Lo que RECORRE el catálogo de un proyecto (selector del parte,
 * filtros, Curva S) tiene que usar `activityCategoriesFor(tipo)`.
 */
export const ACTIVITY_CATEGORIES = {
    ...SOLAR_ACTIVITY_CATEGORIES,
    ...BESS_ACTIVITY_CATEGORIES,
} as Record<ActivityCategory, ActivityCategoryConfig>;

/** Nombre visible de cada tipo de proyecto. */
export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
    solar: "Solar",
    bess: "BESS",
};

/** Las categorías de un tipo de proyecto, en el orden del formulario. */
export function activityCategoriesFor(
    projectType?: ProjectType | null,
): ActivityCategoryConfig[] {
    const catalog =
        projectType === "bess" ? BESS_ACTIVITY_CATEGORIES : SOLAR_ACTIVITY_CATEGORIES;
    return Object.values(catalog) as ActivityCategoryConfig[];
}

/**
 * Categorías para los filtros por actividad (Avances, historial de partes):
 * las de los tipos de proyecto indicados, sin repetir "Otras" y dejándola al
 * final. Con un proyecto elegido va su tipo; con "todos", los tipos presentes.
 */
export function filterCategoriesFor(
    projectTypes: ReadonlyArray<ProjectType>,
    { includeCustom = true }: { includeCustom?: boolean } = {},
): ActivityCategoryConfig[] {
    const types: ProjectType[] = projectTypes.length ? [...new Set(projectTypes)] : ["solar"];
    const ordered = (["solar", "bess"] as ProjectType[]).filter((t) => types.includes(t));
    const list = ordered.flatMap((t) => activityCategoriesFor(t).filter((c) => !c.isCustom));
    return includeCustom ? [...list, OTRAS] : list;
}

/** True si la categoría es del catálogo de ese tipo de proyecto ("Otras" vale en los dos). */
export function categoryBelongsTo(
    category: string,
    projectType?: ProjectType | null,
): boolean {
    const catalog =
        projectType === "bess" ? BESS_ACTIVITY_CATEGORIES : SOLAR_ACTIVITY_CATEGORIES;
    return category in catalog;
}

/** Sub-actividades válidas de una categoría (vacío si no tiene). */
export function subActivityLabels(category: ActivityCategory): string[] {
    return ACTIVITY_CATEGORIES[category]?.subActivities?.map((s) => s.label) ?? [];
}

/**
 * Unidad que corresponde a una categoría/sub-actividad.
 * Devuelve "" para "Otras", donde la unidad la escribe el usuario.
 */
export function unitFor(
    category: ActivityCategory,
    subActivity?: string,
): string {
    const cat = ACTIVITY_CATEGORIES[category];
    if (!cat || cat.isCustom) return "";
    const sub = cat.subActivities?.find((s) => s.label === subActivity);
    return sub?.unit ?? cat.unit ?? "";
}

/**
 * Opciones del tercer selector, para una categoría o para una de sus
 * sub-actividades.
 *
 * Sin `subActivity` devuelve todas las opciones de la categoría. Con ella,
 * saca las combinaciones excluidas.
 */
export function componentOptions(
    category: ActivityCategory,
    subActivity?: string,
): readonly string[] {
    const cat = ACTIVITY_CATEGORIES[category];
    const options = cat?.components ?? [];
    if (!subActivity || !cat?.excludedCombinations?.length) return options;

    const excluded = new Set(
        cat.excludedCombinations
            .filter(([sub]) => sub === subActivity)
            .map(([, component]) => component),
    );
    return options.filter((option) => !excluded.has(option));
}

/** Cómo se llama el tercer selector de una categoría. */
export function componentLabel(category: ActivityCategory): string {
    return ACTIVITY_CATEGORIES[category]?.componentsLabel ?? "Componente";
}

/** True si la categoría abre el tercer selector. */
export function acceptsComponent(category: ActivityCategory): boolean {
    return componentOptions(category).length > 0;
}

/** True si el tercer selector es obligatorio en esa categoría. */
export function requiresComponent(category: ActivityCategory): boolean {
    return Boolean(ACTIVITY_CATEGORIES[category]?.componentRequired);
}

// Lista de categorías para filtros y selectores (los dos catálogos)
export const ACTIVITY_CATEGORY_LIST = Object.values(ACTIVITY_CATEGORIES);

// Categorías para el selector de reportes (sin "otras")
export const REPORT_FILTER_CATEGORIES = ACTIVITY_CATEGORY_LIST.filter(
    (cat) => cat.id !== "otras",
);

// ============================================
// TIPOS DE MAQUINARIA
// ============================================

// Orden alfabético, con "Otro" siempre al final.
export const MACHINE_TYPES = [
    "Camión",
    "Camión Pluma",
    "Camioneta",
    "Combi",
    "Excavadora",
    "Grúa",
    "Hincadora",
    "Manipulador Telescópico",
    "Minicargador",
    "Retroexcavadora",
    "Rodillo Compactador",
    "Otro",
] as const;

export type MachineType = (typeof MACHINE_TYPES)[number];

// Tipos de maquinaria que son vehículos (piden patente, chofer y RTO/VTV)
export const VEHICLE_MACHINE_TYPES = ["Camión", "Camioneta", "Combi"] as const;

const VEHICLE_KEYWORDS = ["camion", "camión", "camioneta", "combi", "pickup", "utilitario"];

export function isVehicleType(tipo?: string | null): boolean {
    if (!tipo) return false;
    const tipoLower = tipo.toLowerCase();
    return VEHICLE_KEYWORDS.some((k) => tipoLower.includes(k));
}

/**
 * Normaliza una etiqueta para comparar tipos: minúsculas, sin acentos y con
 * espacios colapsados. Espejo de `normalize_label` en el backend
 * (src/services/expirations.py).
 */
function normalizeLabel(value?: string | null): string {
    return (value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .join(" ");
}

// Tipos de maquinaria que piden certificación habilitante (Sí/No + fecha de
// vencimiento). Espejo de CERTIFIABLE_TYPES en el backend.
const CERTIFIABLE_MACHINE_TYPES = ["camion pluma", "manipulador telescopico"];

// Tipos en los que la capacidad no aplica. Comparación exacta, no por
// substring como isVehicleType: un Camión Pluma sí tiene capacidad.
// Espejo de NO_CAPACITY_TYPES en el backend, que además la descarta al guardar.
const NO_CAPACITY_MACHINE_TYPES = ["camion", "camioneta", "combi"];

/** False para Camión, Camioneta y Combi: no piden Capacidad. */
export function machineAcceptsCapacity(tipo?: string | null): boolean {
    return !NO_CAPACITY_MACHINE_TYPES.includes(normalizeLabel(tipo));
}

/** True si el tipo de maquinaria ofrece el par Certificación Sí/No + vencimiento. */
export function requiresCertification(tipo?: string | null): boolean {
    return CERTIFIABLE_MACHINE_TYPES.includes(normalizeLabel(tipo));
}

// Clases de licencia que habilitan maquinaria especial y piden certificación.
// Espejo de CERTIFIABLE_LICENSE_TYPES en el backend.
const CERTIFIABLE_LICENSE_TYPES = ["e2"];

/**
 * True si alguna de las clases de licencia ofrece el par Certificación Sí/No +
 * vencimiento. Un chofer puede tener varias clases a la vez.
 */
export function licenseRequiresCertification(tiposLicencia?: readonly string[] | null): boolean {
    return (tiposLicencia || []).some((t) => CERTIFIABLE_LICENSE_TYPES.includes(normalizeLabel(t)));
}

// ============================================
// TIPOS DE EQUIPOS Y HERRAMIENTAS
// ============================================

// Orden alfabético, con "Otro" siempre al final.
export const EQUIPMENT_TYPES = [
    "Amoladora Eléctrica",
    "Amoladora Inalámbrica",
    "Aspiradora",
    "Atornilladora",
    "Bomba",
    "Calefactor Diésel",
    "Carretilla",
    "Compresor",
    "Crimpadora",
    "Destornillador",
    "Drone",
    "Equipo POT (Pull Out Test)",
    "Estación Total",
    "Generador",
    "GPS",
    "Grasera",
    "Hormigonera",
    "Láser Digital",
    "Llave de Impacto",
    "Megóhmetro",
    "Motocompactador",
    "Motoguadaña",
    "Multímetro",
    "Odómetro",
    "Pistola de Alto Impacto",
    "Pistola de Pintar",
    "Pistola Térmica",
    "Prensa Hidráulica",
    "Presurizador",
    "Remachadora",
    "Rotomartillo",
    "Sierra Circular",
    "Sierra Sable",
    "Soldadora",
    "Tablero Eléctrico",
    "Taladro Atornillador",
    "Taladro Eléctrico",
    "Taladro Inalámbrico",
    "Taladro Magnético",
    "Taladro Percutor",
    "Termofusora",
    "Torquímetro",
    "Vibrador de Hormigón",
    "Otro",
] as const;

export type EquipmentType = (typeof EQUIPMENT_TYPES)[number];

export const POT_EQUIPMENT_TYPE = "Equipo POT (Pull Out Test)";

// Instrumentos del kit de un Equipo POT. El backend repite la lista en
// `POT_SUBTYPES` (src/services/machinery_service.py) y la valida; un test del
// backend falla si las dos se separan.
export const POT_EQUIPMENT_SUBTYPES = [
    "Base Magnética",
    "Dinamómetro de Compresión",
    "Dinamómetro de Tracción",
    "Reloj Comparador",
] as const;

export type PotEquipmentSubtype = (typeof POT_EQUIPMENT_SUBTYPES)[number];

const POT_KEYWORDS = ["pot", "pull out test"];

export function isPotEquipment(tipo?: string | null): boolean {
    if (!tipo) return false;
    const tipoLower = tipo.toLowerCase();
    return POT_KEYWORDS.some((k) => tipoLower.includes(k));
}

// ============================================
// ETIQUETAS DE CLIMA
// ============================================

export const WEATHER_LABELS: Record<string, string> = {
    sunny: "Soleado",
    cloudy: "Nublado",
    rainy: "Lluvia",
    stormy: "Tormenta",
    snow: "Nieve",
    hail: "Granizo",
};

// ============================================
// ETIQUETAS DE ROLES
// ============================================

export const ROLE_LABELS: Record<string, string> = {
    admin: "Admin",
    manager: "Gestor",
    worker: "Trabajador",
};

// ============================================
// ETIQUETAS DE ESTADO DE REPORTE
// ============================================

export const REPORT_STATUS_LABELS: Record<string, string> = {
    enviado: "Enviado",
    borrador: "Borrador",
    archivado: "Archivado",
};

// ============================================
// TIPOS DE LICENCIA DE CONDUCIR (choferes y operadores)
// ============================================

export const LICENSE_TYPES = [
    "B1", "B2",
    "C1", "C2", "C3",
    "D1", "D2", "D3", "D4",
    "E1", "E2",
] as const;

export type LicenseType = (typeof LICENSE_TYPES)[number];

export const LICENSE_LABELS: Record<string, string> = {
    B1: "B1 — Automóviles y camionetas",
    B2: "B2 — Automóviles con acoplado",
    C1: "C1 — Camiones sin acoplado",
    C2: "C2 — Camiones con acoplado",
    C3: "C3 — Camiones articulados",
    D1: "D1 — Transporte de pasajeros hasta 8",
    D2: "D2 — Transporte de pasajeros más de 8",
    D3: "D3 — Servicios de emergencia",
    D4: "D4 — Transporte escolar",
    E1: "E1 — Maquinaria especial no agrícola",
    E2: "E2 — Maquinaria especial con acoplado",
};

/** Etiqueta legible de un tipo de licencia (o el propio código si no está mapeado). */
export function licenseLabel(tipo?: string | null): string {
    if (!tipo) return "—";
    return LICENSE_LABELS[tipo] || tipo;
}
