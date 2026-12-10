import { apiClient } from './client';
import type {
  ProjectTotalItem,
  ProjectTotalManualItem,
  ProjectTotals,
  ProjectType,
  TotalsImportResult,
} from '@/lib/types';

const ENDPOINT = '/project-totals';

/**
 * Servicio de Totales del proyecto (el alcance de obra).
 *
 * Reemplaza al de línea base: el alcance ya no se carga campo por campo, se
 * sube la plantilla Excel completada.
 */
export const projectTotalsService = {
  /**
   * Descarga la plantilla vacía del tipo de proyecto, generada desde su
   * catálogo en el backend. La de un tipo se rechaza al importar en el otro.
   */
  async downloadTemplate(projectType: ProjectType = 'solar'): Promise<void> {
    const filename = projectType === 'bess' ? 'Plantilla_Totales_BESS.xlsx' : 'Plantilla_Totales.xlsx';
    await apiClient.downloadFile(`${ENDPOINT}/template?projectType=${projectType}`, filename);
  },

  /** Totales cargados de un proyecto, en el orden del catálogo. */
  async getByProjectId(projectId: string): Promise<ProjectTotals> {
    return apiClient.get<ProjectTotals>(`${ENDPOINT}/${projectId}`);
  },

  /**
   * El catálogo completo cruzado con los totales del proyecto: los ítems que
   * el proyecto todavía no tiene vienen con `id: null`, sin aplicar y en 0.
   */
  async getFullCatalog(projectId: string): Promise<ProjectTotals> {
    return apiClient.get<ProjectTotals>(`${ENDPOINT}/${projectId}`, { includeAll: 'true' });
  },

  /**
   * Carga manual: activa/desactiva ítems y fija su cantidad, sin plantilla.
   * Los ítems que no se mandan quedan como están. Devuelve el catálogo completo.
   */
  async saveItems(projectId: string, items: ProjectTotalManualItem[]): Promise<ProjectTotals> {
    return apiClient.put<ProjectTotals>(`${ENDPOINT}/${projectId}/items`, { items });
  },

  /**
   * Sube la plantilla completada. Reemplaza el alcance entero del proyecto.
   *
   * Un archivo con filas inválidas se rechaza completo con 422; el error trae
   * la lista de filas a corregir en `errors`.
   */
  async importTemplate(projectId: string, file: File): Promise<TotalsImportResult> {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<TotalsImportResult>(`${ENDPOINT}/${projectId}/import`, formData);
  },

  /** Ajusta a mano la cantidad de un ítem. */
  async updateQuantity(
    projectId: string,
    itemId: string,
    totalQuantity: number,
  ): Promise<ProjectTotals> {
    return apiClient.patch<ProjectTotals>(
      `${ENDPOINT}/${projectId}/items/${itemId}`,
      { totalQuantity },
    );
  },

  /** Guarda varias cantidades de una sola vez, como hace la tabla. */
  async updateQuantities(
    projectId: string,
    items: Array<Pick<ProjectTotalItem, 'id'> & { totalQuantity: number }>,
  ): Promise<ProjectTotals> {
    return apiClient.patch<ProjectTotals>(`${ENDPOINT}/${projectId}`, { items });
  },
};
